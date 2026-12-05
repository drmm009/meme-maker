// The MemeLime slice (LimeMark.tsx, public/favicon.svg, public/app-icon.svg): geometry and timeline of its
// cut → morph → join animation. An orange-style slice: a thin coral rind, a black pith, 8 rounded segments
// with a darker edge and light juice streaks. Each segment is cut in two, so 16 pieces burst out, each morphs
// wedge → dot → petal → four-point star → wedge while the ring turns, then they fly back and snap together
// with a bounce. Pure, so tested.
//
// Every piece is drawn in its own local frame: its centroid at the origin, pointing outward along +x. Its
// rind, pith and flesh are shapes of NP points each, resampled by arc length from the outer middle point so
// that any two shapes morph point for point. The segments' edges and juice streaks are drawn over the whole
// slice and shown only while it is whole.

export type Point = [number, number];
export type Shape = Point[];

export interface LimePiece {
  /** Direction of the piece from the slice's center, radians. */
  angle: number;
  /** Morph stages: wedge, dot, petal, star, wedge again. */
  rind: Shape[];
  pith: Shape[];
  flesh: Shape[];
}

export interface PieceFrame {
  /** How far the piece has flown out from where it sits in the whole slice. */
  dist: number;
  scale: number;
  /** Morphing from stage `from` to stage `to`, `mix` of the way. */
  from: number;
  to: number;
  mix: number;
}

export interface LimeFrame {
  /** Turn of the whole ring, degrees. */
  rotate: number;
  scale: number;
  /** Opacity of the segment lines drawn on the morphing shapes. */
  lineOpacity: number;
  /** Opacity of the segments' edges and juice streaks (shown only while the slice is whole). */
  detailOpacity: number;
  pieces: PieceFrame[];
}

/** Flame, in the site's colours (theme.css): coral rind, flame-orange flesh, black pith. */
export const LIME_COLORS = {
  rindLight: '#ff5e36',
  rindDark: '#d63d1c',
  pith: '#0b1220',
  fleshCenter: '#ffa233',
  fleshEdge: '#ff6a3a',
  rim: '#ec4a26',
  juice: '#ffc46b',
  juiceOpacity: 0.6,
} as const;

export const NP = 72;
export const SEGMENTS = 8;
export const CUTS = 2;
export const PIECES = SEGMENTS * CUTS;
export const R_RIND = 64;
export const R_PITH = 60.5;
export const R_FLESH = 55;
/** Space between segments (not between the two halves of one, which sit flush). */
export const GAP = 4.6;
const CORNER_OUT = 6.5;
const CORNER_TIP = 2.4;
const SEG_ANGLE = (2 * Math.PI) / SEGMENTS;
/** Size of a piece while it is out and morphing. */
const OUT_SCALE = 0.36;
const OUT_DIST = 34;
const HALF = Math.PI / PIECES;
/** Distance of a piece's centroid from the slice's center. */
export const PIECE_CENTER = ((2 / 3) * R_RIND * Math.sin(HALF)) / HALF;
const STAGGER_OUT = Math.min(0.035, 0.25 / (PIECES - 1));
const STAGGER_MORPH = Math.min(0.02, 0.3 / (PIECES - 1));
/** Points of the flesh the segment lines run to. */
export const LINE_POINTS = [0, 12, 24, 36, 48, 60];

const MORPHS = 4;
const STEP_DEG = 360 / MORPHS;
const T_OUT = 1.6;
const MORPH_SECONDS = 0.5;
const HOLD_SECONDS = 0.25;
const T_JOIN = T_OUT + MORPHS * MORPH_SECONDS + (MORPHS - 1) * HOLD_SECONDS;
const T_BOUNCE = T_JOIN + 0.5;
/** One play of the animation, seconds. */
export const LIME_SECONDS = T_JOIN + 1.6;
/** The part of a play where the slice moves (from the juice fading to the end of the bounce), seconds:
 *  what a looping slice repeats. */
