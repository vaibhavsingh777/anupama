import * as THREE from 'three';
import './style.css';
import {
  makeStudent, makeMaam, OBSTACLE_MAKERS, makeOrb, makePowerup,
  makeBuilding, makeBunting, roadTexture, sidewalkTexture,
} from './models.js';
import { initAudio, sfx, shout, setMuted, isMuted, loadClips, hasClips, playClip } from './audio.js';
import {
  START_LINES, HIT_LINES, CHASE_LINES, FAR_LINES, OVERDOSE_LINES,
  CAUGHT_LINES, PHONE_LINE, TITLES, VOICE_CLIPS, pick,
} from './lines.js';

loadClips(VOICE_CLIPS).then((n) => console.info(`Voice clips loaded: ${n}/${VOICE_CLIPS.length}`));

/* ------------------------------------------------------------------ */
/* Tuning                                                              */
/* ------------------------------------------------------------------ */
const LANES = [-2.2, 0, 2.2];
const SPAWN_Z = -140;
const DESPAWN_Z = 12;
const GRAVITY = 32;
const JUMP_V = 11.5;
const SLIDE_TIME = 0.7;
const DANGER_TIME = 7; // seconds Ma'am stays close after a hit; a 2nd hit in this window = caught
const START_SPEED = 15;
const MAX_SPEED = 36;
const MAAM_NEAR = 2.4;
const MAAM_FAR = 17;
const ROAD_LEN = 220;

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches;

/* ------------------------------------------------------------------ */
/* Renderer / scene                                                    */
/* ------------------------------------------------------------------ */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
$('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const SKY = 0xffc58f;
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 55, 140);

const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 300);
scene.add(new THREE.HemisphereLight(0xfff3e0, 0x8d6e63, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(-6, 12, 5);
scene.add(sun);

function onResize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 80 : 65; // portrait phones need wider view
  camera.updateProjectionMatrix();
}
addEventListener('resize', onResize);
onResize();

/* ------------------------------------------------------------------ */
/* Static-ish world: road, sidewalks, buildings, bunting               */
/* ------------------------------------------------------------------ */
const roadTex = roadTexture();
roadTex.repeat.set(1, ROAD_LEN / 10);
const road = new THREE.Mesh(new THREE.PlaneGeometry(7.2, ROAD_LEN), new THREE.MeshLambertMaterial({ map: roadTex }));
road.rotation.x = -Math.PI / 2;
road.position.z = 20 - ROAD_LEN / 2;
scene.add(road);

const walkTex = sidewalkTexture();
walkTex.repeat.set(2, ROAD_LEN / 4);
for (const side of [-1, 1]) {
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(4, ROAD_LEN), new THREE.MeshLambertMaterial({ map: walkTex }));
  walk.rotation.x = -Math.PI / 2;
  walk.position.set(side * 5.6, 0.12, 20 - ROAD_LEN / 2);
  scene.add(walk);
  const curb = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, ROAD_LEN), new THREE.MeshLambertMaterial({ color: 0xeeeeee }));
  curb.position.set(side * 3.62, 0.06, 20 - ROAD_LEN / 2);
  scene.add(curb);
}

const buildings = [];
const tails = {};
function placeBuilding(b, side, frontZ) {
  b.userData.randomize();
  b.position.set(side * (7.8 + b.userData.w / 2), 0, frontZ - b.userData.d / 2);
}
for (const side of [-1, 1]) {
  let z = 20;
  for (let i = 0; i < 18; i++) {
    const b = makeBuilding();
    b.userData.side = side;
    placeBuilding(b, side, z);
    z = b.position.z - b.userData.d / 2 - 0.4;
    scene.add(b);
    buildings.push(b);
    tails[side] = b;
  }
}

const buntings = [];
for (let i = 0; i < 5; i++) {
  const bt = makeBunting();
  bt.position.set(0, 2.6, -10 - i * 32);
  scene.add(bt);
  buntings.push(bt);
}

