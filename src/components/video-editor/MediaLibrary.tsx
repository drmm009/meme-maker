import EmojiSheet from '../editor/panels/EmojiSheet';
import StickersSheet from '../editor/panels/StickersSheet';
import { TemplatesBrowser } from '../editor/panels/TemplatesSheet';
import type { EditorActions } from '../editor/panels/selection';
import { MEME_TEMPLATES } from '../../data/templates';
import { useEditorStore } from '../../store/useVideoEditorStore';
import ClipsSheet from './ClipsSheet';
import SoundsSheet from './SoundsSheet';
import { canvasIsEmpty, fitCanvasToVideo } from './videoCanvas';
import type { LibraryKind } from './libraryKinds';
// The libraries' look: Sticker Studio's Templates sheet (its `sst-templates` rules) in the editors' orange.
import '../editor/panels/stickerStudioPage.css';

const addItem = (item: Record<string, unknown>) => (useEditorStore.getState() as { addItem: (i: Record<string, unknown>) => void }).addItem(item);

const emojiToDataUrl = (emoji: string): string => {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.font = '96px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 64, 64);
  return canvas.toDataURL();
};

// The image editor's library sheets add to the image editor's layers; these add to the timeline.
const LIBRARY_ACTIONS = {
  handleAddSticker: (e: { emoji: string }) => addItem({ type: 'sticker', url: emojiToDataUrl(e.emoji), name: `${e.emoji} Emoji` }),
  handleAddGraphicSticker: (s: { url: string; name?: string; isGif?: boolean }) => addItem({ type: 'sticker', url: s.url, name: s.name || 'Sticker', isGif: s.isGif || undefined }),
} as unknown as EditorActions;

// One of the video editor's libraries, a pick going onto the timeline: a sheet over the phone's editor
// (AddMedia, in its `look`), or a panel beside the desktop's tools (desktop/VideoDeskTools). `gifs` on its own is
// the phone's; a desktop's Stickers has the GIFs in it.
export default function MediaLibrary({ kind, onClose, look, all = false }: { kind: LibraryKind; onClose: () => void; look?: string; all?: boolean }) {
  switch (kind) {
    case 'stickers': return <StickersSheet actions={LIBRARY_ACTIONS} onClose={onClose} only={all ? undefined : 'stickers'} look={look} />;
    case 'gifs': return <StickersSheet actions={LIBRARY_ACTIONS} onClose={onClose} only="gifs" look={look} />;
    case 'emoji': return <EmojiSheet actions={LIBRARY_ACTIONS} onClose={onClose} look={look} />;
    case 'templates':
      return <TemplatesBrowser templates={MEME_TEMPLATES} actions={LIBRARY_ACTIONS} onClose={onClose} className={look} onPick={(t) => addItem({ type: 'image', url: t.imageUrl, name: t.name })} />;
    case 'clips':
      return (
        <ClipsSheet
          className={look}
          onClose={onClose}
          onPick={(t) => {
            // A meme clip on an empty canvas: the canvas takes its shape.
            if (canvasIsEmpty()) fitCanvasToVideo(t.width, t.height);
            addItem({ type: 'video', url: t.videoUrl, thumbnailUrl: t.thumbnailUrl, name: t.name, durationMs: t.durationMs, width: t.width, height: t.height });
          }}
        />
      );
    case 'sounds':
      return <SoundsSheet className={look} onClose={onClose} onPick={(s) => addItem({ type: 'audio', url: s.url, name: s.name, durationMs: s.durationMs || 3000, icon: s.icon })} />;
  }
}
