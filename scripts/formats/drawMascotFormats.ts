// Draws MemeLime's own versions of famous meme formats (the joke's layout, which anyone may use) with
// the app's mascot cast (mascot.ts), into public/images/formats/. Captions for each are in
// src/data/memeFormats.ts, placed on these layouts: change one, change the other.
//
//   node scripts/formats/drawMascotFormats.ts
import { writeFileSync } from 'node:fs';
import { character, extras, INK, svg, type Character } from './mascot.ts';

const OUT = new URL('../../public/images/formats/', import.meta.url);
const S = 1080;
const T = 1350;
const n = (v: number) => (Math.round(v * 10) / 10).toString();

const rect = (x: number, y: number, w: number, h: number, fill: string, extra = '') =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${extra}/>`;
const line = (x1: number, y1: number, x2: number, y2: number, width = 6, color = INK) =>
  `<path d="M${n(x1)} ${n(y1)} L${n(x2)} ${n(y2)}" stroke="${color}" stroke-width="${width}"/>`;
const label = (x: number, y: number, text: string, size: number, color = INK, extra = '') =>
  `<text x="${n(x)}" y="${n(y)}" font-family="Montserrat, Arial Black, Arial, sans-serif" font-weight="900" font-size="${size}" fill="${color}" text-anchor="middle"${extra}>${text}</text>`;
const vgrad = (id: string, top: string, bottom: string) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;
const clip = (id: string, x: number, y: number, w: number, h: number, body: string) =>
  `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})">${body}</g>`;
const c = (o: Character) => character(o);

const drawings: Record<string, [number, number, string, string]> = {};
const draw = (id: string, size: [number, number], title: string, body: string) => {
  drawings[id] = [size[0], size[1], title, body];
};

// ——— Two-panel and choice formats ———

// Nah / Yeah: turning away from one thing (top), pointing happily at the other (bottom); the text goes
// in the white right-hand panels.
draw('nah-yeah', [S, S], 'Nah / Yeah: turning down one thing, pointing at the better one',
  rect(0, 0, S, S, '#ffffff') +
  rect(0, 0, 540, 540, '#ffe08a') + rect(0, 540, 540, 540, '#ffd06a') +
  clip('nyTop', 0, 0, 540, 540, extras.rays(270, 300, 520, 16, '#ffffff', 0.25) +
    c({ fruit: 'lime', x: 250, y: 320, r: 175, turn: -0.75, eyes: 'squeeze', brows: 'angry', mouth: 'wavy', shadow: false,
      right: { from: [0.7, 0.55], hand: [0.98, -0.12], palm: true, front: true, bend: 0.35, thick: 1.1 }, left: { hand: [-0.9, 1.0] } })) +
  clip('nyBot', 0, 540, 540, 540, extras.rays(270, 840, 520, 16, '#ffffff', 0.25) +
    c({ fruit: 'lime', x: 250, y: 860, r: 175, turn: 0.55, eyes: 'happy', brows: 'up', mouth: 'smirk', blush: true, shadow: false,
      right: { hand: [1.35, -0.25], point: -10, bend: 0.3, thick: 1.1 }, left: { hand: [-0.9, 1.0] } })) +
  line(540, 0, 540, S, 6) + line(0, 540, S, 540, 6));

// Looking Back: walking with someone (right), turning to stare at someone else going by (left).
draw('looking-back', [S, S], 'Looking Back: someone walking by, someone turning to look, their partner fuming',
  `<defs>${vgrad('lbSky', '#a9dcff', '#eaf7ff')}</defs>` +
  rect(0, 0, S, 760, 'url(#lbSky)') +
  `<rect x="40" y="420" width="180" height="340" rx="10" fill="#c9d6ea"/><rect x="250" y="360" width="150" height="400" rx="10" fill="#d7c9ea"/><rect x="700" y="400" width="170" height="360" rx="10" fill="#c9e3d6"/><rect x="890" y="330" width="160" height="430" rx="10" fill="#ead2c9"/>` +
  [60, 100, 140, 180].map((y) => `<rect x="70" y="${y + 380}" width="40" height="26" fill="#ffffff" opacity="0.6"/><rect x="140" y="${y + 380}" width="40" height="26" fill="#ffffff" opacity="0.6"/>`).join('') +
  `<circle cx="560" cy="540" r="95" fill="#5fbf5a"/><circle cx="620" cy="500" r="80" fill="#6ccc66"/><rect x="580" y="560" width="26" height="200" fill="#8a5a33"/>` +
  rect(0, 760, S, 320, '#d8d2c8') + rect(0, 760, S, 16, '#bdb5a8') +
  [0, 1, 2, 3, 4, 5].map((i) => line(i * 200 + 60, 900, i * 200 + 180, 900, 8, '#ffffff')).join('') +
  c({ fruit: 'orange', x: 200, y: 600, r: 130, legs: true, turn: -0.35, eyes: 'happy', mouth: 'smile', blush: true,
    left: { hand: [-1.05, 0.75] }, right: { hand: [0.95, 0.85] } }) +
  c({ fruit: 'lime', x: 540, y: 590, r: 145, legs: true, turn: -0.7, eyes: 'wide', look: [-1, -0.1], brows: 'up', mouth: 'whistle',
    left: { hand: [-1.1, 0.5] }, right: { hand: [1.0, 0.9] } }) +
  c({ fruit: 'lemon', x: 870, y: 600, r: 140, legs: true, turn: -0.55, eyes: 'glare', look: [-1, 0], brows: 'angry', mouth: 'frown', vein: true,
    left: { hand: [-1.0, 0.45], bend: -0.5 }, right: { hand: [1.0, 0.45], bend: -0.5 } }));

