import { paintImageLayer } from './paintImageLayer';
import { paintSticker } from './paintSticker';
import { paintCaption } from './paintCaption';
import { isCtxFilterSupported } from '../../../data/photoFilters';
import { blurredCopy } from '../draw/photoEffects';
import { paintDragDrawing, type DragDrawing } from '../draw/shapes';
import { isPlaced } from '../interaction/layerStack';
import type { MemeCaption, MemeImageLayer, MemeSticker } from '../../../model/memeDocument';
import type { SceneCanvas } from '../interaction/hitTest';
import type { DragRef, Drawing, EditorCanvasApi, HandleDrawer, LayerBox, LayerPaintOptions, Ref } from './sceneTypes';

// The canvas the boxes are reported on (a stand-in in tests).
type ReportCanvas = SceneCanvas & EditorCanvasApi & { dispatchEvent?: (e: Event) => boolean };

interface LayersOptions extends Omit<LayerPaintOptions, 'canvas' | 'reportActiveBox' | 'reportBox' | 'setActiveHandleDrawer'> {
  canvas: ReportCanvas;
  captions?: MemeCaption[] | null;
  stickers?: MemeSticker[] | null;
  imageLayers?: MemeImageLayer[] | null;
  dragTarget: DragRef;
  isDragging: Ref<boolean>;
  getCaptionCenterY: (cap: MemeCaption, canvas?: SceneCanvas | null) => number;
  getStickerCenterY: (stk: MemeSticker) => number;
  getImageLayerCenterY: (img: MemeImageLayer) => number;
  drawings?: readonly Drawing[] | null;
  reportBox?: boolean;
}

// Keeps canvas.activeLayerBox current and fires 'activelayerbox' on the canvas when it changes.
export function reportActiveLayerBox(canvas: ReportCanvas | null | undefined, box: LayerBox | null): void {
  if (!canvas) return;
  const key = box ? [box.x, box.y, box.w, box.h, box.rotation].map((n) => Math.round(Number(n))).join(',') : '';
  if (key === canvas.activeLayerBoxKey) return;
  canvas.activeLayerBox = box;
  canvas.activeLayerBoxKey = key;
  canvas.dispatchEvent?.(new CustomEvent('activelayerbox', { detail: box }));
}

export function paintLayers({
  activeLayerId, baseImgRef, canvas, captions, dragTarget,
  getCaptionCenterY, getImageLayerCenterY, getStickerCenterY, imageCacheRef, imageLayers,
  isDragging, isDrawingMode, loadingMediaRef, renderCanvas, stickers, targetCtx,
  // Shapes and censor regions placed among the layers (interaction/layerStack); the rest are
  // painted over every layer afterwards (paintDrawings).
  drawings = [],
  // False while a shape is selected instead: the scene reports that one's box.
  reportBox = true
}: LayersOptions): HandleDrawer | null {
  let activeHandleDrawer: HandleDrawer | null = null;
  const setActiveHandleDrawer = (drawer: HandleDrawer) => { activeHandleDrawer = drawer; };
  // The selected layer's box in canvas pixels ({ x, y } centre, w, h, rotation), for UI that
  // floats over it (see reportActiveLayerBox).
  let activeBox: LayerBox | null = null;
  const reportActiveBox = (box: LayerBox) => { activeBox = box; };
  // Every layer's box ({ x, y } centre, w, h, unrotated), for lining layers up (panels/arrange).
  const boxes: Record<string, LayerBox> = {};
  const reportLayerBox = (id: string, box: LayerBox) => { boxes[id] = box; };

  // Reset filter for text/stickers/image-layers overlay (safe on all browsers)
  try { targetCtx.filter = 'none'; } catch { /* unsupported */ }

  // Render Custom Image Overlay Layers
  type Stacked =
    | (MemeImageLayer & { _type: 'imageLayer' })
    | (MemeSticker & { _type: 'sticker' })
    | (MemeCaption & { _type: 'caption' })
    | (DragDrawing & { _type: 'drawing'; zIndex: number; hidden?: boolean });
  const allLayers: Stacked[] = [
    ...(imageLayers || []).map(l => ({ ...l, _type: 'imageLayer' as const, zIndex: l.zIndex || 0 })),
    ...(stickers || []).map(l => ({ ...l, _type: 'sticker' as const, zIndex: l.zIndex || 0 })),
    ...(captions || []).map(l => ({ ...l, _type: 'caption' as const, zIndex: l.zIndex || 0 })),
    ...(drawings || []).filter(isPlaced).map(d => ({ ...d, _type: 'drawing' as const }))
  ];

  allLayers.sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

  allLayers.forEach((layer) => {
    if (layer.hidden) return;
    if (layer._type === 'drawing') {
      // A censor region blurs what is drawn so far: the layers under it.
      paintDragDrawing(targetCtx, layer);
    } else if (layer._type === 'imageLayer') {
      paintImageLayer({
        activeLayerId, baseImgRef, canvas, dragTarget, getImageLayerCenterY, imageCacheRef, isDrawingMode,
        layer, loadingMediaRef, renderCanvas, reportActiveBox, reportBox: reportLayerBox, setActiveHandleDrawer, targetCtx
      });
    } else if (layer._type === 'sticker') {
      paintSticker({
        activeLayerId, baseImgRef, canvas, dragTarget, getStickerCenterY, imageCacheRef, isDrawingMode, layer,
        loadingMediaRef, renderCanvas, reportActiveBox, reportBox: reportLayerBox, setActiveHandleDrawer, targetCtx
      });
    } else if (layer._type === 'caption') {
      const captionArgs = {
        activeLayerId, canvas, dragTarget, getCaptionCenterY, isDragging, isDrawingMode, layer,
        reportActiveBox, reportBox: reportLayerBox, setActiveHandleDrawer
      };
      // A blurred caption where the canvas ignores ctx.filter (Safari): drawn on its own, then
      // softened by shrinking and enlarging it, and laid on the meme.
      const blur = Number(layer.blur) || 0;
      let off: HTMLCanvasElement | null = null;
      let offCtx: CanvasRenderingContext2D | null = null;
      if (blur > 0 && typeof document !== 'undefined' && !isCtxFilterSupported()) {
        off = document.createElement('canvas');
        off.width = targetCtx.canvas?.width || canvas.width;
        off.height = targetCtx.canvas?.height || canvas.height;
        offCtx = off.getContext('2d');
      }
      if (off && offCtx) {
        paintCaption({ ...captionArgs, targetCtx: offCtx });
        const soft = blurredCopy(off, off.width, off.height, blur);
        targetCtx.drawImage(soft || off, 0, 0);
      } else {
        paintCaption({ ...captionArgs, targetCtx });
      }
    }
  });

  if (canvas) canvas.layerBoxes = boxes;

  if (reportBox) reportActiveLayerBox(canvas, activeBox);
  return activeHandleDrawer;
}
