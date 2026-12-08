// All 3D models are built procedurally from simple shapes (low-poly cartoon style).
// Characters are ORIGINAL designs - archetypes, not likenesses of any real person.
import * as THREE from 'three';

const matCache = new Map();
export function mat(color) {
  if (!matCache.has(color)) {
    matCache.set(color, new THREE.MeshLambertMaterial({ color, flatShading: true }));
  }
  return matCache.get(color);
}

const geoCache = new Map();
function cached(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

export function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const g = cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
  const m = new THREE.Mesh(g, typeof color === 'number' ? mat(color) : color);
  m.position.set(x, y, z);
  return m;
}

function cyl(rt, rb, h, seg, color, x = 0, y = 0, z = 0) {
  const g = cached(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
  const m = new THREE.Mesh(g, mat(color));
  m.position.set(x, y, z);
  return m;
}

function sphere(r, color, x = 0, y = 0, z = 0, seg = 8) {
  const g = cached(`s${r},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)));
  const m = new THREE.Mesh(g, mat(color));
  m.position.set(x, y, z);
  return m;
}

// A limb that swings from its top (pivot at shoulder / hip).
function limb(w, h, d, color, px, py, pz) {
  const pivot = new THREE.Group();
  pivot.position.set(px, py, pz);
  pivot.add(box(w, h, d, color, 0, -h / 2, 0));
  return pivot;
}

function wheel(r, w, x, y, z) {
  const m = cyl(r, r, w, 10, 0x1a1a1a, x, y, z);
  m.rotation.z = Math.PI / 2;
  return m;
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function blobShadow(r = 0.6) {
  const tex = cached('shadowTex', () =>
    canvasTex(64, 64, (g) => {
      const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      grd.addColorStop(0, 'rgba(0,0,0,0.45)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
    })
  );
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(r * 2, r * 2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  return m;
}

/* ------------------------------------------------------------------ */
/* Player: Gen Z student caught aura farming                           */
/* ------------------------------------------------------------------ */
export function makeStudent() {
  const SKIN = 0xc68863, SHIRT = 0xf5f5f5, PANTS = 0x23305e, HAIR = 0x161616, BAG = 0xff4d2e;
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  const legL = limb(0.26, 0.95, 0.28, PANTS, -0.18, 0.95, 0);
  const legR = limb(0.26, 0.95, 0.28, PANTS, 0.18, 0.95, 0);
  legL.add(box(0.3, 0.16, 0.42, 0xffffff, 0, -0.95, -0.05));
  legR.add(box(0.3, 0.16, 0.42, 0xffffff, 0, -0.95, -0.05));

  const armL = limb(0.2, 0.72, 0.22, SHIRT, -0.47, 1.72, 0);
  const armR = limb(0.2, 0.72, 0.22, SHIRT, 0.47, 1.72, 0);
  armL.add(box(0.17, 0.17, 0.17, SKIN, 0, -0.8, 0));
  armR.add(box(0.17, 0.17, 0.17, SKIN, 0, -0.8, 0));

  body.add(
    legL, legR, armL, armR,
    box(0.72, 0.8, 0.42, SHIRT, 0, 1.35, 0), // torso
    box(0.1, 0.5, 0.03, 0xc0392b, 0, 1.4, -0.23), // tie
    box(0.52, 0.52, 0.5, SKIN, 0, 2.03, 0), // head
    box(0.56, 0.2, 0.56, HAIR, 0, 2.33, 0.02), // hair
    box(0.56, 0.42, 0.12, HAIR, 0, 2.14, 0.25), // hair back
    box(0.32, 0.16, 0.32, HAIR, 0, 2.48, -0.08), // quiff (aura)
    box(0.56, 0.12, 0.06, 0x111111, 0, 2.08, -0.27), // shades
    box(0.62, 0.72, 0.32, BAG, 0, 1.4, 0.37), // backpack
    box(0.42, 0.3, 0.06, 0xffc93c, 0, 1.22, 0.55) // pocket
  );
  g.add(blobShadow(0.6));
  g.userData = { body, legL, legR, armL, armR };
  return g;
}

/* ------------------------------------------------------------------ */
/* Chaser: "Rizzu Ma'am" - original strict-teacher archetype in saree  */
/* ------------------------------------------------------------------ */
export function makeMaam() {
  const SAREE = 0xc2185b, BORDER = 0xffc107, BLOUSE = 0x2e7d32, SKIN = 0xb8794f, HAIR = 0x111111;
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  // feet peeking out
  body.add(box(0.2, 0.12, 0.34, 0x6d4c41, -0.15, 0.06, -0.05), box(0.2, 0.12, 0.34, 0x6d4c41, 0.15, 0.06, -0.05));
  // saree skirt + gold border
  body.add(cyl(0.34, 0.62, 1.25, 8, SAREE, 0, 0.72, 0), cyl(0.63, 0.63, 0.14, 8, BORDER, 0, 0.16, 0));
  // waist + blouse
  body.add(cyl(0.36, 0.36, 0.2, 8, SKIN, 0, 1.42, 0), box(0.72, 0.5, 0.46, BLOUSE, 0, 1.75, 0));
  // pallu drape across chest and hanging down the back
  const drape = box(0.26, 1.0, 0.52, SAREE, 0.05, 1.68, 0);
  drape.rotation.z = -0.6;
  body.add(drape, box(0.5, 0.95, 0.06, SAREE, 0.16, 1.4, 0.27), box(0.5, 0.09, 0.07, BORDER, 0.16, 0.95, 0.27));
  // head, hair, bun with gajra, bindi, specs
  body.add(
    box(0.52, 0.56, 0.5, SKIN, 0, 2.3, 0),
    box(0.56, 0.18, 0.56, HAIR, 0, 2.6, 0.02),
    box(0.56, 0.5, 0.1, HAIR, 0, 2.36, 0.25),
    sphere(0.2, HAIR, 0, 2.36, 0.4),
    box(0.06, 0.06, 0.03, 0xe53935, 0, 2.47, -0.26),
    box(0.5, 0.1, 0.04, 0x3e2723, 0, 2.36, -0.27)
  );
  const gajra = new THREE.Mesh(
    cached('gajra', () => new THREE.TorusGeometry(0.2, 0.05, 5, 10)),
    mat(0xffffff)
  );
  gajra.position.set(0, 2.36, 0.42);
  body.add(gajra);

  const armL = limb(0.2, 0.75, 0.22, SKIN, -0.46, 1.95, 0);
  const armR = limb(0.2, 0.75, 0.22, SKIN, 0.46, 1.95, 0);
  // the legendary chappal
  const chappal = box(0.24, 0.06, 0.5, 0x8d4f2a, 0, -0.85, 0);
  chappal.add(box(0.26, 0.08, 0.06, 0xffc107, 0, 0.05, -0.05));
  armR.add(chappal);
  body.add(armL, armR);

  g.scale.setScalar(1.12);
  g.add(blobShadow(0.75));
  g.userData = { body, armL, armR };
  return g;
}

/* ------------------------------------------------------------------ */
/* Obstacles                                                           */
/* type: block = change lane, low = jump, high = slide                 */
/* ------------------------------------------------------------------ */
const hornOkTex = () =>
  cached('hornOk', () =>
    canvasTex(256, 128, (g, w, h) => {
      g.fillStyle = '#ffd600';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#c62828';
      g.font = 'bold 40px Impact, sans-serif';
      g.textAlign = 'center';
      g.fillText('HORN OK', w / 2, 52);
      g.fillText('PLEASE', w / 2, 100);
    })
  );

const stripeTex = () =>
  cached('stripe', () =>
    canvasTex(128, 32, (g) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#111' : '#ffcc00';
        g.beginPath();
        g.moveTo(i * 20 - 10, 32);
        g.lineTo(i * 20 + 10, 0);
        g.lineTo(i * 20 + 30, 0);
        g.lineTo(i * 20 + 10, 32);
        g.fill();
      }
    })
  );

function makeCow() {
  const W = 0xf3efe6, SPOT = 0x3b3b3b;
  const g = new THREE.Group();
  g.add(
    box(0.9, 0.8, 1.7, W, 0, 1.05, 0),
    box(0.42, 0.34, 0.45, W, 0, 1.55, -0.45), // hump
    box(0.92, 0.3, 0.5, SPOT, 0, 1.2, 0.3),
    box(0.5, 0.5, 0.6, W, 0, 1.35, -1.05), // head
    box(0.08, 0.25, 0.08, 0x9e9e9e, -0.18, 1.7, -1.05),
    box(0.08, 0.25, 0.08, 0x9e9e9e, 0.18, 1.7, -1.05),
    box(0.12, 0.6, 0.12, W, 0, 1.0, 0.9) // tail
  );
  for (const [x, z] of [[-0.3, -0.6], [0.3, -0.6], [-0.3, 0.6], [0.3, 0.6]]) g.add(box(0.18, 0.7, 0.18, W, x, 0.35, z));
  // marigold garland
  const garland = new THREE.Mesh(
    cached('garland', () => new THREE.TorusGeometry(0.33, 0.07, 5, 12)),
    mat(0xff9800)
  );
  garland.position.set(0, 1.2, -0.85);
  g.add(garland);
  g.userData = { type: 'block', depth: 2.4, height: 99 };
  return g;
}

function makeAuto() {
  const g = new THREE.Group();
  g.add(
    box(1.5, 0.5, 2.4, 0x1b5e20, 0, 0.6, 0),
    box(1.5, 0.85, 1.8, 0xffd600, 0, 1.3, 0.15),
    box(1.6, 0.1, 2.0, 0x111111, 0, 1.78, 0.1),
    wheel(0.32, 0.25, -0.62, 0.32, 0.75),
    wheel(0.32, 0.25, 0.62, 0.32, 0.75),
    wheel(0.32, 0.25, 0, 0.32, -1.0)
  );
  const back = new THREE.Mesh(
    cached('hornPlane', () => new THREE.PlaneGeometry(1.3, 0.6)),
    new THREE.MeshBasicMaterial({ map: hornOkTex() })
  );
  back.position.set(0, 1.3, 1.06);
  g.add(back);
  g.userData = { type: 'block', depth: 2.6, height: 99 };
  return g;
}

function makeBarricade() {
  const g = new THREE.Group();
  const stripeMat = cached('stripeMat', () => new THREE.MeshLambertMaterial({ map: stripeTex() }));
  g.add(box(1.9, 0.32, 0.18, stripeMat, 0, 0.72, 0), box(0.12, 0.9, 0.12, 0x555555, -0.8, 0.45, 0), box(0.12, 0.9, 0.12, 0x555555, 0.8, 0.45, 0));
  g.userData = { type: 'low', depth: 0.5, height: 0.95 };
  return g;
}

function makeCart() {
  const g = new THREE.Group();
  g.add(box(1.5, 0.3, 2.0, 0x8d6e63, 0, 0.85, 0), wheel(0.45, 0.12, -0.8, 0.45, 0), wheel(0.45, 0.12, 0.8, 0.45, 0));
  const veg = [0xe53935, 0x43a047, 0xfff8e1, 0xff9800, 0x7b1fa2];
  for (let i = 0; i < 14; i++) {
    g.add(sphere(0.17, veg[i % veg.length], (Math.random() - 0.5) * 1.1, 1.12, (Math.random() - 0.5) * 1.6, 6));
  }
  g.userData = { type: 'low', depth: 2.2, height: 1.3 };
  return g;
}

function makeClothesline() {
  const g = new THREE.Group();
  const cloth = [0xe91e63, 0x00bcd4, 0xffeb3b, 0x8bc34a, 0xff5722];
  g.add(box(0.1, 2.95, 0.1, 0x6d4c41, -1.05, 1.47, 0), box(0.1, 2.95, 0.1, 0x6d4c41, 1.05, 1.47, 0), box(2.1, 0.04, 0.04, 0xeeeeee, 0, 2.88, 0));
  const c1 = cloth[Math.floor(Math.random() * cloth.length)];
  const c2 = cloth[Math.floor(Math.random() * cloth.length)];
  g.add(box(0.98, 1.45, 0.04, c1, -0.5, 2.15, 0), box(0.98, 1.45, 0.04, c2, 0.5, 2.15, 0));
  g.add(box(0.98, 0.1, 0.05, 0xffc107, -0.5, 1.47, 0), box(0.98, 0.1, 0.05, 0xffc107, 0.5, 1.47, 0));
  g.userData = { type: 'high', depth: 0.4, bottom: 1.4 };
  return g;
}

export const OBSTACLE_MAKERS = {
  cow: makeCow,
  auto: makeAuto,
  barricade: makeBarricade,
  cart: makeCart,
  clothes: makeClothesline,
};

/* ------------------------------------------------------------------ */
/* Collectibles                                                        */
/* ------------------------------------------------------------------ */
export function makeOrb() {
  const geo = cached('orbGeo', () => new THREE.IcosahedronGeometry(0.3, 0));
  const m = new THREE.Mesh(geo, cached('orbMat', () => new THREE.MeshBasicMaterial({ color: 0xb388ff })));
  const core = new THREE.Mesh(
    cached('orbCore', () => new THREE.IcosahedronGeometry(0.17, 0)),
    cached('orbCoreMat', () => new THREE.MeshBasicMaterial({ color: 0xffffff }))
  );
  m.add(core);
  return m;
}

const POWER_STYLE = {
  shield: { emoji: '📜', color: '#29b6f6' },
  magnet: { emoji: '🧲', color: '#ef5350' },
  phone: { emoji: '📱', color: '#66bb6a' },
};

export function makePowerup(kind) {
  const s = POWER_STYLE[kind];
  const tex = cached(`pw_${kind}`, () =>
    canvasTex(128, 128, (g) => {
      g.fillStyle = s.color;
      g.beginPath();
      g.arc(64, 64, 60, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 8;
      g.strokeStyle = '#fff';
      g.stroke();
      g.font = '64px serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(s.emoji, 64, 70);
    })
  );
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
  sp.scale.set(1.1, 1.1, 1);
  return sp;
}

/* ------------------------------------------------------------------ */
/* Scenery                                                             */
/* ------------------------------------------------------------------ */
export function roadTexture() {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = '#55555c';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
      g.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    g.fillStyle = '#f2f2f2';
    for (const u of [0.347, 0.653]) g.fillRect(u * 256 - 3, 0, 6, 120);
    g.fillStyle = '#ffca28';
    g.fillRect(0, 0, 8, 256);
    g.fillRect(248, 0, 8, 256);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export function sidewalkTexture() {
  const t = canvasTex(128, 128, (g) => {
    g.fillStyle = '#d7b98e';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#b8966a';
    g.lineWidth = 4;
    for (let i = 0; i <= 128; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const windowTex = () =>
  cached('windowTex', () => {
    const t = canvasTex(128, 128, (g) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#3b4a6b';
      g.fillRect(30, 28, 68, 60);
      g.fillStyle = '#ffffff';
      g.fillRect(62, 28, 4, 60);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(22, 92, 84, 10); // balcony ledge
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });

const BUILDING_COLORS = [0xff8fab, 0x7bdff2, 0xffd166, 0xa0e7a0, 0xcdb4db, 0xf4a261, 0x90caf9, 0xffadad, 0xfff1a8];

export function makeBuilding() {
  const g = new THREE.Group();
  const tex = windowTex().clone();
  tex.needsUpdate = true;
  const m = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(cached('unitBox', () => new THREE.BoxGeometry(1, 1, 1)), m);
  const tank = cyl(0.6, 0.6, 1.0, 10, 0x222222);
  g.add(mesh, tank);
  g.userData.randomize = () => {
    const w = 4 + Math.random() * 3;
    const h = 5 + Math.random() * 10;
    const d = 5 + Math.random() * 5;
    mesh.scale.set(w, h, d);
    mesh.position.y = h / 2;
    m.color.setHex(BUILDING_COLORS[Math.floor(Math.random() * BUILDING_COLORS.length)]);
    tex.repeat.set(Math.max(1, Math.round(d / 2.5)), Math.max(1, Math.round(h / 3)));
    tank.visible = Math.random() < 0.6;
    tank.position.set((Math.random() - 0.5) * w * 0.4, h + 0.5, (Math.random() - 0.5) * d * 0.4);
    g.userData.w = w;
    g.userData.d = d;
  };
  return g;
}

export function makeBunting() {
  const g = new THREE.Group();
  g.add(box(15, 0.03, 0.03, 0xffffff, 0, 6.2, 0));
  const colors = [0xff5252, 0xffeb3b, 0x40c4ff, 0x69f0ae, 0xff80ab, 0xffab40];
  const tri = cached('flagGeo', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.22, 0);
    s.lineTo(0.22, 0);
    s.lineTo(0, -0.5);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  });
  for (let i = 0; i < 24; i++) {
    const f = new THREE.Mesh(
      tri,
      cached(`flag${i % 6}`, () => new THREE.MeshBasicMaterial({ color: colors[i % 6], side: THREE.DoubleSide }))
    );
    const x = -7 + i * 0.6;
    f.position.set(x, 6.2 - Math.abs(Math.sin((i / 23) * Math.PI)) * 0.6, 0);
    g.add(f);
  }
  return g;
}