// The brain, as a pink cloud of bumps, glowing at higher levels.
const brain = (x: number, y: number, s: number, glow: number) => {
  let b = '';
  if (glow > 0) b += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(s * (1.4 + glow * 0.5))}" fill="url(#glow)" opacity="${0.35 + glow * 0.2}"/>`;
  const bumps: [number, number, number][] = [[-0.55, 0.1, 0.45], [-0.25, -0.25, 0.5], [0.2, -0.3, 0.5], [0.55, 0.05, 0.45], [0.25, 0.3, 0.45], [-0.25, 0.3, 0.45]];
  const fill = glow >= 2 ? '#ffd6f0' : glow === 1 ? '#ffb3d1' : '#e4b8c8';
  b += bumps.map(([dx, dy, r]) => `<circle cx="${n(x + dx * s)}" cy="${n(y + dy * s)}" r="${n(r * s)}" fill="${fill}" stroke="${INK}" stroke-width="${n(s * 0.06)}"/>`).join('');
  b += bumps.map(([dx, dy, r]) => `<circle cx="${n(x + dx * s)}" cy="${n(y + dy * s)}" r="${n(r * s - s * 0.03)}" fill="${fill}"/>`).join('');
  b += `<path d="M${n(x - 0.5 * s)} ${n(y)} q${n(0.2 * s)} ${n(-0.25 * s)} ${n(0.4 * s)} 0 t${n(0.4 * s)} 0 M${n(x - 0.1 * s)} ${n(y - 0.35 * s)} q${n(0.1 * s)} ${n(0.2 * s)} 0 ${n(0.4 * s)} M${n(x + 0.35 * s)} ${n(y + 0.1 * s)} q${n(0.15 * s)} ${n(0.15 * s)} ${n(0.05 * s)} ${n(0.35 * s)}" fill="none" stroke="#c76a92" stroke-width="${n(s * 0.05)}" stroke-linecap="round"/>`;
  return b;
};

// Galaxy Brain: four rows, each idea "smarter" than the last, the brain bigger and brighter each time.
{
  const rows = 4;
  const h = T / rows;
  const bgs = ['#e6e6ee', '#ffe1ee', '#d6ebff', 'url(#space)'];
  let body = `<defs>${vgrad('space', '#1b0b4a', '#5a3fc0')}<radialGradient id="glow"><stop offset="0" stop-color="#ffffff"/><stop offset="0.4" stop-color="#a9e5ff"/><stop offset="1" stop-color="#a9e5ff" stop-opacity="0"/></radialGradient></defs>`;
  body += rect(0, 0, S, T, '#ffffff');
  for (let i = 0; i < rows; i++) {
    const y0 = i * h;
    const cy = y0 + h * 0.62;
    let scene = rect(540, y0, 540, h, bgs[i]);
    if (i === 3) {
      for (let k = 0; k < 40; k++) scene += `<circle cx="${n(560 + ((k * 137) % 500))}" cy="${n(y0 + ((k * 89) % h))}" r="${n(1.5 + (k % 3))}" fill="#ffffff" opacity="${0.5 + (k % 4) * 0.12}"/>`;
    }
    if (i >= 2) scene += extras.rays(810, cy - 110, 420, 18, i === 3 ? '#9fe0ff' : '#ffffff', i === 3 ? 0.25 : 0.45);
    const faces: Partial<Character>[] = [
      { eyes: 'dot', mouth: 'flat' },
      { eyes: 'open', mouth: 'smile' },
      { eyes: 'sparkle', brows: 'up', mouth: 'grin' },
      { eyes: 'closed', brows: 'up', mouth: 'smile' },
    ];
    scene += c({ fruit: 'lime', x: 810, y: cy + 10, r: 95, shadow: false, ...faces[i] } as Character);
    scene += brain(810, cy - 120, 38 + i * 16, i - 1);
    if (i === 3) scene += extras.spark(690, y0 + 80, 40, '#ffffff') + extras.spark(950, y0 + 120, 30, '#ffe680') + extras.spark(1010, y0 + 260, 24, '#ffffff');
    body += clip(`gb${i}`, 540, y0, 540, h, scene);
  }
  for (let i = 1; i < rows; i++) body += line(0, i * h, S, i * h, 6);
  body += line(540, 0, 540, T, 6);
  draw('galaxy-brain', [S, T], 'Galaxy Brain: four ideas, each more "enlightened" than the last', body);
}