/* ------------------------------------------------------------------ */
/* Characters                                                          */
/* ------------------------------------------------------------------ */
const player = makeStudent();
scene.add(player);
const maam = makeMaam();
scene.add(maam);

/* ------------------------------------------------------------------ */
/* Entities: obstacles, orbs, power-ups (pooled)                       */
/* ------------------------------------------------------------------ */
const pools = {};
const obstacles = [];
const orbs = [];
const powerups = [];

function obtain(kind, make) {
  const p = (pools[kind] ||= []);
  const obj = p.pop() || make();
  obj.visible = true;
  obj.scale.setScalar(1);
  obj.rotation.set(0, 0, 0);
  scene.add(obj);
  return obj;
}
function release(kind, obj) {
  scene.remove(obj);
  pools[kind].push(obj);
}

const OBSTACLE_WEIGHTS = [
  ['cow', 3], ['auto', 2], ['barricade', 2.5], ['cart', 1.5], ['clothes', 2.5],
];
function pickObstacleKind() {
  const total = OBSTACLE_WEIGHTS.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of OBSTACLE_WEIGHTS) if ((r -= w) <= 0) return k;
  return 'cow';
}

function spawnObstacle(kind, lane, z) {
  const obj = obtain(kind, OBSTACLE_MAKERS[kind]);
  obj.position.set(LANES[lane], 0, z);
  obstacles.push({ kind, obj, lane, ...obj.userData, hit: false, poof: 0 });
}

function spawnOrb(x, y, z) {
  const obj = obtain('orb', makeOrb);
  obj.position.set(x, y, z);
  orbs.push({ obj, taken: false });
}

function spawnPowerup(kind, lane, z) {
  const obj = obtain(`pw_${kind}`, () => makePowerup(kind));
  obj.position.set(LANES[lane], 1.2, z);
  powerups.push({ kind, obj });
}

const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function spawnRow(z) {
  const d = S.dist;
  const twoChance = d < 120 ? 0 : Math.min(0.7, 0.25 + d / 2500);
  const nObs = Math.random() < twoChance ? 2 : 1;
  const lanes = shuffle([0, 1, 2]);
  const blocked = lanes.slice(0, nObs);
  const free = lanes.slice(nObs);

  let lowLane = -1;
  for (const l of blocked) {
    const k = pickObstacleKind();
    spawnObstacle(k, l, z);
    if (OBSTACLE_MAKERS[k] && (k === 'barricade' || k === 'cart')) lowLane = l;
  }

  // Aura orbs: a line in a free lane, or an arc over a jumpable obstacle
  if (lowLane >= 0 && Math.random() < 0.35) {
    for (let i = -3; i <= 3; i++) {
      const t = i / 3.5;
      spawnOrb(LANES[lowLane], 1 + 1.6 * (1 - t * t), z + i * 1.4);
    }
  } else if (Math.random() < 0.75) {
    const l = free[0];
    for (let i = 0; i < 5; i++) spawnOrb(LANES[l], 1, z - i * 2.4);
  }

  if (d > 80 && free.length > 1 && Math.random() < 0.08) {
    spawnPowerup(pick(['shield', 'magnet', 'phone']), free[1], z - 4);
  }
}

function clearEntities() {
  for (const o of obstacles) release(o.kind, o.obj);
  for (const o of orbs) release('orb', o.obj);
  for (const p of powerups) release(`pw_${p.kind}`, p.obj);
  obstacles.length = orbs.length = powerups.length = 0;
}

/* ------------------------------------------------------------------ */
/* Game state                                                          */
/* ------------------------------------------------------------------ */
const S = {
  state: 'menu', // menu | playing | paused | caught | over
  t: 0, dist: 0, speed: START_SPEED,
  orbs: 0, orbScore: 0, aura: 0,
  danger: 0, shield: 0, magnet: 0, calm: 0,
  invuln: 0, invert: 0, slowdown: 0,
  nextRow: 0, shoutTimer: 0, caughtT: 0, shake: 0,
  best: Number(localStorage.getItem('ao_best')) || 0,
  wantSnap: false, snapshot: null,
};
const P = { lane: 1, prevLane: 1, x: 0, y: 0, vy: 0, grounded: true, slide: 0, queuedSlide: false, phase: 0 };
let maamZ = MAAM_FAR;
let maamPhase = 0;

