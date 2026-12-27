// A picture to cut round: an image (cached by its URL) or a canvas painted for this frame.
type Picture = CanvasImageSource & { src?: string; currentSrc?: string };

const dieCutSilhouetteCache = new Map<string, HTMLCanvasElement>();

// The picture's shape filled with the border colour. Pictures with a URL are cached by it; one
// without (a canvas painted for this frame, such as a die-cut photo layer) is made fresh each time.
export function getOrCreateDieCutSilhouette(imgSource: Picture, color: string, width: number, height: number): HTMLCanvasElement {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const srcKey = imgSource.src || imgSource.currentSrc || null;
  const key = srcKey && `${srcKey}_${color}_${w}_${h}`;
  if (key && dieCutSilhouetteCache.has(key)) {
    return dieCutSilhouetteCache.get(key)!;
  }
  const silCanvas = document.createElement('canvas');
  silCanvas.width = w;
  silCanvas.height = h;
  const sCtx = silCanvas.getContext('2d')!;
  sCtx.drawImage(imgSource, 0, 0, w, h);
  sCtx.globalCompositeOperation = 'source-in';
  sCtx.fillStyle = color;
  sCtx.fillRect(0, 0, w, h);
  if (!key) return silCanvas;

  if (dieCutSilhouetteCache.size > 80) {
    const firstKey = dieCutSilhouetteCache.keys().next().value as string;
    const oldCanvas = dieCutSilhouetteCache.get(firstKey);
    if (oldCanvas) {
      oldCanvas.width = 0;
      oldCanvas.height = 0;
    }
    dieCutSilhouetteCache.delete(firstKey);
  }
  dieCutSilhouetteCache.set(key, silCanvas);
  return silCanvas;
}

// With a drop shadow set, the sticker is painted on its own first and put down in one go: piece by piece, each of its
// pieces would cast the shadow on the ones under it, and the border would come out dark. False when there is no shadow.
function inOnePiece(ctx: CanvasRenderingContext2D, width: number, height: number, paint: (c: CanvasRenderingContext2D) => void): boolean {
  if (!ctx.shadowBlur && !ctx.shadowOffsetX && !ctx.shadowOffsetY) return false;
  const t = ctx.getTransform?.();
  const k = t ? Math.min(4, Math.max(1, Math.hypot(t.a, t.b))) : 1;
  const whole = document.createElement('canvas');
  whole.width = Math.ceil(width * k);
  whole.height = Math.ceil(height * k);
  const c = whole.getContext('2d');
  if (!c) return false;
  c.scale(k, k);
  c.translate(width / 2, height / 2);
  paint(c);
  ctx.drawImage(whole, -width / 2, -height / 2, width, height);
  return true;
}

export function renderDieCutImage(ctx: CanvasRenderingContext2D, img: Picture, drawW: number, drawH: number, borderColor = '#ffffff', borderWidth = 6): void {
  const room = Math.ceil(Math.max(2, borderWidth) + 12) * 2;
  if (inOnePiece(ctx, drawW + room, drawH + room, (c) => renderDieCutImage(c, img, drawW, drawH, borderColor, borderWidth))) return;
  const sil = getOrCreateDieCutSilhouette(img, borderColor, drawW, drawH);
  const R = Math.max(2, borderWidth);
  const steps = Math.min(24, Math.max(12, Math.round(R * 3)));

  // 1. Soft realistic vinyl sticker drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  ctx.drawImage(sil, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  // 2. Multi-angle radial dilation stamp for solid, crisp, opaque vinyl border
  ctx.save();
  for (let i = 0; i < steps; i++) {
    const angle = (i * 2 * Math.PI) / steps;
    const ox = Math.cos(angle) * R;
    const oy = Math.sin(angle) * R;
    ctx.drawImage(sil, -drawW / 2 + ox, -drawH / 2 + oy, drawW, drawH);
  }
  if (R > 3) {
    const midR = R * 0.55;
    const midSteps = Math.min(16, Math.max(8, Math.round(steps * 0.6)));
    for (let i = 0; i < midSteps; i++) {
      const angle = (i * 2 * Math.PI) / midSteps;
      const ox = Math.cos(angle) * midR;
      const oy = Math.sin(angle) * midR;
      ctx.drawImage(sil, -drawW / 2 + ox, -drawH / 2 + oy, drawW, drawH);
    }
  }
  ctx.restore();

  // 3. Draw the original graphic on top
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
}

export function renderDieCutEmoji(ctx: CanvasRenderingContext2D, emoji: string, fontSize: number, borderColor = '#ffffff', borderWidth = 6): void {
  const pad = Math.ceil(fontSize * 0.4);
  const fullW = Math.ceil(fontSize * 1.5 + pad * 2);
  const fullH = Math.ceil(fontSize * 1.5 + pad * 2);
  if (inOnePiece(ctx, fullW + borderWidth * 2, fullH + borderWidth * 2, (c) => renderDieCutEmoji(c, emoji, fontSize, borderColor, borderWidth))) return;

  const offCanvas = document.createElement('canvas');
  offCanvas.width = fullW;
  offCanvas.height = fullH;
  const oCtx = offCanvas.getContext('2d')!;
  oCtx.font = `${fontSize}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
  oCtx.textAlign = 'center';
  oCtx.textBaseline = 'middle';
  oCtx.fillText(emoji, fullW / 2, fullH / 2);

  const sil = getOrCreateDieCutSilhouette(offCanvas, borderColor, fullW, fullH);
  const R = Math.max(2, borderWidth);
  const steps = Math.min(24, Math.max(12, Math.round(R * 3)));
  const cx = -fullW / 2;
  const cy = -fullH / 2;

  // 1. Soft shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  ctx.drawImage(sil, cx, cy);
  ctx.restore();

  // 2. Radial stamp
  ctx.save();
  for (let i = 0; i < steps; i++) {
    const angle = (i * 2 * Math.PI) / steps;
    const ox = Math.cos(angle) * R;
    const oy = Math.sin(angle) * R;
    ctx.drawImage(sil, cx + ox, cy + oy);
  }
  if (R > 3) {
    const midR = R * 0.55;
    for (let i = 0; i < 8; i++) {
      const angle = (i * 2 * Math.PI) / 8;
      const ox = Math.cos(angle) * midR;
      const oy = Math.sin(angle) * midR;
      ctx.drawImage(sil, cx + ox, cy + oy);
    }
  }
  ctx.restore();

  // 3. Draw emoji on top
  ctx.drawImage(offCanvas, cx, cy);
}
