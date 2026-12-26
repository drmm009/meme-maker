import { drawLayerDot, drawLayerPill, drawLockedFrame, drawSelectionBox } from './handles';
import { renderDieCutEmoji, renderDieCutImage } from '../draw/dieCut';
import { applyShadow, compositeFor } from '../draw/layerLook';
import type { MemeSticker } from '../../../model/memeDocument';
import { pictureAt, type LayerPaintOptions } from './sceneTypes';

interface StickerOptions extends LayerPaintOptions {
  layer: MemeSticker;
  getStickerCenterY: (stk: MemeSticker) => number;
}

export function paintSticker({
  activeLayerId, baseImgRef, canvas, dragTarget, getStickerCenterY, imageCacheRef, isDrawingMode, layer,
  loadingMediaRef, renderCanvas, reportActiveBox, reportBox, setActiveHandleDrawer, targetCtx
}: StickerOptions): void {
  const stk = layer;

const sx = stk.x * canvas.width;
const sy = getStickerCenterY(stk);
targetCtx.save();
targetCtx.translate(sx, sy);
if (stk.rotation) targetCtx.rotate(stk.rotation * Math.PI / 180);
if (stk.flipX || stk.flipY) targetCtx.scale(stk.flipX ? -1 : 1, stk.flipY ? -1 : 1);

const stkSize = (stk.scale || 1.0) * 52;
targetCtx.font = `${stkSize}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
targetCtx.textAlign = 'center';
targetCtx.textBaseline = 'middle';

reportBox?.(stk.id, { x: sx, y: sy, w: stkSize, h: stkSize });
if (stk.id === activeLayerId && !isDrawingMode) {
  const rot = stk.rotation || 0;
  reportActiveBox?.({ x: sx, y: sy, w: stkSize + 12, h: stkSize + 12, rotation: rot });
  setActiveHandleDrawer((uiCtx) => {
    uiCtx.save();
    uiCtx.translate(sx, sy);
    if (rot) uiCtx.rotate(rot * Math.PI / 180);
    if (stk.locked) {
      drawLockedFrame(uiCtx, stkSize + 12, stkSize + 12);
      uiCtx.restore();
      return;
    }
    const hs = stkSize / 2 + 6;

    // The frame, the resize dot and the action pill. (No side bars: a sticker isn't stretched.)
    drawSelectionBox(uiCtx, -hs, -hs, stkSize + 12, stkSize + 12, 10);
    drawLayerDot(uiCtx, stk, sx, sy, hs, hs);
    drawLayerPill(uiCtx, stk, sx, sy, hs, dragTarget?.current);

    uiCtx.restore();
  });
}

// Opacity, blend mode and shadow apply to the sticker (not its selection UI, drawn on its own).
if (stk.opacity !== undefined) targetCtx.globalAlpha = stk.opacity;
targetCtx.globalCompositeOperation = compositeFor(stk);
applyShadow(targetCtx, stk);

if (stk.url || stk.imageUrl) {
  const imgUrl = (stk.url || stk.imageUrl)!;
  // A canvas (a moving sticker's frame) has no complete or natural size: it is always ready.
  const cached = pictureAt(imageCacheRef.current, imgUrl) as (HTMLImageElement & Partial<HTMLCanvasElement>) | undefined;
  if (cached && (cached.complete && (cached.naturalWidth || cached.width))) {
    const aspect = (cached.naturalWidth || cached.width) / ((cached.naturalHeight || cached.height) || 1);
    const drawW = aspect >= 1 ? stkSize : stkSize * aspect;
    const drawH = aspect >= 1 ? stkSize / aspect : stkSize;
    if (stk.dieCut) {
      renderDieCutImage(targetCtx, cached, drawW, drawH, stk.dieCutColor || '#ffffff', stk.dieCutWidth || 6);
    } else {
      targetCtx.drawImage(cached, -drawW / 2, -drawH / 2, drawW, drawH);
    }
  } else {
    if (loadingMediaRef && !loadingMediaRef.current[imgUrl]) {
      loadingMediaRef.current[imgUrl] = true;
      const newImg = new Image();
      if (imgUrl && !imgUrl.startsWith('blob:') && !imgUrl.startsWith('data:')) newImg.crossOrigin = 'anonymous';
      newImg.onload = () => {
        imageCacheRef.current[imgUrl] = newImg;
        renderCanvas(baseImgRef?.current ?? null);
      };
      newImg.src = imgUrl;
    }
  }
} else if (stk.emoji) {
  if (stk.dieCut) {
    renderDieCutEmoji(targetCtx, stk.emoji, stkSize, stk.dieCutColor || '#ffffff', stk.dieCutWidth || 6);
  } else {
    targetCtx.fillText(stk.emoji, 0, 0);
  }
}
targetCtx.restore();
}
