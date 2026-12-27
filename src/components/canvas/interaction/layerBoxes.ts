// Where each layer's box and handles sit, in canvas pixels. Shared by hit testing, the hover
// cursor and dragging, so a click always lands where the cursor said it would.
import type { LoadedImage, MemeCaption, MemeImageLayer, MemeSticker } from '../../../model/memeDocument';
import { getCurveSagitta, wrapText } from '../draw/text';
import { getWhatsAppCardHeight } from '../draw/socialCards/whatsapp';
import { getBreakingNewsHeight } from '../draw/chyron';
import { getTweetCardHeight } from '../draw/socialCards/tweet';
import { getInstagramCardHeight } from '../draw/socialCards/instagram';
import { getStickerBoxSize } from './geometry';
import { applyCaptionFont, captionLineHeight, fittedFontSize, spacedText } from '../draw/captionFont';
import type { Point } from './geometry';
import { inPanel, panelRects } from '../layout/panels';
import type { PanelLayout } from '../layout/panels';

// Image layers fit inside a square this many pixels wide at scale 1.
export const IMAGE_LAYER_FIT = 320;

export type HandleType =
  | 'delete_layer' | 'duplicate_layer'
  | 'rotate_sticker' | 'resize_sticker_br'
  | 'rotate_caption' | 'resize_caption_l' | 'resize_caption_r' | 'resize_caption_br'
  | 'rotate_imageLayer' | 'resize_imageLayer_br'
  | 'resize_imageLayer_t' | 'resize_imageLayer_b' | 'resize_imageLayer_l' | 'resize_imageLayer_r';

// A handle's centre and how close a pointer must be to grab it.
export interface Handle {
  type: HandleType;
  x: number;
  y: number;
  r: number;
}

export interface CaptionBox {
  // Its frame's width; for plain text of no set width, at least MIN_TEXT_FRAME of the canvas.
  boxWidth: number;
  // The words' own width, with their padding.
  textWidth: number;
  boxHeight: number;
  lines: string[];
  lineHeight: number;
  padY: number;
  hasBg: boolean;
}

/** Plain text of no set width is as wide as its words, but its frame is never narrower than this share of the canvas: room
    to grab a word or two between its handles. */
export const MIN_TEXT_FRAME = 0.25;
export const textFrameWidth = (cap: Pick<MemeCaption, 'hasCustomWidth' | 'width'>, hasBg: boolean, boxWidth: number, canvasWidth: number): number =>
  (hasBg || (cap.hasCustomWidth && cap.width) ? boxWidth : Math.max(boxWidth, MIN_TEXT_FRAME * canvasWidth));

// A caption's centre x. WhatsApp cards are kept inside the canvas, as the painter draws them.
export const getCaptionCenterX = (cap: Pick<MemeCaption, 'x' | 'isWhatsAppCard' | 'width'>, canvasWidth: number): number => {
  let cx = (cap.x ?? 0.5) * canvasWidth;
  if (cap.isWhatsAppCard) {
    const cardW = Math.max(180, (cap.width || 0.82) * canvasWidth);
    const halfW = cardW / 2;
    const minPadX = 14;
    if (cardW <= canvasWidth - minPadX * 2) {
      cx = Math.max(halfW + minPadX, Math.min(canvasWidth - halfW - minPadX, cx));
    }
  }
  return cx;
};

