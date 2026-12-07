// MemeLime's mascot cast for its own versions of famous meme formats: round citrus characters
// (lime, orange, lemon, grapefruit) with cartoon faces, arms and a few props, drawn as plain SVG.
// Everything is drawn here from shapes, so the pictures are ours (no outside artwork).
//
// Sizes are in units of the character's radius `r`, so a pose reads the same at any size.

export type Fruit = 'lime' | 'orange' | 'lemon' | 'grape';
export type Eyes =
  | 'open' | 'wide' | 'tiny' | 'happy' | 'closed' | 'squeeze' | 'half' | 'glare' | 'sad' | 'teary' | 'sparkle' | 'dot' | 'squint';
export type Brows = 'none' | 'up' | 'angry' | 'sad' | 'flat' | 'one';
export type Mouth =
  | 'smile' | 'grin' | 'strained' | 'frown' | 'flat' | 'o' | 'scream' | 'wavy' | 'smirk' | 'shy' | 'cry' | 'tight' | 'whistle' | 'derp' | 'hmm';

export interface Arm {
  // Where the hand is, from the character's centre, in radii.
  hand: [number, number];
  // How far the elbow bows out, in radii (negative bows the other way).
  bend?: number;
  // Drawn over the face (a hand on the chin, over the eyes) rather than behind the body.
  front?: boolean;
  // A pointing finger, at this angle in degrees (0 = right, 90 = down).
  point?: number;
  // A bigger, flatter hand (a palm held up).
  palm?: boolean;
  // A flexed arm with a bulging bicep.
  flex?: boolean;
  thick?: number;
  // Where the arm leaves the body, from the centre in radii (default the side, a little below the middle).
  from?: [number, number];
}

export interface Character {
  fruit: Fruit;
  x: number;
  y: number;
  r: number;
  eyes?: Eyes;
  brows?: Brows;
  mouth?: Mouth;
  // Where the eyes look, -1..1 each way.
  look?: [number, number];
  // Turns the face toward one side, -1..1 (the face slides that way).
  turn?: number;
  left?: Arm;
  right?: Arm;
  legs?: boolean;
  blush?: boolean;
  sweat?: boolean;
  tears?: boolean;
  vein?: boolean;
  glasses?: boolean;
  shades?: boolean;
  hood?: boolean;
  bowtie?: boolean;
  shadow?: boolean;
  // A tilt of the whole character, degrees.
  tilt?: number;
}

export const INK = '#1d1b22';
const MOUTH_DARK = '#4a1d24';
const TONGUE = '#ff7a8a';

export const FRUITS: Record<Fruit, { light: string; base: string; dark: string; dot: string }> = {
  lime: { light: '#d4f57a', base: '#8fd43c', dark: '#4e9b1e', dot: '#5aa625' },
  orange: { light: '#ffd08a', base: '#ff9b2f', dark: '#dc6416', dot: '#e8761f' },
  lemon: { light: '#fff7a8', base: '#ffe04a', dark: '#d9b015', dot: '#e6c22a' },
  grape: { light: '#ffc2c2', base: '#ff7d84', dark: '#d6485a', dot: '#e85d6c' },
};

// How much larger the face is drawn than the body's own scale.
const FACE = 1.15;

const n = (v: number) => (Math.round(v * 10) / 10).toString();
let uid = 0;
const nextId = (p: string) => `${p}${++uid}`;

// Gradients for each fruit's body (one set per picture).
export function fruitDefs(): string {
  return Object.entries(FRUITS)
    .map(
      ([k, c]) =>
        `<radialGradient id="body-${k}" cx="0.36" cy="0.3" r="0.78"><stop offset="0" stop-color="${c.light}"/><stop offset="0.55" stop-color="${c.base}"/><stop offset="1" stop-color="${c.dark}"/></radialGradient>`
    )
    .join('');
}

