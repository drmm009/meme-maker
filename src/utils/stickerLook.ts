// A video sticker's look, drawn by the image editor's sticker painting (canvas/draw/dieCut and
// layerLook): its die-cut border and drop shadow. The look is drawn once into a picture with room
// round the sticker for them, and that is drawn past the sticker's box (stickerNodeAttrs on the
// preview and the frame-by-frame export, stickerLookFile for FFmpeg): the sticker keeps its size.
import type Konva from 'konva';
import type { Placed } from '../model/videoProject';
import { renderDieCutImage } from '../components/canvas/draw/dieCut';
import { applyShadow } from '../components/canvas/draw/layerLook';
import { clipCrop } from './clipCrop';
import { isGifUrl } from './gif';
import { grownBox } from './photoLook';

export const DEFAULT_DIECUT_WIDTH = 6;
// The picture's longest side at most, in pixels.
const MAX_SIDE = 1024;
const MAX_CACHED = 8;

export interface StickerLook extends Placed {
  type?: string;
  url?: string;
  isGif?: boolean;
  dieCut?: boolean;
  dieCutColor?: string;
  // In stage units, as are the shadow's.
  dieCutWidth?: number;
  shadowSize?: number;
  shadowColor?: string;
}

// GIF stickers play their frames as they are: no border or shadow.
export const isGifSticker = (item: StickerLook): boolean => Boolean(item.isGif || isGifUrl(item.url));

export const hasStickerLook = (item: StickerLook): boolean =>
  item.type === 'sticker' && !isGifSticker(item) && (Boolean(item.dieCut) || (item.shadowSize || 0) > 0);

type Source = HTMLImageElement | HTMLCanvasElement;
const sizeOf = (img: Source) => ({
  w: (img as HTMLImageElement).naturalWidth || img.width,
  h: (img as HTMLImageElement).naturalHeight || img.height,
});

// The look: its picture, and where the sticker is in it (`w` x `h` pixels, that far from its corner).
interface Look { canvas: HTMLCanvasElement; left: number; top: number; w: number; h: number }

// Looks by source (a sticker resized gets a border and shadow of the same stage size).
const cache = new WeakMap<Source, Map<string, Look>>();

// The part of the picture on show, the way round it's shown.
function shownPart(img: Source, item: StickerLook, w: number, h: number): Source {
  const crop = clipCrop(item);
  const natural = sizeOf(img);
  if (crop.width > 0.999 && crop.height > 0.999 && !item.flipX && !item.flipY) return img;
  const part = document.createElement('canvas');
  part.width = w;
  part.height = h;
  const ctx = part.getContext('2d') as CanvasRenderingContext2D;
  ctx.translate(item.flipX ? w : 0, item.flipY ? h : 0);
  ctx.scale(item.flipX ? -1 : 1, item.flipY ? -1 : 1);
  // An SVG may have no size of its own to crop by: then all of it, larger than the part.
  if (natural.w && natural.h) ctx.drawImage(img, crop.x * natural.w, crop.y * natural.h, crop.width * natural.w, crop.height * natural.h, 0, 0, w, h);
  else ctx.drawImage(img, (-crop.x / crop.width) * w, (-crop.y / crop.height) * h, w / crop.width, h / crop.height);
  return part;
}

export function stickerLook(img: Source, item: StickerLook): Look {
  const natural = sizeOf(img);
  // Its size on the stage, which border and shadow sizes are measured against.
  const shownW = Math.max(1, (item.width || natural.w || 200) * (item.scaleX || 1));
  const shownH = Math.max(1, (item.height || natural.h || 200) * (item.scaleY || 1));
  // Picture pixels per stage unit: sharp at twice its stage size, never past MAX_SIDE.
  const perUnit = Math.min(2, MAX_SIDE / Math.max(shownW, shownH));
  const w = Math.max(1, Math.round(shownW * perUnit));
  const h = Math.max(1, Math.round(shownH * perUnit));
  const border = item.dieCut ? (item.dieCutWidth ?? DEFAULT_DIECUT_WIDTH) * perUnit : 0;
  const shadow = (item.shadowSize || 0) * perUnit;
  const color = item.dieCutColor || '#ffffff';
  const key = JSON.stringify([w, h, Boolean(item.dieCut), color, Math.round(border * 4), Math.round(shadow * 4), item.shadowColor || '', item.crop || 0, Boolean(item.flipX), Boolean(item.flipY)]);
  let byLook = cache.get(img);
  const hit = byLook?.get(key);
  if (hit) return hit;

  // Room for the border, the die-cut's own soft shadow and the drop shadow (which falls down).
  const side = Math.ceil(border + (item.dieCut ? 10 : 0) + shadow * 1.4);
  const below = side + Math.ceil(shadow * 0.4);
  const canvas = document.createElement('canvas');
  canvas.width = w + side * 2;
  canvas.height = h + side + below;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.translate(side + w / 2, side + h / 2);
  applyShadow(ctx, { shadowSize: shadow, shadowColor: item.shadowColor });
  const part = shownPart(img, item, w, h);
  if (item.dieCut) renderDieCutImage(ctx, part, w, h, color, border);
  else ctx.drawImage(part, -w / 2, -h / 2, w, h);
  const look = { canvas, left: side, top: side, w, h };

  if (!byLook) {
    byLook = new Map();
    cache.set(img, byLook);
  }
  byLook.set(key, look);
  if (byLook.size > MAX_CACHED) byLook.delete(byLook.keys().next().value as string);
  return look;
}

// The node's look over its box and the room round it.
function drawLook(context: Konva.Context, shape: Konva.Shape): void {
  const look = shape.getAttr('stickerLook') as Look | undefined;
  if (!look) return;
  const x = shape.width() / look.w;
  const y = shape.height() / look.h;
  context.drawImage(look.canvas, -look.left * x, -look.top * y, look.canvas.width * x, look.canvas.height * y);
}

/** Attributes for a sticker's node: its look's drawing (crop and flips included) while it has one. */
export const stickerNodeAttrs = (look: Look | null) => (look ? { sceneFunc: drawLook, stickerLook: look } : { stickerLook: undefined });

/** The look for the FFmpeg export: its PNG, and the clip's box grown to hold it (`patch`). */
export async function stickerLookFile(url: string, item: StickerLook): Promise<{ data: Uint8Array; patch: Partial<Placed> } | null> {
  const img = new Image();
  if (!url.startsWith('blob:') && !url.startsWith('data:')) img.crossOrigin = 'anonymous';
  img.src = url;
  await img.decode();
  const { canvas, left, top, w } = stickerLook(img, item);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  const perUnit = w / Math.max(1, (item.width || w) * (item.scaleX || 1));
  return blob ? { data: new Uint8Array(await blob.arrayBuffer()), patch: grownBox(item, canvas, { left, top }, perUnit) } : null;
}
