// Pictures on social cards: a tweet's attached photo, the Instagram post's photo and WhatsApp photo
// messages. Each keeps its own proportions within the app's limits, fills its box (cropping what
// overflows, as the apps do) and has rounded corners where the app rounds them.
import { setSocialCardImage, socialCardImageCache } from './shared';
import type { CardImage, ImageSize } from '../../../../model/memeDocument';

export const isCardImage = (v: unknown): v is CardImage =>
  Boolean(v && typeof v === 'object' && typeof (v as CardImage).url === 'string' && (v as CardImage).url);

const hasSize = (s: Partial<ImageSize> | null | undefined): s is ImageSize =>
  Boolean(s && Number(s.width) > 0 && Number(s.height) > 0);

export interface ImageFit {
  // Height over width, the flattest and the tallest the box may be.
  minRatio: number;
  maxRatio: number;
  // The box's shape when the picture's size isn't known (minRatio when unset).
  fallbackRatio?: number;
  // The tallest the box may be, in pixels (none when unset or not positive).
  maxH?: number;
}

// The height of a picture's box `boxW` wide: the picture's own shape, kept within the fit's limits.
export function cardImageHeight(size: Partial<ImageSize> | null | undefined, boxW: number, fit: ImageFit): number {
  const ratio = hasSize(size)
    ? Math.min(fit.maxRatio, Math.max(fit.minRatio, size.height / size.width))
    : (fit.fallbackRatio ?? fit.minRatio);
  let h = boxW * ratio;
  if (fit.maxH && fit.maxH > 0) h = Math.min(h, fit.maxH);
  return Math.max(1, Math.round(h));
}

// The part of a natW x natH picture that fills a boxW x boxH box: centred, the overflow cut off.
export function coverCrop(natW: number, natH: number, boxW: number, boxH: number): { sx: number; sy: number; sw: number; sh: number } {
  const boxAspect = boxW / boxH;
  if (natW / natH > boxAspect) {
    const sw = natH * boxAspect;
    return { sx: (natW - sw) / 2, sy: 0, sw, sh: natH };
  }
  const sh = natW / boxAspect;
  return { sx: 0, sy: (natH - sh) / 2, sw: natW, sh };
}

interface CachedImage {
  complete: boolean;
  naturalWidth: number;
  naturalHeight: number;
  width?: number;
  height?: number;
}

// The picture at `src` once it has loaded, else null; the first ask starts loading it, and the
// canvas redraws when it arrives.
export function loadedCardImage(src: string): CachedImage | null {
  let img = socialCardImageCache.get(src) as (HTMLImageElement | CachedImage | undefined);
  if (!img) {
    if (typeof Image === 'undefined') return null;
    const el = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) el.crossOrigin = 'anonymous';
    el.onload = () => {
      (globalThis as { __memeCanvasForceRender?: () => void }).__memeCanvasForceRender?.();
    };
    el.src = src;
    setSocialCardImage(src, el);
    img = el;
  }
  return img.complete && (img.naturalWidth || img.width) ? img : null;
}

// A rounded rectangle as the current path (not filled).
export function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The picture at `src` filling the box, corners rounded by `radius`. While it loads the box is
// filled with `placeholder` (when given). Returns whether the picture itself was drawn.
export function drawCardImage(
  ctx: CanvasRenderingContext2D,
  src: string,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  placeholder?: string,
): boolean {
  const img = loadedCardImage(src);
  if (!img && !placeholder) return false;
  ctx.save();
  roundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();
  let drawn = false;
  if (img) {
    const natW = img.naturalWidth || img.width || w;
    const natH = img.naturalHeight || img.height || h;
    const { sx, sy, sw, sh } = coverCrop(natW, natH, w, h);
    try {
      ctx.drawImage(img as CanvasImageSource, sx, sy, sw, sh, x, y, w, h);
      drawn = true;
    } catch {
      // A picture the browser can't draw leaves the placeholder.
    }
  }
  if (!drawn && placeholder) {
    ctx.fillStyle = placeholder;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
  return drawn;
}