function armPath(c: Character, side: -1 | 1, a: Arm): string {
  const { x, y, r } = c;
  const col = FRUITS[c.fruit];
  const sx = x + (a.from ? a.from[0] : side * 0.82) * r;
  const sy = y + (a.from ? a.from[1] : 0.18) * r;
  const hx = x + a.hand[0] * r;
  const hy = y + a.hand[1] * r;
  const mx = (sx + hx) / 2;
  const my = (sy + hy) / 2;
  // The elbow bows out perpendicular to the arm.
  const dx = hx - sx;
  const dy = hy - sy;
  const len = Math.hypot(dx, dy) || 1;
  const b = (a.bend ?? 0.25) * r * side;
  const cx = mx + (-dy / len) * b;
  const cy = my + (dx / len) * b;
  const w = (a.thick ?? 1) * 0.16 * r;
  let s = '';
  const d = `M${n(sx)} ${n(sy)} Q${n(cx)} ${n(cy)} ${n(hx)} ${n(hy)}`;
  s += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${n(w + 0.07 * r)}" stroke-linecap="round"/>`;
  s += `<path d="${d}" fill="none" stroke="${col.dark}" stroke-width="${n(w)}" stroke-linecap="round"/>`;
  if (a.flex) {
    // A bicep bulging from the upper arm.
    const bx = sx + (cx - sx) * 0.75;
    const by = sy + (cy - sy) * 0.75;
    s += `<ellipse cx="${n(bx)}" cy="${n(by - 0.06 * r)}" rx="${n(0.2 * r)}" ry="${n(0.15 * r)}" fill="${col.dark}" stroke="${INK}" stroke-width="${n(0.035 * r)}"/>`;
  }
  if (a.point !== undefined) {
    const ang = (a.point * Math.PI) / 180;
    const fx = hx + Math.cos(ang) * 0.32 * r;
    const fy = hy + Math.sin(ang) * 0.32 * r;
    s += `<path d="M${n(hx)} ${n(hy)} L${n(fx)} ${n(fy)}" stroke="${INK}" stroke-width="${n(0.15 * r)}" stroke-linecap="round"/>`;
    s += `<path d="M${n(hx)} ${n(hy)} L${n(fx)} ${n(fy)}" stroke="${col.base}" stroke-width="${n(0.09 * r)}" stroke-linecap="round"/>`;
  }
  const hr = (a.palm ? 0.2 : 0.12) * r;
  if (a.palm) {
    s += `<ellipse cx="${n(hx)}" cy="${n(hy)}" rx="${n(hr * 0.85)}" ry="${n(hr)}" fill="${col.base}" stroke="${INK}" stroke-width="${n(0.035 * r)}"/>`;
    // Fingers drawn as lines on the palm.
    for (const k of [-0.35, 0, 0.35]) {
      s += `<path d="M${n(hx + k * hr)} ${n(hy - hr * 0.85)} L${n(hx + k * hr)} ${n(hy - hr * 0.3)}" stroke="${INK}" stroke-width="${n(0.02 * r)}" stroke-linecap="round" opacity="0.6"/>`;
    }
  } else {
    s += `<circle cx="${n(hx)}" cy="${n(hy)}" r="${n(hr)}" fill="${col.base}" stroke="${INK}" stroke-width="${n(0.035 * r)}"/>`;
  }
  return s;
}

