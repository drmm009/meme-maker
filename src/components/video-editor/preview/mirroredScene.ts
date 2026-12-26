import Konva from 'konva';
import type { Placed } from '../../../model/videoProject';

type Drawing = Konva.Image & { _sceneFunc: (context: Konva.Context) => void };

// The node's own drawing, turned over in its box.
function drawMirrored(context: Konva.Context, shape: Konva.Shape): void {
  const node = shape as Drawing;
  const [x, y] = [node.getAttr('flipX'), node.getAttr('flipY')];
  context.save();
  context.translate(x ? node.width() : 0, y ? node.height() : 0);
  context.scale(x ? -1 : 1, y ? -1 : 1);
  node._sceneFunc(context);
  context.restore();
}

/** Attributes for a flipped photo, sticker or video's node: its picture mirrored where it is (`mediaAttrs` says which way). */
export const mirroredScene = (item: Placed) => (item.flipX || item.flipY ? { sceneFunc: drawMirrored } : {});
