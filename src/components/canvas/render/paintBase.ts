import { drawImageFiltered } from '../../../data/photoFilters';
import { WHITE_PIXEL_URL } from '../../editor/store/useMemeEditorStore';
import { blurredCopy } from '../draw/photoEffects';
import { panelRects, type PanelLayout } from '../layout/panels';
import { pictureAt, type CachedPicture, type Demotivational, type ImageFit, type MediaCache, type Redraw, type Ref, type SlotTransform } from './sceneTypes';

interface BaseOptions {
  activeIsNativeLayout?: boolean;
  activeLayoutDef?: PanelLayout | null;
  baseImgRef: Ref<CachedPicture | null>;
  bgFilterCss: string;
  canvasFlipX?: boolean;
  demotivational?: Demotivational | null;
  imageAreaX: number;
  imageAreaY: number;
  imageAreaW: number;
  imageAreaH: number;
  imageCacheRef: Ref<MediaCache>;
  imageFit?: ImageFit | string;
  img: CachedPicture | null;
  isNativeLayout?: boolean;
  liveBgColor: string;
  renderCanvas: Redraw;
  slotImages: (string | null | undefined)[];
  slotTransforms: (SlotTransform | null | undefined)[];
  targetCtx: CanvasRenderingContext2D;
  framed?: boolean;
  frameRadius?: number;
  portrait?: { blur: number; subjectUrl?: string | null } | null;
  skipEmptyFill?: boolean;
}

