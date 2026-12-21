import { getFilterCss } from '../../../data/photoFilters';
import { sampleFaceLighting } from '../draw/faceLighting';
import { getImageArea } from './imageArea';
import { paintBase } from './paintBase';
import { paintHeaderFooter } from './paintHeaderFooter';
import { paintLayers, reportActiveLayerBox } from './paintLayers';
import { drawingHandleDrawer, paintDrawings } from './paintDrawings';
import { drawingBox, isDragDrawing } from '../interaction/drawingHits';
import { applyPhotoEffects, hasPhotoEffects } from '../draw/photoEffects';
import { paintWatermark } from './paintWatermark';
import { paintOverlays } from './paintOverlays';

// The address each base picture was asked for. An <img>'s own `src` reads back absolute
// ('./images/a.jpg' as 'http://…/images/a.jpg'), so comparing a template's address with it never
// matched, and every redraw loaded and decoded the picture again before drawing.
const askedFor = new WeakMap();
// The base picture still loading for each editor (by its baseImgRef), so redraws meanwhile don't
// start another load of it, and a picture replaced while it loaded isn't drawn once it arrives.
const loading = new WeakMap();
const isBaseFor = (img, src) => Boolean(img) && (askedFor.get(img) ?? img.src) === src;

// Draws the whole meme onto the editor canvas (and attaches the face-morph helpers
// the editor calls on the canvas element). Called by CanvasEditor whenever its inputs change.
export function renderScene(scene) {
  const {
    activeCaption, activeFilters, activeIsNativeLayout, activeLayerId, activeLayoutDef,
    baseImgRef, canvasBgColor, canvasBgGradient, canvasFlipX, canvasFooter, canvasH, canvasHeader, canvasRef,
    canvasW, captions, compCanvasRef, demotivational, dragTarget, drawings, footerExtH, frame = null,
    getCaptionCenterY, getImageLayerCenterY, getStickerCenterY, headerExtH, imageCacheRef,
    imageFit, imageLayers, imgSrc, isDragging, isDrawingMode, isFooterEnabled, isHeaderEnabled,
    isNativeLayout, liveBgColor, loadingMediaRef, naturalSize, setFailedSrc, setNaturalSize, showDrawingHandles,
    slotImages, slotTransforms, snappingLines, stickers, totalCanvasH, watermark, latest
  } = scene;

  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  // Methods for Face Morphing Studio
  canvas.sampleFaceLighting = (normX, normY, normRadius = 0.14) => {
    const cx = normX * canvasW;
    const cy = headerExtH + normY * canvasH;
    const r = normRadius * canvasW;
    return sampleFaceLighting(ctx, cx, cy, r);
  };

  canvas.extractFacePatch = (normX, normY, normRadius = 0.14, outputSize = 400) => {
    const cx = normX * canvasW;
    const cy = headerExtH + normY * canvasH;
    const r = normRadius * canvasW;
    const side = Math.max(80, r * 2.3);
    const sx = Math.max(0, Math.min(canvasW - side, cx - side / 2));
    const sy = Math.max(0, Math.min(totalCanvasH - side, cy - side / 2));
    const sw = Math.min(side, canvasW - sx);
    const sh = Math.min(side, totalCanvasH - sy);

    const patchCanvas = document.createElement('canvas');
    patchCanvas.width = outputSize;
    patchCanvas.height = outputSize;
    const pCtx = patchCanvas.getContext('2d');
    pCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, outputSize, outputSize);
    return {
      canvas: patchCanvas,
      dataUrl: patchCanvas.toDataURL('image/png'),
    };
  };

  canvas.getBaseImageElement = () => {
    return baseImgRef.current;
  };

  canvas.bakeLayerIntoBase = (layerId) => {
    const layer = (imageLayers || []).find((l) => l.id === layerId);
    if (!layer) return null;

    const baseImg = baseImgRef.current;
    const bW = baseImg ? (baseImg.naturalWidth || baseImg.width || 800) : canvasW;
    const bH = baseImg ? (baseImg.naturalHeight || baseImg.height || 800) : canvasH;

    const offCanvas = document.createElement('canvas');
    offCanvas.width = bW;
    offCanvas.height = bH;
    const oCtx = offCanvas.getContext('2d');

    if (baseImg) {
      oCtx.drawImage(baseImg, 0, 0, bW, bH);
    } else {
      oCtx.fillStyle = '#ffffff';
      oCtx.fillRect(0, 0, bW, bH);
    }

    const cached = imageCacheRef.current[layer.url];
    if (cached) {
      const lX = (layer.x !== undefined ? layer.x : 0.5) * bW;
      const lY = (layer.y !== undefined ? layer.y : 0.38) * bH;
      const lScale = layer.scale || 1.0;
      const maxDim = 320;
      const cW = cached.naturalWidth || cached.width || 200;
      const cH = cached.naturalHeight || cached.height || 200;
      const fitScale = Math.min(maxDim / cW, maxDim / cH);
      const w = (layer.boxWidth || layer.width || (cW * fitScale * lScale)) * (bW / canvasW);
      const h = (layer.boxHeight || layer.height || (cH * fitScale * lScale)) * (bH / canvasH);

      const imgAspect = cW / cH;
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

      oCtx.save();
      oCtx.translate(lX, lY);
      if (layer.rotation) oCtx.rotate((layer.rotation * Math.PI) / 180);
      if (layer.flipX) oCtx.scale(-1, 1);
      if (layer.opacity !== undefined) oCtx.globalAlpha = layer.opacity;

      oCtx.beginPath();
      if (layer.isFaceMorph) {
        oCtx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
      } else {
        oCtx.rect(-w / 2, -h / 2, w, h);
      }
      oCtx.clip();
      oCtx.drawImage(cached, -drawW / 2, -drawH / 2, drawW, drawH);
      oCtx.restore();
    }

    return offCanvas.toDataURL('image/png');
  };

  // A copy of the meme as exported (no selection handles), for scaling or encoding. `transparent`
  // leaves out the background colour (the header/footer bands keep theirs).
  // The image area as a box ({ x, y } centre, w, h), what one layer aligns to (panels/arrange).
  canvas.imageArea = { x: canvasW / 2, y: headerExtH + canvasH / 2, w: canvasW, h: canvasH };

  canvas.exportCleanCanvas = ({ transparent = false } = {}) => {
    renderCanvas(baseImgRef.current, true, transparent);
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext('2d')?.drawImage(canvas, 0, 0);
    renderCanvas(baseImgRef.current, false);
    return copy;
  };

  canvas.exportCleanImage = (format = 'image/png', quality = 0.92) => {
    renderCanvas(baseImgRef.current, true);
    const res = canvas.toDataURL(format, quality);
    renderCanvas(baseImgRef.current, false);
    return res;
  };

  const renderCanvas = (img, skipHandles = false, transparent = false) => {
    const bgColor = transparent ? 'transparent' : liveBgColor;
    if (typeof window !== 'undefined') {
      window.__memeCanvasForceRender = () => {
        renderCanvas(baseImgRef.current, false);
      };
    }
    if (canvas.width !== canvasW) canvas.width = canvasW;
    if (canvas.height !== totalCanvasH) canvas.height = totalCanvasH;

    const filterScope = activeFilters?.filterScope || 'all';
    const filterCss = getFilterCss(activeFilters);
    const applyGlobalFilter = filterScope === 'all' && filterCss !== 'none';
    const bgFilterCss = applyGlobalFilter ? 'none' : (filterScope === 'background' ? filterCss : 'none');

    let targetCtx = ctx;
    let compCanvas = null;

    if (applyGlobalFilter) {
      if (!compCanvasRef.current) {
        compCanvasRef.current = document.createElement('canvas');
      }
      compCanvas = compCanvasRef.current;
      if (compCanvas.width !== canvasW) compCanvas.width = canvasW;
      if (compCanvas.height !== totalCanvasH) compCanvas.height = totalCanvasH;
      targetCtx = compCanvas.getContext('2d');
    }

    targetCtx.clearRect(0, 0, canvas.width, canvas.height);
    // A meme style's frame fills the canvas in its colour (the bands draw over it in theirs).
    if (!transparent || demotivational?.enabled || frame) {
      let fill = demotivational?.enabled ? '#000000' : frame ? frame.color : bgColor;
      if (!demotivational?.enabled && !frame && canvasBgGradient?.length === 2) {
        const gradient = targetCtx.createLinearGradient(0, 0, canvas.width, canvas.height);
        if (gradient) {
          gradient.addColorStop(0, canvasBgGradient[0]);
          gradient.addColorStop(1, canvasBgGradient[1]);
          fill = gradient;
        }
      }
      targetCtx.fillStyle = fill;
      targetCtx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const { imageAreaX, imageAreaY, imageAreaW, imageAreaH } = getImageArea({
      canvasH, canvasW, demotivational, headerExtH, frame
    });

    paintBase({
      activeIsNativeLayout, activeLayoutDef, baseImgRef, bgFilterCss, canvasFlipX,
      demotivational, framed: Boolean(frame), frameRadius: frame ? Math.round(canvasW * frame.radius) : 0,
      imageAreaH, imageAreaW, imageAreaX, imageAreaY, imageCacheRef, imageFit,
      img, isNativeLayout, liveBgColor: bgColor, renderCanvas, slotImages, slotTransforms, targetCtx,
      // The cut-out subject only fits the photo it was cut from (not after a crop or replace).
      portrait: { blur: activeFilters?.bgBlur || 0, subjectUrl: activeFilters?.subjectOf === imgSrc ? activeFilters?.subjectUrl : null }
    });
    // Warmth, sharpen and vignette on the photo only.
    const effects = hasPhotoEffects(activeFilters) ? activeFilters : null;
    if (effects && filterScope === 'background') applyPhotoEffects(targetCtx, imageAreaX, imageAreaY, imageAreaW, imageAreaH, effects);

    paintHeaderFooter({
      canvasBgColor, canvasFooter, canvasH, canvasHeader, canvasW, footerExtH, headerExtH,
      isFooterEnabled, isHeaderEnabled, liveBgColor, targetCtx,
      // The guide line between a band and the picture shows while editing, never in the export.
      divider: !skipHandles
    });

    // A selected shape or censor region gets the selection UI a selected layer would.
    const activeDrawing = showDrawingHandles
      ? (drawings || []).find((d) => d.id === activeLayerId && isDragDrawing(d))
      : null;

    // A photo or sticker that finishes loading redraws the scene as it is by then (`latest`, the
    // editor's current scene), not as it was when the load started: a layer moved or deselected
    // meanwhile (the Stickers maker centring a new photo) would otherwise be drawn stale.
    const redrawLoaded = (baseImg) => {
      const now = latest?.();
      if (now && now !== scene) renderScene(now);
      else renderCanvas(baseImg);
    };
    let activeHandleDrawer = paintLayers({
      activeLayerId, baseImgRef, canvas, captions, dragTarget,
      getCaptionCenterY, getImageLayerCenterY, getStickerCenterY, imageCacheRef, imageLayers,
      isDragging, isDrawingMode, loadingMediaRef, renderCanvas: redrawLoaded, stickers, targetCtx,
      drawings, reportBox: !activeDrawing
    });

    paintDrawings({
      drawings, targetCtx
    });

    if (activeDrawing) {
      reportActiveLayerBox(canvas, drawingBox(activeDrawing));
      const shown = canvas.getBoundingClientRect?.().width;
      activeHandleDrawer = drawingHandleDrawer(activeDrawing, shown ? canvas.width / shown : 1);
    }

    paintWatermark({
      baseImgRef, canvas, imageCacheRef, renderCanvas, targetCtx, watermark
    });

    // ...or on the whole meme.
    if (effects && filterScope !== 'background') applyPhotoEffects(targetCtx, 0, 0, canvas.width, canvas.height, effects);

    paintOverlays({
      activeCaption, activeHandleDrawer, applyGlobalFilter, canvas, canvasH, compCanvas, ctx,
      filterCss, headerExtH, isDragging, skipHandles, snappingLines
    });
  };

  if (isBaseFor(baseImgRef.current, imgSrc)) {
    renderCanvas(baseImgRef.current);
  } else if (imgSrc) {
    // Already on its way: its load draws the editor's scene as it is by then.
    if (loading.get(baseImgRef)?.src === imgSrc) return;
    const baseImg = new Image();
    if (!imgSrc.startsWith('blob:') && !imgSrc.startsWith('data:')) baseImg.crossOrigin = 'anonymous';
    loading.set(baseImgRef, { src: imgSrc, img: baseImg });
    const current = () => loading.get(baseImgRef)?.img === baseImg;
    baseImg.onload = () => {
      if (!current()) return;
      loading.delete(baseImgRef);
      askedFor.set(baseImg, imgSrc);
      if (baseImg.width && baseImg.height && (naturalSize.w !== baseImg.width || naturalSize.h !== baseImg.height)) {
        setNaturalSize({ w: baseImg.width, h: baseImg.height });
      }
      baseImgRef.current = baseImg;
      setFailedSrc?.(null);
      const now = latest?.();
      if (now && now !== scene) renderScene(now);
      else renderCanvas(baseImg);
    };
    baseImg.onerror = () => {
      if (!current()) return;
      loading.delete(baseImgRef);
      setFailedSrc?.(imgSrc);
      renderCanvas(null);
    };
    baseImg.src = imgSrc;
  } else {
    renderCanvas(null);
  }
}
