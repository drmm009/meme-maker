// Where shapes and censor regions sit among the layers (text, stickers, photos). Layers have whole
// `zIndex` numbers; a shape moved in the Layers sheet takes a number between the layer under it and
// the next (2.5, then 2.67, 2.75… for several in a row), so the many places that put a new layer on
// top (the highest layer's number + 1) still do. A shape with no number (a new one, or one moved to
// the very top) is drawn over every layer, as all shapes were before they could be moved.
import { isDragDrawing } from './drawingHits';
import type { DragDrawing } from '../draw/shapes';

type Layered = { zIndex?: number };

// A shape or censor region with a place among the layers.
export const isPlaced = (d: unknown): d is DragDrawing & { zIndex: number } =>
  isDragDrawing(d) && typeof (d as Layered).zIndex === 'number' && Number.isFinite((d as Layered).zIndex);

// The shapes and censor regions with the number each is drawn at: a placed one's own, the rest over
// every layer and placed shape (`layerTop` being the layers' highest number), in list order.
export function drawingStack(drawings: unknown[] | undefined, layerTop: number): { d: DragDrawing; z: number }[] {
  const shapes = (drawings || []).filter(isDragDrawing);
  let top = Math.max(layerTop, ...shapes.filter(isPlaced).map((d) => d.zIndex));
  return shapes.map((d) => ({ d, z: isPlaced(d) ? d.zIndex : ++top }));
}

// The layers' highest number (-1 with none).
export const layersTop = (...lists: (Layered[] | undefined)[]): number =>
  Math.max(-1, ...lists.flatMap((l) => (l || []).map((x) => x.zIndex ?? 0)));

// The numbers for a stack in order, bottom first: layers 0, 1, 2…; a shape just above the layer under
// it, several in a row keeping their order; shapes above the topmost layer none (over every layer).
export function stackNumbers(kinds: ('layer' | 'drawing')[]): (number | undefined)[] {
  const lastLayer = kinds.lastIndexOf('layer');
  let layer = -1;
  let run = 0;
  return kinds.map((kind, i) => {
    if (kind === 'layer') {
      layer += 1;
      run = 0;
      return layer;
    }
    if (i > lastLayer) return undefined;
    run += 1;
    return layer + 1 - 1 / (run + 1);
  });
}
