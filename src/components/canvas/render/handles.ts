import { PILL_H, PILL_STEP, PILL_W, dotSpot, pillSpot, screenScaleOf, type HandlePlace, type PillSpot } from '../interaction/layerBoxes';
import type { Dragged } from './sceneTypes';

// Selection UI drawn over the active layer: an orange rounded frame, a white dot ringed in orange on
// its bottom-right corner (resize; always whole on the canvas), slim white bars ringed in orange on its sides (stretch), and a
// dark action pill floating above it (under it by the canvas's top edge): Copy, Rotate (drag it) and a red
// Delete, as phone story editors do. The video editor's selection has the same look (video-editor/preview/selectionStyle.ts).
export const THEME_CORAL = '#ff5a36';
// On a maker's editing screen the frame, badges and snapping guides are in the maker's colour, in the shade that shows
// on any picture: --mk-mid, on the `data-maker` the canvas sits in (makers/makerColours.css).
export const accentOf = (ctx: { canvas?: Partial<Pick<HTMLCanvasElement, 'closest'>> | null } | null | undefined): string => {
  const screen = ctx?.canvas?.closest?.('[data-maker]');
  return (screen && getComputedStyle(screen).getPropertyValue('--mk-mid').trim()) || THEME_CORAL;
};
const DELETE_RED = '#ff6b61';
const PILL_BG = 'rgba(28, 28, 30, 0.94)';
const PILL_RULE = 'rgba(255, 255, 255, 0.22)';
const RING = 'rgba(0, 0, 0, 0.12)';
const LOCK = '#f59e0b';
// Lucide's copy, rotate-cw, lock and trash-2 (24-unit box).
const COPY_ICON = 'M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2zM4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2';
const ROTATE_ICON = 'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5';
const LOCK_ICON = 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM7 11V7a5 5 0 0 1 10 0v4';
const TRASH_ICON = 'M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6';
// Sizes below are screen pixels, turned into canvas pixels by the canvas's on-screen scale (the
// hit test's own: interaction/layerBoxes' screenScaleOf), so the handles are as big on a phone as
// the video editor's however big the canvas is.
const FRAME_RADIUS = 10;

export const THEME_BADGE_BG = '#ffffff';

const unit = (uiCtx: CanvasRenderingContext2D) => screenScaleOf(uiCtx.canvas);

// A soft shadow under a disc or pill.
const softShadow = (uiCtx: CanvasRenderingContext2D, k: number) => {
  uiCtx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  uiCtx.shadowBlur = 6 * k;
  uiCtx.shadowOffsetY = 1 * k;
};

// A Lucide icon, `size` across, centred on (x, y).
const drawIcon = (uiCtx: CanvasRenderingContext2D, path: string, x: number, y: number, size: number, colour: string) => {
  if (typeof Path2D === 'undefined') return;
  uiCtx.save();
  uiCtx.shadowColor = 'transparent';
  uiCtx.translate(x - size / 2, y - size / 2);
  uiCtx.scale(size / 24, size / 24);
  uiCtx.strokeStyle = colour;
  uiCtx.lineWidth = 2.2;
  uiCtx.lineCap = 'round';
  uiCtx.lineJoin = 'round';
  uiCtx.stroke(new Path2D(path));
  uiCtx.restore();
};

// 1. Selection box: an orange rounded frame with a soft dark shadow. `radius` is in screen pixels
// unless `onScreen` is false (a caller that has already scaled it).
export const drawSelectionBox = (uiCtx: CanvasRenderingContext2D, bx: number, by: number, bw: number, bh: number, radius = FRAME_RADIUS, { onScreen = true } = {}): void => {
  const k = unit(uiCtx);
  uiCtx.save();
  uiCtx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  uiCtx.shadowBlur = 6 * k;
  uiCtx.shadowOffsetY = 0;
  uiCtx.strokeStyle = accentOf(uiCtx);
  uiCtx.lineWidth = 2 * k;
  uiCtx.beginPath();
  if (uiCtx.roundRect) {
    uiCtx.roundRect(bx, by, bw, bh, onScreen ? radius * k : radius);
  } else {
    uiCtx.rect(bx, by, bw, bh);
  }
  uiCtx.stroke();
  uiCtx.restore();
};

// 2. Resize (bottom-right): a white dot ringed in the frame's colour, sitting on the corner.
export const drawResizeHandle = (uiCtx: CanvasRenderingContext2D, hx: number, hy: number): void => {
  const k = unit(uiCtx);
  uiCtx.save();
  softShadow(uiCtx, k);
  uiCtx.beginPath();
  uiCtx.arc(hx, hy, 7 * k, 0, Math.PI * 2);
  uiCtx.fillStyle = THEME_BADGE_BG;
  uiCtx.fill();
  uiCtx.shadowColor = 'transparent';
  uiCtx.strokeStyle = accentOf(uiCtx);
  uiCtx.lineWidth = 2.5 * k;
  uiCtx.stroke();
  uiCtx.restore();
};

// 3. Side stretch handle: a slim white bar ringed in the frame's colour, on the frame's line.
export const drawSideHandle = (uiCtx: CanvasRenderingContext2D, hx: number, hy: number, isVertical = true): void => {
  const k = unit(uiCtx);
  const w = (isVertical ? 6 : 18) * k;
  const h = (isVertical ? 18 : 6) * k;
  uiCtx.save();
  softShadow(uiCtx, k);
  uiCtx.beginPath();
  if (uiCtx.roundRect) {
    uiCtx.roundRect(hx - w / 2, hy - h / 2, w, h, 3 * k);
  } else {
    uiCtx.rect(hx - w / 2, hy - h / 2, w, h);
  }
  uiCtx.fillStyle = THEME_BADGE_BG;
  uiCtx.fill();
  uiCtx.shadowColor = 'transparent';
  uiCtx.strokeStyle = accentOf(uiCtx);
  uiCtx.lineWidth = 1.5 * k;
  uiCtx.stroke();
  uiCtx.restore();
};