function resetGame() {
  clearEntities();
  Object.assign(S, {
    t: 0, dist: 0, speed: START_SPEED, orbs: 0, orbScore: 0, aura: 0,
    danger: 2.5, shield: 0, magnet: 0, calm: 0, invuln: 0, invert: 0, slowdown: 0,
    nextRow: 22, shoutTimer: 2.5, caughtT: 0, shake: 0, wantSnap: false, snapshot: null, thwacked: false,
  });
  Object.assign(P, { lane: 1, prevLane: 1, x: 0, y: 0, vy: 0, grounded: true, slide: 0, queuedSlide: false });
  maamZ = MAAM_NEAR;
  for (let z = -45; z > SPAWN_Z; z -= 24) spawnRow(z);
  document.body.classList.remove('overdose');
}

/* ------------------------------------------------------------------ */
/* UI helpers                                                          */
/* ------------------------------------------------------------------ */
let shoutHideT = 0;
function doShout(line, { far = false, scripted = false } = {}) {
  // Recorded clips replace TTS; `scripted` lines (phone call) keep their own text, silently.
  let text = line.en;
  if (hasClips()) {
    if (!scripted) text = playClip({ far });
  } else {
    shout(line, { far });
  }
  const el = $('shout');
  el.className = far ? 'far' : '';
  el.innerHTML = `<span class="who">${far ? "RIZZU MA'AM (door se)" : "RIZZU MA'AM"}</span>${text}`;
  // restart CSS animation
  void el.offsetWidth;
  shoutHideT = far ? 1.6 : 2.0;
}

let bannerT = 0;
function banner(text, secs = 1.4) {
  const el = $('banner');
  el.textContent = text;
  el.classList.remove('hidden');
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  bannerT = secs;
}

let toastT = 0;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.remove('hidden');
  toastT = 2.5;
}

function showScreen(id) {
  for (const s of ['menu', 'pause', 'over']) $(s).classList.toggle('hidden', s !== id);
  $('hud').classList.toggle('hidden', id !== null);
}

const titleFor = (dist) => {
  let t = TITLES[0][1];
  for (const [min, name] of TITLES) if (dist >= min) t = name;
  return t;
};
const score = () => Math.floor(S.dist) + S.orbScore * 10;

$('controlsText').textContent = isTouch
  ? 'Swipe ← → to change lane · ↑ jump · ↓ slide'
  : '← → / A D lane · ↑ / W / Space jump · ↓ / S slide · P pause';
$('bestMenu').textContent = S.best;
$('muteBtn').textContent = isMuted() ? '🔇' : '🔊';

/* ------------------------------------------------------------------ */
/* Flow                                                                */
/* ------------------------------------------------------------------ */
function startGame() {
  initAudio();
  resetGame();
  S.state = 'playing';
  showScreen(null);
  ['shout', 'banner'].forEach((id) => $(id).classList.add('hidden'));
  banner('BHAAGO! 🏃💨');
  doShout(pick(START_LINES));
  $('hint').textContent = $('controlsText').textContent;
  $('hint').classList.remove('hidden');
  setTimeout(() => $('hint').classList.add('hidden'), 5000);
}

