// Tiny sound engine: synthesized SFX (no audio files needed) + text-to-speech shouts.
// For launch, swap TTS for a recorded voice actor (see README) - it's much funnier.

let ctx = null;
let muted = localStorage.getItem('ao_muted') === '1';
let hiVoice = null;
let enVoice = null;

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  localStorage.setItem('ao_muted', m ? '1' : '0');
  if (m && 'speechSynthesis' in window) speechSynthesis.cancel();
}

function pickVoices() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices();
  hiVoice = vs.find((v) => v.lang.toLowerCase().startsWith('hi')) || null;
  enVoice = vs.find((v) => /en[-_]in/i.test(v.lang)) || null;
}
if ('speechSynthesis' in window) {
  pickVoices();
  speechSynthesis.onvoiceschanged = pickVoices;
}

// Must be called from a user gesture (Play button) to unlock audio on mobile.
export function initAudio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  if ('speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  }
}

function tone(freq, dur, type = 'sine', vol = 0.15, slideTo = null, delay = 0) {
  if (muted || !ctx) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const gn = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gn.gain.setValueAtTime(vol, t0);
  gn.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(gn).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export const sfx = {
  orb: () => tone(900 + Math.random() * 200, 0.09, 'triangle', 0.07, 1500),
  jump: () => tone(280, 0.14, 'sine', 0.08, 620),
  slide: () => tone(500, 0.15, 'sawtooth', 0.03, 180),
  hit: () => {
    tone(140, 0.3, 'square', 0.18, 45);
    tone(90, 0.35, 'sawtooth', 0.1, 40);
  },
  power: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'triangle', 0.08, null, i * 0.07)),
  overdose: () => {
    for (let i = 0; i < 6; i++) tone(200 + i * 140, 0.12, 'square', 0.06, 80, i * 0.06);
  },
  caught: () => {
    tone(220, 0.15, 'square', 0.15, 110);
    tone(160, 0.5, 'sawtooth', 0.15, 50, 0.15);
  },
  thwack: () => tone(1200, 0.08, 'square', 0.2, 100),
};

/* ---------- Recorded voice clips (decoded into WebAudio for low latency on mobile) ---------- */
const clipBuffers = []; // { buf, text }
let clipSource = null;
let lastClip = -1;

export async function loadClips(list) {
  const base = import.meta.env.BASE_URL;
  await Promise.all(
    list.map(async (c) => {
      try {
        const res = await fetch(`${base}audio/${c.file}`);
        if (!res.ok) return;
        const data = await res.arrayBuffer();
        // decode with a temporary context; buffers are usable by the real one later
        const tmp = ctx || new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100);
        const buf = await tmp.decodeAudioData(data);
        clipBuffers.push({ buf, text: c.text });
      } catch {
        console.warn(`Voice clip missing or unreadable: ${c.file}`);
      }
    })
  );
  return clipBuffers.length;
}
export const hasClips = () => clipBuffers.length > 0;

// Plays a random clip (never the same one twice in a row). Returns its subtitle text.
export function playClip({ far = false } = {}) {
  if (!clipBuffers.length) return null;
  let i = Math.floor(Math.random() * clipBuffers.length);
  if (clipBuffers.length > 1 && i === lastClip) i = (i + 1) % clipBuffers.length;
  lastClip = i;
  const clip = clipBuffers[i];
  if (muted || !ctx) return clip.text;
  if (clipSource) try { clipSource.stop(); } catch { /* already stopped */ }
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = clip.buf;
  gain.gain.value = far ? 0.25 : 1;
  src.playbackRate.value = far ? 0.92 : 1;
  src.connect(gain).connect(ctx.destination);
  src.start();
  clipSource = src;
  return clip.text;
}

export function shout(line, { far = false } = {}) {
  if (muted || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(hiVoice ? line.hi : line.en);
  if (hiVoice) u.voice = hiVoice;
  else if (enVoice) u.voice = enVoice;
  u.lang = hiVoice ? hiVoice.lang : 'en-IN';
  u.rate = far ? 0.9 : 1.2;
  u.pitch = 1.4;
  u.volume = far ? 0.35 : 1;
  speechSynthesis.speak(u);
}