// Exit Ramp: a highway sign with the road ahead and the exit, and a car swerving for the exit.
draw('exit-ramp', [S, S], 'Exit Ramp: carrying on, or swerving for the exit at the last second',
  `<defs>${vgrad('erSky', '#7cc6ff', '#d8f0ff')}</defs>` +
  rect(0, 0, S, 470, 'url(#erSky)') + rect(0, 470, S, 610, '#7ccf5e') +
  `<path d="M120 1080 L470 470 L560 470 L700 1080 Z" fill="#5d6470"/>` +
  `<path d="M640 1080 Q700 760 600 600 L540 470 L580 470 Q760 640 1080 700 L1080 1000 Q860 900 820 1080 Z" fill="#5d6470"/>` +
  `<path d="M400 1080 L512 470" stroke="#ffffff" stroke-width="10" stroke-dasharray="50 40"/>` +
  `<path d="M120 1080 L470 470 M700 1080 L560 470" stroke="#e9e3d0" stroke-width="10"/>` +
  `<path d="M560 950 Q540 820 590 760" stroke="#2f3440" stroke-width="16" fill="none" opacity="0.5"/><path d="M610 960 Q600 830 640 770" stroke="#2f3440" stroke-width="16" fill="none" opacity="0.5"/>` +
  rect(230, 300, 22, 190, '#8a94a3') + rect(830, 300, 22, 190, '#8a94a3') +
  `<rect x="60" y="40" width="960" height="290" rx="22" fill="#1f8a4c" stroke="#ffffff" stroke-width="10"/>` +
  `<path d="M540 60 L540 310" stroke="#ffffff" stroke-width="6"/>` +
  `<path d="M300 300 L300 240 M276 262 L300 238 L324 262" stroke="#ffffff" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M760 300 L760 270 Q760 250 790 240 L820 230 M796 214 L824 228 L808 254" stroke="#ffffff" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<rect x="860" y="240" width="130" height="56" rx="8" fill="#ffd84a"/>` + label(925, 281, 'EXIT', 36, '#1d1b22') +
  // The car, swerving right.
  `<g transform="rotate(-24 690 790)">` +
  `<rect x="560" y="700" width="260" height="170" rx="40" fill="#ff9b2f" stroke="${INK}" stroke-width="8"/>` +
  `<rect x="600" y="660" width="180" height="90" rx="30" fill="#ffb862" stroke="${INK}" stroke-width="8"/>` +
  `<rect x="620" y="676" width="140" height="62" rx="18" fill="#bfe8ff" stroke="${INK}" stroke-width="6"/>` +
  `<circle cx="615" cy="880" r="38" fill="${INK}"/><circle cx="765" cy="880" r="38" fill="${INK}"/><circle cx="615" cy="880" r="14" fill="#c9ced6"/><circle cx="765" cy="880" r="14" fill="#c9ced6"/>` +
  `<circle cx="580" cy="760" r="14" fill="#fff6b0" stroke="${INK}" stroke-width="5"/>` +
  `</g>` +
  c({ fruit: 'lime', x: 680, y: 712, r: 42, shadow: false, eyes: 'wide', brows: 'up', mouth: 'grin', look: [1, 0], tilt: -24 }));

