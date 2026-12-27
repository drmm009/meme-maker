import type { MemeCaption } from '../../../model/memeDocument';

// Near enough to the top or bottom edge of the picture (a share of its height) to belong to it.
const BESIDE = 0.14;
// The least room left between a text and an edge, in canvas pixels, unless it was nearer already.
const MARGIN = 12;

/** The part of the canvas a text is on: the picture, or a bar above or below it. In canvas pixels. */
export interface Room { top: number; bottom: number }
export interface Placed { cx: number; cy: number; w: number; h: number }

// The room a turned box takes.
const turned = (w: number, h: number, rotation = 0) => {
  const a = (rotation * Math.PI) / 180;
  const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
  return { w: w * c + h * s, h: w * s + h * c };
};
const between = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));

/** Where a text goes once its words, font or size have changed its size from `was` to `w` x `h`: one beside the top or
    bottom edge keeps its distance from it and grows the other way (a meme's top text down, its bottom one up), and any
    other keeps its middle; then just far enough to stay on the picture. One that was partly off it stays put: it was
    dragged there. */
export function placeGrownText(was: Placed, w: number, h: number, room: Room, canvasW: number, rotation = 0): { cx: number; cy: number } {
  const a = turned(was.w, was.h, rotation);
  const b = turned(w, h, rotation);
  let { cx, cy } = was;
  const above = cy - a.h / 2 - room.top;
  const below = room.bottom - cy - a.h / 2;
  if (above >= -1 && below >= -1) {
    const beside = (room.bottom - room.top) * BESIDE;
    if (above <= beside && above <= below) cy += (b.h - a.h) / 2;
    else if (below <= beside) cy -= (b.h - a.h) / 2;
    cy = between(cy, room.top + Math.min(MARGIN, Math.max(0, above)) + b.h / 2, room.bottom - Math.min(MARGIN, Math.max(0, below)) - b.h / 2);
  }
  const left = cx - a.w / 2;
  const right = canvasW - cx - a.w / 2;
  if (left >= -1 && right >= -1) cx = between(cx, Math.min(MARGIN, Math.max(0, left)) + b.w / 2, canvasW - Math.min(MARGIN, Math.max(0, right)) - b.w / 2);
  return { cx, cy };
}

// What of a text decides its size.
const SIZERS = ['text', 'fontSize', 'fontFamily', 'bold', 'italic', 'letterSpacing', 'lineHeight', 'width', 'hasCustomWidth', 'curve', 'bubbleStyle', 'bgColor', 'bgStyle'] as const satisfies readonly (keyof MemeCaption)[];
export const resized = (was: MemeCaption, now: MemeCaption): boolean => SIZERS.some((k) => was[k] !== now[k]);

/** A social card that grew from `was` (nothing: it is new) narrow enough to be no taller than `most`, as `height` measures
    it. One given its size by hand, or made taller than that, is left so. */
export function wholeCard(was: MemeCaption | undefined, card: MemeCaption, height: (c: MemeCaption) => number, most: number): MemeCaption {
  if (was === card || (was && (was.width !== card.width || height(was) > most + 1)) || height(card) <= most) return card;
  let width = card.width || 0.88;
  while (width > 0.3 && height({ ...card, width }) > most) width *= 0.97;
  return { ...card, width };
}
