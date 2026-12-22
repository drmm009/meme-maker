import { THEME_BADGE_BG, accentOf, drawActionPill, drawResizeHandle, drawSelectionBox, drawSideHandle } from './handles';
import { getFilterCss, drawImageFiltered } from '../../../data/photoFilters';
import { applyShadow, compositeFor, cornerPx, isFramed, roundRectPath } from '../draw/layerLook';
import { applyPhotoEffects, hasPhotoEffects, blurredCopy } from '../draw/photoEffects';
import { renderDieCutImage } from '../draw/dieCut';
import { isVideoUrl } from '../../editor/memeEditorUtils';
import type { MemeImageLayer } from '../../../model/memeDocument';
import type { FilterSpec } from '../../../data/photoFilters';
import type { PhotoEffects } from '../draw/photoEffects';
import { pictureAt, type CachedPicture, type LayerPaintOptions } from './sceneTypes';

// A photo layer as painted: its filters (and photo effects) ride on it under either name, and a
// die-cut photo gets a sticker's border.
type PaintedImageLayer = MemeImageLayer & {
  filters?: FilterSpec & PhotoEffects;
  filter?: FilterSpec & PhotoEffects;
  dieCut?: boolean;
  dieCutColor?: string;
  dieCutWidth?: number;
};

// A photo's blurred background with its subject on top, kept while its inputs stay the same.
interface PortraitMemo {
  cached: CachedPicture;
  subject: CachedPicture;
  bgBlur: number;
  filterKey: string;
  canvas: HTMLCanvasElement;
}

interface ImageLayerOptions extends LayerPaintOptions {
  layer: PaintedImageLayer;
  getImageLayerCenterY: (img: MemeImageLayer) => number;
}

