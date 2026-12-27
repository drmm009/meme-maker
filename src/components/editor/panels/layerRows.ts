import { Type, Smile, Film, Image as ImageIcon, MessageSquare, MoveUpRight, Circle, Square, Minus, EyeOff, PenLine, Highlighter, MoveHorizontal } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { isSocialCardCaption, isVideoUrl } from '../memeEditorUtils';
import { captionLabel } from './selection';
import type { MemeCaption, MemeImageLayer, MemeSticker } from '../../../model/memeDocument';
import { isDragDrawing } from '../../canvas/interaction/drawingHits';
import { drawingStack, layersTop } from '../../canvas/interaction/layerStack';

type LayerKey = 'captions' | 'stickers' | 'imageLayers' | 'drawings';

export interface LayerRow {
  id: string;
  key: LayerKey;
  label: string;
  Icon: LucideIcon;
  zIndex: number;
  hidden: boolean;
  locked: boolean;
  groupId?: string | null;
}

// A layer's custom name wins when set (trimmed and non-empty), else its automatic label.
const rowLabel = (layer: { layerName?: string }, fallback: string) => layer.layerName?.trim() || fallback;

// Every layer, top of the stack first (as they cover each other on the canvas), shapes and censor
// regions among them where they sit (canvas/interaction/layerStack).
export function layerRows(captions: MemeCaption[], stickers: MemeSticker[], images: MemeImageLayer[], drawings: unknown[] = []): LayerRow[] {
  const rows: LayerRow[] = [
    ...images.map((l, i) => ({ id: l.id, key: 'imageLayers' as const, label: rowLabel(l, `${isVideoUrl(l.url) ? 'Clip' : 'Image'} ${i + 1}`), Icon: isVideoUrl(l.url) ? Film : ImageIcon, zIndex: l.zIndex ?? 0, hidden: !!l.hidden, locked: !!l.locked, groupId: l.groupId })),
    ...stickers.map((s) => ({ id: s.id, key: 'stickers' as const, label: rowLabel(s, s.emoji || s.name || 'Sticker'), Icon: Smile, zIndex: s.zIndex ?? 0, hidden: !!s.hidden, locked: !!s.locked, groupId: s.groupId })),
    ...captions.map((c) => ({
      id: c.id,
      key: 'captions' as const,
      label: rowLabel(c, captionLabel(c as MemeCaption & Record<string, unknown>)),
      Icon: isSocialCardCaption(c) ? MessageSquare : Type,
      zIndex: c.zIndex ?? 0,
      hidden: !!c.hidden,
      locked: !!c.locked,
      groupId: c.groupId,
    })),
    ...drawingRows(drawings, layersTop(captions, stickers, images)),
  ];
  return rows.sort((a, b) => b.zIndex - a.zIndex);
}

const SHAPE_ROW: Record<string, { label: string; Icon: LucideIcon }> = {
  arrow: { label: 'Arrow', Icon: MoveUpRight },
  ellipse: { label: 'Circle', Icon: Circle },
  rect: { label: 'Box', Icon: Square },
  line: { label: 'Line', Icon: Minus },
  sketch: { label: 'Sketch', Icon: PenLine },
  highlight: { label: 'Highlight', Icon: Highlighter },
  double: { label: 'Both-ways arrow', Icon: MoveHorizontal },
};
const CENSOR_LABEL: Record<string, string> = { blur: 'Blur', pixelate: 'Pixelate', bar: 'Black bar' };

// Shapes and censor regions as rows, each at the number it is drawn at (`layerTop`: the layers'
// highest).
function drawingRows(drawings: unknown[], layerTop: number): LayerRow[] {
  return drawingStack(drawings.filter(isDragDrawing), layerTop).map(({ d, z }) => {
    const flags = d as { hidden?: boolean; locked?: boolean; layerName?: string };
    const kind = d.type === 'shape' ? SHAPE_ROW[d.shape] || SHAPE_ROW.line : { label: `Censor: ${CENSOR_LABEL[d.censor] || 'Blur'}`, Icon: EyeOff };
    return { id: d.id, key: 'drawings' as const, label: rowLabel(flags, kind.label), Icon: kind.Icon, zIndex: z, hidden: !!flags.hidden, locked: !!flags.locked };
  });
}
