import { SegmentedControl } from '../../ui';
import { useMemeEditorStore, useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import { reshape } from '../store/reshape';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { EDITOR_MODES } from '../editorModes';
import { CANVAS_SIZES } from '../canvasSizes';
import type { Aspect } from '../canvasSizes';

const ASPECTS = CANVAS_SIZES.map(({ value, label, title }) => ({ value, label, title }));

// The canvas shape, as a floating pill above the canvas. In the editors with a Canvas tab a tall canvas
// has it in the top bar instead (SizeMenu), so the meme keeps the room. Gone while a sheet is open,
// in the Stickers maker, and in the desktop layout (whose top bar always has the size).
export default function AspectBar() {
  // (A saved meme may name a size this list no longer has; the menu then lights none.)
  const aspectRatio = (useMemeEditorStore((s) => s.aspectRatio) || 'original') as Aspect;
  const store = useMemeEditorStoreApi();
  const pushHistoryDebounced = useMemeEditorStore((s) => s.pushHistoryDebounced);
  const sheet = useEditorUiStore((s) => s.sheet);
  const mode = useEditorUiStore((s) => s.mode);
  const canvasTall = useEditorUiStore((s) => s.canvasTall);
  if (sheet || mode === 'sticker' || (canvasTall && EDITOR_MODES[mode].dock.includes('canvas'))) return null;
  return (
    <div className="ie-aspect-bar">
      <SegmentedControl
        ariaLabel="Aspect ratio"
        variant="floating"
        options={ASPECTS}
        value={aspectRatio}
        onChange={(v) => {
          reshape(store, () => store.getState().setAspectRatio(v));
          pushHistoryDebounced();
        }}
      />
    </div>
  );
}