// 4. The action pill, in the layer's turned frame about its centre, so it turns with the layer: a dark
// pill with Copy, Rotate and a red Delete, hairlines between them. Where it sits (`spot`), and how far
// each one's tap reaches, is the hit test's (interaction/layerBoxes' pillSpot, pillHandles).
export const drawActionPill = (uiCtx: CanvasRenderingContext2D, spot: PillSpot): void => {
  const k = unit(uiCtx);
  const step = PILL_STEP * k;
  const h = PILL_H * k;
  const w = PILL_W * k;
  uiCtx.save();
  // From here the pill is drawn about its own middle.
  uiCtx.translate(spot.dx, spot.dy);
  uiCtx.save();
  uiCtx.shadowColor = 'rgba(0, 0, 0, 0.4)';
  uiCtx.shadowBlur = 10 * k;
  uiCtx.shadowOffsetY = 2 * k;
  uiCtx.beginPath();
  if (uiCtx.roundRect) uiCtx.roundRect(-w / 2, -h / 2, w, h, h / 2);
  else uiCtx.rect(-w / 2, -h / 2, w, h);
  uiCtx.fillStyle = PILL_BG;
  uiCtx.fill();
  uiCtx.shadowColor = 'transparent';
  uiCtx.strokeStyle = PILL_RULE;
  uiCtx.lineWidth = k;
  uiCtx.beginPath();
  for (const dx of [-step / 2, step / 2]) {
    uiCtx.moveTo(dx, -8 * k);
    uiCtx.lineTo(dx, 8 * k);
  }
  uiCtx.stroke();
  uiCtx.restore();
  drawIcon(uiCtx, COPY_ICON, -step, 0, 16 * k, THEME_BADGE_BG);
  drawIcon(uiCtx, ROTATE_ICON, 0, 0, 17 * k, THEME_BADGE_BG);
  drawIcon(uiCtx, TRASH_ICON, step, 0, 17 * k, DELETE_RED);
  uiCtx.restore();
};

const placeOn = (uiCtx: CanvasRenderingContext2D, layer: { rotation?: number }, cx: number, cy: number): HandlePlace =>
  ({ cx, cy, rotation: layer.rotation || 0, canvasW: uiCtx.canvas?.width ?? Infinity, canvasH: uiCtx.canvas?.height ?? Infinity, screenScale: unit(uiCtx) });

// The resize dot of a layer at (cx, cy) whose corner is (hx, hy) from that, on the corner or as near as the canvas lets it.
export const drawLayerDot = (uiCtx: CanvasRenderingContext2D, layer: { rotation?: number }, cx: number, cy: number, hx: number, hy: number): void => {
  const at = dotSpot(placeOn(uiCtx, layer, cx, cy), hx, hy);
  drawResizeHandle(uiCtx, at.dx, at.dy);
};

// The pill of a layer at (cx, cy) whose frame is `hh` high either side of that. While its Rotate is dragged it keeps the
// side it was on, under the finger, rather than changing over as the layer turns.
export const drawLayerPill = (uiCtx: CanvasRenderingContext2D, layer: { id: string; rotation?: number }, cx: number, cy: number, hh: number, drag?: Dragged | null): void => {
  const held = drag?.id === layer.id && drag.type.startsWith('rotate_') ? drag.pill : undefined;
  drawActionPill(uiCtx, held ?? pillSpot({ ...placeOn(uiCtx, layer, cx, cy), hh }));
};

// A locked layer: a dashed amber frame and a small padlock on its top edge, with nothing to grab (the Layers sheet and the
// layer's tools unlock it).
export const drawLockedFrame = (uiCtx: CanvasRenderingContext2D, w: number, h: number): void => {
  const k = unit(uiCtx);
  uiCtx.save();
  uiCtx.strokeStyle = LOCK;
  uiCtx.lineWidth = 2 * k;
  uiCtx.setLineDash([5 * k, 4 * k]);
  uiCtx.strokeRect(-w / 2, -h / 2, w, h);
  uiCtx.setLineDash([]);
  uiCtx.beginPath();
  uiCtx.arc(0, -h / 2, 13 * k, 0, Math.PI * 2);
  uiCtx.fillStyle = LOCK;
  uiCtx.fill();
  drawIcon(uiCtx, LOCK_ICON, 0, -h / 2, 14 * k, '#1a1204');
  uiCtx.restore();
};

// A round grab point (a shape's end or corner), radius `r` in canvas pixels.
export const drawPointHandle = (uiCtx: CanvasRenderingContext2D, hx: number, hy: number, r: number): void => {
  uiCtx.save();
  uiCtx.shadowColor = 'rgba(0, 0, 0, 0.3)';
  uiCtx.shadowBlur = r * 0.7;
  uiCtx.beginPath();
  uiCtx.arc(hx, hy, r, 0, Math.PI * 2);
  uiCtx.fillStyle = THEME_BADGE_BG;
  uiCtx.fill();
  uiCtx.shadowColor = 'transparent';
  uiCtx.strokeStyle = RING;
  uiCtx.lineWidth = Math.max(1, r * 0.12);
  uiCtx.stroke();
  uiCtx.restore();
};