// We Agree: two arms from either side meeting in a firm grip in the middle, each in its own sleeve.
{
  // A point along a quadratic curve.
  const at = (p0: number[], p1: number[], p2: number[], t: number) => [0, 1].map((k) => (1 - t) ** 2 * p0[k] + 2 * (1 - t) * t * p1[k] + t * t * p2[k]);
  const arm = (left: boolean, color: string, dark: string, sleeve: string) => {
    const p0 = [left ? -60 : 1140, 1160];
    const p1 = [left ? 250 : 830, 760];
    const p2 = [left ? 470 : 610, 500];
    const d = `M${p0[0]} ${p0[1]} Q${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]}`;
    // The sleeve covers the arm up to about a third of the way.
    const cuff = at(p0, p1, p2, 0.38);
    const mid = at(p0, p1, p2, 0.19);
    const sd = `M${p0[0]} ${p0[1]} Q${n(mid[0])} ${n(mid[1])} ${n(cuff[0])} ${n(cuff[1])}`;
    const muscle = at(p0, p1, p2, 0.62);
    return `<path d="${d}" stroke="${INK}" stroke-width="176" fill="none" stroke-linecap="round"/>` +
      `<path d="${d}" stroke="${color}" stroke-width="160" fill="none" stroke-linecap="round"/>` +
      `<ellipse cx="${n(muscle[0])}" cy="${n(muscle[1])}" rx="46" ry="16" fill="${dark}" opacity="0.45" transform="rotate(${left ? -45 : 45} ${n(muscle[0])} ${n(muscle[1])})"/>` +
      `<path d="${sd}" stroke="${INK}" stroke-width="226" fill="none"/>` +
      `<path d="${sd}" stroke="${sleeve}" stroke-width="210" fill="none"/>` +
      `<circle cx="${n(cuff[0])}" cy="${n(cuff[1])}" r="8" fill="#ffffff" stroke="${INK}" stroke-width="4"/>`;
  };
  const fist = (x: number, y: number, color: string, flip: number) =>
    `<rect x="${x - 120}" y="${y - 95}" width="240" height="190" rx="80" fill="${color}" stroke="${INK}" stroke-width="10"/>` +
    [-55, 0, 55].map((k) => `<path d="M${x + k} ${y - 95} Q${x + k + 14 * flip} ${y - 60} ${x + k} ${y - 25}" stroke="${INK}" stroke-width="8" fill="none" stroke-linecap="round"/>`).join('');
  draw('we-agree', [S, S], 'We Agree: two sides that never agree, gripping hands over the one thing they do',
    rect(0, 0, S, S, '#ffb347') + extras.rays(540, 480, 900, 22, '#ffe08a', 0.55) +
    arm(true, '#8fd43c', '#4e9b1e', '#2f6fd6') + arm(false, '#ff9b2f', '#dc6416', '#d63a5a') +
    extras.burst(540, 480, 200, 255, 14, '#ffffff', 10) +
    // The grip: the orange fist over the lime one, the lime thumb wrapped over the top.
    fist(470, 500, '#8fd43c', 1) + fist(610, 470, '#ff9b2f', -1) +
    `<path d="M420 420 Q470 360 560 392" stroke="${INK}" stroke-width="42" fill="none" stroke-linecap="round"/><path d="M420 420 Q470 360 560 392" stroke="#8fd43c" stroke-width="28" fill="none" stroke-linecap="round"/>`);
}

// Is This A…?: someone pointing, delighted, at a butterfly, getting it wrong.
draw('is-this-a', [S, S], 'Is This A…?: mistaking one thing for another',
  `<defs>${vgrad('itSky', '#ffe3c4', '#ffc9d6')}</defs>` +
  rect(0, 0, S, S, 'url(#itSky)') +
  `<rect x="620" y="80" width="380" height="380" rx="20" fill="#bfe7ff" stroke="#ffffff" stroke-width="18"/><path d="M810 80 L810 460 M620 270 L1000 270" stroke="#ffffff" stroke-width="12"/>` +
  rect(0, 880, S, 200, '#b48b63') +
  c({ fruit: 'lime', x: 330, y: 610, r: 220, turn: 0.55, eyes: 'open', look: [1, -0.8], brows: 'up', mouth: 'o', glasses: true,
    right: { hand: [1.3, -0.65], palm: true, bend: 0.4 }, left: { hand: [-0.95, 0.95] } }) +
  // The butterfly.
  `<g transform="rotate(12 820 300)">` +
  `<ellipse cx="770" cy="270" rx="70" ry="88" fill="#ff7ab8" stroke="${INK}" stroke-width="7" transform="rotate(-25 770 270)"/>` +
  `<ellipse cx="870" cy="270" rx="70" ry="88" fill="#ff7ab8" stroke="${INK}" stroke-width="7" transform="rotate(25 870 270)"/>` +
  `<ellipse cx="785" cy="365" rx="45" ry="55" fill="#ffd84a" stroke="${INK}" stroke-width="7" transform="rotate(20 785 365)"/>` +
  `<ellipse cx="855" cy="365" rx="45" ry="55" fill="#ffd84a" stroke="${INK}" stroke-width="7" transform="rotate(-20 855 365)"/>` +
  `<circle cx="760" cy="260" r="18" fill="#ffffff" opacity="0.7"/><circle cx="880" cy="260" r="18" fill="#ffffff" opacity="0.7"/>` +
  `<ellipse cx="820" cy="310" rx="16" ry="80" fill="${INK}"/>` +
  `<path d="M812 236 Q790 190 770 185 M828 236 Q850 190 870 185" stroke="${INK}" stroke-width="6" fill="none" stroke-linecap="round"/>` +
  `</g>` +
  extras.spark(700, 180, 34, '#ffffff') + extras.spark(960, 430, 26, '#ffffff') +
  rect(0, 930, S, 150, INK));

