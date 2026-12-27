import { History, Maximize2, Redo2, Share, Undo2 } from 'lucide-react';
import MakerHeader from '../../makers/MakerHeader';
import { useMemeEditorStore, useMemeEditorHistory } from '../store/useMemeEditorStore';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { EDITOR_MODES } from '../editorModes';
import SizeMenu from './SizeMenu';

// The phone's top bar of the full editor and the Social Card maker, the other editors' own header (makers/MakerHeader):
// Back; undo and redo in one capsule in the middle; and on the right the canvas size for a tall canvas (SizeMenu; a
// short one has the bar above it, AspectBar), History (on a tablet) and Export, which opens the Export sheet: format,
// size, download, share, copy, save to gallery. The Social Card maker has Full editor too, which switches to the full
// editor on the same meme. The title is said for screen readers only, so the meme gets the room.
export default function EditorTopBar({ onBack }: { onBack: () => void }) {
  const undo = useMemeEditorStore((s) => s.undo);
  const canUndo = useMemeEditorHistory((s) => s.pastStates.length > 0);
  const redo = useMemeEditorStore((s) => s.redo);
  const canRedo = useMemeEditorHistory((s) => s.futureStates.length > 0);
  const sheet = useEditorUiStore((s) => s.sheet);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const closeSheet = useEditorUiStore((s) => s.closeSheet);
  const mode = useEditorUiStore((s) => s.mode);
  const openFullEditor = useEditorUiStore((s) => s.openFullEditor);
  const canvasTall = useEditorUiStore((s) => s.canvasTall);
  const toggle = (name: string) => () => (sheet === name ? closeSheet() : openSheet(name));

  return (
    <MakerHeader
      title={EDITOR_MODES[mode].title}
      onBack={onBack}
      packed={canvasTall || mode !== 'full'}
      middle={(
        <div className="maker-history" role="group" aria-label="Undo and redo">
          <button type="button" onClick={undo} disabled={!canUndo} title="Undo" aria-label="Undo"><Undo2 size={20} strokeWidth={2.2} /></button>
          <button type="button" onClick={redo} disabled={!canRedo} title="Redo" aria-label="Redo"><Redo2 size={20} strokeWidth={2.2} /></button>
        </div>
      )}
    >
      {mode !== 'full' && (
        <button type="button" className="maker-back" onClick={openFullEditor} title="Open in the full editor" aria-label="Full editor">
          <Maximize2 size={19} strokeWidth={2.2} />
        </button>
      )}
      {canvasTall && <SizeMenu />}
      <button type="button" className="maker-back ie-history-btn" onClick={toggle('library')} title="History & saved memes" aria-label="History" aria-expanded={sheet === 'library'}>
        <History size={20} strokeWidth={2.2} />
      </button>
      <button type="button" className="maker-export" onClick={toggle('export')} aria-label="Export" aria-expanded={sheet === 'export'}>
        <Share size={17} strokeWidth={2.4} aria-hidden="true" />
        Export
      </button>
    </MakerHeader>
  );
}
