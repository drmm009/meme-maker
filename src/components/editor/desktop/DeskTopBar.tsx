import { ChevronLeft, Maximize2, Redo2, Share, Undo2 } from 'lucide-react';
import { useMemeEditorStore, useMemeEditorHistory } from '../store/useMemeEditorStore';
import { useEditorUiStore } from '../store/useEditorUiStore';
import SizeMenu from '../top-bar/SizeMenu';

interface UiState {
  mode: string;
  sheet: string | null;
  openSheet: (sheet: string) => void;
  closeSheet: () => void;
  openFullEditor: () => void;
}

const TITLES: Record<string, string> = { social: 'Social Card', sticker: 'Sticker' };

const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform || navigator.userAgent);

// The desktop editor's top bar: Back, the meme's name and undo on the left, the canvas size in the middle,
// Export on the right (its sheet opens under it). The makers add Full editor.
export default function DeskTopBar({ onBack }: { onBack: () => void }) {
  const undo = useMemeEditorStore((s: { undo: () => void }) => s.undo);
  const redo = useMemeEditorStore((s: { redo: () => void }) => s.redo);
  const canUndo: boolean = useMemeEditorHistory((s: { pastStates: unknown[] }) => s.pastStates.length > 0);
  const canRedo: boolean = useMemeEditorHistory((s: { futureStates: unknown[] }) => s.futureStates.length > 0);
  const name: string = useMemeEditorStore((s: { activeTemplate: { name?: string } | null }) => s.activeTemplate?.name || '');
  const mode: string = useEditorUiStore((s: UiState) => s.mode);
  const sheet: string | null = useEditorUiStore((s: UiState) => s.sheet);
  const openSheet = useEditorUiStore((s: UiState) => s.openSheet);
  const closeSheet = useEditorUiStore((s: UiState) => s.closeSheet);
  const openFullEditor = useEditorUiStore((s: UiState) => s.openFullEditor);

  return (
    <header className="ui-topbar de-topbar">
      <div className="de-topbar-start">
        <button type="button" className="de-icon-btn" onClick={onBack} aria-label="Back" title="Back"><ChevronLeft size={20} strokeWidth={2.2} /></button>
        <h1 className="de-topbar-name">{TITLES[mode] ?? (name || 'New meme')}</h1>
        <span className="de-topbar-rule" aria-hidden="true" />
        <button type="button" className="de-icon-btn" onClick={undo} disabled={!canUndo} aria-label="Undo" title={`Undo (${isMac ? '⌘Z' : 'Ctrl+Z'})`}><Undo2 size={18} /></button>
        <button type="button" className="de-icon-btn" onClick={redo} disabled={!canRedo} aria-label="Redo" title={`Redo (${isMac ? '⇧⌘Z' : 'Ctrl+Y'})`}><Redo2 size={18} /></button>
      </div>
      {/* A sticker is cut to its own shape. */}
      {mode === 'sticker' ? <span /> : <SizeMenu align="center" />}
      <div className="de-topbar-end">
        {mode !== 'full' && (
          <button type="button" className="de-text-btn" onClick={openFullEditor} title="Open in the full editor">
            <Maximize2 size={15} strokeWidth={2.1} aria-hidden="true" />Full editor
          </button>
        )}
        <button type="button" className="ui-btn-accent de-export" onClick={() => (sheet === 'export' ? closeSheet() : openSheet('export'))} aria-expanded={sheet === 'export'}>
          <Share size={16} strokeWidth={2.3} aria-hidden="true" />Export
        </button>
      </div>
    </header>
  );
}