// Trade Offer: a deal held out with both hands; "i receive" and "you receive" are drawn in.
draw('trade-offer', [S, S], 'Trade Offer: a lopsided deal, offered with confidence',
  `<defs>${vgrad('toBg', '#fff3dc', '#ffd9a8')}</defs>` +
  rect(0, 0, S, S, 'url(#toBg)') + extras.rays(540, 820, 900, 20, '#ffffff', 0.35) +
  label(540, 128, 'TRADE OFFER', 104, INK, ' letter-spacing="2"') +
  `<rect x="40" y="200" width="470" height="300" rx="28" fill="#ffffff" stroke="${INK}" stroke-width="7"/>` +
  `<rect x="570" y="200" width="470" height="300" rx="28" fill="#ffffff" stroke="${INK}" stroke-width="7"/>` +
  label(275, 258, 'i receive:', 44, '#4e9b1e') + label(805, 258, 'you receive:', 44, '#dc6416') +
  c({ fruit: 'lime', x: 540, y: 800, r: 190, eyes: 'half', look: [0, 0.2], brows: 'up', mouth: 'smirk', bowtie: true,
    left: { hand: [-1.5, -0.3], palm: true, bend: -0.2 }, right: { hand: [1.5, -0.3], palm: true, bend: -0.2 } }));

// ——— Reaction faces (top and bottom text) ———

const reaction = (id: string, title: string, background: string, who: Character, around = '', front = '') =>
  draw(id, [S, S], title, background + around + c(who) + front);

reaction('smiling-through-it', 'Smiling Through It: a big smile, and a lot going on behind it',
  rect(0, 0, S, S, '#cfe3f5') + `<rect x="80" y="120" width="300" height="220" rx="12" fill="#ffffff" opacity="0.7"/><path d="M110 290 L170 220 L230 260 L300 170 L350 200" stroke="#ff6b6b" stroke-width="10" fill="none" stroke-linecap="round"/>` + rect(0, 900, S, 180, '#b08a64'),
  { fruit: 'lime', x: 540, y: 580, r: 280, eyes: 'sad', brows: 'sad', mouth: 'strained', sweat: true,
    left: { hand: [-1.0, 0.85] }, right: { hand: [0.62, 0.62], front: true, bend: -0.3 } },
  '',
  // A mug in the hand.
  `<rect x="660" y="690" width="120" height="140" rx="16" fill="#ffffff" stroke="${INK}" stroke-width="8"/><path d="M780 720 Q840 730 830 770 Q822 805 780 800" stroke="${INK}" stroke-width="8" fill="none"/>` +
  label(720, 775, 'OK', 40, '#4e9b1e') + `<path d="M690 670 q10 -30 0 -50 M730 670 q10 -30 0 -50" stroke="#9aa6b2" stroke-width="7" fill="none" stroke-linecap="round"/>`);

reaction('side-eye', 'Side-Eye: not saying anything, but definitely noticing',
  rect(0, 0, S, S, '#ffd6e0') + extras.rays(540, 560, 900, 18, '#ffffff', 0.3),
  { fruit: 'lemon', x: 540, y: 580, r: 285, turn: -0.25, eyes: 'half', look: [1, 0], brows: 'one', mouth: 'flat',
    left: { from: [-0.62, 0.68], hand: [-0.1, 0.8], front: true, bend: 0.1 }, right: { from: [0.62, 0.68], hand: [0.12, 0.78], front: true, bend: 0.1 } });

reaction('facepalm', 'Facepalm: a hand over the face at something unbelievably silly',
  rect(0, 0, S, S, '#dccfff') + extras.rays(540, 560, 900, 18, '#ffffff', 0.3),
  { fruit: 'orange', x: 540, y: 580, r: 285, turn: 0.1, eyes: 'closed', brows: 'sad', mouth: 'frown',
    left: { hand: [-1.0, 0.85] }, right: { from: [0.62, 0.72], hand: [0.36, -0.06], front: true, palm: true, bend: 0.15, thick: 1.1 } });

