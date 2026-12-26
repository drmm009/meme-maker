// The colours of a GIF: at most 255 for all the pixels it draws (the 256th is see-through), picked by Wu's method.
// Pixels are counted in a cube of 32 x 32 x 32 cells, and the cube is cut again and again where a cut brings each
// side's pixels closest to one colour.

const SIDE = 33;
// What is kept of each cell: how many pixels, the sums of their red, green and blue, and of the squares of all three.
const KEPT = 5;
export const MAX_COLORS = 255;

export type Counts = Float64Array;

export const emptyCounts = (): Counts => new Float64Array(SIDE * SIDE * SIDE * KEPT);

/** Counts one pixel. */
export function countPixel(c: Counts, r: number, g: number, b: number): void {
  const i = ((((r >> 3) + 1) * SIDE + (g >> 3) + 1) * SIDE + (b >> 3) + 1) * KEPT;
  c[i] += 1;
  c[i + 1] += r;
  c[i + 2] += g;
  c[i + 3] += b;
  c[i + 4] += r * r + g * g + b * b;
}

// A box of cells, from just after its low corner up to its high one.
interface Box { r0: number; r1: number; g0: number; g1: number; b0: number; b1: number }

// Each cell made the sum of all the cells below it on every side, so that any box's sum is eight look-ups.
function sumUp(c: Counts): void {
  const area = new Float64Array(SIDE * KEPT);
  const line = new Float64Array(KEPT);
  for (let r = 1; r < SIDE; r++) {
    area.fill(0);
    for (let g = 1; g < SIDE; g++) {
      line.fill(0);
      for (let b = 1; b < SIDE; b++) {
        const i = ((r * SIDE + g) * SIDE + b) * KEPT;
        for (let k = 0; k < KEPT; k++) {
          line[k] += c[i + k];
          area[b * KEPT + k] += line[k];
          c[i + k] = c[i + k - SIDE * SIDE * KEPT] + area[b * KEPT + k];
        }
      }
    }
  }
}

// The sums of a box's pixels: how many, red, green, blue, squares.
function sums(c: Counts, { r0, r1, g0, g1, b0, b1 }: Box): number[] {
  const at = (r: number, g: number, b: number) => ((r * SIDE + g) * SIDE + b) * KEPT;
  const plus = [at(r1, g1, b1), at(r1, g0, b0), at(r0, g1, b0), at(r0, g0, b1)];
  const minus = [at(r1, g1, b0), at(r1, g0, b1), at(r0, g1, b1), at(r0, g0, b0)];
  return Array.from({ length: KEPT }, (_, k) => c[plus[0] + k] + c[plus[1] + k] + c[plus[2] + k] + c[plus[3] + k]
    - c[minus[0] + k] - c[minus[1] + k] - c[minus[2] + k] - c[minus[3] + k]);
}

// How far a box's pixels are from their mean, all together.
function spread(c: Counts, box: Box): number {
  const [n, r, g, b, squares] = sums(c, box);
  return n > 0 ? squares - (r * r + g * g + b * b) / n : 0;
}

const SIDES = [['r0', 'r1'], ['g0', 'g1'], ['b0', 'b1']] as const;

// The box cut in two where that helps most; null when it is one cell, or all its pixels are.
function cut(c: Counts, box: Box): [Box, Box] | null {
  const [allN, allR, allG, allB] = sums(c, box);
  let best = 0;
  let halves: [Box, Box] | null = null;
  for (const [lo, hi] of SIDES) {
    for (let at = box[lo] + 1; at < box[hi]; at++) {
      const low = { ...box, [hi]: at };
      const [n, r, g, b] = sums(c, low);
      if (n <= 0 || n >= allN) continue;
      const gain = (r * r + g * g + b * b) / n + ((allR - r) ** 2 + (allG - g) ** 2 + (allB - b) ** 2) / (allN - n);
      if (gain > best) {
        best = gain;
        halves = [low, { ...box, [lo]: at }];
      }
    }
  }
  return halves;
}

/** The colours for the pixels counted (red, green, blue, one after another), at most `most` of them. Uses `counts` up. */
export function pickColors(counts: Counts, most = MAX_COLORS): Uint8Array {
  sumUp(counts);
  const boxes = [{ box: { r0: 0, r1: SIDE - 1, g0: 0, g1: SIDE - 1, b0: 0, b1: SIDE - 1 } as Box, spread: Infinity }];
  while (boxes.length < most) {
    let widest = 0;
    for (let i = 1; i < boxes.length; i++) if (boxes[i].spread > boxes[widest].spread) widest = i;
    if (boxes[widest].spread <= 0) break;
    const halves = cut(counts, boxes[widest].box);
    if (!halves) {
      boxes[widest].spread = 0;
      continue;
    }
    boxes[widest] = { box: halves[0], spread: spread(counts, halves[0]) };
    boxes.push({ box: halves[1], spread: spread(counts, halves[1]) });
  }
  const colors: number[] = [];
  for (const { box } of boxes) {
    const [n, r, g, b] = sums(counts, box);
    if (n > 0) colors.push(Math.round(r / n), Math.round(g / n), Math.round(b / n));
  }
  return Uint8Array.from(colors);
}

/** A pixel's place in a Matcher: its red, green and blue in steps of 4. */
export const matchKey = (r: number, g: number, b: number): number => ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);

export interface Matcher {
  /** The nearest colour's number for each key found so far, else -1. */
  known: Int16Array;
  /** Finds it. */
  find(key: number): number;
}

/** Finds the nearest of `colors` to a pixel. */
export function matcher(colors: Uint8Array): Matcher {
  const count = colors.length / 3;
  // In order of green, which the eye sees best: a search goes from the pixel's own green both ways, and is over where
  // green alone is further off than the nearest so far.
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => colors[a * 3 + 1] - colors[b * 3 + 1]);
  const [reds, greens, blues] = [0, 1, 2].map((k) => Int16Array.from(order, (i) => colors[i * 3 + k]));
  const from = new Int16Array(256);
  for (let g = 0, i = 0; g < 256; g++) {
    while (i < count && greens[i] < g) i++;
    from[g] = i;
  }
  const known = new Int16Array(1 << 18).fill(-1);
  const find = (key: number) => {
    const r = ((key >> 10) & 252) | 2;
    const g = ((key >> 4) & 252) | 2;
    const b = ((key << 2) & 252) | 2;
    let best = 0;
    let least = Infinity;
    let up = from[g];
    let down = up - 1;
    while (up < count || down >= 0) {
      for (const i of [up < count ? up : -1, down]) {
        if (i < 0) continue;
        const [dr, dg, db] = [reds[i] - r, greens[i] - g, blues[i] - b];
        const green = 8 * dg * dg;
        if (green >= least) {
          if (i === up) up = count;
          else down = -1;
          continue;
        }
        const far = green + 4 * dr * dr + 3 * db * db;
        if (far < least) {
          least = far;
          best = i;
        }
      }
      if (up < count) up += 1;
      if (down >= 0) down -= 1;
    }
    known[key] = order[best];
    return order[best];
  };
  return { known, find };
}