// A caption's box. `handles` gives plain text the roomier box its selection handles sit on;
// otherwise it's the snug box a tap must land in. Without a 2D context (tests), plain text
// measures as zero width.
export const getCaptionBox = (
  ctx: CanvasRenderingContext2D | null,
  cap: MemeCaption,
  canvasWidth: number,
  { handles = false }: { handles?: boolean } = {}
): CaptionBox => {
  const fontSize = fittedFontSize(ctx, cap, (cap.width || 0.9) * canvasWidth);
  let lines: string[] = [cap.text || ''];
  let maxLineWidth = 0;
  if (ctx) {
    applyCaptionFont(ctx, cap, fontSize);
    lines = wrapText(ctx, spacedText(ctx, cap.text || '', cap, fontSize), (cap.width || 0.9) * canvasWidth);
    for (const line of lines) maxLineWidth = Math.max(maxLineWidth, ctx.measureText(line).width);
  }
  const isBubble = !!cap.bubbleStyle;
  const hasBg = Boolean(cap.bgColor && cap.bgColor !== 'transparent' && cap.bgColor !== 'none') || isBubble;
  const boxedBg = hasBg && cap.bgStyle !== 'banner';
  const padX = isBubble ? Math.max(24, fontSize * 0.5)
    : boxedBg ? Math.max(16, fontSize * 0.35)
    : handles ? Math.max(16, fontSize * 0.25) : Math.max(8, fontSize * 0.15);
  const padY = isBubble ? Math.max(18, fontSize * 0.4)
    : boxedBg ? Math.max(10, fontSize * 0.2)
    : handles ? Math.max(10, fontSize * 0.16) : Math.max(4, fontSize * 0.1);
  let boxWidth = (cap.hasCustomWidth && cap.width)
    ? Math.max(maxLineWidth + padX * 2, cap.width * canvasWidth)
    : (maxLineWidth + padX * 2);
  boxWidth = textFrameWidth(cap, hasBg, Math.min(canvasWidth - 16, boxWidth), canvasWidth);
  const lineHeight = captionLineHeight(cap, fontSize);
  let boxHeight = lines.length * lineHeight + padY * 2;
  if (cap.curve && Math.abs(cap.curve) > 0) {
    boxHeight += Math.round(getCurveSagitta(maxLineWidth, cap.curve));
  }

  if (cap.isBreakingNews) {
    boxWidth = Math.max(300, (cap.width || 0.94) * canvasWidth);
    boxHeight = getBreakingNewsHeight(cap);
  // (Tweet and Instagram cards measure their text, so need a canvas.)
  } else if (cap.isTweetCard && ctx) {
    boxWidth = Math.max(180, (cap.width || 0.88) * canvasWidth);
    boxHeight = getTweetCardHeight(ctx, cap, boxWidth);
  } else if (cap.isInstagramCard && ctx) {
    boxWidth = Math.max(180, (cap.width || 0.88) * canvasWidth);
    boxHeight = getInstagramCardHeight(ctx, cap, boxWidth);
  } else if (cap.isWhatsAppCard) {
    boxWidth = Math.max(180, (cap.width || 0.84) * canvasWidth);
    boxHeight = getWhatsAppCardHeight(ctx, cap, boxWidth);
  }
  return { boxWidth, textWidth: Math.min(boxWidth, maxLineWidth + padX * 2), boxHeight, lines, lineHeight, padY, hasBg };
};

// An image layer's drawn size. `cached` is its loaded image.
export const getImageLayerBox = (layer: MemeImageLayer, cached: LoadedImage): { baseW: number; baseH: number; fitScale: number; scale: number; w: number; h: number } => {
  const baseW = cached.width || 200;
  const baseH = cached.height || 200;
  const scale = layer.scale || 1.0;
  const fitScale = Math.min(IMAGE_LAYER_FIT / baseW, IMAGE_LAYER_FIT / baseH);
  const w = layer.boxWidth || layer.width || (baseW * fitScale * scale);
  const h = layer.boxHeight || layer.height || (baseH * fitScale * scale);
  return { baseW, baseH, fitScale, scale, w, h };
};

// A part of a picture, as shares of it.
interface PartOf { x: number; y: number; width: number; height: number }

// The scale (a layer's `scale`) at which a picture of natural size `w` x `h` fits a box (the
// canvas's image area) whole, as large as it can be: the picture is first sized to IMAGE_LAYER_FIT
// on its longer side (scale 1), as getImageLayerBox does.
export const fitLayerScale = (natural: { w: number; h: number }, area: { w: number; h: number }): number => {
  const w = Math.max(1, natural.w);
  const h = Math.max(1, natural.h);
  const fitScale = Math.min(IMAGE_LAYER_FIT / w, IMAGE_LAYER_FIT / h);
  return Math.min(area.w / (w * fitScale), area.h / (h * fitScale));
};