reaction('shocked', 'Shocked: hands on cheeks, mouth wide open',
  rect(0, 0, S, S, '#fff0a0') + extras.rays(540, 560, 900, 22, '#ffd23f', 0.5),
  { fruit: 'grape', x: 540, y: 580, r: 270, eyes: 'wide', brows: 'up', mouth: 'scream',
    left: { hand: [-0.72, 0.38], front: true, bend: 0.3 }, right: { hand: [0.72, 0.38], front: true, bend: 0.3 } },
  extras.burst(540, 560, 330, 400, 16, INK, 12));

reaction('thinking', 'Thinking Hard: chin in hand, working something out',
  rect(0, 0, S, S, '#d4f5e2'),
  { fruit: 'lime', x: 520, y: 600, r: 270, turn: -0.2, eyes: 'open', look: [-0.6, -0.9], brows: 'one', mouth: 'hmm',
    left: { hand: [-1.0, 0.85] }, right: { from: [0.66, 0.68], hand: [0.2, 0.68], front: true, bend: 0.35, thick: 1.1 } },
  '',
  `<circle cx="830" cy="300" r="22" fill="#ffffff" stroke="${INK}" stroke-width="6"/><circle cx="880" cy="240" r="32" fill="#ffffff" stroke="${INK}" stroke-width="6"/>` +
  extras.question(930, 220, 120, INK, 12));

reaction('disappointed', 'Disappointed: arms crossed, not even surprised',
  rect(0, 0, S, S, '#dfe4ea'),
  { fruit: 'orange', x: 540, y: 590, r: 280, eyes: 'half', look: [0, 0.4], brows: 'flat', mouth: 'flat',
    left: { hand: [0.35, 0.62], front: true, bend: -0.25 }, right: { hand: [-0.35, 0.68], front: true, bend: -0.25 } });

// ——— Desi favourites (top and bottom text) ———

reaction('gussa-stare', 'Gussa Stare: a long, angry stare',
  `<defs><radialGradient id="gs" cx="0.5" cy="0.5" r="0.7"><stop offset="0" stop-color="#ff7a5a"/><stop offset="1" stop-color="#8a1020"/></radialGradient></defs>` + rect(0, 0, S, S, 'url(#gs)'),
  { fruit: 'orange', x: 540, y: 580, r: 290, eyes: 'glare', brows: 'angry', mouth: 'tight', vein: true,
    left: { hand: [-1.05, 0.8] }, right: { hand: [1.05, 0.8] } },
  `<path d="M230 300 q-30 -40 0 -70 q30 -30 0 -60 M850 300 q30 -40 0 -70 q-30 -30 0 -60" stroke="#ffffff" stroke-width="16" fill="none" stroke-linecap="round" opacity="0.7"/>`);

reaction('rona-aa-gaya', 'Rona Aa Gaya: crying a river',
  rect(0, 0, S, S, '#a8d8ff') + Array.from({ length: 30 }, (_, k) => `<path d="M${(k * 173) % 1080} ${(k * 97) % 1080} l-12 40" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.6"/>`).join(''),
  { fruit: 'lemon', x: 540, y: 580, r: 280, eyes: 'teary', brows: 'sad', mouth: 'cry', tears: true,
    left: { hand: [-1.0, 0.85] }, right: { hand: [1.0, 0.85] } },
  `<ellipse cx="540" cy="900" rx="330" ry="40" fill="#7cc8ff" opacity="0.8"/>`);

reaction('ye-kya', 'Ye Kya Kar Raha Hai?: watching someone do something baffling',
  rect(0, 0, S, S, '#ffe2c2') + extras.rays(540, 560, 900, 18, '#ffffff', 0.35),
  { fruit: 'lime', x: 560, y: 590, r: 270, turn: 0.3, eyes: 'half', look: [0.7, 0], brows: 'one', mouth: 'hmm',
    left: { hand: [-1.35, 0.05], palm: true, bend: -0.3 }, right: { hand: [1.0, 0.85] } },
  '',
  extras.question(150, 320, 140, '#dc6416', -14) + extras.question(950, 300, 110, '#dc6416', 14));