function eye(c: Character, ex: number, ey: number, side: -1 | 1): string {
  const r = c.r;
  const kind = c.eyes ?? 'open';
  const sw = n(0.032 * r);
  const [lx, ly] = c.look ?? [0, 0];
  const body = FRUITS[c.fruit].base;
  if (kind === 'happy') {
    const w = 0.13 * r;
    return `<path d="M${n(ex - w)} ${n(ey + 0.04 * r)} Q${n(ex)} ${n(ey - 0.14 * r)} ${n(ex + w)} ${n(ey + 0.04 * r)}" fill="none" stroke="${INK}" stroke-width="${n(0.05 * r)}" stroke-linecap="round"/>`;
  }
  if (kind === 'closed') {
    const w = 0.13 * r;
    return `<path d="M${n(ex - w)} ${n(ey)} Q${n(ex)} ${n(ey + 0.1 * r)} ${n(ex + w)} ${n(ey)}" fill="none" stroke="${INK}" stroke-width="${n(0.05 * r)}" stroke-linecap="round"/>`;
  }
  if (kind === 'squeeze') {
    // > <
    const w = 0.11 * r;
    const h = 0.09 * r;
    const tip = ex + side * -w;
    return `<path d="M${n(ex + side * w)} ${n(ey - h)} L${n(tip)} ${n(ey)} L${n(ex + side * w)} ${n(ey + h)}" fill="none" stroke="${INK}" stroke-width="${n(0.05 * r)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  if (kind === 'dot') {
    return `<circle cx="${n(ex + lx * 0.05 * r)}" cy="${n(ey + ly * 0.05 * r)}" r="${n(0.06 * r)}" fill="${INK}"/>`;
  }
  if (kind === 'squint') {
    const w = 0.13 * r;
    return `<path d="M${n(ex - w)} ${n(ey)} L${n(ex + w)} ${n(ey)}" stroke="${INK}" stroke-width="${n(0.055 * r)}" stroke-linecap="round"/>`;
  }
  const big = kind === 'wide';
  const rx = (big ? 0.19 : 0.15) * r;
  const ry = (big ? 0.23 : 0.19) * r;
  const pr = (kind === 'wide' ? 0.055 : kind === 'tiny' ? 0.045 : kind === 'teary' || kind === 'sparkle' ? 0.11 : 0.085) * r;
  const px = ex + lx * (rx - pr - 0.02 * r);
  const py = ey + ly * (ry - pr - 0.02 * r);
  let s = `<ellipse cx="${n(ex)}" cy="${n(ey)}" rx="${n(rx)}" ry="${n(ry)}" fill="#ffffff" stroke="${INK}" stroke-width="${sw}"/>`;
  s += `<circle cx="${n(px)}" cy="${n(py)}" r="${n(pr)}" fill="${INK}"/>`;
  s += `<circle cx="${n(px - pr * 0.35)}" cy="${n(py - pr * 0.4)}" r="${n(pr * 0.32)}" fill="#ffffff"/>`;
  if (kind === 'sparkle' || kind === 'teary') {
    s += `<circle cx="${n(px + pr * 0.35)}" cy="${n(py + pr * 0.35)}" r="${n(pr * 0.16)}" fill="#ffffff"/>`;
  }
  // Lids: the part of the eye above a line, filled with the body colour.
  let lid: [number, number] | null = null;
  if (kind === 'half') lid = [-0.05, -0.05];
  if (kind === 'glare') lid = side < 0 ? [-0.55, 0.05] : [0.05, -0.55];
  if (kind === 'sad') lid = side < 0 ? [0.0, -0.6] : [-0.6, 0.0];
  if (lid) {
    const id = nextId('lid');
    const y1 = ey + lid[0] * ry;
    const y2 = ey + lid[1] * ry;
    s += `<clipPath id="${id}"><ellipse cx="${n(ex)}" cy="${n(ey)}" rx="${n(rx)}" ry="${n(ry)}"/></clipPath>`;
    s += `<g clip-path="url(#${id})"><path d="M${n(ex - rx - 2)} ${n(ey - ry - 2)} L${n(ex + rx + 2)} ${n(ey - ry - 2)} L${n(ex + rx + 2)} ${n(y2)} L${n(ex - rx - 2)} ${n(y1)} Z" fill="${body}"/>`;
    s += `<path d="M${n(ex - rx - 2)} ${n(y1)} L${n(ex + rx + 2)} ${n(y2)}" stroke="${INK}" stroke-width="${n(0.04 * r)}"/></g>`;
    s += `<ellipse cx="${n(ex)}" cy="${n(ey)}" rx="${n(rx)}" ry="${n(ry)}" fill="none" stroke="${INK}" stroke-width="${sw}"/>`;
  }
  return s;
}

function brow(c: Character, ex: number, ey: number, side: -1 | 1): string {
  const r = c.r;
  const kind = c.brows ?? 'none';
  if (kind === 'none') return '';
  const w = 0.14 * r;
  const by = ey - 0.29 * r;
  // Inner end (toward the nose) and outer end heights.
  let inner = 0;
  let outer = 0;
  let lift = 0;
  if (kind === 'up') lift = -0.06;
  if (kind === 'angry') { inner = 0.09; outer = -0.05; }
  if (kind === 'sad') { inner = -0.08; outer = 0.05; }
  if (kind === 'one') { lift = side > 0 ? -0.1 : 0.02; inner = side > 0 ? 0.03 : 0; outer = side > 0 ? -0.03 : 0; }
  const ix = ex - side * w;
  const ox = ex + side * w;
  const iy = by + (inner + lift) * r;
  const oy = by + (outer + lift) * r;
  const mx = (ix + ox) / 2;
  const my = (iy + oy) / 2 - (kind === 'flat' || kind === 'angry' ? 0 : 0.04 * r);
  return `<path d="M${n(ix)} ${n(iy)} Q${n(mx)} ${n(my)} ${n(ox)} ${n(oy)}" fill="none" stroke="${INK}" stroke-width="${n(0.055 * r)}" stroke-linecap="round"/>`;
}

function mouth(c: Character, mx: number, my: number): string {
  const r = c.r;
  const kind = c.mouth ?? 'smile';
  const sw = n(0.045 * r);
  const P = (dx: number, dy: number) => `${n(mx + dx * r)} ${n(my + dy * r)}`;
  switch (kind) {
    case 'smile':
      return `<path d="M${P(-0.2, -0.02)} Q${P(0, 0.17)} ${P(0.2, -0.02)}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round"/>`;
    case 'shy':
      return `<path d="M${P(-0.08, 0)} Q${P(0, 0.07)} ${P(0.08, 0)}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round"/>`;
    case 'frown':
      return `<path d="M${P(-0.18, 0.07)} Q${P(0, -0.1)} ${P(0.18, 0.07)}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round"/>`;
    case 'flat':
      return `<path d="M${P(-0.14, 0.02)} L${P(0.14, 0.02)}" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round"/>`;
    case 'hmm':
      return `<path d="M${P(-0.12, 0.03)} Q${P(0.02, -0.02)} ${P(0.13, 0.01)}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round"/>`;
    case 'smirk':
      return `<path d="M${P(-0.15, 0.02)} Q${P(0.04, 0.09)} ${P(0.19, -0.06)}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round"/>`;
    case 'wavy':
      return `<path d="M${P(-0.2, 0.02)} q${n(0.05 * r)} ${n(-0.05 * r)} ${n(0.1 * r)} 0 t${n(0.1 * r)} 0 t${n(0.1 * r)} 0 t${n(0.1 * r)} 0" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round"/>`;
    case 'whistle':
      return `<ellipse cx="${n(mx + 0.02 * r)}" cy="${n(my + 0.02 * r)}" rx="${n(0.05 * r)}" ry="${n(0.06 * r)}" fill="${MOUTH_DARK}" stroke="${INK}" stroke-width="${sw}"/>`;
    case 'o':
      return `<ellipse cx="${n(mx)}" cy="${n(my + 0.04 * r)}" rx="${n(0.09 * r)}" ry="${n(0.12 * r)}" fill="${MOUTH_DARK}" stroke="${INK}" stroke-width="${sw}"/>`;
    case 'scream': {
      const id = nextId('m');
      return `<clipPath id="${id}"><ellipse cx="${n(mx)}" cy="${n(my + 0.08 * r)}" rx="${n(0.15 * r)}" ry="${n(0.22 * r)}"/></clipPath>` +
        `<ellipse cx="${n(mx)}" cy="${n(my + 0.08 * r)}" rx="${n(0.15 * r)}" ry="${n(0.22 * r)}" fill="${MOUTH_DARK}"/>` +
        `<ellipse cx="${n(mx)}" cy="${n(my + 0.28 * r)}" rx="${n(0.11 * r)}" ry="${n(0.08 * r)}" fill="${TONGUE}" clip-path="url(#${id})"/>` +
        `<ellipse cx="${n(mx)}" cy="${n(my + 0.08 * r)}" rx="${n(0.15 * r)}" ry="${n(0.22 * r)}" fill="none" stroke="${INK}" stroke-width="${sw}"/>`;
    }
    case 'grin':
    case 'derp': {
      const id = nextId('m');
      const d = `M${P(-0.22, -0.03)} Q${P(0, 0.02)} ${P(0.22, -0.03)} Q${P(0.2, 0.3)} ${P(0, 0.3)} Q${P(-0.2, 0.3)} ${P(-0.22, -0.03)} Z`;
      let s = `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${MOUTH_DARK}"/>`;
      s += `<g clip-path="url(#${id})"><rect x="${n(mx - 0.25 * r)}" y="${n(my - 0.05 * r)}" width="${n(0.5 * r)}" height="${n(0.09 * r)}" fill="#ffffff"/>`;
      s += `<ellipse cx="${n(mx + (kind === 'derp' ? 0.06 : 0) * r)}" cy="${n(my + 0.3 * r)}" rx="${n(0.13 * r)}" ry="${n(0.1 * r)}" fill="${TONGUE}"/></g>`;
      s += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      if (kind === 'derp') s += `<path d="M${P(0, 0.26)} Q${P(0.06, 0.44)} ${P(0.14, 0.26)}" fill="${TONGUE}" stroke="${INK}" stroke-width="${n(0.03 * r)}"/>`;
      return s;
    }
    case 'strained': {
      // A wide, tight smile with all the teeth showing.
      const d = `M${P(-0.27, -0.03)} Q${P(0, 0.06)} ${P(0.27, -0.03)} Q${P(0, 0.22)} ${P(-0.27, -0.03)} Z`;
      let s = `<path d="${d}" fill="#ffffff" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      s += `<path d="M${P(-0.25, 0.01)} Q${P(0, 0.11)} ${P(0.25, 0.01)}" fill="none" stroke="${INK}" stroke-width="${n(0.02 * r)}"/>`;
      for (const k of [-0.16, -0.08, 0, 0.08, 0.16]) s += `<path d="M${P(k, 0.0 + Math.abs(k) * -0.1 + 0.02)} L${P(k, 0.11 - Math.abs(k) * 0.35)}" stroke="${INK}" stroke-width="${n(0.018 * r)}"/>`;
      return s;
    }
    case 'tight': {
      let s = `<rect x="${n(mx - 0.17 * r)}" y="${n(my - 0.03 * r)}" width="${n(0.34 * r)}" height="${n(0.11 * r)}" rx="${n(0.04 * r)}" fill="#ffffff" stroke="${INK}" stroke-width="${sw}"/>`;
      s += `<path d="M${P(-0.17, 0.025)} L${P(0.17, 0.025)}" stroke="${INK}" stroke-width="${n(0.018 * r)}"/>`;
      for (const k of [-0.085, 0, 0.085]) s += `<path d="M${P(k, -0.03)} L${P(k, 0.08)}" stroke="${INK}" stroke-width="${n(0.018 * r)}"/>`;
      return s;
    }
    case 'cry': {
      const d = `M${P(-0.2, 0.1)} Q${P(0, -0.12)} ${P(0.2, 0.1)} Q${P(0, 0.24)} ${P(-0.2, 0.1)} Z`;
      return `<path d="${d}" fill="${MOUTH_DARK}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>` +
        `<ellipse cx="${n(mx)}" cy="${n(my + 0.12 * r)}" rx="${n(0.08 * r)}" ry="${n(0.04 * r)}" fill="${TONGUE}"/>`;
    }
  }
  return '';
}