export function paintBase({
  activeIsNativeLayout, activeLayoutDef, baseImgRef, bgFilterCss, canvasFlipX,
  demotivational, imageAreaH, imageAreaW, imageAreaX, imageAreaY, imageCacheRef, imageFit,
  img, isNativeLayout, liveBgColor, renderCanvas, slotImages, slotTransforms, targetCtx,
  // A meme style's frame round the picture: the picture is clipped to the image area, its corners
  // rounded by `frameRadius` canvas pixels.
  framed = false, frameRadius = 0,
  // Background blur: the photo blurred (blur 0..30), with the subject cut out of it on top.
  portrait = null,
  // Leave empty grid panels open when the whole canvas already has a gradient or transparency.
  skipEmptyFill = false
}: BaseOptions): void {
  // Draw Base Image or Native Layout Slots
  if (activeIsNativeLayout && activeLayoutDef) {
    const rects = panelRects(activeLayoutDef);
    const totalSlots = rects.length;

    for (let idx = 0; idx < totalSlots; idx++) {
      const r = rects[idx];
      const x = imageAreaX + r.x * imageAreaW;
      const y = r.y * imageAreaH;
      const slotW = r.width * imageAreaW;
      const slotH = r.height * imageAreaH;

      const rawSrc = slotImages[idx];
      const src = rawSrc && rawSrc !== WHITE_PIXEL_URL ? rawSrc : null;
      if (src) {
        const cached = pictureAt(imageCacheRef.current, src);
        if (cached) {
          const tx = slotTransforms[idx] || { offsetX: 0, offsetY: 0, scale: 1.5 };
          const scale = Math.min(slotW / cached.width, slotH / cached.height) * (tx.scale || 1.0);
          const nw = cached.width * scale;
          const nh = cached.height * scale;
          const nx = x + (slotW - nw) / 2 + (tx.offsetX * slotW);
          const ny = imageAreaY + y + (slotH - nh) / 2 + (tx.offsetY * slotH);

          targetCtx.save();
          targetCtx.beginPath();
          targetCtx.rect(x, imageAreaY + y, slotW, slotH);
          targetCtx.clip();
          if (canvasFlipX) {
            targetCtx.translate(x + slotW / 2, 0);
            targetCtx.scale(-1, 1);
            targetCtx.translate(-(x + slotW / 2), 0);
          }
          try {
            drawImageFiltered(targetCtx, cached, bgFilterCss, nx, ny, nw, nh);
          } catch (err) {
            console.warn('Failed to draw slot image:', err);
          }
          targetCtx.restore();
        } else {
          // Load image and re-render
          const newImg = new Image();
          if (src && !src.startsWith('blob:') && !src.startsWith('data:')) newImg.crossOrigin = 'anonymous';
          newImg.onload = () => {
            imageCacheRef.current[src] = newImg;
            if (baseImgRef.current || activeIsNativeLayout) renderCanvas(baseImgRef.current);
          };
          newImg.src = src;

          if (!skipEmptyFill) {
            targetCtx.fillStyle = liveBgColor;
            targetCtx.fillRect(x, imageAreaY + y, slotW, slotH);
          }
        }
      } else if (!skipEmptyFill) {
        targetCtx.fillStyle = liveBgColor;
        targetCtx.fillRect(x, imageAreaY + y, slotW, slotH);
      }

      if (activeLayoutDef.id !== '1-panel' && totalSlots > 1) {
        targetCtx.strokeStyle = '#000000';
        targetCtx.lineWidth = 2;
        targetCtx.strokeRect(x, imageAreaY + y, slotW, slotH);
      }
    }
  } else if (img && !isNativeLayout) {
    // In a meme style's frame the picture fills it (cropped a little at the edges), so the frame's
    // margins are even and its rounded corners are the picture's.
    const fit = framed && imageFit !== 'stretch' ? 'cover' : imageFit;
    let drawW = imageAreaW;
    let drawH = imageAreaH;
    let offsetX = 0;
    let offsetY = imageAreaY;

    if (fit === 'stretch') {
      drawW = imageAreaW;
      drawH = imageAreaH;
      offsetX = imageAreaX;
      offsetY = imageAreaY;
    } else if (fit === 'contain') {
      const imgRatio = img.width / img.height;
      const canvasRatio = imageAreaW / imageAreaH;

      if (imgRatio > canvasRatio) {
        drawW = imageAreaW;
        drawH = imageAreaW / imgRatio;
        offsetX = imageAreaX;
        offsetY = imageAreaY + (imageAreaH - drawH) / 2;
      } else {
        drawH = imageAreaH;
        drawW = imageAreaH * imgRatio;
        offsetY = imageAreaY;
        offsetX = imageAreaX + (imageAreaW - drawW) / 2;
      }
    } else {
      const imgRatio = img.width / img.height;
      const canvasRatio = imageAreaW / imageAreaH;

      if (imgRatio > canvasRatio) {
        drawH = imageAreaH;
        drawW = imageAreaH * imgRatio;
        offsetX = imageAreaX + (imageAreaW - drawW) / 2;
        offsetY = imageAreaY;
      } else {
        drawW = imageAreaW;
        drawH = imageAreaW / imgRatio;
        offsetY = imageAreaY + (imageAreaH - drawH) / 2;
        offsetX = imageAreaX;
      }
    }
    targetCtx.save();
    if (canvasFlipX) {
      targetCtx.translate(imageAreaX + imageAreaW / 2, 0);
      targetCtx.scale(-1, 1);
      targetCtx.translate(-(imageAreaX + imageAreaW / 2), 0);
    }
    if (demotivational?.enabled || framed) {
      targetCtx.beginPath();
      if (frameRadius > 0 && typeof targetCtx.roundRect === 'function') targetCtx.roundRect(imageAreaX, imageAreaY, imageAreaW, imageAreaH, frameRadius);
      else targetCtx.rect(imageAreaX, imageAreaY, imageAreaW, imageAreaH);
      targetCtx.clip();
    }
    drawImageFiltered(targetCtx, img, bgFilterCss, offsetX, offsetY, drawW, drawH);
    const subjectUrl = portrait?.subjectUrl;
    const blur = portrait?.blur || 0;
    if (blur > 0 && subjectUrl) {
      const subject = pictureAt(imageCacheRef.current, subjectUrl);
      if (subject) {
        // The blur scales with the picture, so it looks the same at every canvas size.
        const blurred = blurredCopy(img, drawW, drawH, blur * (drawW / 600));
        if (blurred) drawImageFiltered(targetCtx, blurred, bgFilterCss, offsetX, offsetY, drawW, drawH);
        drawImageFiltered(targetCtx, subject, bgFilterCss, offsetX, offsetY, drawW, drawH);
      } else if (!imageCacheRef.current[`${subjectUrl}#loading`]) {
        imageCacheRef.current[`${subjectUrl}#loading`] = true;
        const cut = new Image();
        cut.onload = () => {
          imageCacheRef.current[subjectUrl] = cut;
          renderCanvas(baseImgRef.current);
        };
        cut.src = subjectUrl;
      }
    }
    targetCtx.restore();

    if (demotivational?.enabled) {
      targetCtx.save();
      targetCtx.strokeStyle = '#ffffff';
      targetCtx.lineWidth = 2;
      targetCtx.strokeRect(imageAreaX - 5, imageAreaY - 5, imageAreaW + 10, imageAreaH + 10);
      targetCtx.restore();
    }
  }
}