reaction('kya', 'Kya?!: can\'t believe what just happened',
  rect(0, 0, S, S, '#b8f0e8') + extras.rays(540, 560, 900, 22, '#ffffff', 0.4),
  { fruit: 'grape', x: 540, y: 600, r: 265, eyes: 'wide', brows: 'up', mouth: 'o',
    left: { hand: [-0.78, -0.9], bend: 0.5 }, right: { hand: [0.78, -0.9], bend: 0.5 } },
  extras.burst(540, 560, 320, 390, 14, INK, 12));

reaction('sharmaana', 'Sharmaana: a shy, blushing smile',
  rect(0, 0, S, S, '#ffe0ec') + extras.heart(170, 260, 90) + extras.heart(900, 220, 70) + extras.heart(950, 520, 50, '#ff8fb1') + extras.heart(120, 560, 56, '#ff8fb1'),
  { fruit: 'lemon', x: 540, y: 590, r: 275, tilt: -8, eyes: 'happy', mouth: 'shy', blush: true,
    left: { from: [-0.62, 0.68], hand: [-0.09, 0.8], front: true, bend: 0.1 }, right: { from: [0.62, 0.68], hand: [0.09, 0.8], front: true, bend: 0.1 } });

// ——— Comparison formats ———

// Strong vs Weak: the mighty past on the left, the feeble present on the right.
draw('strong-weak', [S, S], 'Strong vs Weak: the mighty one and the feeble one',
  rect(0, 0, 540, S, '#ffe6a6') + clip('swL', 0, 0, 540, S, extras.rays(270, 600, 700, 18, '#ffffff', 0.45)) +
  rect(540, 0, 540, S, '#d9dde6') +
  c({ fruit: 'lime', x: 270, y: 600, r: 175, legs: true, shades: true, brows: 'angry', mouth: 'smirk',
    left: { hand: [-1.0, -0.95], flex: true, bend: 0.7, thick: 1.7 }, right: { hand: [1.0, -0.95], flex: true, bend: 0.7, thick: 1.7 } }) +
  c({ fruit: 'lime', x: 810, y: 690, r: 115, legs: true, eyes: 'teary', brows: 'sad', mouth: 'wavy', sweat: true,
    left: { hand: [-1.0, 0.95], thick: 0.6 }, right: { hand: [1.0, 0.95], thick: 0.6 } }) +
  line(540, 0, 540, S, 6));

// Bell Curve: the same answer at both ends, a lot of effort in the middle.
{
  const curve = 'M40 900 C260 900 330 300 540 300 C750 300 820 900 1040 900';
  draw('bell-curve', [S, S], 'Bell Curve: the simple answer at both ends, overthinking in the middle',
    rect(0, 0, S, S, '#ffffff') +
    `<path d="${curve} Z" fill="#dbeeff"/><path d="${curve}" fill="none" stroke="#3b82f6" stroke-width="8"/>` +
    [300, 420, 660, 780].map((x) => line(x, 900, x, 450 + Math.abs(540 - x) * 0.9, 3, '#93c5fd')).join('') +
    line(40, 900, 1040, 900, 6) +
    ['2%', '14%', '34%', '34%', '14%', '2%'].map((t, i) => label(180 + i * 144, 950, t, 30, '#64748b')).join('') +
    c({ fruit: 'lime', x: 170, y: 760, r: 90, eyes: 'dot', mouth: 'derp', look: [0.3, -0.2] }) +
    c({ fruit: 'orange', x: 540, y: 690, r: 110, eyes: 'teary', brows: 'sad', mouth: 'cry', glasses: true, tears: true, sweat: true }) +
    c({ fruit: 'lemon', x: 910, y: 760, r: 85, eyes: 'closed', mouth: 'smile', hood: true }));
}

// Panic / Calm / Panic: three rows, the face changing with each turn of events.
{
  const h = T / 3;
  let body = rect(0, 0, S, T, '#ffffff');
  const rows: [string, string, Partial<Character>][] = [
    ['#ffd2d2', 'PANIC', { eyes: 'wide', brows: 'up', mouth: 'scream', sweat: true, left: { hand: [-0.72, 0.38], front: true, bend: 0.3 }, right: { hand: [0.72, 0.38], front: true, bend: 0.3 } }],
    ['#d6f5d6', 'CALM', { eyes: 'closed', brows: 'none', mouth: 'smile', left: { hand: [-1.0, 0.85] }, right: { hand: [1.0, 0.85] } }],
    ['#ffd2d2', 'PANIC', { eyes: 'wide', brows: 'up', mouth: 'scream', sweat: true, vein: true, left: { hand: [-0.78, -0.9], bend: 0.5 }, right: { hand: [0.78, -0.9], bend: 0.5 } }],
  ];
  rows.forEach(([bg, word, face], i) => {
    const y0 = i * h;
    body += clip(`pc${i}`, 540, y0, 540, h,
      rect(540, y0, 540, h, bg) + c({ fruit: 'orange', x: 810, y: y0 + 205, r: 135, shadow: false, ...face } as Character) +
      label(810, y0 + 425, word, 46, INK, ' letter-spacing="6"'));
  });
  body += line(0, h, S, h, 6) + line(0, 2 * h, S, 2 * h, 6) + line(540, 0, 540, T, 6);
  draw('panic-calm', [S, T], 'Panic / Calm / Panic: bad news, good news, worse news', body);
}