function pauseGame() {
  if (S.state !== 'playing') return;
  S.state = 'paused';
  showScreen('pause');
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
function resumeGame() {
  if (S.state !== 'paused') return;
  S.state = 'playing';
  showScreen(null);
}

function caught() {
  S.state = 'caught';
  S.caughtT = 0;
  P.slide = 0;
  P.queuedSlide = false;
  document.body.classList.remove('overdose');
  sfx.caught();
  doShout(pick(CAUGHT_LINES));
}

function showGameOver() {
  S.state = 'over';
  const dist = Math.floor(S.dist);
  const isBest = dist > S.best;
  if (isBest) {
    S.best = dist;
    localStorage.setItem('ao_best', String(dist));
  }
  $('titleEarned').textContent = titleFor(dist);
  $('rDist').textContent = dist;
  $('rScore').textContent = score();
  $('rOrbs').textContent = S.orbs;
  $('rBest').textContent = isBest ? '🔥 NEW BEST! 🔥' : `Best: ${S.best}m`;
  $('bestMenu').textContent = S.best;
  showScreen('over');
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */
function act(a) {
  if (S.state !== 'playing') return;
  if (S.invert > 0) a = { left: 'right', right: 'left', up: 'up', down: 'down' }[a];
  if (a === 'left' && P.lane > 0) { P.prevLane = P.lane; P.lane--; }
  else if (a === 'right' && P.lane < 2) { P.prevLane = P.lane; P.lane++; }
  else if (a === 'up' && P.grounded) {
    P.vy = JUMP_V; P.grounded = false; P.slide = 0; sfx.jump();
  } else if (a === 'down') {
    if (!P.grounded) { P.vy = -24; P.queuedSlide = true; }
    else { P.slide = SLIDE_TIME; sfx.slide(); }
  }
}

addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  const map = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'up', w: 'up', ' ': 'up', arrowdown: 'down', s: 'down' };
  if (map[k]) { e.preventDefault(); act(map[k]); }
  if (k === 'p' || k === 'escape') S.state === 'paused' ? resumeGame() : pauseGame();
  if (k === 'enter' && (S.state === 'menu' || S.state === 'over')) startGame();
});

let touchStart = null;
addEventListener('touchstart', (e) => {
  const t = e.changedTouches[0];
  touchStart = { x: t.clientX, y: t.clientY, done: false };
}, { passive: true });
addEventListener('touchmove', (e) => {
  if (!touchStart || touchStart.done) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
  touchStart.done = true; // one action per swipe, fires mid-swipe for responsiveness
  if (Math.abs(dx) > Math.abs(dy)) act(dx > 0 ? 'right' : 'left');
  else act(dy > 0 ? 'down' : 'up');
}, { passive: true });
addEventListener('touchend', () => { touchStart = null; });

$('playBtn').onclick = startGame;
$('againBtn').onclick = startGame;
$('resumeBtn').onclick = resumeGame;
$('pauseBtn').onclick = pauseGame;
$('muteBtn').onclick = () => {
  setMuted(!isMuted());
  $('muteBtn').textContent = isMuted() ? '🔇' : '🔊';
};
$('shareBtn').onclick = shareCard;
$('waBtn').onclick = () => {
  window.open(`https://wa.me/?text=${encodeURIComponent(shareText())}`, '_blank');
};
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

/* ------------------------------------------------------------------ */
/* Gameplay events                                                     */
/* ------------------------------------------------------------------ */
function stumble(o, lateral) {
  o.hit = true;
  if (lateral) P.lane = P.prevLane;
  if (S.invuln > 0) return;
  sfx.hit();
  S.shake = 0.45;
  if (o.type !== 'high' && !lateral) o.poof = 0.001; // knocked aside
  if (S.shield > 0) {
    S.shield = 0;
    S.invuln = 1;
    banner('Report card ne bacha liya! 📜');
    return;
  }
  if (S.danger > 0) return caught();
  S.danger = DANGER_TIME;
  S.calm = 0;
  S.slowdown = 0.8;
  S.invuln = 1.1;
  S.speed *= 0.6;
  S.shoutTimer = 2.4;
  doShout(pick(HIT_LINES));
}

function overdose() {
  S.aura = 25;
  S.invert = 3.5;
  S.danger = Math.max(S.danger, 3.5);
  S.calm = 0;
  document.body.classList.add('overdose');
  banner('AURA OVERDOSED 💀 CONTROLS ULTE!', 2);
  sfx.overdose();
  doShout(pick(OVERDOSE_LINES));
  S.shoutTimer = 3;
}

