import { useEffect, useRef, type RefObject } from 'react';
import { clientToCanvas, type Point, type PointerLike } from './geometry';
import { isOverlayControl, usePointerListeners } from './usePointerListeners';
import { findSlotAt } from './layerBoxes';
import { hitActiveHandle, hitBandCaption, hitLayerAt } from './hitTest';
import { getHoverCursor } from './hoverCursor';
import { getDragCenter, getDragStart, getRotation, leaveBandPatch, moveLayer, resizeCaption, resizeImageLayer, resizeSticker } from './dragMath';
import { paintStrokeDot, paintStrokeSegment, startStroke } from './freehand';
import { isTooSmall, paintDragDrawing, paintDragGuide, startDragDrawing } from '../draw/shapes';
import { dragDrawingHandle, hitDrawingAt, hitDrawingHandle, isDragDrawing, moveDrawingPoints } from './drawingHits';
import { drawingStack, layersTop } from './layerStack';
import { groupMates } from '../../editor/panels/arrange';
import { fitCaptionsToBands } from '../layout/canvasLayout';
import { pinchChange, pinchPatch } from './layerPinch';
import { useMemeEditorStore } from '../../editor/store/useMemeEditorStore';
import { useEditorUiStore } from '../../editor/store/useEditorUiStore';
import { isSocialCardCaption } from '../../editor/memeEditorUtils';
import { primeKeyboard } from '../../editor/panels/textWriterKeyboard';
import type { MemeCaption, MemeImageLayer, MemeSticker } from '../../../model/memeDocument';
import type { DragDrawing } from '../draw/shapes';
import type { DrawingHandle } from './drawingHits';
import type { Stroke } from './freehand';
import type { DragStart, LayerCenters } from './dragMath';
import type { HitScene, LayerHit, SceneCanvas } from './hitTest';
import type { CanvasViewControls } from './useCanvasView';
import type { PanelLayout } from '../layout/panels';
import type { CaptionPlacement } from '../layout/canvasLayout';
import { pictureAt, type Drawing, type EditorCanvas, type MediaCache, type Ref, type SlotTransform, type SnapLines } from '../render/sceneTypes';

// What a press grabbed: a layer or one of its handles, a multi-panel layout's panel, or a shape or
// censor region (or one of its ends or corners).
type SlotTarget = { type: 'slot'; idx: number; id?: undefined } | { type: 'empty-slot'; idx: number; id?: undefined };
type DrawingTarget =
  | { type: 'drawing'; id: string; handle: null; points: [Point, Point] }
  | { type: 'drawing_handle'; id: string; handle: DrawingHandle; points: [Point, Point] };
export type DragTarget = LayerHit | SlotTarget | DrawingTarget;

// A mouse or touch event (or React's), as the handlers read it.
type CanvasEvent = PointerLike & { target: EventTarget | null; cancelable: boolean; preventDefault(): void };

type LayerKind = 'caption' | 'sticker' | 'imageLayer';

type Moved = { id: string; x: number; y: number };

export interface CanvasInteractionOptions {
  activeIsNativeLayout?: boolean;
  activeLayoutDef?: PanelLayout | null;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  canvasView: CanvasViewControls;
  canvasW: number;
  // The image area's height, and the whole canvas's with its bands.
  canvasH: number;
  totalCanvasH: number;
  headerExtH: number;
  footerExtH: number;
  dragTarget: Ref<DragTarget | null>;
  isDragging: Ref<boolean>;
  snappingLines: Ref<SnapLines | null>;
  // (canvasLayout's makeLayerCenters.)
  getCaptionCenterY: (cap: CaptionPlacement, canvas?: SceneCanvas | null) => number;
  getStickerCenterY: LayerCenters['getStickerCenterY'];
  getImageLayerCenterY: LayerCenters['getImageLayerCenterY'];
  imageCacheRef: Ref<MediaCache>;
  isDrawingMode?: boolean;
  isHeaderEnabled: boolean;
  isFooterEnabled: boolean;
  onAddDrawing?: (d: Drawing) => void;
  onDeleteLayer?: () => void;
  onDuplicateLayer?: () => void;
  onSelectLayer?: (id: string | null) => void;
  onMoveLayers?: (moves: Moved[]) => void;
  // Redraws the scene with a stroke not yet added (the eraser, which can't be painted on top).
  onPreviewStroke?: (stroke: Stroke) => void;
  onUpdateCaptionBounds?: (id: string, patch: Partial<MemeCaption>) => void;
  onUpdateStickerBounds?: (id: string, patch: Partial<MemeSticker>) => void;
  onUpdateImageLayerBounds?: (id: string, patch: Partial<MemeImageLayer>) => void;
  onUpdateDrawing?: (id: string, patch: { points: [Point, Point] }) => void;
  onUpdateSlotTransform?: (idx: number, update: (prev: SlotTransform) => SlotTransform) => void;
  requestRedraw: () => void;
  wrapperRef: RefObject<HTMLElement | null>;
}

