import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { isSocialCardCaption } from '../memeEditorUtils';
import type { MemeCaption, MemeImageLayer, MemeSticker } from '../../../model/memeDocument';
import type { DragDrawing } from '../../canvas/draw/shapes';
import { isDragDrawing } from '../../canvas/interaction/drawingHits';

// What is selected: a caption, a social card (a caption drawn as a tweet/post/chat), a sticker,
// an image layer, or a shape or censor region from the Draw tab.
export type LayerKind = 'caption' | 'card' | 'sticker' | 'image' | 'shape';

export interface Selection {
  id: string | null;
  kind: LayerKind | null;
  caption: MemeCaption | null;
  sticker: MemeSticker | null;
  image: MemeImageLayer | null;
  drawing: DragDrawing | null;
}

// The edit handlers MemeEditor wires up (editor/hooks/use*Actions), passed to the panels as one object.
export type EditorActions = Record<string, any>;

export function useSelection(): Selection {
  const id = useMemeEditorStore((s) => s.activeLayerId);
  const caption = useMemeEditorStore((s) => s.captions.find((c) => c.id === id)) || null;
  const sticker = useMemeEditorStore((s) => s.stickers.find((c) => c.id === id)) || null;
  const image = useMemeEditorStore((s) => (s.imageLayers || []).find((c) => c.id === id)) || null;
  const drawing = useMemeEditorStore((s) => (id && (s.drawings || []).find((d) => isDragDrawing(d) && d.id === id)) || null) as DragDrawing | null;
  const kind: LayerKind | null = caption ? (isSocialCardCaption(caption) ? 'card' : 'caption')
    : sticker ? 'sticker' : image ? 'image' : drawing ? 'shape' : null;
  return { id, kind, caption, sticker, image, drawing };
}

// A short name for a caption chip.
export const captionLabel = (c: MemeCaption): string => {
  if (c.isTweetCard) return 'Tweet card';
  if (c.isInstagramCard) return 'Instagram post';
  if (c.isWhatsAppCard) return 'WhatsApp chat';
  if (c.isBreakingNews) return 'Breaking news';
  const text = (c.text || '').replace(/\s+/g, ' ').trim();
  return text || 'Empty text';
};
