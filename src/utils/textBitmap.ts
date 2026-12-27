// A video text clip drawn by the image editor's caption painter (canvas/render/paintCaption), so
// text looks the same in both editors: font, format, effects, curve, gradient, outline, shadow,
// box and bubble. Each look is drawn once into a picture and kept (the preview, the export and
// the typewriter's steps reuse it); Konva only places, moves and animates that picture.
//
// A clip's x and y (800-wide stage units) are the top-left of its box (the caption's box, padding
// included); it turns about that corner. Sizes on the clip are in stage units too.
import { paintCaption } from '../components/canvas/render/paintCaption';
import { wrapText } from '../components/canvas/draw/text';
import { applyCaptionFont, fittedFontSize } from '../components/canvas/draw/captionFont';
import type { MemeCaption } from '../model/memeDocument';
import { STAGE_WIDTH } from '../model/videoProject';
import type { TextClip } from '../model/videoProject';
import type { TextFrame } from './textAnimation';

// Text is laid out on a canvas this many times the stage's size (a 720p file's), then drawn from there at whatever size is
// asked for. The painter's least paddings, corners and bubble tails are in pixels: laid out at the size it is drawn, a
// text had a bigger box on a small preview than in the exported file, and sat in another place.
const LAYOUT = 1.6;

// Wrap width when a clip has none of its own: as the image editor's captions, 90% of the canvas.
const DEFAULT_WRAP = 0.9;
const MAX_CACHED = 160;

export const DEFAULT_TEXT_LOOK = { fontFamily: 'Impact, sans-serif', color: '#ffffff', stroke: '#000000' } as const;

// The image editor's caption for a clip, in pixels of a canvas `scale` times the stage. Opacity
// and rotation stay with Konva (the clip's group), so they're left out here.
export function captionOf(item: Partial<TextClip>, scale: number, text = item.text ?? ''): MemeCaption {
  const s = (v: number | undefined) => (typeof v === 'number' ? v * scale : v);
  // A news bar (Meme style > Breaking news) draws its fixed sizes at this scale too.
  const news = item.isBreakingNews
    ? { isBreakingNews: true, newsChannel: item.newsChannel, newsTicker: item.newsTicker, chyronScale: scale }
    : {};
  return {
    ...news,
    id: item.id || 'text',
    text,
    x: 0.5,
    y: 0.5,
    fontSize: (item.fontSize || 32) * scale,
    fontFamily: item.fontFamily || DEFAULT_TEXT_LOOK.fontFamily,
    color: item.color || DEFAULT_TEXT_LOOK.color,
    stroke: item.stroke,
    strokeWidth: s(item.strokeWidth),
    align: item.align || 'center',
    width: item.width ? Math.min(1, item.width / STAGE_WIDTH) : DEFAULT_WRAP,
    hasCustomWidth: Boolean(item.width),
    bgColor: item.bgColor,
    bgStyle: item.bgStyle === 'banner' ? 'box' : item.bgStyle,
    bubbleStyle: item.bubbleStyle,
    curve: item.curve,
    effect: item.effect,
    bold: item.bold,
    italic: item.italic,
    underline: item.underline,
    letterSpacing: item.letterSpacing,
    lineHeight: item.lineHeight,
    shadowSize: s(item.shadowSize),
    shadowColor: item.shadowColor,
    gradient: item.gradient,
  };
}

export interface TextBitmap {
  canvas: HTMLCanvasElement;
  // The picture's size and where the box's top-left sits in it, in stage units.
  width: number;
  height: number;
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
}

// Fonts: a picture drawn before its web font arrived would keep the fallback, so pictures are
// keyed by how many font loads the page has seen, and listeners redraw when one lands.
let fontEpoch = 0;
const fontListeners = new Set<() => void>();
let watching = false;
const watchFonts = () => {
  if (watching || typeof document === 'undefined' || !document.fonts?.addEventListener) return;
  watching = true;
  document.fonts.addEventListener('loadingdone', refreshTextFonts);
};
// Also for fonts added to the page already loaded (uploaded ones), which fire no 'loadingdone'.
export function refreshTextFonts(): void {
  fontEpoch += 1;
  cache.clear();
  fontListeners.forEach((f) => f());
}
export const onTextFontsLoaded = (listener: () => void): (() => void) => {
  watchFonts();
  fontListeners.add(listener);
  return () => { fontListeners.delete(listener); };
};

