// Makes MemeLime's own sound effects (public/sounds/own/*.wav) from scratch, so they need nobody's
// permission: node scripts/make-sounds.mjs. Their entries are in src/data/soundEffects.js.
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 22050;
const OUT = 'public/sounds/own';
const TAU = Math.PI * 2;

// The same noise every time, so running this again changes no file.
let seed = 1;
const noise = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed / 2147483647) * 2 - 1;
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// Fades in over `a` seconds and out over the last `r`, so nothing clicks.
const env = (t, len, a = 0.01, r = 0.05) => (t < 0 || t > len ? 0 : clamp(t / a) * clamp((len - t) / r));
const saw = (p) => [1, 2, 3, 4, 5, 6, 7].reduce((s, n) => s + Math.sin(p * n) / n, 0) * 0.55;
const square = (p) => (Math.sin(p) >= 0 ? 0.6 : -0.6);

// A tone whose pitch moves: `freq(t)` in Hz, `wave(phase)`, `amp(t)`.
function tone(buf, at, len, freq, wave, amp) {
  let phase = 0;
  for (let i = 0; i < len * RATE; i++) {
    const t = i / RATE;
    phase += (TAU * freq(t)) / RATE;
    const j = Math.floor(at * RATE) + i;
    if (j < buf.length) buf[j] += wave(phase) * amp(t);
  }
}
const notes = (buf, list, wave, gain) => {
  for (const [at, len, hz] of list) tone(buf, at, len, () => hz, wave, (t) => gain * env(t, len, 0.008, Math.min(0.08, len / 2)));
};

// Noise through a moving one-pole filter pair (a rough band-pass), for swooshes and drums.
function hiss(buf, at, len, cutoff, amp) {
  let low = 0;
  let lower = 0;
  for (let i = 0; i < len * RATE; i++) {
    const t = i / RATE;
    const k = clamp((TAU * cutoff(t)) / RATE);
    low += k * (noise() - low);
    lower += k * 0.3 * (low - lower);
    const j = Math.floor(at * RATE) + i;
    if (j < buf.length) buf[j] += (low - lower) * amp(t);
  }
}

const SOUNDS = {
  'sad-trombone': [3.2, (b) => {
    const brass = (at, len, from, to, wobble) =>
      tone(b, at, len, (t) => from + (to - from) * clamp(t / len) + Math.sin(TAU * 5.5 * t) * wobble * clamp(t / 0.3), saw, (t) => 0.6 * env(t, len, 0.05, 0.12));
    brass(0, 0.5, 293, 288, 0);
    brass(0.55, 0.5, 277, 272, 0);
    brass(1.1, 0.5, 261, 256, 0);
    brass(1.65, 1.5, 247, 225, 7);
  }],
  'game-over': [2.2, (b) => {
    notes(b, [[0, 0.18, 523], [0.2, 0.18, 392], [0.4, 0.18, 330], [0.6, 0.16, 440], [0.78, 0.16, 494], [0.96, 0.16, 415]], square, 0.45);
    tone(b, 1.16, 1, (t) => 330 * 0.45 ** t, square, (t) => 0.45 * env(t, 1, 0.01, 0.5));
  }],
  'church-bell': [4.2, (b) => {
    for (const [ratio, gain, decay] of [[0.5, 0.5, 0.8], [1, 0.7, 1.1], [1.19, 0.4, 1.5], [1.5, 0.25, 1.9], [2, 0.4, 2.4], [2.67, 0.2, 3.5], [4.1, 0.15, 6]]) {
      tone(b, 0, 4.2, () => 196 * ratio, Math.sin, (t) => gain * Math.exp(-decay * t) * env(t, 4.2, 0.003, 0.4));
    }
  }],
  'error-beep': [0.7, (b) => notes(b, [[0, 0.22, 208], [0.28, 0.36, 139], [0, 0.22, 262], [0.28, 0.36, 175]], saw, 0.5)],
  ouch: [0.45, (b) => tone(b, 0, 0.42, (t) => 620 - 1000 * t, square, (t) => 0.6 * env(t, 0.42, 0.005, 0.25))],
  'drum-roll': [3, (b) => {
    for (let at = 0, n = 0; at < 2.3; at += 0.045, n++) {
      const loud = 0.5 + 0.9 * (at / 2.3) + (n % 2 ? 0 : 0.12);
      hiss(b, at, 0.09, () => 5200, (t) => loud * Math.exp(-40 * t));
      tone(b, at, 0.08, () => 185, Math.sin, (t) => 0.22 * loud * Math.exp(-35 * t));
    }
    hiss(b, 2.36, 0.64, () => 9000, (t) => 2 * Math.exp(-7 * t) * env(t, 0.64, 0.002, 0.2));
    tone(b, 2.36, 0.4, (t) => 120 - 100 * t, Math.sin, (t) => Math.exp(-9 * t));
  }],
  suspense: [3.2, (b) => {
    for (const hz of [110, 116.5, 220, 233]) tone(b, 0, 2.5, (t) => hz * (1 + 0.14 * t), saw, (t) => 0.2 * (t / 2.5) ** 1.5 * env(t, 2.5, 0.1, 0.02));
    tone(b, 2.5, 0.7, (t) => 70 - 40 * t, Math.sin, (t) => 1.2 * Math.exp(-4 * t) * env(t, 0.7, 0.003, 0.2));
    hiss(b, 2.5, 0.5, () => 1200, (t) => 1.6 * Math.exp(-9 * t));
  }],
  'victory-fanfare': [2.6, (b) => {
    const chord = (at, len, hz) => hz.forEach((f) => notes(b, [[at, len, f]], saw, 0.28));
    chord(0, 0.15, [392, 494, 587]);
    chord(0.18, 0.15, [392, 494, 587]);
    chord(0.36, 0.15, [392, 494, 587]);
    chord(0.54, 0.45, [523, 659, 784]);
    chord(1.02, 0.28, [466, 587, 698]);
    chord(1.32, 1.2, [587, 740, 880]);
  }],
  boing: [0.9, (b) => tone(b, 0, 0.9, (t) => 170 + 130 * t + 90 * Math.sin(TAU * 13 * t) * Math.exp(-3 * t), (p) => Math.sin(p) + 0.35 * Math.sin(2 * p), (t) => 0.8 * Math.exp(-3.4 * t) * env(t, 0.9, 0.004, 0.2))],
  whoosh: [0.8, (b) => hiss(b, 0, 0.8, (t) => 400 + 5000 * Math.sin(Math.PI * clamp(t / 0.8)) ** 2, (t) => 2.4 * Math.sin(Math.PI * clamp(t / 0.8)) ** 2)],
  pop: [0.16, (b) => tone(b, 0, 0.14, (t) => 380 + 5200 * t, Math.sin, (t) => 0.9 * Math.exp(-22 * t) * env(t, 0.14, 0.002, 0.03))],
};

mkdirSync(OUT, { recursive: true });
for (const [name, [sec, draw]] of Object.entries(SOUNDS)) {
  const buf = new Float64Array(Math.round(sec * RATE));
  draw(buf);
  const peak = buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const wav = Buffer.alloc(44 + buf.length * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + buf.length * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(buf.length * 2, 40);
  buf.forEach((v, i) => wav.writeInt16LE(Math.round((v / peak) * 0.85 * 32767), 44 + i * 2));
  writeFileSync(`${OUT}/${name}.wav`, wav);
  console.log(name, sec, 's', wav.length, 'bytes');
}