function collectPower(kind) {
  sfx.power();
  if (kind === 'shield') { S.shield = 1; banner('REPORT CARD SHIELD 📜'); }
  if (kind === 'magnet') { S.magnet = 9; banner('RIZZ MAGNET 🧲'); }
  if (kind === 'phone') {
    S.danger = 0;
    S.calm = 6;
    banner("MA'AM KA PHONE AAYA 📱");
    doShout(PHONE_LINE, { far: true, scripted: true });
  }
}

/* ------------------------------------------------------------------ */
/* Update                                                              */
/* ------------------------------------------------------------------ */
function scrollWorld(dz) {
  roadTex.offset.y += dz / 10;
  walkTex.offset.y += dz / 4;

  for (const b of buildings) {
    b.position.z += dz;
    if (b.position.z - b.userData.d / 2 > 22) {
      const side = b.userData.side;
      const tail = tails[side];
      placeBuilding(b, side, tail.position.z - tail.userData.d / 2 - 0.4);
      tails[side] = b;
    }
  }
  for (const bt of buntings) {
    bt.position.z += dz;
    if (bt.position.z > 20) bt.position.z -= 160;
  }
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    o.obj.position.z += dz;
    if (o.obj.position.z > DESPAWN_Z) { release(o.kind, o.obj); obstacles.splice(i, 1); }
  }
  for (let i = orbs.length - 1; i >= 0; i--) {
    const o = orbs[i];
    o.obj.position.z += dz;
    if (o.taken || o.obj.position.z > DESPAWN_Z) { release('orb', o.obj); orbs.splice(i, 1); }
  }
  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    p.obj.position.z += dz;
    if (p.taken || p.obj.position.z > DESPAWN_Z) { release(`pw_${p.kind}`, p.obj); powerups.splice(i, 1); }
  }
}