// Waits for the clips' fonts, so an export never draws a fallback.
export async function loadTextFonts(items: Partial<TextClip>[]): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  const families = new Set(items.map((i) => i.fontFamily || DEFAULT_TEXT_LOOK.fontFamily));
  await Promise.all([...families].map((f) => document.fonts.load(`bold 48px ${f}`).catch(() => [])));
  await document.fonts.ready;
}

const cache = new Map<string, TextBitmap>();
let scratch: HTMLCanvasElement | null = null;

// The clip drawn at `scale` (picture pixels per stage unit), showing its first `chars` characters
// (the typewriter) in the box the whole text takes.
export function textBitmap(item: Partial<TextClip>, scale: number, chars = Infinity): TextBitmap {
  // A typed part breaks its lines where the whole text does, so words don't jump between lines.
  const typing = Number.isFinite(chars);
  const full = typing ? wrappedText(item) : item.text ?? '';
  const shown = typing ? full.slice(0, Math.max(0, visibleIndex(full, chars))) : full;
  if (typing && shown === full) return textBitmap(item, scale);
  const key = JSON.stringify([captionOf(item, 1, item.text ?? ''), shown, typing, scale, fontEpoch]);
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  // A typed part keeps the whole text's box, so the box doesn't grow as letters appear.
  const whole = typing ? textBitmap(item, scale) : null;
  const bitmap = draw(item, scale, shown, whole);
  cache.set(key, bitmap);
  if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value as string);
  return bitmap;
}

// The clip's text with a line break wherever the painter wraps it.
function wrappedText(item: Partial<TextClip>): string {
  scratch = scratch || document.createElement('canvas');
  const ctx = scratch.getContext('2d') as CanvasRenderingContext2D;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const cap = captionOf(item, LAYOUT);
  const maxWidth = (cap.width ?? DEFAULT_WRAP) * STAGE_WIDTH * LAYOUT;
  applyCaptionFont(ctx, cap, fittedFontSize(ctx, cap, maxWidth));
  return (wrapText(ctx, cap.text, maxWidth) as string[]).join('\n');
}

// Where the first `chars` characters end (the typewriter counts every character but line breaks).
const visibleIndex = (text: string, chars: number) => {
  let seen = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] !== '\n') seen += 1;
    if (seen > chars) return i;
  }
  return text.length;
};

// A canvas's shadows are in its own pixels, whatever it is scaled by; these grow with the drawing.
const SHADOWS = new Set<PropertyKey>(['shadowBlur', 'shadowOffsetX', 'shadowOffsetY']);
const withShadowsAt = (ctx: CanvasRenderingContext2D, k: number): CanvasRenderingContext2D => new Proxy(ctx, {
  get: (target, key) => {
    const value: unknown = Reflect.get(target, key, target);
    return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(target) : value;
  },
  set: (target, key, value) => Reflect.set(target, key, SHADOWS.has(key) ? Number(value) * k : value, target),
});

function draw(item: Partial<TextClip>, scale: number, text: string, whole: TextBitmap | null): TextBitmap {
  // Laid out in LAYOUT pixels, drawn at `k` of that.
  const k = scale / LAYOUT;
  const width = Math.ceil(STAGE_WIDTH * LAYOUT);
  const fontSize = (item.fontSize || 32) * LAYOUT;
  // Room for the shadow, the outline and the effects past the box.
  const margin = Math.ceil(fontSize * 0.5 + ((item.shadowSize || 0) * 2 + (item.strokeWidth || fontSize / LAYOUT / 7)) * LAYOUT + 6);
  const height = Math.ceil(Math.max(width, fontSize * 12));
  scratch = scratch || document.createElement('canvas');
  const [w, h] = [Math.ceil(width * k), Math.ceil(height * k)];
  if (scratch.width !== w || scratch.height < h) {
    scratch.width = w;
    scratch.height = h;
  }
  const ctx = scratch.getContext('2d') as CanvasRenderingContext2D;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, scratch.width, scratch.height);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const cap = captionOf(item, LAYOUT, text);
  if (whole) Object.assign(cap, { width: whole.boxWidth / STAGE_WIDTH, hasCustomWidth: true });
  let box = { x: width / 2, y: height / 2, w: 0, h: 0 };
  paintCaption({
    activeLayerId: null,
    canvas: { width, height },
    dragTarget: { current: null },
    getCaptionCenterY: () => height / 2,
    isDragging: { current: false },
    isDrawingMode: false,
    layer: cap,
    reportActiveBox: null,
    reportBox: (_id: string, b: { x: number; y: number; w: number; h: number }) => { box = b; },
    setActiveHandleDrawer: () => {},
    targetCtx: k === 1 ? ctx : withShadowsAt(ctx, k),
  });
  // A typed part sits where it does in the whole text's box (top-left of the same box).
  const boxW = whole ? whole.boxWidth * LAYOUT : box.w;
  const boxH = whole ? whole.boxHeight * LAYOUT : box.h;
  // The part of the drawing kept, in its own pixels.
  const left = Math.max(0, Math.floor((box.x - boxW / 2 - margin) * k));
  const top = Math.max(0, Math.floor((box.y - box.h / 2 - margin) * k));
  const right = Math.min(w, Math.ceil((box.x + boxW / 2 + margin) * k));
  const bottom = Math.min(scratch.height, Math.ceil((box.y - box.h / 2 + boxH + margin) * k));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, right - left);
  canvas.height = Math.max(1, bottom - top);
  canvas.getContext('2d')?.drawImage(scratch, left, top, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  return {
    canvas,
    width: canvas.width / scale,
    height: canvas.height / scale,
    boxX: (box.x - boxW / 2) / LAYOUT - left / scale,
    boxY: (box.y - box.h / 2) / LAYOUT - top / scale,
    boxWidth: boxW / LAYOUT,
    boxHeight: boxH / LAYOUT,
  };
}