// A photo layer's look to fit, fill or stretch into a box (a grid panel, `w` x `h` canvas pixels),
// as a patch: 'fit' shows the whole picture inside it (no crop, no set box, the scale that fits);
// 'fill' covers it exactly (the box is the panel, the picture cropped, centred, to the panel's shape,
// drawn stretched into it, so nothing spills out); 'stretch' is the whole picture pulled to the
// panel's shape (the box is the panel, no crop). Its place (x, y) is the caller's: the panel's middle.
export const panelPlacement = (
  natural: { w: number; h: number },
  box: { w: number; h: number },
  mode: 'fit' | 'fill' | 'stretch'
): { scale: number; crop: { x: number; y: number; width: number; height: number } | null; boxWidth?: number; boxHeight?: number; width?: number; height?: number; fitMode: 'stretch'; rotation: 0 } => {
  const w = Math.max(1, natural.w);
  const h = Math.max(1, natural.h);
  const base = { width: undefined, height: undefined, fitMode: 'stretch' as const, rotation: 0 as const };
  if (mode === 'fit') return { ...base, scale: fitLayerScale(natural, box), crop: null, boxWidth: undefined, boxHeight: undefined };
  if (mode === 'stretch') {
    const fitScale = Math.min(IMAGE_LAYER_FIT / w, IMAGE_LAYER_FIT / h);
    return { ...base, scale: box.w / (w * fitScale), crop: null, boxWidth: box.w, boxHeight: box.h };
  }
  const boxAspect = box.w / Math.max(1, box.h);
  const imgAspect = w / h;
  // Keep the middle of the picture: trim its sides (a wider picture) or its top and bottom.
  const crop = imgAspect > boxAspect
    ? { x: (1 - boxAspect / imgAspect) / 2, y: 0, width: boxAspect / imgAspect, height: 1 }
    : { x: 0, y: (1 - imgAspect / boxAspect) / 2, width: 1, height: imgAspect / boxAspect };
  const fitScale = Math.min(IMAGE_LAYER_FIT / w, IMAGE_LAYER_FIT / h);
  // The scale that gives the cropped picture the box's width (so it matches if the box is cleared).
  const scale = box.w / (w * fitScale * crop.width);
  return { ...base, scale, crop, boxWidth: box.w, boxHeight: box.h };
};

/** A photo layer showing `next` of its picture where it showed `was`: what is left stays where it was, as big as it was.
    `stage`: the canvas's width and the picture's height, which x and y are shares of. */
export const cropPlacement = (
  layer: MemeImageLayer,
  natural: { w: number; h: number },
  was: PartOf,
  next: PartOf,
  stage: { w: number; h: number } | null
): Pick<MemeImageLayer, 'x' | 'y'> & { width: number; height: number; boxWidth: number; boxHeight: number } => {
  const fit = Math.min(IMAGE_LAYER_FIT / natural.w, IMAGE_LAYER_FIT / natural.h) * (layer.scale || 1);
  // The whole picture at the size the layer shows its part.
  const w = (layer.boxWidth || layer.width || natural.w * fit * was.width) / was.width;
  const h = (layer.boxHeight || layer.height || natural.h * fit * was.height) / was.height;
  const size = { width: next.width * w, height: next.height * h };
  const dx = (next.x + next.width / 2 - was.x - was.width / 2) * w * (layer.flipX ? -1 : 1);
  const dy = (next.y + next.height / 2 - was.y - was.height / 2) * h * (layer.flipY ? -1 : 1);
  const a = ((layer.rotation || 0) * Math.PI) / 180;
  return {
    x: layer.x + (stage ? (dx * Math.cos(a) - dy * Math.sin(a)) / stage.w : 0),
    y: layer.y + (stage ? (dx * Math.sin(a) + dy * Math.cos(a)) / stage.h : 0),
    ...size, boxWidth: size.width, boxHeight: size.height,
  };
};

// Canvas pixels per screen pixel: the selection handles are sized on screen, however big the canvas
// is drawn (1 where the canvas isn't on screen).
export const screenScaleOf = (canvas: { width: number; getBoundingClientRect?: () => { width: number } } | null | undefined): number => {
  const shown = canvas?.getBoundingClientRect?.().width;
  return canvas && shown ? canvas.width / Math.max(1, shown) : 1;
};

// How far above the frame the action pill's middle sits, in canvas pixels: 32 on screen, so the
// pill (34 tall) clears the frame.
export const rotateKnobGap = (screenScale = 1): number => Math.max(32, Math.round(32 * screenScale));

// The action pill beside a selected layer (render/handles.ts drawActionPill): Copy, Rotate and
// Delete side by side, this many screen pixels apart, on a pill this wide and tall. It turns with
// the layer.
export const PILL_STEP = 38;
export const PILL_W = PILL_STEP * 2 + 40;
export const PILL_H = 34;

// The pill's middle, from its layer's centre in the layer's own turned frame.
export interface PillSpot { dx: number; dy: number }