function updatePlaying(dt) {
  S.t += dt;
  const target = Math.min(START_SPEED + S.dist / 45, MAX_SPEED);
  S.slowdown = Math.max(0, S.slowdown - dt);
  S.speed += (target * (S.slowdown > 0 ? 0.65 : 1) - S.speed) * Math.min(1, dt * 1.5);
  const dz = S.speed * dt;
  S.dist += dz;
  scrollWorld(dz);

  S.nextRow -= dz;
  if (S.nextRow <= 0) {
    spawnRow(SPAWN_Z);
    S.nextRow = Math.max(13, 24 - S.dist / 180) + Math.random() * 8;
  }

  // Player physics
  P.x += (LANES[P.lane] - P.x) * Math.min(1, dt * 16);
  if (!P.grounded) {
    P.vy -= GRAVITY * dt;
    P.y += P.vy * dt;
    if (P.y <= 0) {
      P.y = 0; P.vy = 0; P.grounded = true;
      if (P.queuedSlide) { P.slide = SLIDE_TIME; P.queuedSlide = false; sfx.slide(); }
    }
  }
  P.slide = Math.max(0, P.slide - dt);

  // Collisions with obstacles
  const top = P.y + (P.slide > 0 ? 0.9 : 2.3);
  for (const o of obstacles) {
    if (o.hit) continue;
    const z = o.obj.position.z;
    if (Math.abs(z) > o.depth / 2 + 0.3) continue;
    const dx = Math.abs(o.obj.position.x - P.x);
    if (dx > 1.05) continue;
    let hit = false;
    if (o.type === 'block') hit = true;
    else if (o.type === 'low') hit = P.y < o.height - 0.15;
    else if (o.type === 'high') hit = top > o.bottom + 0.05;
    if (hit) {
      const lateral = o.lane === P.lane && P.lane !== P.prevLane && Math.abs(LANES[P.lane] - P.x) > 0.5;
      stumble(o, lateral);
      if (S.state !== 'playing') return;
    }
  }

  // Orbs
  const magnetOn = S.magnet > 0;
  for (const o of orbs) {
    const p = o.obj.position;
    if (magnetOn && p.z > -14 && p.z < 1) {
      p.x += (P.x - p.x) * Math.min(1, dt * 10);
      p.y += (P.y + 1.2 - p.y) * Math.min(1, dt * 10);
    }
    if (Math.abs(p.z) < 0.9 && Math.abs(p.x - P.x) < 0.9 && Math.abs(p.y - (P.y + 1.1)) < 1.3) {
      o.taken = true;
      S.orbs++;
      S.orbScore += S.aura >= 70 ? 2 : 1;
      S.aura += 5;
      sfx.orb();
      if (S.aura >= 100) overdose();
    }
  }

  for (const p of powerups) {
    const q = p.obj.position;
    if (Math.abs(q.z) < 1 && Math.abs(q.x - P.x) < 1 && P.y < 2) {
      p.taken = true;
      collectPower(p.kind);
    }
  }

  // Timers
  S.aura = Math.max(0, S.aura - dt * 2.5);
  S.danger = Math.max(0, S.danger - dt);
  S.invuln = Math.max(0, S.invuln - dt);
  S.magnet = Math.max(0, S.magnet - dt);
  S.calm = Math.max(0, S.calm - dt);
  if (S.invert > 0) {
    S.invert -= dt;
    if (S.invert <= 0) document.body.classList.remove('overdose');
  }

  // Shouting
  S.shoutTimer -= dt;
  if (S.shoutTimer <= 0 && S.calm <= 0) {
    if (S.danger > 0) {
      doShout(pick(CHASE_LINES));
      S.shoutTimer = 2.2 + Math.random() * 1.2;
    } else {
      doShout(pick(FAR_LINES), { far: true });
      S.shoutTimer = 8 + Math.random() * 6;
    }
  }

  // Ma'am chases: close while in danger, falls back otherwise
  const mTarget = S.danger > 0 ? MAAM_NEAR : MAAM_FAR;
  maamZ += (mTarget - maamZ) * Math.min(1, dt * (mTarget < maamZ ? 3 : 0.7));
}

function updateCaught(dt) {
  S.caughtT += dt;
  S.speed *= Math.exp(-dt * 6);
  scrollWorld(S.speed * dt);
  P.y = Math.max(0, P.y - dt * 8);
  maamZ += (1.3 - maamZ) * Math.min(1, dt * 5);
  if (S.caughtT > 0.9 && !S.thwacked) { S.thwacked = true; sfx.thwack(); S.shake = 0.5; }
  if (S.caughtT > 2.0) S.wantSnap = true;
}

/* ------------------------------------------------------------------ */
/* Animation + camera                                                  */
/* ------------------------------------------------------------------ */
const camPos = new THREE.Vector3(0, 5, 9);
const camLook = new THREE.Vector3(0, 1.3, -7);
const tmpV = new THREE.Vector3();