// The Plan: presenting a four-step plan on a flip chart; on the last board the presenter sees the flaw.
{
  let body = rect(0, 0, S, S, '#e8eef7');
  for (let i = 0; i < 4; i++) {
    const x0 = (i % 2) * 540;
    const y0 = Math.floor(i / 2) * 540;
    let scene = rect(x0, y0, 540, 540, i % 3 === 0 ? '#e8eef7' : '#eef3e6');
    // Easel and board.
    scene += line(x0 + 280, y0 + 420, x0 + 250, y0 + 530, 10, '#8a5a33') + line(x0 + 440, y0 + 420, x0 + 470, y0 + 530, 10, '#8a5a33');
    scene += `<rect x="${x0 + 200}" y="${y0 + 50}" width="315" height="370" rx="10" fill="#ffffff" stroke="${INK}" stroke-width="7"/>`;
    scene += `<rect x="${x0 + 200}" y="${y0 + 50}" width="315" height="26" fill="#cbd5e1" stroke="${INK}" stroke-width="7"/>`;
    const last = i === 3;
    scene += c({ fruit: 'lime', x: x0 + 110, y: y0 + 420, r: 90, turn: last ? 0.6 : -0.1, eyes: last ? 'wide' : 'open', look: last ? [1, -0.6] : [-0.2, 0],
      brows: last ? 'up' : 'none', mouth: last ? 'o' : 'smile', sweat: last, shadow: false,
      right: last ? { hand: [0.95, 0.85] } : { hand: [1.05, -0.55], point: -45, bend: 0.3 }, left: { hand: [-0.95, 0.85] } });
    body += clip(`tp${i}`, x0, y0, 540, 540, scene);
  }
  body += line(540, 0, 540, S, 6) + line(0, 540, S, 540, 6);
  draw('the-plan', [S, S], 'The Plan: a four-step plan whose third step undoes it', body);
}

// Right? Right?: one says something, the other hopes it means the good thing… then hopes harder.
{
  const panels: [number, number, string, Character][] = [
    [0, 0, '#f6e7cf', { fruit: 'lime', x: 270, y: 250, r: 140, turn: 0.4, eyes: 'open', look: [0.6, 0], brows: 'up', mouth: 'grin', left: { hand: [-1.0, 0.85] }, right: { hand: [1.2, -0.1], palm: true } }],
    [540, 0, '#e3ecf8', { fruit: 'grape', x: 810, y: 250, r: 140, turn: -0.4, eyes: 'sparkle', look: [-0.6, 0], mouth: 'grin', blush: true, left: { hand: [-1.05, 0.8] }, right: { hand: [1.05, 0.8] } }],
    [0, 540, '#f6e7cf', { fruit: 'lime', x: 270, y: 790, r: 140, turn: 0.4, eyes: 'dot', look: [0.5, 0], mouth: 'flat', left: { hand: [-1.0, 0.85] }, right: { hand: [1.0, 0.85] } }],
    [540, 540, '#e3ecf8', { fruit: 'grape', x: 810, y: 790, r: 140, turn: -0.4, eyes: 'wide', look: [-0.6, 0], brows: 'sad', mouth: 'wavy', sweat: true, left: { hand: [-1.05, 0.8] }, right: { hand: [1.05, 0.8] } }],
  ];
  let body = '';
  panels.forEach(([x0, y0, bg, who], i) => {
    body += clip(`rr${i}`, x0, y0, 540, 540, rect(x0, y0, 540, 540, bg) + c({ ...who, shadow: false }) + rect(x0, y0 + 400, 540, 140, '#000000', ' opacity="0.4"'));
  });
  body += line(540, 0, 540, S, 6) + line(0, 540, S, 540, 6);
  draw('right-right', [S, S], 'Right? Right?: hoping someone means the good thing, twice', body);
}

for (const [id, [w, h, title, body]] of Object.entries(drawings)) {
  writeFileSync(new URL(`${id}.svg`, OUT), svg(w, h, title, body));
}
console.log(`Drew ${Object.keys(drawings).length} formats.`);
