import { carry, mirror, sameStage, stageOf } from '../../canvas/layout/stage';
import { panelRects } from '../../canvas/layout/panels';
import type { Laid, Stage } from '../../canvas/layout/stage';
import type { LayerBox } from '../../canvas/render/sceneTypes';
import type { MemeEditorStore } from './useMemeEditorStore';

// What only the canvas knows of a meme: how big its picture is, how it is fitted, and where the layers were painted.
interface CanvasFacts { natural: { w: number; h: number } | null; imageFit?: string; boxes: Record<string, LayerBox> }
const facts = new WeakMap<object, () => CanvasFacts>();
/** The canvas showing a meme says how to ask it (CanvasEditor). */
export const canvasFacts = (store: MemeEditorStore, read: () => CanvasFacts): void => { facts.set(store, read); };
/** The canvas as it is now; null where none shows the meme. */
export const stageNow = (store: MemeEditorStore): Stage | null => {
  const read = facts.get(store)?.();
  return read ? stageOf(store.getState(), read.natural, read.imageFit) : null;
};

const laidOf = ({ captions, stickers, imageLayers, drawings }: Laid): Laid => ({ captions, stickers, imageLayers, drawings });
const LAID = ['captions', 'stickers', 'imageLayers', 'drawings'] as const;

// The layers as they were before the last change of shape, and as it left them. While they are still those, the next one
// starts from the first again, so trying one size after another loses nothing.
const starts = new WeakMap<object, { laid: Laid; stage: Stage; boxes: Record<string, LayerBox>; left: Laid }>();

/** Makes a change to the canvas's shape (its size, a bar, a style's frame) and moves and sizes everything on the meme with
    its picture, so words stay on what they label. The caller records the undo step. */
export function reshape(store: MemeEditorStore, change: () => void): void {
  const read = facts.get(store)?.();
  const before = store.getState();
  if (!read) { change(); return; }
  const was = stageOf(before, read.natural, read.imageFit);
  change();
  const after = store.getState();
  const now = stageOf(after, read.natural, read.imageFit);
  if (sameStage(was, now)) return;
  const last = starts.get(store);
  const start = last && LAID.every((k) => last.left[k] === before[k]) && LAID.every((k) => after[k] === before[k])
    ? last
    : { laid: laidOf(after), stage: was, boxes: read.boxes };
  store.setState(sameStage(start.stage, now) ? start.laid : carry(start.laid, start.stage, now, start.boxes));
  starts.set(store, { ...start, left: laidOf(store.getState()) });
}

/** Turns the meme left to right, everything on it with the picture. The caller records the undo step. */
export function flipMeme(store: MemeEditorStore): void {
  const doc = store.getState();
  const w = stageNow(store)?.w;
  store.setState({ canvasFlipX: !doc.canvasFlipX, ...(w ? mirror(laidOf(doc), w, panelRects(doc.activeTemplate?.layoutDef)) : {}) });
}