// One character: arms behind, body, face, front arms and extras.
export function character(c: Character): string {
  const { x, y, r } = c;
  const col = FRUITS[c.fruit];
  const turn = c.turn ?? 0;
  let s = '';
  if (c.shadow !== false) s += `<ellipse cx="${n(x)}" cy="${n(y + r * (c.legs ? 1.32 : 1.0))}" rx="${n(r * 0.72)}" ry="${n(r * 0.11)}" fill="#000000" opacity="0.13"/>`;
  const arms = [
    c.left ? { side: -1 as const, a: c.left } : null,
    c.right ? { side: 1 as const, a: c.right } : null,
  ].filter((v): v is { side: -1 | 1; a: Arm } => v !== null);
  for (const { side, a } of arms) if (!a.front) s += armPath(c, side, a);
  if (c.legs) {
    for (const side of [-1, 1]) {
      const lx = x + side * 0.3 * r;
      s += `<path d="M${n(lx)} ${n(y + 0.8 * r)} L${n(lx + side * 0.04 * r)} ${n(y + 1.2 * r)}" stroke="${INK}" stroke-width="${n(0.2 * r)}" stroke-linecap="round"/>`;
      s += `<path d="M${n(lx)} ${n(y + 0.8 * r)} L${n(lx + side * 0.04 * r)} ${n(y + 1.2 * r)}" stroke="${col.dark}" stroke-width="${n(0.13 * r)}" stroke-linecap="round"/>`;
      s += `<ellipse cx="${n(lx + side * 0.1 * r)}" cy="${n(y + 1.27 * r)}" rx="${n(0.17 * r)}" ry="${n(0.09 * r)}" fill="${INK}"/>`;
    }
  }
  const tilt = c.tilt ? ` transform="rotate(${c.tilt} ${n(x)} ${n(y)})"` : '';
  s += `<g${tilt}>`;
  if (c.hood) {
    // A hood around the head, like a robe's.
    s += `<path d="M${n(x - 1.12 * r)} ${n(y + 1.0 * r)} Q${n(x - 1.25 * r)} ${n(y - 1.35 * r)} ${n(x)} ${n(y - 1.3 * r)} Q${n(x + 1.25 * r)} ${n(y - 1.35 * r)} ${n(x + 1.12 * r)} ${n(y + 1.0 * r)} Z" fill="#5b4a8a" stroke="${INK}" stroke-width="${n(0.045 * r)}" stroke-linejoin="round"/>`;
  }
  // Body: the lemon a little wider, with its pointed ends.
  const rx = c.fruit === 'lemon' ? r * 1.06 : r;
  const ry = c.fruit === 'lemon' ? r * 0.95 : r;
  if (c.fruit === 'lemon') {
    for (const side of [-1, 1]) s += `<ellipse cx="${n(x + side * rx * 0.98)}" cy="${n(y)}" rx="${n(0.12 * r)}" ry="${n(0.1 * r)}" fill="${col.base}" stroke="${INK}" stroke-width="${n(0.045 * r)}"/>`;
  }
  s += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#body-${c.fruit})" stroke="${INK}" stroke-width="${n(0.045 * r)}"/>`;
  // Peel pores and a shine.
  for (const [dx, dy, pr] of [[-0.55, 0.35, 0.025], [-0.42, 0.62, 0.02], [0.58, 0.45, 0.025], [0.38, 0.7, 0.02], [0.66, 0.12, 0.018], [-0.68, 0.05, 0.018], [0.05, 0.82, 0.02]]) {
    s += `<circle cx="${n(x + dx * r)}" cy="${n(y + dy * r)}" r="${n(pr * r)}" fill="${col.dot}" opacity="0.7"/>`;
  }
  s += `<ellipse cx="${n(x - 0.42 * r)}" cy="${n(y - 0.52 * r)}" rx="${n(0.2 * r)}" ry="${n(0.1 * r)}" fill="#ffffff" opacity="0.5" transform="rotate(-35 ${n(x - 0.42 * r)} ${n(y - 0.52 * r)})"/>`;
  if (!c.hood) {
    // Stem and leaf on top.
    s += `<path d="M${n(x)} ${n(y - ry + 0.02 * r)} L${n(x + 0.04 * r)} ${n(y - ry - 0.14 * r)}" stroke="#6b4a2b" stroke-width="${n(0.06 * r)}" stroke-linecap="round"/>`;
    s += `<path d="M${n(x + 0.04 * r)} ${n(y - ry - 0.1 * r)} Q${n(x + 0.3 * r)} ${n(y - ry - 0.36 * r)} ${n(x + 0.48 * r)} ${n(y - ry - 0.16 * r)} Q${n(x + 0.26 * r)} ${n(y - ry + 0.02 * r)} ${n(x + 0.04 * r)} ${n(y - ry - 0.1 * r)} Z" fill="#3fae49" stroke="${INK}" stroke-width="${n(0.035 * r)}" stroke-linejoin="round"/>`;
  }
  // Face, drawn a little larger than the body's scale so it reads in a thumbnail.
  const face = { ...c, r: r * FACE };
  const fx = x + turn * 0.22 * r;
  const fy = y + 0.02 * r;
  const ex = 0.33 * r;
  const ey = fy - 0.1 * r;
  if (c.blush) {
    for (const side of [-1, 1]) s += `<ellipse cx="${n(fx + side * 0.5 * r)}" cy="${n(fy + 0.18 * r)}" rx="${n(0.13 * r)}" ry="${n(0.08 * r)}" fill="#ff5f7e" opacity="0.45"/>`;
  }
  s += eye(face, fx - ex, ey, -1) + eye(face, fx + ex, ey, 1);
  s += brow(face, fx - ex, ey, -1) + brow(face, fx + ex, ey, 1);
  s += mouth(face, fx, fy + 0.3 * r);
  if (c.glasses) {
    for (const side of [-1, 1]) s += `<circle cx="${n(fx + side * ex)}" cy="${n(ey)}" r="${n(0.22 * r)}" fill="#ffffff" fill-opacity="0.12" stroke="${INK}" stroke-width="${n(0.04 * r)}"/>`;
    s += `<path d="M${n(fx - ex + 0.22 * r)} ${n(ey)} Q${n(fx)} ${n(ey - 0.06 * r)} ${n(fx + ex - 0.22 * r)} ${n(ey)}" fill="none" stroke="${INK}" stroke-width="${n(0.04 * r)}"/>`;
  }
  if (c.shades) {
    const d = (side: number) => {
      const cx = fx + side * ex;
      return `M${n(cx - 0.24 * r)} ${n(ey - 0.1 * r)} L${n(cx + 0.24 * r)} ${n(ey - 0.1 * r)} Q${n(cx + 0.22 * r)} ${n(ey + 0.16 * r)} ${n(cx)} ${n(ey + 0.15 * r)} Q${n(cx - 0.22 * r)} ${n(ey + 0.16 * r)} ${n(cx - 0.24 * r)} ${n(ey - 0.1 * r)} Z`;
    };
    s += `<path d="${d(-1)} ${d(1)}" fill="${INK}"/>`;
    s += `<path d="M${n(fx - ex - 0.24 * r)} ${n(ey - 0.1 * r)} L${n(fx + ex + 0.24 * r)} ${n(ey - 0.1 * r)}" stroke="${INK}" stroke-width="${n(0.05 * r)}"/>`;
    s += `<path d="M${n(fx - ex - 0.14 * r)} ${n(ey - 0.04 * r)} L${n(fx - ex - 0.04 * r)} ${n(ey - 0.04 * r)}" stroke="#ffffff" stroke-width="${n(0.03 * r)}" stroke-linecap="round" opacity="0.7"/>`;
  }
  if (c.bowtie) {
    const bx = x;
    const by = y + 0.86 * r;
    s += `<path d="M${n(bx)} ${n(by)} L${n(bx - 0.2 * r)} ${n(by - 0.11 * r)} L${n(bx - 0.2 * r)} ${n(by + 0.11 * r)} Z M${n(bx)} ${n(by)} L${n(bx + 0.2 * r)} ${n(by - 0.11 * r)} L${n(bx + 0.2 * r)} ${n(by + 0.11 * r)} Z" fill="#e23b4e" stroke="${INK}" stroke-width="${n(0.03 * r)}" stroke-linejoin="round"/>`;
    s += `<circle cx="${n(bx)}" cy="${n(by)}" r="${n(0.05 * r)}" fill="#b72637" stroke="${INK}" stroke-width="${n(0.025 * r)}"/>`;
  }
  if (c.tears) {
    for (const side of [-1, 1]) {
      const tx = fx + side * ex;
      s += `<path d="M${n(tx - 0.07 * r)} ${n(ey + 0.15 * r)} Q${n(tx - 0.1 * r)} ${n(ey + 0.6 * r)} ${n(tx - 0.04 * r)} ${n(y + 0.95 * r)} L${n(tx + 0.07 * r)} ${n(y + 0.95 * r)} Q${n(tx + 0.1 * r)} ${n(ey + 0.6 * r)} ${n(tx + 0.07 * r)} ${n(ey + 0.15 * r)} Z" fill="#7cc8ff" stroke="${INK}" stroke-width="${n(0.025 * r)}" opacity="0.92"/>`;
    }
  }
  if (c.sweat) {
    const sx = fx + 0.62 * r;
    const sy = y - 0.5 * r;
    s += `<path d="M${n(sx)} ${n(sy - 0.16 * r)} Q${n(sx + 0.11 * r)} ${n(sy + 0.02 * r)} ${n(sx)} ${n(sy + 0.07 * r)} Q${n(sx - 0.11 * r)} ${n(sy + 0.02 * r)} ${n(sx)} ${n(sy - 0.16 * r)} Z" fill="#8fd3ff" stroke="${INK}" stroke-width="${n(0.025 * r)}"/>`;
  }
  if (c.vein) {
    const vx = x + 0.5 * r;
    const vy = y - 0.62 * r;
    const k = 0.07 * r;
    s += `<path d="M${n(vx - k)} ${n(vy - 2 * k)} Q${n(vx - k)} ${n(vy - k)} ${n(vx - 2 * k)} ${n(vy - k)} M${n(vx + k)} ${n(vy - 2 * k)} Q${n(vx + k)} ${n(vy - k)} ${n(vx + 2 * k)} ${n(vy - k)} M${n(vx - k)} ${n(vy + 2 * k)} Q${n(vx - k)} ${n(vy + k)} ${n(vx - 2 * k)} ${n(vy + k)} M${n(vx + k)} ${n(vy + 2 * k)} Q${n(vx + k)} ${n(vy + k)} ${n(vx + 2 * k)} ${n(vy + k)}" fill="none" stroke="#d62839" stroke-width="${n(0.045 * r)}" stroke-linecap="round"/>`;
  }
  s += `</g>`;
  for (const { side, a } of arms) if (a.front) s += armPath(c, side, a);
  return s;
}

