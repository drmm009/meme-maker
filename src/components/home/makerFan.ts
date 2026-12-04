// The fan of maker cards on Home (HomeTools.tsx): where each card sits for a given front card. Pure,
// so tested (HomeTools.test.tsx).

/** Where card `i` of `count` sits when `front` is at the front: 0, then ±1, ±2… out to each side,
 * round in a ring so the fan stays full on both sides. */
export function fanOffset(i: number, front: number, count = 5): number {
  const half = Math.floor(count / 2);
  return ((((i - front + half) % count) + count) % count) - half;
}

// By steps from the front: how far out (× the card's width), how far down (× its width) and how big.
const SPREAD = [0, 0.56, 0.98];
const DROP = [0, 0.06, 0.18];
const SHRINK = [1, 0.92, 0.84];
/** Each step out also turns this far. */
const TURN_DEG = 8;

/** A card's place for its offset, as the CSS variables homeTools.css's .mf-card reads. */
export function fanPlace(offset: number): { x: number; y: number; turn: number; size: number; away: number } {
  const away = Math.min(Math.abs(offset), SPREAD.length - 1);
  return { x: Math.sign(offset) * SPREAD[away], y: DROP[away], turn: offset * TURN_DEG, size: SHRINK[away], away };
}