function animate(dt) {
  const running = S.state === 'playing' || S.state === 'menu';
  const speedFactor = S.state === 'menu' ? 14 : S.speed;

  // Student
  const u = player.userData;
  player.position.set(P.x, P.y, 0);
  if (running && P.grounded) P.phase += dt * speedFactor * 0.6;
  const sw = Math.sin(P.phase);
  if (S.state === 'caught' || S.state === 'over') {
    // caught: hands up, facing Ma'am
    player.rotation.y += (Math.PI - player.rotation.y) * Math.min(1, dt * 8);
    u.armL.rotation.x = u.armR.rotation.x = Math.PI * 0.95;
    u.legL.rotation.x = u.legR.rotation.x = 0;
    u.body.rotation.x = 0;
    u.body.position.y = 0;
  } else {
    player.rotation.y = 0;
    u.legL.rotation.x = P.grounded ? sw * 0.9 : -0.6;
    u.legR.rotation.x = P.grounded ? -sw * 0.9 : 0.3;
    u.armL.rotation.x = -sw * 0.8;
    u.armR.rotation.x = sw * 0.8;
    const sliding = P.slide > 0;
    u.body.rotation.x += ((sliding ? 1.2 : 0) - u.body.rotation.x) * Math.min(1, dt * 18);
    u.body.position.y = sliding ? -0.35 : Math.abs(sw) * 0.08;
  }
  player.visible = !(S.invuln > 0 && Math.floor(S.t * 14) % 2 === 0);

  // Ma'am
  const m = maam.userData;
  maamPhase += dt * (S.state === 'caught' ? 10 : 12);
  // chase from just behind-and-beside so she never blocks the view of the player
  const side = S.state === 'caught' || S.state === 'over' ? 0 : P.lane === 2 ? -1.4 : 1.4;
  maam.position.x += (P.x + side - maam.position.x) * Math.min(1, dt * 3);
  maam.position.z = S.state === 'menu' ? MAAM_FAR : maamZ;
  m.body.position.y = Math.abs(Math.sin(maamPhase)) * 0.14;
  m.armL.rotation.x = Math.sin(maamPhase) * 0.7;
  m.armR.rotation.x = S.state === 'caught' && S.caughtT > 0.6 && S.caughtT < 1.0
    ? -0.5 // THWACK
    : -2.5 + Math.sin(maamPhase * 1.3) * 0.5;
  maam.visible = maamZ < MAAM_FAR - 1 || S.state === 'caught' || S.state === 'over';

  // Collectible spin
  for (const o of orbs) { o.obj.rotation.y += dt * 3; o.obj.rotation.x += dt * 2; }
  for (const p of powerups) p.obj.position.y = 1.2 + Math.sin(S.t * 4 + p.obj.position.z) * 0.15;
  for (const o of obstacles) {
    if (o.poof > 0) {
      o.poof += dt;
      o.obj.position.x += (o.obj.position.x >= 0 ? 1 : -1) * dt * 10;
      o.obj.rotation.z += dt * 4;
      o.obj.scale.setScalar(Math.max(0.01, 1 - o.poof * 3));
    }
  }

  // Camera
  if (S.state === 'caught' || S.state === 'over') {
    // swing around to see Ma'am's face
    tmpV.set(P.x + 2.6, 2.6, -5.2);
    camPos.lerp(tmpV, Math.min(1, dt * 3));
    tmpV.set(P.x, 1.7, 1);
    camLook.lerp(tmpV, Math.min(1, dt * 4));
  } else {
    const back = camera.aspect < 0.8 ? 9.5 : 8.6;
    tmpV.set(P.x * 0.6, 5.6 + P.y * 0.3, back);
    camPos.lerp(tmpV, Math.min(1, dt * 8));
    tmpV.set(P.x * 0.4, 1.3 + P.y * 0.2, -7);
    camLook.lerp(tmpV, Math.min(1, dt * 8));
  }
  camera.position.copy(camPos);
  if (S.shake > 0) {
    camera.position.x += (Math.random() - 0.5) * S.shake;
    camera.position.y += (Math.random() - 0.5) * S.shake;
    S.shake = Math.max(0, S.shake - dt * 1.5);
  }
  camera.lookAt(camLook);
}

/* ------------------------------------------------------------------ */
/* HUD                                                                 */
/* ------------------------------------------------------------------ */
function updateHud(dt) {
  if (S.state === 'playing') {
    $('dist').textContent = Math.floor(S.dist);
    $('orbs').textContent = S.orbs;
    const farming = S.aura >= 70;
    $('auraFill').style.width = `${Math.min(100, S.aura)}%`;
    $('auraFill').classList.toggle('farming', farming);
    $('auraLabel').textContent = farming ? 'AURA FARMING x2 ⚠️' : 'AURA';
    $('auraLabel').classList.toggle('farming', farming);
    $('powers').textContent =
      (S.shield ? '📜' : '') + (S.magnet > 0 ? ` 🧲${Math.ceil(S.magnet)}` : '') + (S.calm > 0 ? ' 📱' : '');
  }
  $('vignette').classList.toggle('on', (S.state === 'playing' && S.danger > 0) || S.state === 'caught');

  if (shoutHideT > 0 && (shoutHideT -= dt) <= 0) $('shout').classList.add('hidden');
  else if (shoutHideT > 0) $('shout').classList.remove('hidden');
  if (bannerT > 0 && (bannerT -= dt) <= 0) $('banner').classList.add('hidden');
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.add('hidden');
}