export const LIME_MOVING = { start: 0.55, end: T_BOUNCE + 0.5 } as const;

// Seconds the slice rests whole between plays when it loops.
export const LOOP_REST = 0.35;
const LOOP_SECONDS = LIME_MOVING.end - LIME_MOVING.start + LOOP_REST;

// Where a looping slice is in its play, `elapsed` seconds after it started: a rest whole, then the moving part.
export function loopTime(elapsed: number): number {
  const u = elapsed % LOOP_SECONDS;
  return u < LOOP_REST ? 0 : LIME_MOVING.start + (u - LOOP_REST);
}

/** Stroke widths, in a piece's local units. */
export const STROKES = { rind: 1.4, pith: 1.4, line: 1.3 / OUT_SCALE, rim: 1.7 };

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const inOut = (t: number) => {
  t = clamp01(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const outBack = (t: number) => {
  t = clamp01(t);
  const c = 1.6;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
const easeIn = (t: number) => {
  t = clamp01(t);
  return t * t * t;
};
const signedPow = (x: number, e: number) => Math.sign(x) * Math.pow(Math.abs(x), e);
const polar = (r: number, a: number): Point => [r * Math.cos(a), r * Math.sin(a)];
const dist = (p: Point, q: Point) => Math.hypot(q[0] - p[0], q[1] - p[1]);

function arc(r: number, a0: number, a1: number, n: number): Shape {
  const out: Shape = [];
  for (let j = 0; j <= n; j++) out.push(polar(r, a0 + ((a1 - a0) * j) / n));
  return out;
}

/** `n` points evenly spaced along the closed outline `d`. */
export function resample(d: Shape, n: number): Shape {
  const lengths = [0];
  for (let k = 1; k <= d.length; k++) lengths.push(lengths[k - 1] + dist(d[k - 1], d[k % d.length]));
  const total = lengths[d.length];
  const out: Shape = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const at = (k / n) * total;
    while (lengths[j + 1] < at) j++;
    const a = d[j];
    const b = d[(j + 1) % d.length];
    const f = (at - lengths[j]) / (lengths[j + 1] - lengths[j] || 1);
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}

/** Rounds the corner at index `c` of a closed outline: `r` along the outline each way, a curve between. */
function fillet(pts: Shape, c: number, r: number): Shape {
  const n = pts.length;
  const walk = (dir: 1 | -1): { p: Point; next: number } => {
    let d = 0;
    let i = c;
    for (let g = 0; g < n; g++) {
      const next = (i + dir + n) % n;
      const s = dist(pts[i], pts[next]);
      if (d + s >= r) {
        const f = (r - d) / s;
        return { p: [pts[i][0] + (pts[next][0] - pts[i][0]) * f, pts[i][1] + (pts[next][1] - pts[i][1]) * f], next };
      }
      d += s;
      i = next;
    }
    return { p: pts[c], next: c };
  };
  const a = walk(-1);
  const b = walk(1);
  const v = pts[c];
  const out: Shape = [];
  for (let k = 0; k <= 10; k++) {
    const t = k / 10;
    const u = 1 - t;
    out.push([u * u * a.p[0] + 2 * u * t * v[0] + t * t * b.p[0], u * u * a.p[1] + 2 * u * t * v[1] + t * t * b.p[1]]);
  }
  for (let i = b.next; ; i = (i + 1) % n) {
    out.push(pts[i]);
    if (i === a.next) break;
  }
  return out;
}

/** Segment `s`'s flesh: a wedge set back GAP/2 from its walls, its three corners rounded. */
export function segmentOutline(s: number): Shape {
  const a0 = s * SEG_ANGLE;
  const a1 = a0 + SEG_ANGLE;
  const inset = Math.asin(GAP / 2 / R_FLESH);
  // The walls, set back GAP/2, meet on the segment's middle line here.
  const tip = polar(GAP / 2 / Math.sin(SEG_ANGLE / 2), a0 + SEG_ANGLE / 2);
  let pts = [...arc(R_FLESH, a0 + inset, a1 - inset, 40), tip];
  const corners: Array<[Point, number]> = [
    [pts[0], CORNER_OUT],
    [pts[40], CORNER_OUT],
    [tip, CORNER_TIP],
  ];
  for (const [corner, r] of corners) pts = fillet(pts, pts.indexOf(corner), r);
  return pts;
}

/** Keeps the part of `poly` where `f` is not negative. */
function clip(poly: Shape, f: (p: Point) => number): Shape {
  const out: Shape = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const fp = f(p);
    const fq = f(q);
    if (fp >= 0) out.push(p);
    if (fp >= 0 !== fq >= 0) {
      const t = fp / (fp - fq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

/** The outline turned to start at its point furthest along `angle` (the outer middle). */
function startAt(poly: Shape, angle: number): Shape {
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  let best = 0;
  let bestV = -Infinity;
  poly.forEach((p, i) => {
    const v = p[0] * ux + p[1] * uy;
    if (v > bestV + 1e-6) {
      bestV = v;
      best = i;
    }
  });
  return [...poly.slice(best), ...poly.slice(0, best)];
}

/** A pie slice from the center, starting at its outer middle; a hair wider so neighbours leave no seam. */
function sector(r: number, a0: number, a1: number, mid: number): Shape {
  return [...arc(r, mid, a1 + 0.004, 16), [0, 0], ...arc(r, a0 - 0.004, mid, 16)];
}

function sampled(fn: (s: number) => Point, scale: number): Shape {
  const out: Shape = [];
  for (let k = 0; k < NP; k++) {
    const p = fn((k / NP) * 2 * Math.PI);
    out.push([p[0] * scale, p[1] * scale]);
  }
  return out;
}

export function buildPieces(): LimePiece[] {
  const width = (2 * Math.PI) / PIECES;
  const k = ((12 / PIECES) * 1.25) / OUT_SCALE;
  const abstract: Array<(s: number) => Point> = [
    (s) => [10 * k * Math.cos(s), 10 * k * Math.sin(s)], // dot
    (s) => [(16 * Math.cos(s) - 3) * k, 12 * k * Math.sin(s) * Math.sin(s / 2)], // petal
    (s) => [16 * k * signedPow(Math.cos(s), 2), 16 * k * signedPow(Math.sin(s), 2)], // four-point star
  ];
  // Rind, pith and flesh of a shape are the same outline, smaller each time.
  const rindShapes = abstract.map((f) => sampled(f, 1));
  const pithShapes = abstract.map((f) => sampled(f, 0.9));
  const fleshShapes = abstract.map((f) => sampled(f, 0.74));
  const segments = Array.from({ length: SEGMENTS }, (_, s) => segmentOutline(s));

  const pieces: LimePiece[] = [];
  for (let i = 0; i < PIECES; i++) {
    const a0 = i * width;
    const a1 = a0 + width;
    const mid = (a0 + a1) / 2;
    const seg = Math.floor(i / CUTS);
    let flesh = segments[seg];
    if (CUTS === 2) {
      // Halve the segment along its middle line; the halves overlap a hair so the cut never shows.
      const m = seg * SEG_ANGLE + SEG_ANGLE / 2;
      const ux = Math.cos(m);
      const uy = Math.sin(m);
      const side = i % CUTS === 0 ? -1 : 1;
      flesh = clip(flesh, (p) => side * (ux * p[1] - uy * p[0]) + 0.25);
    }
    const cx = PIECE_CENTER * Math.cos(mid);
    const cy = PIECE_CENTER * Math.sin(mid);
    const c = Math.cos(-mid);
    const s = Math.sin(-mid);
    const toLocal = (g: Shape) =>
      resample(
        g.map(([x0, y0]): Point => {
          const x = x0 - cx;
          const y = y0 - cy;
          return [x * c - y * s, x * s + y * c];
        }),
        NP,
      );
    const rind = toLocal(sector(R_RIND, a0, a1, mid));
    const pith = toLocal(sector(R_PITH, a0, a1, mid));
    const fleshLocal = toLocal(startAt(flesh, mid));
    pieces.push({
      angle: mid,
      rind: [rind, ...rindShapes, rind],
      pith: [pith, ...pithShapes, pith],
      flesh: [fleshLocal, ...fleshShapes, fleshLocal],
    });
  }
  return pieces;
}

/** The slice at `t` seconds into one play; outside [0, LIME_SECONDS) it is whole and still. */
export function frameAt(t: number): LimeFrame {
  if (!(t > 0 && t < LIME_SECONDS)) t = 0;
  let morph = -1;
  let phase = 0;
  let hold = -1;
  if (t >= T_OUT && t < T_JOIN) {
    let tt = t - T_OUT;
    for (let q = 0; q < MORPHS; q++) {
      if (tt < MORPH_SECONDS) {
        morph = q;
        phase = tt / MORPH_SECONDS;
        break;
      }
      tt -= MORPH_SECONDS;
      if (q < MORPHS - 1) {
        if (tt < HOLD_SECONDS) {
          hold = q + 1;
          break;
        }
        tt -= HOLD_SECONDS;
      }
    }
  }
  let rotate = 0;
  if (morph >= 0) rotate = STEP_DEG * morph + STEP_DEG * inOut(phase);
  else if (hold >= 0) rotate = STEP_DEG * hold;
  if (rotate >= 360) rotate -= 360;

  let lineOpacity = 0;
  if (morph === 0) lineOpacity = inOut(phase);
  else if (morph > 0 && morph < MORPHS - 1) lineOpacity = 1;
  else if (morph === MORPHS - 1) lineOpacity = 1 - inOut(phase);
  else if (hold >= 0) lineOpacity = 1;

  const scale = t > T_BOUNCE && t < T_BOUNCE + 0.45 ? 1 + 0.07 * Math.sin((Math.PI * (t - T_BOUNCE)) / 0.45) : 1;

  let detailOpacity = 1;
  if (t >= 0.6 && t < 0.72) detailOpacity = 1 - (t - 0.6) / 0.12;
  else if (t >= 0.72 && t < T_JOIN + 0.55) detailOpacity = 0;
  else if (t >= T_JOIN + 0.55 && t < T_JOIN + 0.85) detailOpacity = (t - T_JOIN - 0.55) / 0.3;

  const pieces: PieceFrame[] = [];
  for (let i = 0; i < PIECES; i++) {
    const delay = i * STAGGER_OUT;
    let d = 0;
    let s = 1;
    if (t >= 0.7 && t < 0.95) d = 3.5 * inOut((t - 0.7) / 0.25);
    else if (t >= 0.95 && t < T_OUT) {
      const u = (t - 0.95 - delay) / 0.4;
      d = 3.5 + (OUT_DIST - 3.5) * outBack(u);
      s = 1 - (1 - OUT_SCALE) * inOut(u);
    } else if (t >= T_OUT && t < T_JOIN) {
      d = OUT_DIST;
      s = OUT_SCALE;
    } else if (t >= T_JOIN && t < T_JOIN + 0.6) {
      const u = (t - T_JOIN - delay) / 0.35;
      d = OUT_DIST * (1 - easeIn(u));
      s = OUT_SCALE + (1 - OUT_SCALE) * inOut(u);
    }
    let from = 0;
    let to = 0;
    let mix = 0;
    if (morph >= 0) {
      from = morph;
      to = morph + 1;
      mix = inOut((phase - i * STAGGER_MORPH) / (1 - (PIECES - 1) * STAGGER_MORPH));
    } else if (hold >= 0) {
      from = to = hold;
    }
    pieces.push({ dist: d, scale: s, from, to, mix });
  }
  return { rotate, scale, lineOpacity, detailOpacity, pieces };
}

export function mixShapes(a: Shape, b: Shape, t: number): Shape {
  if (t <= 0 || a === b) return a;
  if (t >= 1) return b;
  return a.map((p, k): Point => [p[0] + (b[k][0] - p[0]) * t, p[1] + (b[k][1] - p[1]) * t]);
}

export function pathData(shape: Shape): string {
  let d = '';
  for (let k = 0; k < shape.length; k++) d += `${k ? 'L' : 'M'}${shape[k][0].toFixed(2)} ${shape[k][1].toFixed(2)}`;
  return `${d}Z`;
}

/** Segment lines of a morphing flesh shape, from its center out toward its edge. */
export function segmentLines(flesh: Shape): string {
  let d = '';
  for (const k of LINE_POINTS) d += `M0 0L${(flesh[k][0] * 0.9).toFixed(2)} ${(flesh[k][1] * 0.9).toFixed(2)}`;
  return d;
}

/** SVG transform that places a piece: out along its direction, turned to face out, scaled. */
export function pieceTransform(angle: number, frame: PieceFrame): string {
  const r = PIECE_CENTER + frame.dist;
  return `translate(${(r * Math.cos(angle)).toFixed(2)} ${(r * Math.sin(angle)).toFixed(2)}) rotate(${((angle * 180) / Math.PI).toFixed(2)}) scale(${frame.scale.toFixed(3)})`;
}

/** All eight segments of the whole slice, one path. */
export const SEGMENT_PATHS = Array.from({ length: SEGMENTS }, (_, s) => pathData(segmentOutline(s))).join('');

/** Three light streaks fanning out in each segment: a point near the center, a round outer end. */
export const JUICE_PATH = (() => {
  const f = (x: number) => x.toFixed(2);
  let d = '';
  for (let g = 0; g < SEGMENTS; g++) {
    const m = g * SEG_ANGLE + SEG_ANGLE / 2;
    for (const [off, r1, r2, w] of [
      [-0.25, 24, 47, 2.4],
      [0, 17, 50, 3],
      [0.25, 24, 47, 2.4],
    ]) {
      const a = m + off * SEG_ANGLE;
      const [tx, ty] = polar(r1, a);
      const [cx, cy] = polar(r2 - w, a);
      const px = -Math.sin(a) * w;
      const py = Math.cos(a) * w;
      d += `M${f(tx)} ${f(ty)}L${f(cx + px)} ${f(cy + py)}A${w} ${w} 0 0 0 ${f(cx - px)} ${f(cy - py)}Z`;
    }
  }
  return d;
})();

/** The whole, still slice as SVG markup centred on 0 0, radius 64 (the favicon and app icon). */
export function staticSliceMarkup(id = 'slice'): string {
  const C = LIME_COLORS;
  return (
    `<defs><radialGradient id="${id}-r" cx="0" cy="0" r="64" gradientUnits="userSpaceOnUse">` +
    `<stop offset=".9" stop-color="${C.rindLight}"/><stop offset="1" stop-color="${C.rindDark}"/></radialGradient>` +
    `<radialGradient id="${id}-f" cx="0" cy="0" r="58" gradientUnits="userSpaceOnUse">` +
    `<stop offset=".1" stop-color="${C.fleshCenter}"/><stop offset="1" stop-color="${C.fleshEdge}"/></radialGradient></defs>` +
    `<circle r="${R_RIND}" fill="url(#${id}-r)"/><circle r="${R_PITH + 0.7}" fill="${C.pith}"/>` +
    `<path d="${SEGMENT_PATHS}" fill="url(#${id}-f)"/>` +
    `<path d="${SEGMENT_PATHS}" fill="none" stroke="${C.rim}" stroke-width="${STROKES.rim}" stroke-linejoin="round"/>` +
    `<path d="${JUICE_PATH}" fill="${C.juice}" opacity="${C.juiceOpacity}"/>`
  );
}