// Little extras drawn around a character.
export const extras = {
  question(x: number, y: number, size: number, color = INK, rot = 0): string {
    return `<text x="${n(x)}" y="${n(y)}" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="${n(size)}" fill="${color}" stroke="#ffffff" stroke-width="${n(size * 0.06)}" paint-order="stroke" text-anchor="middle" transform="rotate(${rot} ${n(x)} ${n(y)})">?</text>`;
  },
  heart(x: number, y: number, size: number, color = '#ff4f79'): string {
    const k = size / 2;
    return `<path d="M${n(x)} ${n(y + k)} C${n(x - 2.2 * k)} ${n(y - 0.4 * k)} ${n(x - 1.1 * k)} ${n(y - 1.9 * k)} ${n(x)} ${n(y - 0.8 * k)} C${n(x + 1.1 * k)} ${n(y - 1.9 * k)} ${n(x + 2.2 * k)} ${n(y - 0.4 * k)} ${n(x)} ${n(y + k)} Z" fill="${color}" stroke="${INK}" stroke-width="${n(size * 0.06)}" stroke-linejoin="round"/>`;
  },
  spark(x: number, y: number, size: number, color = '#ffd84a'): string {
    const k = size / 2;
    return `<path d="M${n(x)} ${n(y - k)} Q${n(x + k * 0.15)} ${n(y - k * 0.15)} ${n(x + k)} ${n(y)} Q${n(x + k * 0.15)} ${n(y + k * 0.15)} ${n(x)} ${n(y + k)} Q${n(x - k * 0.15)} ${n(y + k * 0.15)} ${n(x - k)} ${n(y)} Q${n(x - k * 0.15)} ${n(y - k * 0.15)} ${n(x)} ${n(y - k)} Z" fill="${color}" stroke="${INK}" stroke-width="${n(size * 0.05)}" stroke-linejoin="round"/>`;
  },
  // Short lines bursting out from a point (shock, emphasis).
  burst(x: number, y: number, r1: number, r2: number, count = 10, color = INK, width = 8): string {
    let s = '';
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      s += `<path d="M${n(x + Math.cos(a) * r1)} ${n(y + Math.sin(a) * r1)} L${n(x + Math.cos(a) * r2)} ${n(y + Math.sin(a) * r2)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
    }
    return s;
  },
  // Sun rays filling a panel behind a scene.
  rays(x: number, y: number, len: number, count: number, color: string, opacity = 0.35): string {
    let s = '';
    for (let i = 0; i < count; i++) {
      const a1 = (i / count) * Math.PI * 2;
      const a2 = a1 + Math.PI / count;
      s += `<path d="M${n(x)} ${n(y)} L${n(x + Math.cos(a1) * len)} ${n(y + Math.sin(a1) * len)} L${n(x + Math.cos(a2) * len)} ${n(y + Math.sin(a2) * len)} Z" fill="${color}" opacity="${opacity}"/>`;
    }
    return s;
  },
};

export function svg(width: number, height: number, title: string, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">\n  <!-- MemeLime original format: ${title}. Drawn for the app with its own mascot cast. -->\n  <defs>${fruitDefs()}</defs>\n  ${body}\n</svg>\n`;
}