export function paintImageLayer({
  activeLayerId, baseImgRef, canvas, getImageLayerCenterY, imageCacheRef, isDrawingMode,
  layer, loadingMediaRef, renderCanvas, reportActiveBox, reportBox, setActiveHandleDrawer, targetCtx
}: ImageLayerOptions): void {
  const imgLayer = layer;
const cx = imgLayer.x * canvas.width;
const cy = getImageLayerCenterY(imgLayer);
const cached = pictureAt(imageCacheRef.current, imgLayer.url);

if (cached) {
  const baseW = cached.width || 200;
  const baseH = cached.height || 200;
  let drawSource: CachedPicture = cached;

  if (imgLayer.filters || imgLayer.filter) {
    const filterObj = imgLayer.filters || imgLayer.filter;
    const filterCss = getFilterCss(filterObj);
    // Warmth, sharpen and vignette (canvas/draw/photoEffects) ride along in the filters object.
    const effects = typeof filterObj === 'object' ? filterObj : null;
    if (filterCss !== 'none' || hasPhotoEffects(effects)) {
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = baseW;
      tempCanvas.height = baseH;
      const tempCtx = tempCanvas.getContext('2d')!;
      // iOS-safe: uses pixel-level fallback on iOS Safari
      drawImageFiltered(tempCtx, cached, filterCss, 0, 0, baseW, baseH);
      if (effects && hasPhotoEffects(effects)) applyPhotoEffects(tempCtx, 0, 0, baseW, baseH, effects);
      drawSource = tempCanvas;
    }
  }

  const subjectUrl = imgLayer.subjectUrl;
  const bgBlur = imgLayer.bgBlur || 0;
  if (bgBlur > 0 && subjectUrl) {
    const subject = pictureAt(imageCacheRef.current, subjectUrl);
    if (subject) {
      // Blurring is the slow part, so a still photo's blurred copy is kept and reused (dragging the
      // layer repaints every frame) until the photo, its filters, the subject or the amount change.
      // GIF and video frames draw into a reused canvas, so they are blurred afresh.
      const still = typeof HTMLCanvasElement === 'undefined' || !(cached instanceof HTMLCanvasElement);
      const portraitKey = `${imgLayer.url}#portrait`;
      const memo = imageCacheRef.current[portraitKey] as PortraitMemo | undefined;
      const filterKey = JSON.stringify(imgLayer.filters || imgLayer.filter || null);
      if (still && memo && memo.cached === cached && memo.subject === subject && memo.bgBlur === bgBlur && memo.filterKey === filterKey) {
        drawSource = memo.canvas;
      } else {
        const blurred = blurredCopy(drawSource, baseW, baseH, bgBlur * (baseW / 600));
        if (blurred) {
          const comp = document.createElement('canvas');
          comp.width = baseW;
          comp.height = baseH;
          const compCtx = comp.getContext('2d')!;
          compCtx.drawImage(blurred, 0, 0, baseW, baseH);
          compCtx.drawImage(subject, 0, 0, baseW, baseH);
          drawSource = comp;
          if (still) imageCacheRef.current[portraitKey] = { cached, subject, bgBlur, filterKey, canvas: comp } satisfies PortraitMemo;
        }
      }
    } else if (!imageCacheRef.current[`${subjectUrl}#loading`]) {
      imageCacheRef.current[`${subjectUrl}#loading`] = true;
      const cut = new Image();
      cut.onload = () => {
        imageCacheRef.current[subjectUrl] = cut;
        renderCanvas?.(baseImgRef?.current ?? null);
      };
      cut.src = subjectUrl;
    }
  }

  targetCtx.save();
  targetCtx.translate(cx, cy);
  if (imgLayer.rotation) {
    targetCtx.rotate((imgLayer.rotation * Math.PI) / 180);
  }
  if (imgLayer.flipX || imgLayer.flipY) {
    targetCtx.scale(imgLayer.flipX ? -1 : 1, imgLayer.flipY ? -1 : 1);
  }
  if (imgLayer.opacity !== undefined) {
    targetCtx.globalAlpha = imgLayer.opacity;
  }
  targetCtx.globalCompositeOperation = compositeFor(imgLayer);

  const scale = imgLayer.scale || 1.0;
  const maxDim = 320;
  const fitScale = Math.min(maxDim / baseW, maxDim / baseH);
  const crop = imgLayer.crop || { x: 0, y: 0, width: 1, height: 1 };
  const naturalFullW = baseW * fitScale * scale;
  const naturalFullH = baseH * fitScale * scale;
  const w = imgLayer.boxWidth || imgLayer.width || Math.round(naturalFullW * (crop.width || 1));
  const h = imgLayer.boxHeight || imgLayer.height || Math.round(naturalFullH * (crop.height || 1));

  const mode = imgLayer.fitMode || 'fit';

  // The picture itself, centred on ctx's origin.
  const paintBody = (ctx: CanvasRenderingContext2D) => {
    if (mode === 'crop') {
      const sx = Math.max(0, Math.min(baseW - 1, (crop.x || 0) * baseW));
      const sy = Math.max(0, Math.min(baseH - 1, (crop.y || 0) * baseH));
      const sw = Math.max(1, Math.min(baseW - sx, (crop.width || 1) * baseW));
      const sh = Math.max(1, Math.min(baseH - sy, (crop.height || 1) * baseH));

      ctx.save();
      ctx.beginPath();
      if (imgLayer.isFaceMorph) {
        ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
      } else {
        ctx.rect(-w / 2, -h / 2, w, h);
      }
      ctx.clip();
      ctx.drawImage(drawSource, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
      ctx.restore();
    } else if (mode === 'stretch') {
      const sx = Math.max(0, Math.min(baseW - 1, (crop.x || 0) * baseW));
      const sy = Math.max(0, Math.min(baseH - 1, (crop.y || 0) * baseH));
      const sw = Math.max(1, Math.min(baseW - sx, (crop.width || 1) * baseW));
      const sh = Math.max(1, Math.min(baseH - sy, (crop.height || 1) * baseH));
      ctx.drawImage(drawSource, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
    } else { // fit
      const hasCrop = (crop.width && crop.width < 1) || (crop.height && crop.height < 1) || (crop.x || 0) > 0 || (crop.y || 0) > 0;
      const sx = hasCrop ? Math.max(0, Math.min(baseW - 1, (crop.x || 0) * baseW)) : 0;
      const sy = hasCrop ? Math.max(0, Math.min(baseH - 1, (crop.y || 0) * baseH)) : 0;
      const sw = hasCrop ? Math.max(1, Math.min(baseW - sx, (crop.width || 1) * baseW)) : baseW;
      const sh = hasCrop ? Math.max(1, Math.min(baseH - sy, (crop.height || 1) * baseH)) : baseH;

      const imgAspect = sw / sh;
      const boxAspect = w / h;
      let drawW = w;
      let drawH = h;

      if (boxAspect > imgAspect) {
        drawH = h;
        drawW = h * imgAspect;
      } else {
        drawW = w;
        drawH = w / imgAspect;
      }

      ctx.save();
      ctx.beginPath();
      if (imgLayer.isFaceMorph) {
        ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
      } else {
        ctx.rect(-w / 2, -h / 2, w, h);
      }
      ctx.clip();
      ctx.drawImage(drawSource, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }
  };

  // A die-cut photo (a cut-out, as the Stickers maker makes) is drawn on its own first, then
  // outlined along its shape like a die-cut sticker (no corners or border frame).
  const cut = imgLayer.dieCut && !imgLayer.isFaceMorph && typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (cut) {
    cut.width = Math.max(1, Math.ceil(w));
    cut.height = Math.max(1, Math.ceil(h));
  }
  const cutCtx = cut?.getContext('2d');

  // Rounded, bordered or shadowed photos are drawn on their own first: the shadow then follows the
  // picture (cut-outs included) and isn't clipped away with the corners.
  const bw = imgLayer.borderWidth || 0;
  const off = !cutCtx && isFramed(imgLayer) && typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (off) {
    off.width = Math.max(1, Math.ceil(w + bw * 2));
    off.height = Math.max(1, Math.ceil(h + bw * 2));
  }
  const frameCtx = off?.getContext('2d');
  if (cut && cutCtx) {
    cutCtx.translate(cut.width / 2, cut.height / 2);
    paintBody(cutCtx);
    applyShadow(targetCtx, imgLayer);
    renderDieCutImage(targetCtx, cut, cut.width, cut.height, imgLayer.dieCutColor || '#ffffff', imgLayer.dieCutWidth || 6);
  } else if (off && frameCtx) {
    const r = cornerPx(imgLayer, w, h);
    frameCtx.translate(off.width / 2, off.height / 2);
    frameCtx.save();
    roundRectPath(frameCtx, -w / 2, -h / 2, w, h, r);
    frameCtx.clip();
    paintBody(frameCtx);
    frameCtx.restore();
    if (bw > 0) {
      roundRectPath(frameCtx, -w / 2 - bw / 2, -h / 2 - bw / 2, w + bw, h + bw, r ? r + bw / 2 : 0);
      frameCtx.lineWidth = bw;
      frameCtx.strokeStyle = imgLayer.borderColor || '#ffffff';
      frameCtx.stroke();
    }
    applyShadow(targetCtx, imgLayer);
    targetCtx.drawImage(off, -off.width / 2, -off.height / 2);
  } else {
    paintBody(targetCtx);
  }

  reportBox?.(imgLayer.id, { x: cx, y: cy, w, h });
  if (imgLayer.id === activeLayerId && !isDrawingMode) {
    const hw = w / 2 + 6;
    const hh = h / 2 + 6;
    const rot = imgLayer.rotation || 0;
    reportActiveBox?.({ x: cx, y: cy, w: hw * 2, h: hh * 2, rotation: rot });

    setActiveHandleDrawer((uiCtx) => {
      uiCtx.save();
      uiCtx.translate(cx, cy);
      if (rot) {
        uiCtx.rotate((rot * Math.PI) / 180);
      }
      if (imgLayer.locked) {
        uiCtx.strokeStyle = '#f59e0b';
        uiCtx.lineWidth = 2.5;
        uiCtx.setLineDash([4, 4]);
        uiCtx.strokeRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12);
        uiCtx.setLineDash([]);
        uiCtx.fillStyle = '#f59e0b';
        uiCtx.font = 'bold 12px sans-serif';
        uiCtx.textAlign = 'center';
        uiCtx.fillText('🔒 LOCKED', 0, -hh - 14);
        uiCtx.restore();
        return;
      }

      if (imgLayer.isFaceMorph) {
        // Sleek, glowing face reticle (matching coral theme)
        uiCtx.strokeStyle = accentOf(uiCtx);
        uiCtx.lineWidth = 2.4;
        uiCtx.setLineDash([5, 5]);
        uiCtx.beginPath();
        uiCtx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
        uiCtx.stroke();
        uiCtx.setLineDash([]);

        // The resize dot inside the oval and the action pill above it.
        drawResizeHandle(uiCtx, hw * 0.72, hh * 0.72);
        drawActionPill(uiCtx, 0, -hh);

        // Floating badge
        uiCtx.save();
        uiCtx.fillStyle = THEME_BADGE_BG;
        uiCtx.strokeStyle = accentOf(uiCtx);
        uiCtx.lineWidth = 1.5;
        const badgeText = `🎭 ${imgLayer.faceName || 'Face Morph'} (${Math.round((imgLayer.opacity !== undefined ? imgLayer.opacity : 1) * 100)}%)`;
        uiCtx.font = 'bold 12px sans-serif';
        const textW = uiCtx.measureText(badgeText).width;
        uiCtx.beginPath();
        uiCtx.roundRect(-textW / 2 - 8, hh + 12, textW + 16, 24, 12);
        uiCtx.fill();
        uiCtx.stroke();
        uiCtx.fillStyle = accentOf(uiCtx);
        uiCtx.textAlign = 'center';
        uiCtx.textBaseline = 'middle';
        uiCtx.fillText(badgeText, 0, hh + 24);
        uiCtx.restore();

        uiCtx.restore();
        return;
      }

      const isCropping = imgLayer.fitMode === 'crop';

      // Reference Image Style: Coral Glow Rounded Box with Side Handles
      drawSelectionBox(uiCtx, -hw, -hh, w + 12, h + 12, 10);

      if (isCropping) {
        // Subtle rule-of-thirds grid in crop mode
        uiCtx.save();
        uiCtx.strokeStyle = 'rgba(240, 104, 83, 0.35)';
        uiCtx.lineWidth = 1;
        uiCtx.setLineDash([3, 3]);
        uiCtx.beginPath();
        uiCtx.moveTo(-hw + (w + 12) / 3, -hh);
        uiCtx.lineTo(-hw + (w + 12) / 3, hh);
        uiCtx.moveTo(-hw + (w + 12) * 2 / 3, -hh);
        uiCtx.lineTo(-hw + (w + 12) * 2 / 3, hh);
        uiCtx.moveTo(-hw, -hh + (h + 12) / 3);
        uiCtx.lineTo(hw, -hh + (h + 12) / 3);
        uiCtx.moveTo(-hw, -hh + (h + 12) * 2 / 3);
        uiCtx.lineTo(hw, -hh + (h + 12) * 2 / 3);
        uiCtx.stroke();
        uiCtx.restore();
      } else {
        // The resize dot and the action pill above.
        drawResizeHandle(uiCtx, hw, hh);
        drawActionPill(uiCtx, 0, -hh);
      }

      // 4 Middle-of-side handles (used for freeform cropping in crop mode, or stretching)
      drawSideHandle(uiCtx, 0, -hh, false);  // Top middle
      drawSideHandle(uiCtx, 0, hh, false);   // Bottom middle
      drawSideHandle(uiCtx, -hw, 0, true);   // Left middle
      drawSideHandle(uiCtx, hw, 0, true);    // Right middle
      uiCtx.restore();
    });
  }

  targetCtx.restore();
} else if (!isVideoUrl(imgLayer.url) && !loadingMediaRef?.current[imgLayer.url]) {
  // Requested once: later redraws while it loads don't start it again. Video photos are played
  // by canvas/media, which puts their frames in the cache.
  if (loadingMediaRef) loadingMediaRef.current[imgLayer.url] = true;
  const newImg = new Image();
  if (imgLayer.url && !imgLayer.url.startsWith('blob:') && !imgLayer.url.startsWith('data:')) newImg.crossOrigin = 'anonymous';
  newImg.onload = () => {
    imageCacheRef.current[imgLayer.url] = newImg;
    renderCanvas(baseImgRef?.current ?? null);
  };
  newImg.src = imgLayer.url;
}
}