export interface CanvasHandlers {
  handlePointerDown: (e: CanvasEvent) => void;
  handlePointerMove: (e: CanvasEvent) => void;
  handlePointerEnd: () => void;
}

// A second tap within this many ms counts as a double tap.
const DOUBLE_TAP_MS = 350;

// How close (in screen pixels) a press has to be to grab a shape's end or corner, or its line.
const DRAWING_HANDLE_PX = 22;
const DRAWING_SLACK_PX = 10;

const fingersOf = (e: PointerLike & { touches: ArrayLike<{ clientX: number; clientY: number }> }) => ({ a: { x: e.touches[0].clientX, y: e.touches[0].clientY }, b: { x: e.touches[1].clientX, y: e.touches[1].clientY } });

// Canvas pixels per screen pixel.
const screenScale = (canvas: HTMLCanvasElement): number => canvas.width / Math.max(1, canvas.getBoundingClientRect().width);

// Pointer input on the meme canvas: drawing, selecting, dragging, rotating and resizing layers,
// moving and resizing shapes and censor regions,
// panning or pinch-zooming the photos in a multi-panel layout, and zooming the editor's view
// (canvasView, from useCanvasView). The maths lives in the modules imported above; this hook keeps
// the gesture state and calls the editor's handlers.
export function useCanvasInteraction({
  activeIsNativeLayout, activeLayoutDef, canvasH, canvasRef, canvasView, canvasW,
  dragTarget, getCaptionCenterY, getImageLayerCenterY,
  footerExtH, getStickerCenterY, headerExtH, imageCacheRef, isDragging, isDrawingMode,
  isFooterEnabled, isHeaderEnabled, onAddDrawing, onDeleteLayer, onDuplicateLayer, onSelectLayer,
  onMoveLayers, onPreviewStroke, onUpdateCaptionBounds, onUpdateDrawing, onUpdateImageLayerBounds, onUpdateSlotTransform,
  onUpdateStickerBounds, requestRedraw, snappingLines,
  totalCanvasH, wrapperRef
}: CanvasInteractionOptions): CanvasHandlers {
  const isDrawingActive = useRef(false);
  const currentStroke = useRef<Stroke | null>(null);
  // A shape or censor region being dragged out, with the canvas as it was before the drag.
  const dragDrawing = useRef<{ drawing: DragDrawing; snapshot: HTMLCanvasElement } | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const dragStartCoords = useRef({ x: 0, y: 0 });
  const hasDragged = useRef(false);
  const initialLayerPos = useRef<DragStart>({ x: 0.5, y: 0.5 } as DragStart);
  const initialPinchDist = useRef<number | null>(null);
  const initialSlotScale = useRef<number | null>(null);
  const lastDrawPoint = useRef<Point | null>(null);
  const lastTapRef = useRef<{ id: string | null; time: number }>({ id: null, time: 0 });
  // Whether the caption under this tap was already the selected one (then the tap opens it in the
  // writing mode).
  const tapWasActive = useRef(false);
  const pendingDragRef = useRef<(() => void) | null>(null);
  const groupStart = useRef<Moved[]>([]);
  // Two fingers on a layer: the layer and the fingers as they came down.
  const layerPinch = useRef<{ kind: LayerKind; id: string; start: MemeCaption | MemeSticker | MemeImageLayer; from: ReturnType<typeof fingersOf> } | null>(null);
  const openWriter = useEditorUiStore((s) => s.openWriter);
  const drawTool = useEditorUiStore((s) => s.drawTool);
  const canvasBgColor = useMemeEditorStore((s) => s.canvasBgColor);
  const brushColor = useEditorUiStore((s) => s.brushColor);
  const brushSize = useEditorUiStore((s) => s.brushSize);
  const shapeKind = useEditorUiStore((s) => s.shapeKind);
  const shapeFill = useEditorUiStore((s) => s.shapeFill);
  const censorMode = useEditorUiStore((s) => s.censorMode);
  const censorStrength = useEditorUiStore((s) => s.censorStrength);
  const activeLayerId = useMemeEditorStore((s) => s.activeLayerId);
  const stickers = useMemeEditorStore((s) => s.stickers);
  // Band captions as they are drawn (shrunk to fit their band), so hits match what is on screen.
  const storeCaptions = useMemeEditorStore((s) => s.captions);
  const captions = fitCaptionsToBands(storeCaptions, headerExtH, footerExtH);
  const imageLayers = useMemeEditorStore((s) => s.imageLayers);
  const slotImages = useMemeEditorStore((s) => s.slotImages);
  const slotTransforms = useMemeEditorStore((s) => s.slotTransforms);
  const drawings = useMemeEditorStore((s) => s.drawings);

  const bands = { isHeaderEnabled, isFooterEnabled, headerExtH, canvasH };
  const getScene = (canvas: HTMLCanvasElement): HitScene => ({
    canvas, ctx: canvas.getContext('2d'), captions, stickers, imageLayers,
    imageCache: imageCacheRef.current as HitScene['imageCache'], getCaptionCenterY, getStickerCenterY, getImageLayerCenterY
  });

  // Coalesce drag updates to one store write per animation frame.
  const scheduleDragBatch = (fn: () => void) => {
    pendingDragRef.current = fn;
    if (!dragRafRef.current) {
      dragRafRef.current = requestAnimationFrame(() => {
        dragRafRef.current = null;
        if (pendingDragRef.current) {
          const u = pendingDragRef.current;
          pendingDragRef.current = null;
          u();
        }
      });
    }
  };

  // A gesture's end applies its last move now and clears the waiting frame, so a frame that never
  // came (the page was hidden mid-drag) can't hold up every later drag.
  const flushDragBatch = () => {
    if (dragRafRef.current) cancelAnimationFrame(dragRafRef.current);
    dragRafRef.current = null;
    const pending = pendingDragRef.current;
    pendingDragRef.current = null;
    if (pending) pending();
  };

  const getCanvasCoords = (e: PointerLike) => clientToCanvas(e, canvasRef.current);

  // A tap on a caption's side handle twice in a row resets it to auto-fit width.
  const isSideHandleDoubleTap = (hit: LayerHit) => {
    if (hit.type !== 'resize_caption_l' && hit.type !== 'resize_caption_r') return false;
    const key = `${hit.id}-${hit.type}`;
    const now = Date.now();
    if (lastTapRef.current.id === key && (now - lastTapRef.current.time) < DOUBLE_TAP_MS) {
      lastTapRef.current = { id: null, time: 0 };
      return true;
    }
    lastTapRef.current = { id: key, time: now };
    return false;
  };

  const beginDrag = (hit: LayerHit, coords: Point, canvas: HTMLCanvasElement) => {
    // Moving a grouped layer moves its group: where each mate started.
    const all = [...captions, ...stickers, ...imageLayers];
    const isBody = hit.type === 'caption' || hit.type === 'sticker' || hit.type === 'imageLayer';
    groupStart.current = isBody ? groupMates(all, hit.id).filter((l) => !l.locked).map((l) => ({ id: l.id, x: l.x, y: l.y })) : [];
    isDragging.current = true;
    dragTarget.current = hit;
    dragStartCoords.current = coords;
    hasDragged.current = false;

    // Prevent browser selection / autoscroll during drag
    document.body.style.userSelect = 'none';
    document.body.style.webkitUserSelect = 'none';
    if (window.getSelection) {
      window.getSelection()?.removeAllRanges();
    }

    initialLayerPos.current = getDragStart(hit, coords, {
      canvas, canvasH, headerExtH, totalCanvasH, getCaptionCenterY, getStickerCenterY, getImageLayerCenterY
    });
  };

  // Empty space in a multi-panel layout grabs that panel's photo (drag to pan, two fingers to zoom).
  // Returns whether there was a panel there.
  const beginSlotDrag = (e: PointerLike, layout: PanelLayout, coords: Point) => {
    const idx = findSlotAt(coords, layout, { canvasW, canvasH, headerExtH });
    if (idx === -1) return false;
    isDragging.current = true;
    dragTarget.current = slotImages[idx] ? { type: 'slot', idx } : { type: 'empty-slot', idx };
    dragStartCoords.current = coords;
    if (e.touches && e.touches.length === 2) {
      initialPinchDist.current = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      initialSlotScale.current = (slotTransforms[idx] || { scale: 1.5 }).scale || 1.0;
    }
    return true;
  };

  // A shape or censor region (of `type`, if given) under the pointer: the selected one's ends and
  // corners first, then the topmost one (in the layer stack, interaction/layerStack), unless the
  // layer `under` the pointer (a hitLayerAt result) is above it. Grabbing selects it and starts
  // moving or resizing it.
  const grabDrawing = (coords: Point, canvas: HTMLCanvasElement, type?: DragDrawing['type'], under: LayerHit | null = null) => {
    const scale = screenScale(canvas);
    const active = drawings.find((d): d is DragDrawing => d.id === activeLayerId && isDragDrawing(d) && (!type || d.type === type));
    const handle = active ? hitDrawingHandle(active, coords, DRAWING_HANDLE_PX * scale) : null;
    const stack = drawingStack(drawings, layersTop(captions, stickers, imageLayers)).sort((a, b) => a.z - b.z);
    const target = handle && active ? active : hitDrawingAt(stack.map((s) => s.d), coords, DRAWING_SLACK_PX * scale, type);
    if (!target) return false;
    if (!handle && under) {
      const layer = [...captions, ...stickers, ...(imageLayers || [])].find((l) => l.id === under.id);
      const z = stack.find((s) => s.d.id === target.id)?.z ?? Infinity;
      if (layer && (layer.zIndex ?? 0) > z) return false;
    }
    if (onSelectLayer) onSelectLayer(target.id);
    // A locked one is picked, not moved.
    if (target.locked) return true;
    isDragging.current = true;
    hasDragged.current = false;
    dragTarget.current = handle
      ? { type: 'drawing_handle', id: target.id, handle, points: target.points }
      : { type: 'drawing', id: target.id, handle: null, points: target.points };
    dragStartCoords.current = coords;
    return true;
  };

  // A second finger turns whatever the first one started (a drag, a stroke, a shape) into a zoom
  // of the view: the half-done stroke or shape is dropped and the canvas redrawn without it.
  const cancelGesture = () => {
    if (dragDrawing.current) {
      const { snapshot } = dragDrawing.current;
      dragDrawing.current = null;
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.drawImage(snapshot, 0, 0);
      }
    }
    if (isDrawingActive.current) {
      isDrawingActive.current = false;
      currentStroke.current = null;
      lastDrawPoint.current = null;
      requestRedraw();
    }
    if (isDragging.current) {
      isDragging.current = false;
      hasDragged.current = false;
      dragTarget.current = null;
      snappingLines.current = { horizontal: null, vertical: null };
      document.body.style.userSelect = '';
      document.body.style.webkitUserSelect = '';
      requestRedraw();
    }
  };

  const handlePointerDown = (e: CanvasEvent) => {
    // A control laid over the canvas (a start card's buttons) handles its own taps.
    if (isOverlayControl(e.target, null)) return;
    if (e.cancelable) e.preventDefault();
    const coords = getCanvasCoords(e);
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Two fingers on a layer (the first one went down on it) resize and turn it.
    const grabbed = dragTarget.current;
    const onLayer = grabbed && (grabbed.type === 'caption' || grabbed.type === 'sticker' || grabbed.type === 'imageLayer') && !grabbed.locked;
    if (e.touches && e.touches.length >= 2 && onLayer) {
      const list: (MemeCaption | MemeSticker | MemeImageLayer)[] = grabbed.type === 'caption' ? captions : grabbed.type === 'sticker' ? stickers : imageLayers;
      const layer = list.find((l) => l.id === grabbed.id);
      if (layer) {
        // (onLayer: a caption, sticker or photo.)
        layerPinch.current = { kind: grabbed.type as LayerKind, id: layer.id, start: { ...layer }, from: fingersOf({ touches: e.touches }) };
        groupStart.current = [];
        hasDragged.current = true;
        return;
      }
    }

    // Two fingers zoom the view, except on a multi-panel layout's photo, which they zoom instead.
    const onSlot = dragTarget.current?.type === 'slot' || dragTarget.current?.type === 'empty-slot';
    if (e.touches && e.touches.length >= 2 && !onSlot) {
      cancelGesture();
      canvasView.startPinch(e);
      return;
    }

    if (isDrawingMode && (drawTool === 'shape' || drawTool === 'censor')) {
      // Pressing an existing one of the kind being drawn moves it; anywhere else starts a new one.
      if (grabDrawing(coords, canvas, drawTool)) return;
      const snapshot = document.createElement('canvas');
      snapshot.width = canvas.width;
      snapshot.height = canvas.height;
      snapshot.getContext('2d')?.drawImage(canvas, 0, 0);
      dragDrawing.current = {
        drawing: startDragDrawing(drawTool, coords, { shape: shapeKind, color: brushColor, size: brushSize, fill: shapeFill, censor: censorMode, strength: censorStrength }),
        snapshot,
      };
      // Counts as drawing, so the window listeners follow the drag and its release off the canvas.
      isDrawingActive.current = true;
      return;
    }

    if (isDrawingMode) {
      isDrawingActive.current = true;
      currentStroke.current = startStroke({ drawTool, canvasBgColor, brushColor, brushSize, point: coords });
      lastDrawPoint.current = { x: coords.x, y: coords.y };
      // The eraser can't be painted on top: the scene is redrawn with it instead.
      if (currentStroke.current.mode === 'eraser') {
        onPreviewStroke?.(currentStroke.current);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) paintStrokeDot(ctx, currentStroke.current, coords);
      return;
    }

    // The selected layer's handles win, then the topmost layer, then a header/footer band.
    const scene = getScene(canvas);
    const handleHit = hitActiveHandle(scene, coords, activeLayerId);
    if (handleHit && isSideHandleDoubleTap(handleHit)) {
      onUpdateCaptionBounds?.(handleHit.id, { hasCustomWidth: false, width: 0.9 });
      return;
    }
    // A shape or censor region is picked first unless a layer above it in the stack is under the
    // pointer too.
    const layerHit = handleHit ? null : hitLayerAt(scene, coords);
    if (!handleHit && grabDrawing(coords, canvas, undefined, layerHit)) return;
    const hit = handleHit || layerHit || hitBandCaption(captions, coords, bands);

    if (!hit) {
      if (onSelectLayer) onSelectLayer(null);
      // Zoomed in, dragging empty space pans the view.
      const grabbedSlot = activeIsNativeLayout && activeLayoutDef && beginSlotDrag(e, activeLayoutDef, coords);
      if (!grabbedSlot && canvasView.isZoomed()) canvasView.startPan(e);
      return;
    }

    // The action pill's Delete and Copy act straight away; its Rotate is dragged like the old knob.
    if (hit.type === 'delete_layer') {
      if (onDeleteLayer) onDeleteLayer();
      return;
    }
    if (hit.type === 'duplicate_layer') {
      if (onDuplicateLayer) onDuplicateLayer();
      return;
    }

    tapWasActive.current = hit.type === 'caption' && hit.id === activeLayerId;

    if (onSelectLayer) onSelectLayer(hit.id);
    if (!hit.locked) beginDrag(hit, coords, canvas);
  };

  const handlePointerEnd = () => {
    if (canvasView.endGesture()) return;
    flushDragBatch();
    layerPinch.current = null;
    if (canvasRef.current && !isDrawingMode) {
      canvasRef.current.style.cursor = 'default';
    }
    if (dragDrawing.current) {
      const { drawing, snapshot } = dragDrawing.current;
      dragDrawing.current = null;
      isDrawingActive.current = false;
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.drawImage(snapshot, 0, 0);
      }
      // The new one is selected, so it can be adjusted straight away; a tap deselects.
      if (!isTooSmall(drawing) && onAddDrawing) {
        onAddDrawing(drawing);
        if (onSelectLayer) onSelectLayer(drawing.id);
      } else if (onSelectLayer) {
        onSelectLayer(null);
      }
      return;
    }
    if (isDrawingMode && isDrawingActive.current) {
      isDrawingActive.current = false;
      lastDrawPoint.current = null;
      if (currentStroke.current) {
        const strokeToSave = currentStroke.current;
        currentStroke.current = null;
        if (strokeToSave.points.length > 0 && onAddDrawing) {
          onAddDrawing(strokeToSave);
        }
      }
      return;
    }

    const wasCleanTap = !hasDragged.current;
    const tappedId = dragTarget.current?.id;
    const tappedType = dragTarget.current?.type;

    isDragging.current = false;
    hasDragged.current = false;
    dragTarget.current = null;
    document.body.style.userSelect = '';
    // The last frame drawn mid-drag shows drag-only feedback (snap guides, size and angle pills): redraw without it.
    snappingLines.current = { horizontal: null, vertical: null };
    if (tappedType) requestRedraw();
    document.body.style.webkitUserSelect = '';

    // A clean tap on a caption selects it; a tap on the caption already selected opens it in the
    // writing mode (editor/panels/TextWriter.tsx), regular text only, not social cards. The tap
    // first focuses the writer's hidden field, so iOS raises the keyboard.
    if (wasCleanTap && tappedType === 'caption' && tappedId) {
      if (onSelectLayer) onSelectLayer(tappedId);
      const isSocial = isSocialCardCaption(captions.find((c) => c.id === tappedId));
      if (!isSocial && tapWasActive.current) {
        primeKeyboard();
        openWriter(tappedId);
      }
    }
  };

  const continueStroke = (e: PointerLike, stroke: Stroke) => {
    const coords = getCanvasCoords(e);
    const lastPt = lastDrawPoint.current || stroke.points[stroke.points.length - 1];
    if (Math.hypot(coords.x - lastPt.x, coords.y - lastPt.y) < 1.5) return;
    stroke.points.push({ x: coords.x, y: coords.y });
    lastDrawPoint.current = { x: coords.x, y: coords.y };
    if (stroke.mode === 'eraser') {
      onPreviewStroke?.(stroke);
      return;
    }
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) paintStrokeSegment(ctx, stroke, lastPt, coords);
  };

  const dragSlot = (e: PointerLike, slotIdx: number, coords: Point, dx: number, dy: number) => {
    if (typeof onUpdateSlotTransform !== 'function') return;
    if (e.touches && e.touches.length === 2 && initialPinchDist.current) {
      const pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      const scale = Math.max(0.5, Math.min(5.0, (initialSlotScale.current ?? 1) * (pinchDist / initialPinchDist.current)));
      onUpdateSlotTransform(slotIdx, (prev) => ({ ...prev, scale }));
    } else {
      onUpdateSlotTransform(slotIdx, (prev) => ({ ...prev, offsetX: prev.offsetX + dx, offsetY: prev.offsetY + dy }));
      dragStartCoords.current = coords; // offsets accumulate, so measure the next move from here
    }
  };

  const handlePointerMove = (e: CanvasEvent) => {
    if (e.cancelable && (isDrawingActive.current || dragDrawing.current || isDragging.current || canvasView.gesture.current)) {
      e.preventDefault();
    }
    if (canvasView.moveGesture(e)) return;
    if (layerPinch.current) {
      if (e.touches && e.touches.length >= 2) {
        const { kind, id, start, from } = layerPinch.current;
        const patch = pinchPatch(kind, start, pinchChange(from, fingersOf({ touches: e.touches }), start.rotation || 0));
        scheduleDragBatch(() => {
          if (kind === 'caption') onUpdateCaptionBounds?.(id, patch);
          else if (kind === 'sticker') onUpdateStickerBounds?.(id, patch);
          else onUpdateImageLayerBounds?.(id, patch);
        });
      }
      return;
    }
    if (dragDrawing.current) {
      // Repaint the canvas from before the drag with the shape at its new size.
      const { drawing, snapshot } = dragDrawing.current;
      const coords = getCanvasCoords(e);
      drawing.points[1] = { x: coords.x, y: coords.y };
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.drawImage(snapshot, 0, 0);
        paintDragDrawing(ctx, drawing);
        paintDragGuide(ctx, drawing);
      }
      return;
    }
    if (isDrawingMode && isDrawingActive.current && currentStroke.current) {
      continueStroke(e, currentStroke.current);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const coords = getCanvasCoords(e);
    const target = dragTarget.current;

    if (!isDragging.current || !target) {
      if (!isDrawingMode) {
        canvas.style.cursor = getHoverCursor(getScene(canvas), coords, activeLayerId, bands);
      }
      return;
    }

    const isHeaderOrFooter = ('isHeaderCaption' in target && target.isHeaderCaption) || ('isFooterCaption' in target && target.isFooterCaption);

    // Only a move past the threshold counts as a drag, so a shaky tap still selects, and leaves the layer exactly where
    // it is. A drag of the layer starts from the threshold, so it doesn't jump by it.
    const threshold = (e.touches && e.touches.length > 0 ? 6 : 4) * screenScale(canvas);
    const moves = target.type === 'caption' || target.type === 'sticker' || target.type === 'imageLayer' || target.type === 'drawing';
    if (!hasDragged.current) {
      const from = dragStartCoords.current;
      const far = Math.hypot(coords.x - from.x, coords.y - from.y);
      hasDragged.current = far > threshold;
      if (moves && !hasDragged.current) return;
      if (moves) dragStartCoords.current = { x: from.x + ((coords.x - from.x) * threshold) / far, y: from.y + ((coords.y - from.y) * threshold) / far };
    }

    const dx = (coords.x - dragStartCoords.current.x) / canvas.width;
    const dy = (coords.y - dragStartCoords.current.y) / (isHeaderOrFooter ? canvas.height : canvasH);

    if (target.type === 'slot') {
      dragSlot(e, target.idx, coords, dx, dy);
      return;
    }
    if (target.type === 'empty-slot') return;

    if (target.type === 'drawing' || target.type === 'drawing_handle') {
      const points = target.type === 'drawing'
        ? moveDrawingPoints(target.points, coords.x - dragStartCoords.current.x, coords.y - dragStartCoords.current.y)
        : dragDrawingHandle(target.points, target.handle, coords);
      scheduleDragBatch(() => onUpdateDrawing?.(target.id, { points }));
      return;
    }

    const start = initialLayerPos.current;
    const id = target.id;

    if (target.type.startsWith('rotate_')) {
      const rotation = getRotation(getDragCenter(start, canvas.width, headerExtH, canvasH), coords, { coords: dragStartCoords.current, rotation: start.rotation || 0 });
      scheduleDragBatch(() => {
        const type = dragTarget.current?.type;
        if (type === 'rotate_caption' && onUpdateCaptionBounds) onUpdateCaptionBounds(id, { rotation });
        else if (type === 'rotate_sticker' && onUpdateStickerBounds) onUpdateStickerBounds(id, { rotation });
        else if (type === 'rotate_imageLayer' && onUpdateImageLayerBounds) onUpdateImageLayerBounds(id, { rotation });
      });
      return;
    }

    if (target.type.startsWith('resize_imageLayer_')) {
      const layer = imageLayers.find((l) => l.id === id);
      if (!layer || !onUpdateImageLayerBounds) return;
      const patch = resizeImageLayer({
        handleType: target.type, coords, start, layer, cached: pictureAt(imageCacheRef.current, layer.url),
        canvasWidth: canvas.width, headerExtH, canvasH
      });
      if (patch) onUpdateImageLayerBounds(id, patch);
      return;
    }

    if (target.type.startsWith('resize_sticker_')) {
      const sticker = stickers.find((s) => s.id === id);
      if (!sticker || !onUpdateStickerBounds) return;
      onUpdateStickerBounds(id, resizeSticker({ coords, start, sticker, canvasWidth: canvas.width, headerExtH, canvasH }));
      return;
    }

    if (target.type.startsWith('resize_caption_')) {
      const caption = captions.find((c) => c.id === id);
      if (!caption || !onUpdateCaptionBounds) return;
      onUpdateCaptionBounds(id, resizeCaption({ handleType: target.type, coords, start, caption, canvas, headerExtH, canvasH }));
      return;
    }

    const { x, y, guides } = moveLayer({ target, start, dx, dy, canvas, canvasH, headerExtH, captions, stickers, imageLayers });
    snappingLines.current = guides;
    scheduleDragBatch(() => {
      const current = dragTarget.current;
      if (!current) return;
      if (current.type === 'caption' && onUpdateCaptionBounds) {
        // Out of its band as it moves (leaveBandPatch: a band caption's outline as it leaves, a meme
        // style's caption keeping its look).
        const cap = (captions || []).find((c) => c.id === current.id);
        const patch = leaveBandPatch(cap && { ...cap, hasCustomPos: cap.hasCustomPos || current.hasCustomPos });
        if (current.isHeaderCaption || current.isFooterCaption) current.hasCustomPos = true;
        onUpdateCaptionBounds(current.id, { x, y, ...patch });
      } else if (current.type === 'sticker' && onUpdateStickerBounds) {
        onUpdateStickerBounds(current.id, { x, y });
      } else if (current.type === 'imageLayer' && onUpdateImageLayerBounds) {
        onUpdateImageLayerBounds(current.id, { x, y });
      }
      if (groupStart.current.length && onMoveLayers) {
        onMoveLayers(groupStart.current.map((m) => ({ id: m.id, x: m.x + (x - start.x), y: m.y + (y - start.y) })));
      }
    });
  };

  // Ctrl + wheel (or a trackpad pinch) zooms the view; the wheel over a multi-panel layout's photo
  // zooms that photo; otherwise, zoomed in, the wheel pans.
  const handleWheel = (e: WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      canvasView.zoomByWheel(e);
      return;
    }
    if (!zoomSlotByWheel(e)) canvasView.panByWheel(e);
  };

  const zoomSlotByWheel = (e: WheelEvent) => {
    if (!activeIsNativeLayout || !activeLayoutDef || !onUpdateSlotTransform) return false;
    if (!canvasRef.current) return false;
    const idx = findSlotAt(getCanvasCoords(e), activeLayoutDef, { canvasW, canvasH, headerExtH });
    if (idx === -1 || !slotImages || !slotImages[idx]) return false;
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
    onUpdateSlotTransform(idx, (prev) => ({
      ...prev,
      scale: Math.max(0.4, Math.min(6.0, Number(((prev?.scale || 1.5) * zoomFactor).toFixed(2))))
    }));
    return true;
  };

  // A press just off the canvas, in reach of a handle at its edge, takes hold of it as one on the canvas does. (A plain copy
  // of the press: a pointerdown that is prevented sends no mouse moves after it.)
  useEffect(() => {
    const canvas = canvasRef.current as EditorCanvas | null;
    if (!canvas) return;
    canvas.grabHandle = ({ clientX, clientY }) => {
      const press = { clientX, clientY, target: null, cancelable: false } as unknown as CanvasEvent;
      const coords = getCanvasCoords(press);
      const shape = drawings.find((d): d is DragDrawing => d.id === activeLayerId && isDragDrawing(d) && !d.locked);
      const held = shape ? hitDrawingHandle(shape, coords, DRAWING_HANDLE_PX * screenScale(canvas)) : hitActiveHandle(getScene(canvas), coords, activeLayerId);
      if (isDrawingMode || !held) return false;
      handlePointerDown(press);
      return true;
    };
  });

  usePointerListeners({
    wrapperRef, isDragging, isDrawingActive, isViewGesture: canvasView.gesture,
    handlePointerDown, handlePointerMove, handlePointerEnd, handleWheel
  });

  return { handlePointerDown, handlePointerEnd, handlePointerMove };
}
