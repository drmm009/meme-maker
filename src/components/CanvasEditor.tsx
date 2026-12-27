import { forwardRef, useEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { useMemeEditorStore, useMemeEditorStoreApi } from './editor/store/useMemeEditorStore';
import { canvasFacts } from './editor/store/reshape';
import { useEditorUiStore } from './editor/store/useEditorUiStore';
import { fitBandsToFrame, fitCaptionsToBands, getBandHeight, getCanvasSize, makeLayerCenters } from './canvas/layout/canvasLayout';
import { renderScene, type Scene } from './canvas/render/renderScene';
import type { CanvasInteractionOptions, DragTarget } from './canvas/interaction/useCanvasInteraction';
import type { EditorCanvas } from './canvas/render/sceneTypes';
import { memeFrame } from './editor/memeStyles';
import { useCanvasInteraction } from './canvas/interaction/useCanvasInteraction';
import { useCanvasView } from './canvas/interaction/useCanvasView';
import { useTextInView } from './canvas/interaction/useTextInView';
import { isZoomed, MAX_ZOOM } from './canvas/interaction/viewZoom';
import PictureFailed from './canvas/PictureFailed';
import ZoomBar from './canvas/interaction/ZoomBar';
import { useWideScreen } from './ui/useWideScreen';
import { useAnimatedLayers } from './canvas/media/useAnimatedLayers';

// What the editor hands the canvas: its picture and fit, the panel layout, and what an edit on the
// canvas calls (useCanvasInteraction's callbacks).
export interface CanvasEditorProps extends Pick<CanvasInteractionOptions,
  'onSelectLayer' | 'onDeleteLayer' | 'onDuplicateLayer' | 'onUpdateCaptionBounds' | 'onUpdateStickerBounds'
  | 'onUpdateImageLayerBounds' | 'onUpdateDrawing' | 'onMoveLayers' | 'onUpdateSlotTransform' | 'onAddDrawing'> {
  imageUrl?: string | null;
  imageFit?: string;
  isNativeLayout?: boolean;
  layoutDef?: CanvasInteractionOptions['activeLayoutDef'];
  isDrawingMode?: boolean;
  children?: ReactNode;
}

// The meme canvas: works out the layout, draws the scene with renderScene, and hands pointer
// input to useCanvasInteraction. Drawing and hit testing live in ./canvas.
const CanvasEditor = forwardRef<EditorCanvas, CanvasEditorProps>(function CanvasEditor(
  {
    imageUrl,
    imageFit = 'cover',
    onSelectLayer,
    onDeleteLayer,
    onDuplicateLayer,
    onUpdateCaptionBounds,
    onUpdateStickerBounds,
    onUpdateImageLayerBounds,
    onUpdateDrawing,
    onMoveLayers,
    isNativeLayout,
    layoutDef,
    onUpdateSlotTransform,
    onAddDrawing,
    isDrawingMode = false,
    children,
  },
  ref
) {
  // Meme document and shared UI state come from the editor stores.
  const template = useMemeEditorStore((s) => s.activeTemplate);
  const storeCaptions = useMemeEditorStore((s) => s.captions);
  const stickers = useMemeEditorStore((s) => s.stickers);
  const imageLayers = useMemeEditorStore((s) => s.imageLayers);
  const aspectRatio = useMemeEditorStore((s) => s.aspectRatio);
  const filters = useMemeEditorStore((s) => s.imageFilters);
  const activeLayerId = useMemeEditorStore((s) => s.activeLayerId);
  const slotImages = useMemeEditorStore((s) => s.slotImages);
  const slotTransforms = useMemeEditorStore((s) => s.slotTransforms);
  const canvasBgColor = useMemeEditorStore((s) => s.canvasBgColor);
  const canvasBgGradient = useMemeEditorStore((s) => s.canvasBgGradient);
  const drawings = useMemeEditorStore((s) => s.drawings);
  const canvasHeader = useMemeEditorStore((s) => s.canvasHeader);
  const canvasFooter = useMemeEditorStore((s) => s.canvasFooter);
  const demotivational = useMemeEditorStore((s) => s.demotivational);
  // A meme style's frame round the picture (editor/memeStyles), or null.
  const memeStyle = useMemeEditorStore((s) => s.memeStyle);
  const styleFrame = useMemo(() => memeFrame(memeStyle), [memeStyle]);
  const canvasFlipX = useMemeEditorStore((s) => s.canvasFlipX);
  const watermark = useEditorUiStore((s) => s.watermark);
  const drawTool = useEditorUiStore((s) => s.drawTool);
  const sheet = useEditorUiStore((s) => s.sheet);
  // Shapes and censor regions can be picked and adjusted unless a freehand brush is in use.
  const showDrawingHandles = !isDrawingMode || drawTool === 'shape' || drawTool === 'censor';

  // The colour picker previews the background through a window event before committing to the store.
  const [liveBgColor, setLiveBgColor] = useState(canvasBgColor);
  useEffect(() => {
    setLiveBgColor(canvasBgColor);
  }, [canvasBgColor]);

  useEffect(() => {
    const handler = (e: Event) => {
      setLiveBgColor((e as CustomEvent<string>).detail);
    };
    window.addEventListener('liveCanvasBgColor', handler);
    return () => window.removeEventListener('liveCanvasBgColor', handler);
  }, []);

  const internalRef = useRef<EditorCanvas>(null);
  // The editor passes a ref object (MemeEditor's canvasRef); without one the canvas keeps its own.
  const canvasRef = (ref as RefObject<EditorCanvas | null> | null) || internalRef;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const baseImgRef = useRef(null);
  const compCanvasRef = useRef(null);
  const imageCacheRef = useRef({});
  const loadingMediaRef = useRef({});
  // Written by the interaction hook, read by the renderer (snap guides, handles).
  const isDragging = useRef(false);
  const snappingLines = useRef({ horizontal: null, vertical: null });
  const dragTarget = useRef<DragTarget | null>(null);

  const [naturalSize, setNaturalSize] = useState({ w: 800, h: 800 });
  // Redraws for changes that live in refs rather than state (e.g. snap guides cleared on release).
  const [redrawTick, requestRedraw] = useReducer((n) => n + 1, 0);

  // How big its picture is and where the layers are, for what changes the canvas's shape (editor/store/reshape).
  const store = useMemeEditorStoreApi();
  useEffect(() => {
    canvasFacts(store, () => {
      const img = baseImgRef.current as { width?: number; height?: number } | null;
      return { natural: img?.width && img.height ? { w: img.width, h: img.height } : null, imageFit, boxes: { ...canvasRef.current?.layerBoxes } };
    });
  });

  // The template's picture that didn't load (offline, or gone): a note with Try again covers the blank.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const activeIsNativeLayout = isNativeLayout;
  const activeLayoutDef = layoutDef;
  const imgSrc = template?.canvasOnly ? null : (template?.rawImageUrl || imageUrl || template?.imageUrl);
  const frame = getCanvasSize(aspectRatio, template, naturalSize);
  const { canvasW } = frame;

  // Optional header/footer bands above and below the image area: inside a set aspect ratio (the
  // image area giving them room), or extending the canvas for 'original'.
  const isHeaderEnabled = !!canvasHeader?.enabled;
  const isFooterEnabled = !!canvasFooter?.enabled;
  const { imageH: canvasH, headerH: headerExtH, footerH: footerExtH, totalH: totalCanvasH } = fitBandsToFrame(
    aspectRatio, frame.canvasH, getBandHeight(canvasHeader, null, canvasW), getBandHeight(canvasFooter, null, canvasW)
  );
  // Band captions shrink to fit their band, which keeps the height it was given.
  const captions = useMemo(() => fitCaptionsToBands(storeCaptions, headerExtH, footerExtH), [storeCaptions, headerExtH, footerExtH]);
  // A tall canvas (bands included) moves the size control from the bar above it to the top bar.
  const setCanvasTall = useEditorUiStore((s) => s.setCanvasTall);
  const canvasTall = totalCanvasH / canvasW > 1.05;
  useEffect(() => { setCanvasTall(canvasTall); }, [canvasTall, setCanvasTall]);

  const { getCaptionCenterY, getStickerCenterY, getImageLayerCenterY } = makeLayerCenters({
    canvasRef, canvasW, canvasH, headerExtH, footerExtH, totalCanvasH
  });

  // A text whose words or size change stays on the picture.
  useTextInView({ canvasRef, isDragging, getCaptionCenterY, canvasH, headerExtH });

  const activeFilters = filters || { brightness: 100, contrast: 100, saturation: 100, grayscale: 0, blur: 0 };

  const activeCaption = captions.find((c) => c.id === activeLayerId);

  // Pinch-zoom and pan of the editor's view (CSS only: the meme and its export don't change).
  const canvasView = useCanvasView(wrapperRef);
  const { view } = canvasView;
  const resetView = canvasView.reset;
  // A different picture or canvas shape starts back at fit.
  useEffect(() => {
    resetView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasW, totalCanvasH, imgSrc]);
  // The floating layer toolbar places itself from the canvas's box on screen, which a zoom moves.
  useEffect(() => {
    canvasRef.current?.dispatchEvent?.(new Event('canvasview'));
  }, [view, canvasRef]);

  const {
    handlePointerDown, handlePointerEnd, handlePointerMove
  } = useCanvasInteraction({
    activeIsNativeLayout, activeLayoutDef, canvasH, canvasRef, canvasView, canvasW,
    dragTarget, getCaptionCenterY, getImageLayerCenterY,
    footerExtH, getStickerCenterY, headerExtH, imageCacheRef, isDragging, isDrawingMode,
    isFooterEnabled, isHeaderEnabled, onAddDrawing, onDeleteLayer, onDuplicateLayer, onSelectLayer,
    onMoveLayers,
    onPreviewStroke: (stroke) => renderScene({ ...sceneRef.current, drawings: [...(sceneRef.current.drawings || []), stroke] }),
    onUpdateCaptionBounds, onUpdateDrawing, onUpdateImageLayerBounds, onUpdateSlotTransform,
    onUpdateStickerBounds, requestRedraw, snappingLines,
    totalCanvasH, wrapperRef
  });

  // The scene's inputs, read through a ref: the redraw effect below fires on its listed triggers
  // only, and everything else in here is derived from them.
  const sceneRef = useRef<Scene>(null as unknown as Scene);
  sceneRef.current = {
    activeCaption, activeFilters, activeIsNativeLayout, activeLayerId, activeLayoutDef,
    baseImgRef, canvasBgColor, canvasBgGradient, canvasFlipX, canvasFooter, canvasH, canvasHeader, canvasRef,
    canvasW, captions, compCanvasRef, demotivational, dragTarget, drawings, footerExtH, frame: styleFrame,
    getCaptionCenterY, getImageLayerCenterY, getStickerCenterY, headerExtH, imageCacheRef,
    imageFit, imageLayers, imgSrc, isDragging, isDrawingMode, isFooterEnabled, isHeaderEnabled,
    isNativeLayout, liveBgColor, loadingMediaRef, naturalSize, setFailedSrc, setNaturalSize, showDrawingHandles,
    slotImages, slotTransforms, snappingLines, stickers, totalCanvasH, watermark,
    latest: () => sceneRef.current
  };

  // GIF and video layers play: their frames are redrawn straight from the scene, without a render.
  useAnimatedLayers({
    canvasRef, imageCacheRef, imageLayers, stickers,
    redraw: () => renderScene(sceneRef.current),
    frozen: isDrawingMode
  });

  useEffect(() => {
    renderScene(sceneRef.current);
  }, [captions, stickers, activeLayerId, imageLayers, slotImages, slotTransforms, activeIsNativeLayout, aspectRatio, imageFit, watermark, drawings, isDrawingMode, imgSrc, filters, liveBgColor, canvasHeader, canvasFooter, demotivational, styleFrame, canvasFlipX, showDrawingHandles, canvasBgGradient, canvasW, totalCanvasH, redrawTick]);

  const zoomed = isZoomed(view);
  // The desktop editor (editor/desktop) has zoom buttons; elsewhere a pill shows while zoomed in.
  const mode = useEditorUiStore((s) => s.mode);
  const zoomButtons = useWideScreen() && (mode === 'full' || mode === 'social');

  // Smoothly animate canvas movement and scaling when the canvas's own shape changes. A sheet opening
  // or closing is left alone: the bottom panel glides to its new height (useSmoothHeight) and the
  // canvas follows it frame by frame, so a transform here too would fight that glide (the board
  // jumped and bounced back). The resting place is measured again once the glide has ended.
  const prevRectRef = useRef<DOMRect | null>(null);
  const prevSheetRef = useRef(sheet);
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || zoomed || isDragging.current) return undefined;
    const isTest = typeof navigator !== 'undefined' && (navigator.userAgent.includes('jsdom') || navigator.userAgent.includes('Node.js'));
    if (isTest) return undefined;

    if (prevSheetRef.current !== sheet) {
      prevSheetRef.current = sheet;
      const settled = setTimeout(() => { prevRectRef.current = el.getBoundingClientRect(); }, 360);
      return () => clearTimeout(settled);
    }

    const nextRect = el.getBoundingClientRect();
    const prevRect = prevRectRef.current;
    prevRectRef.current = nextRect;

    if (prevRect && nextRect.height > 0 && prevRect.height > 0 &&
        (Math.abs(prevRect.height - nextRect.height) > 3 || Math.abs(prevRect.top - nextRect.top) > 3)) {
      const dy = (prevRect.top + prevRect.height / 2) - (nextRect.top + nextRect.height / 2);
      const scale = prevRect.height / nextRect.height;

      el.style.transformOrigin = 'center center';
      el.style.transition = 'none';
      el.style.transform = `translateY(${dy}px) scale(${scale})`;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          el.style.transition = 'transform 0.32s cubic-bezier(0.16, 1, 0.3, 1)';
          el.style.transform = '';
          const cleanUp = () => {
            el.removeEventListener('transitionend', cleanUp);
            el.style.transition = '';
            el.style.transform = '';
            prevRectRef.current = el.getBoundingClientRect();
          };
          el.addEventListener('transitionend', cleanUp);
        });
      });
    }
    return undefined;
  }, [sheet, aspectRatio, totalCanvasH, zoomed]);

  return (
    <>
    <div
      ref={wrapperRef}
      className="canvas-interactive-wrapper"
      style={{
        position: 'relative',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        touchAction: 'none',
        flex: 'none',
        width: 'auto',
        height: 'auto',
        maxWidth: '100%',
        maxHeight: '100%',
        aspectRatio: `${canvasW} / ${totalCanvasH}`,
        // Where the image area sits in the box (between the bands), for overlays (editor/imagePanelPrompts.css).
        '--canvas-img-top': `${(headerExtH / totalCanvasH) * 100}%`,
        '--canvas-img-h': `${(canvasH / totalCanvasH) * 100}%`,
        boxSizing: 'border-box',
        transform: zoomed ? `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` : undefined,
        willChange: zoomed ? 'transform' : undefined
      } as CSSProperties}
      onMouseDown={handlePointerDown}
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerEnd}
      onDragStart={(e) => e.preventDefault()}
    >
      <canvas
        ref={canvasRef}
        className="meme-canvas"
        onDragStart={(e) => e.preventDefault()}
        style={{
          touchAction: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          cursor: isDrawingMode ? 'crosshair' : 'default',
          width: '100%',
          height: '100%',
          maxWidth: '100%',
          maxHeight: '100%',
          display: 'block',
          objectFit: 'contain'
        }}
      />

      {/* Overlays laid on the canvas (a blank canvas's start prompt). */}
      {children}
      {failedSrc && failedSrc === imgSrc && !activeIsNativeLayout && <PictureFailed onRetry={requestRedraw} />}

    </div>
    {zoomButtons ? (
      <ZoomBar zoom={view.zoom} max={MAX_ZOOM} onZoom={canvasView.zoomBy} onFit={resetView} />
    ) : zoomed && (
      <button type="button" className="ie-zoom-pill" onClick={resetView} aria-label="Zoom back to fit">
        {Math.round(view.zoom * 100)}% <span>Fit</span>
      </button>
    )}
    </>
  );
});

export default CanvasEditor;
