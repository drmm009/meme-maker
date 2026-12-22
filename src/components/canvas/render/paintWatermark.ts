import { pictureAt, type CachedPicture, type MediaCache, type Redraw, type Ref, type Watermark } from './sceneTypes';

interface WatermarkOptions {
  baseImgRef?: Ref<CachedPicture | null> | null;
  canvas: { width: number; height: number };
  imageCacheRef?: Ref<MediaCache> | null;
  renderCanvas?: Redraw | null;
  targetCtx: CanvasRenderingContext2D;
  watermark?: Watermark | null;
}

export function paintWatermark({
  baseImgRef, canvas, imageCacheRef, renderCanvas, targetCtx, watermark
}: WatermarkOptions): void {
  // Render Watermark
  if (watermark?.enabled) {
    targetCtx.save();
    targetCtx.globalAlpha = watermark.opacity || 0.5;

    const pad = 20;

    const getPositions = (w: number, h: number) => {
      const pos = watermark.position || 'bottom-right';
      if (pos === 'bottom-right' || pos === 'br') return { x: canvas.width - pad - w, y: canvas.height - pad - h };
      if (pos === 'bottom-left' || pos === 'bl') return { x: pad, y: canvas.height - pad - h };
      if (pos === 'top-right' || pos === 'tr') return { x: canvas.width - pad - w, y: pad };
      if (pos === 'top-left' || pos === 'tl') return { x: pad, y: pad };
      return { x: pad, y: pad };
    };

    const imageUrl = watermark.imageUrl || '';
    const text = watermark.text || '';
    const hasImage = Boolean(imageUrl);
    const hasText = Boolean(text);

    // A logo not loaded yet (a new one, or a built-in one recoloured) loads once, then the
    // canvas paints again so it shows without waiting for the next edit.
    const wmImg = hasImage ? pictureAt(imageCacheRef?.current, imageUrl) : null;
    const loadingKey = `${imageUrl}#loading`;
    const cache = imageCacheRef?.current;
    if (hasImage && !wmImg && cache && !cache[loadingKey] && typeof Image !== 'undefined') {
      cache[loadingKey] = true;
      const img = new Image();
      img.onload = () => {
        cache[imageUrl] = img;
        delete cache[loadingKey];
        renderCanvas?.(baseImgRef?.current ?? null);
      };
      img.onerror = () => { delete cache[loadingKey]; };
      img.src = imageUrl;
    }

    if (hasImage && wmImg && hasText) {
      // Both Logo + Text side-by-side
      targetCtx.font = `bold ${watermark.size || 24}px Impact, sans-serif`;
      const fillColor = watermark.color || '#ffffff';
      targetCtx.fillStyle = fillColor;
      targetCtx.strokeStyle = fillColor === '#000000' ? '#ffffff' : '#000000';
      targetCtx.lineWidth = Math.max(2, (watermark.size || 24) / 10);
      targetCtx.textBaseline = 'middle';
      targetCtx.textAlign = 'left';

      const textMetrics = targetCtx.measureText(text);
      const textW = textMetrics.width;
      const h = watermark.size || 24;
      const iconH = h * 1.05;
      const iconW = (wmImg.width / (wmImg.height || 1)) * iconH;
      const gap = Math.max(6, (watermark.size || 24) * 0.28);
      const totalW = iconW + gap + textW;

      const { x, y } = getPositions(totalW, h);
      const midY = y + h / 2;

      targetCtx.drawImage(wmImg, x, midY - iconH / 2, iconW, iconH);
      targetCtx.strokeText(text, x + iconW + gap, midY);
      targetCtx.fillText(text, x + iconW + gap, midY);
    } else if (hasImage && wmImg) {
      const scale = (watermark.size || 24) * 3 / Math.max(wmImg.width, wmImg.height);
      const drawW = wmImg.width * scale;
      const drawH = wmImg.height * scale;
      const { x, y } = getPositions(drawW, drawH);
      targetCtx.drawImage(wmImg, x, y, drawW, drawH);
    } else if (hasText) {
      targetCtx.font = `bold ${watermark.size || 24}px Impact, sans-serif`;
      const fillColor = watermark.color || '#ffffff';
      targetCtx.fillStyle = fillColor;
      targetCtx.strokeStyle = fillColor === '#000000' ? '#ffffff' : '#000000';
      targetCtx.lineWidth = Math.max(2, (watermark.size || 24) / 10);
      targetCtx.textBaseline = 'top';
      targetCtx.textAlign = 'left';

      const textMetrics = targetCtx.measureText(text);
      const w = textMetrics.width;
      const h = watermark.size || 24;
      const { x, y } = getPositions(w, h);

      targetCtx.strokeText(text, x, y);
      targetCtx.fillText(text, x, y);
    }

    targetCtx.restore();
  }
}