/** A layer's middle and turn, and the canvas its handles have to show on. */
export interface HandlePlace { cx: number; cy: number; rotation?: number; canvasW: number; canvasH: number; screenScale?: number }

// A spot moved just far enough for what is there, reaching `ex` across and `ey` down either side of it, to show whole.
const ontoCanvas = ({ cx, cy, rotation = 0, canvasW, canvasH }: HandlePlace, { dx, dy }: PillSpot, ex: number, ey: number): PillSpot => {
  const turn = (rotation * Math.PI) / 180;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const onto = (v: number, half: number, size: number) => (size < half * 2 ? size / 2 : Math.min(size - half, Math.max(half, v)));
  const [x, y] = [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
  const [mx, my] = [onto(x, ex, canvasW) - x, onto(y, ey, canvasH) - y];
  return { dx: dx + mx * cos + my * sin, dy: dy - mx * sin + my * cos };
};

/** Where the pill goes: straight above the frame (`hh`: half its height); under it where the canvas ends above it; and
    where neither has room, over the layer, as near the first as the canvas lets it. It slides sideways to stay on the
    canvas. (Drawn off the canvas it couldn't be seen or pressed: a meme's top text had no way to be turned.) */
export function pillSpot(place: HandlePlace & { hh: number }): PillSpot {
  const { hh, rotation = 0, screenScale = 1 } = place;
  const turn = (rotation * Math.PI) / 180;
  const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
  // Half the room the turned pill takes across and down, with a little to spare.
  const spare = 4 * screenScale;
  const at = (dy: number) => ontoCanvas(place, { dx: 0, dy },
    (PILL_W * cos + PILL_H * sin) * screenScale / 2 + spare, (PILL_W * sin + PILL_H * cos) * screenScale / 2 + spare);
  const away = hh + rotateKnobGap(screenScale);
  const above = at(-away);
  if (Math.abs(above.dy + away) <= spare) return above;
  const below = at(away);
  return Math.abs(below.dy - away) <= spare ? below : above;
}

/** Where the resize dot goes: on the corner at (dx, dy) from the layer's middle, or as near it as shows the dot whole. A
    photo that fills the canvas, or is bigger, would have it off the edge, out of sight and reach. (The dot is 8 pixels to
    its rim on screen; the rest clears the phone's rounded canvas corner.) */
export const dotSpot = (place: HandlePlace, dx: number, dy: number): PillSpot => {
  const room = 13 * (place.screenScale ?? 1);
  return ontoCanvas(place, { dx, dy }, room, room);
};
type DotAt = (dx: number, dy: number) => PillSpot;
const onCorner: DotAt = (dx, dy) => ({ dx, dy });

// A handle's touch radius: at least `r` canvas pixels and 22 on screen, but on a small layer never as far as its middle
// (`away`: how far the handle is from it), which is where a drag moves it.
const touch = (r: number, screenScale: number, away = Infinity) => Math.max(8, Math.min(Math.max(r, Math.round(22 * screenScale)), away * 0.62));

// The pill's three buttons. Each reaches halfway to the next.
const pillHandles = (cx: number, cy: number, spot: PillSpot, rotate: HandleType, screenScale: number): Handle[] => {
  const [x, y] = [cx + spot.dx, cy + spot.dy];
  const step = PILL_STEP * screenScale;
  const r = Math.max(14, Math.round((PILL_STEP / 2) * screenScale));
  return [
    { type: 'duplicate_layer', x: x - step, y, r },
    { type: rotate, x, y, r },
    { type: 'delete_layer', x: x + step, y, r },
  ];
};
// Straight above a frame, where there is nothing to keep clear of.
const above = (hh: number, screenScale: number): PillSpot => ({ dx: 0, dy: -(hh + rotateKnobGap(screenScale)) });

export const getStickerHandles = (stk: MemeSticker, cx: number, cy: number, screenScale = 1, spot?: PillSpot, dotAt = onCorner): Handle[] => {
  const size = getStickerBoxSize(stk);
  const hs = size / 2 + 6;
  const dot = dotAt(hs, hs);
  return [
    ...pillHandles(cx, cy, spot ?? above(hs, screenScale), 'rotate_sticker', screenScale),
    { type: 'resize_sticker_br', x: cx + dot.dx, y: cy + dot.dy, r: touch(24, screenScale, Math.hypot(dot.dx, dot.dy)) },
  ];
};

export const getCaptionHandles = (cx: number, cy: number, boxWidth: number, boxHeight: number, hitRadius: number, screenScale = 1, spot?: PillSpot, dotAt = onCorner): Handle[] => {
  const dot = dotAt(boxWidth / 2, boxHeight / 2);
  const leftX = cx - boxWidth / 2;
  const rightX = cx + boxWidth / 2;
  return [
    ...pillHandles(cx, cy, spot ?? above(boxHeight / 2, screenScale), 'rotate_caption', screenScale),
    { type: 'resize_caption_l', x: leftX, y: cy, r: hitRadius },
    { type: 'resize_caption_r', x: rightX, y: cy, r: hitRadius },
    { type: 'resize_caption_br', x: cx + dot.dx, y: cy + dot.dy, r: hitRadius },
  ];
};

// Face-swap layers keep their corner handles inside the oval; crop mode only has edge handles.
export const getImageLayerHandles = (layer: MemeImageLayer, cx: number, cy: number, w: number, h: number, screenScale = 1, spot?: PillSpot, dotAt = onCorner): Handle[] => {
  const hw = w / 2 + 6;
  const hh = h / 2 + 6;
  const t = (r: number, away?: number) => touch(r, screenScale, away);
  const pill = pillHandles(cx, cy, spot ?? above(hh, screenScale), 'rotate_imageLayer', screenScale);
  const dot = layer.isFaceMorph ? dotAt(hw * 0.72, hh * 0.72) : dotAt(hw, hh);
  if (layer.isFaceMorph) {
    return [
      ...pill,
      { type: 'resize_imageLayer_br', x: cx + dot.dx, y: cy + dot.dy, r: t(24) },
    ];
  }
  if (layer.fitMode === 'crop') {
    return [
      { type: 'resize_imageLayer_t', x: cx, y: cy - hh, r: t(24) },
      { type: 'resize_imageLayer_b', x: cx, y: cy + hh, r: t(24) },
      { type: 'resize_imageLayer_l', x: cx - hw, y: cy, r: t(24) },
      { type: 'resize_imageLayer_r', x: cx + hw, y: cy, r: t(24) },
    ];
  }
  const { across, down } = stretchHandles(w, h, screenScale);
  return [
    ...pill,
    { type: 'resize_imageLayer_br', x: cx + dot.dx, y: cy + dot.dy, r: t(22, Math.hypot(dot.dx, dot.dy)) },
    ...(down ? [
      { type: 'resize_imageLayer_t' as const, x: cx, y: cy - hh, r: t(22, hh) },
      { type: 'resize_imageLayer_b' as const, x: cx, y: cy + hh, r: t(22, hh) },
    ] : []),
    ...(across ? [
      { type: 'resize_imageLayer_l' as const, x: cx - hw, y: cy, r: t(22, hw) },
      { type: 'resize_imageLayer_r' as const, x: cx + hw, y: cy, r: t(22, hw) },
    ] : []),
  ];
};

/** Whether a photo is big enough on screen for the bars that stretch it across and down: on a small one they would leave
    nowhere to take hold of it. (Its corner still resizes it.) */
export const stretchHandles = (w: number, h: number, screenScale = 1): { across: boolean; down: boolean } => ({ across: w >= 72 * screenScale, down: h >= 72 * screenScale });

// The first handle in reach of `p`, or (closest) the nearest one in reach.
export const findHandle = (p: Point, handles: Handle[], { closest = false }: { closest?: boolean } = {}): Handle | null => {
  let best: Handle | null = null;
  let bestDist = Infinity;
  for (const h of handles) {
    const dist = Math.hypot(p.x - h.x, p.y - h.y);
    if (dist > h.r) continue;
    if (!closest) return h;
    if (dist < bestDist) { bestDist = dist; best = h; }
  }
  return best;
};

// A multi-image layout: its id (e.g. '2-vert'), how many panels it has, and a custom grid's
// columns and rows (layout/panels).
export type LayoutDef = PanelLayout;

// Which panel of a multi-image layout (activeLayoutDef) contains `coords`, or -1.
export const findSlotAt = (coords: Point, layoutDef: LayoutDef, { canvasW, canvasH, headerExtH }: { canvasW: number; canvasH: number; headerExtH: number }): number =>
  panelRects(layoutDef).findIndex((r) => inPanel(r, coords.x / canvasW, (coords.y - headerExtH) / canvasH));