// Konva.Image attributes for a clip's picture: placed so the box's top-left is at (x, y), turning
// about it.
export const textImageAttrs = (item: Partial<TextClip>, bitmap: TextBitmap) => ({
  image: bitmap.canvas,
  x: item.x ?? 50,
  y: item.y ?? 50,
  width: bitmap.width,
  height: bitmap.height,
  offsetX: bitmap.boxX,
  offsetY: bitmap.boxY,
  rotation: item.rotation || 0,
});

// Konva nodes, typed loosely so this module doesn't import Konva.
interface GroupLike {
  setAttrs(attrs: { offsetX: number; offsetY: number; x: number; y: number; scaleX: number; scaleY: number; opacity: number }): unknown;
}
interface PointLike {
  x(): number;
  y(): number;
}

// An animation frame on the group holding the clip's picture: scale and fade about the box's
// centre (before turning, as the text always has) and the shake offset. The typewriter's
// characters are the picture itself (textBitmap's chars).
export const applyTextFrame = (group: GroupLike, bitmap: Pick<TextBitmap, 'boxWidth' | 'boxHeight'>, node: PointLike, frame: Readonly<TextFrame>): void => {
  const px = node.x() + bitmap.boxWidth / 2;
  const py = node.y() + bitmap.boxHeight / 2;
  group.setAttrs({
    offsetX: px, offsetY: py,
    x: px + frame.dx, y: py + frame.dy,
    scaleX: frame.scale, scaleY: frame.scale,
    opacity: frame.opacity,
  });
};

// The clip drawn straight onto a canvas whose pixels are `scale` per stage unit (an export still):
// the same placing and animation frame as the preview's Konva image and group.
export function drawTextClip(ctx: CanvasRenderingContext2D, item: Partial<TextClip>, scale: number, frame: Readonly<TextFrame>, opacity = 1): void {
  const whole = textBitmap(item, scale);
  const shown = Number.isFinite(frame.chars) ? textBitmap(item, scale, frame.chars) : whole;
  const x = item.x ?? 50;
  const y = item.y ?? 50;
  const px = x + whole.boxWidth / 2;
  const py = y + whole.boxHeight / 2;
  ctx.save();
  ctx.scale(scale, scale);
  ctx.globalAlpha = opacity * frame.opacity;
  ctx.translate(px + frame.dx, py + frame.dy);
  ctx.scale(frame.scale, frame.scale);
  ctx.translate(x - px, y - py);
  ctx.rotate(((item.rotation || 0) * Math.PI) / 180);
  ctx.drawImage(shown.canvas, -shown.boxX, -shown.boxY, shown.width, shown.height);
  ctx.restore();
}

// A resize by the corner handles (scale `k`): the text, its outline, shadow and wrap grow together.
export const scaleTextLook = (item: Partial<TextClip>, k: number): Partial<TextClip> => ({
  fontSize: Math.max(10, (item.fontSize || 32) * k),
  ...(item.width ? { width: item.width * k } : {}),
  ...(item.strokeWidth ? { strokeWidth: item.strokeWidth * k } : {}),
  ...(item.shadowSize ? { shadowSize: item.shadowSize * k } : {}),
});
