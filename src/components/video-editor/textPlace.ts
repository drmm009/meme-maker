import { STAGE_WIDTH, type TextClip } from '../../model/videoProject';
import { useEditorStore } from '../../store/useVideoEditorStore';
import { textBoxSize } from '../../utils/videoPanels';
import { centreOf, cornerForCentre, type Size } from './preview/textGestures';

/** Where a text goes (its box's top-left corner) when its box changes from one size to another: it grows and shrinks
    about its middle (one aligned left or right, from that side), and one that was all on the canvas stays on it. */
export function resizedPlace(text: Pick<TextClip, 'x' | 'y' | 'rotation' | 'align'>, from: Size, to: Size, canvas: Size): { x: number; y: number } {
  const rotation = text.rotation || 0;
  const [cos, sin] = [Math.cos((rotation * Math.PI) / 180), Math.sin((rotation * Math.PI) / 180)];
  const middle = centreOf(text.x || 0, text.y || 0, from.width, from.height, rotation);
  const along = ((to.width - from.width) / 2) * (text.align === 'left' ? 1 : text.align === 'right' ? -1 : 0);
  const next = { x: middle.x + along * cos, y: middle.y + along * sin };
  const half = (box: Size) => ({ x: (Math.abs(cos) * box.width + Math.abs(sin) * box.height) / 2, y: (Math.abs(sin) * box.width + Math.abs(cos) * box.height) / 2 });
  const [was, is] = [half(from), half(to)];
  if (middle.x - was.x > -1 && middle.x + was.x < canvas.width + 1 && middle.y - was.y > -1 && middle.y + was.y < canvas.height + 1) {
    const keep = (at: number, room: number, size: number) => (room * 2 > size ? size / 2 : Math.min(Math.max(at, room), size - room));
    next.x = keep(next.x, is.x, canvas.width);
    next.y = keep(next.y, is.y, canvas.height);
  }
  return cornerForCentre(next, to.width, to.height, rotation);
}

// Changes that leave a text its size.
const SAME_SIZE = new Set(['color', 'stroke', 'gradient', 'shadowSize', 'shadowColor', 'opacity', 'animation', 'hidden']);

/** A text's words or look changed, the text staying where it is and on the canvas as it comes out another size. */
export function updateText(id: string, patch: Partial<TextClip>): void {
  const { items, updateItem, canvasAspectRatio } = useEditorStore.getState();
  const item = items.find((i): i is TextClip => i.id === id && i.type === 'text');
  let place = {};
  // A news bar is as wide as the canvas, and stays at its bottom.
  if (item && !item.isBreakingNews && !('x' in patch || 'y' in patch) && Object.keys(patch).some((key) => !SAME_SIZE.has(key))) {
    // (Its last words cleared on the way to others: it keeps the size it had.)
    const [from, to] = [textBoxSize(item), textBoxSize({ ...item, ...patch })];
    if (from && to && (from.width !== to.width || from.height !== to.height)) place = resizedPlace(item, from, to, { width: STAGE_WIDTH, height: STAGE_WIDTH / canvasAspectRatio });
  }
  updateItem(id, { ...patch, ...place });
}
