import SizeMenuView from '../../ui/SizeMenu';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { CANVAS_SIZES } from '../canvasSizes';
import type { Aspect } from '../canvasSizes';

// The top bar's canvas size, for a tall canvas (where the pill bar above it would take the meme's
// room) and always on a desktop: the shared size menu on the meme's aspect ratio.
export default function SizeMenu({ align }: { align?: 'end' | 'center' }) {
  // (A saved meme may name a size this list no longer has; the menu then lights none.)
  const aspectRatio = (useMemeEditorStore((s) => s.aspectRatio) || 'original') as Aspect;
  const setAspectRatio = useMemeEditorStore((s) => s.setAspectRatio);
  const pushHistoryDebounced = useMemeEditorStore((s) => s.pushHistoryDebounced);
  return (
    <SizeMenuView
      sizes={CANVAS_SIZES}
      align={align}
      value={aspectRatio}
      onPick={(v) => {
        setAspectRatio(v);
        pushHistoryDebounced();
      }}
    />
  );
}