/* ------------------------------------------------------------------ */
/* Share card                                                          */
/* ------------------------------------------------------------------ */
function shareText() {
  return `I ran ${Math.floor(S.dist)}m from Rizzu Ma'am before she caught me 💀 Title: "${titleFor(S.dist)}". NALLA! NAKAARA! Can you beat me? ${location.href}`;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

async function buildCard() {
  await document.fonts.ready;
  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, W, H);
  grd.addColorStop(0, '#c2185b');
  grd.addColorStop(1, '#ff6f00');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);

  const F = (px) => `${px}px Bangers, Impact, sans-serif`;
  const txt = (s, x, y, px, fill = '#fff') => {
    g.font = F(px);
    g.textAlign = 'center';
    g.lineWidth = px / 8;
    g.strokeStyle = '#000';
    g.strokeText(s, x, y);
    g.fillStyle = fill;
    g.fillText(s, x, y);
  };

  txt('AURA OVERDOSE', W / 2, 130, 110, '#ffeb3b');

  // game snapshot
  if (S.snapshot) {
    const sx = S.snapshot;
    const bw = 960, bh = 640, bx = 60, by = 180;
    const scale = Math.max(bw / sx.width, bh / sx.height);
    const sw = bw / scale, sh = bh / scale;
    g.save();
    roundRect(g, bx, by, bw, bh, 40);
    g.clip();
    g.drawImage(sx, (sx.width - sw) / 2, (sx.height - sh) / 2, sw, sh, bx, by, bw, bh);
    g.restore();
    g.lineWidth = 12;
    g.strokeStyle = '#000';
    roundRect(g, bx, by, bw, bh, 40);
    g.stroke();
  }

  txt('PAKAD LIYA! 💀', W / 2, 920, 100);
  txt(`Ran ${Math.floor(S.dist)}m from Rizzu Ma'am`, W / 2, 1010, 64);
  txt(`🏅 ${titleFor(S.dist)}`, W / 2, 1110, 86, '#ffeb3b');
  txt(`Score ${score()}  ·  Aura ${S.orbs}`, W / 2, 1190, 52);
  txt('Can you beat me? 👉 ' + location.host, W / 2, 1290, 44);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

async function shareCard() {
  const blob = await buildCard();
  const file = new File([blob], 'aura-overdose.png', { type: 'image/png' });
  const text = shareText();
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'aura-overdose.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
  toast('Card downloaded + caption copied! 📋');
}

/* ------------------------------------------------------------------ */
/* Main loop                                                           */
/* ------------------------------------------------------------------ */
const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 1 / 20);

  if (S.state === 'playing') updatePlaying(dt);
  else if (S.state === 'caught') updateCaught(dt);
  else if (S.state === 'menu') scrollWorld(dt * 8); // idle scroll behind the menu

  if (S.state !== 'paused') animate(dt);
  updateHud(dt);
  renderer.render(scene, camera);

  if (S.wantSnap) {
    // grab the frame right after rendering (no preserveDrawingBuffer needed)
    S.wantSnap = false;
    S.thwacked = false;
    const snap = document.createElement('canvas');
    snap.width = renderer.domElement.width;
    snap.height = renderer.domElement.height;
    snap.getContext('2d').drawImage(renderer.domElement, 0, 0);
    S.snapshot = snap;
    showGameOver();
  }
}
loop();

// Expose for quick debugging in the console
window.__game = { S, P, buildCard };
