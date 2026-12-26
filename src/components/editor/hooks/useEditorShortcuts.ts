import { useContext, useEffect, useRef } from 'react';
import { linkIn } from '../../../utils/imageFromLink';
import { EditorUiStoreContext } from '../store/useEditorUiStore';

// Inputs with nothing to type or undo in them: after dragging a slider or picking a colour, undo and delete
// still mean the meme. (A slider keeps its own arrow keys.)
const NOT_TYPED = ['range', 'color', 'checkbox', 'radio', 'file', 'button'];
const isTypingInField = () => {
  const el = document.activeElement as HTMLElement | null;
  const tag = el?.tagName?.toLowerCase();
  return (tag === 'input' && !NOT_TYPED.includes((el as HTMLInputElement).type)) || tag === 'textarea' || Boolean(el?.isContentEditable);
};

const ARROW_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

// Layer positions are fractions of the canvas (0..1), so nudges are too.
export const NUDGE_STEP = 0.005;
export const NUDGE_STEP_LARGE = 0.05;

export type LayerOrder = 'front' | 'forward' | 'back' | 'backward';
export type ShortcutCommand =
  | { type: 'undo' | 'redo' | 'delete' | 'duplicate' | 'deselect' | 'help' }
  | { type: 'nudge'; dx: number; dy: number }
  | { type: 'order'; action: LayerOrder };
type ShortcutKey = Pick<KeyboardEvent, 'key' | 'shiftKey' | 'ctrlKey' | 'metaKey'>;

// Maps a keydown to an editor command, or null if the key isn't a shortcut.
export function getShortcutCommand(e: ShortcutKey, { isMac, hasSelection }: { isMac: boolean; hasSelection: boolean }): ShortcutCommand | null {
  const ctrl = isMac ? e.metaKey : e.ctrlKey;
  // (A letter comes as a capital with Shift held or Caps Lock on.)
  const letter = e.key.toLowerCase();

  if (ctrl && !e.shiftKey && letter === 'z') return { type: 'undo' };
  if (ctrl && (letter === 'y' || (e.shiftKey && letter === 'z'))) return { type: 'redo' };
  if ((e.key === 'Delete' || e.key === 'Backspace') && hasSelection) return { type: 'delete' };
  if (ctrl && letter === 'd' && hasSelection) return { type: 'duplicate' };
  if (ARROW_KEYS.includes(e.key) && hasSelection) {
    const step = e.shiftKey ? NUDGE_STEP_LARGE : NUDGE_STEP;
    const dx = e.key === 'ArrowLeft' ? -step : (e.key === 'ArrowRight' ? step : 0);
    const dy = e.key === 'ArrowUp' ? -step : (e.key === 'ArrowDown' ? step : 0);
    return { type: 'nudge', dx, dy };
  }
  if ((e.key === ']' || e.key === '}') && hasSelection) {
    return { type: 'order', action: ctrl && e.shiftKey ? 'front' : 'forward' };
  }
  if ((e.key === '[' || e.key === '{') && hasSelection) {
    return { type: 'order', action: ctrl && e.shiftKey ? 'back' : 'backward' };
  }
  if (e.key === 'Escape') return { type: 'deselect' };
  if (e.key === '?') return { type: 'help' };
  return null;
}

export interface ShortcutHandlers {
  activeLayerId: string | null;
  onUndo: () => void;
  onRedo: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onNudge: (dx: number, dy: number) => void;
  onMoveLayer: (action: LayerOrder) => void;
  onDeselect: () => void;
  onHelp?: () => void;
  onPasteImage: (file: File) => void;
  onPasteLink?: (link: string) => void;
}

// Keyboard shortcuts and image paste for the editor. Listeners attach once;
// the handlers ref always points at the latest render's callbacks.
export function useEditorShortcuts(handlers: ShortcutHandlers) {
  const uiStore = useContext(EditorUiStoreContext);
  const uiStoreRef = useRef(uiStore);
  uiStoreRef.current = uiStore;
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingInField()) return;
      if ((document.activeElement as HTMLInputElement | null)?.type === 'range' && ARROW_KEYS.includes(e.key)) return;
      const h = handlersRef.current;
      const command = getShortcutCommand(e, {
        isMac: Boolean(navigator.platform?.toUpperCase().includes('MAC')),
        hasSelection: Boolean(h.activeLayerId),
      });
      if (!command) return;
      if (command.type !== 'deselect') e.preventDefault();

      switch (command.type) {
        case 'undo': h.onUndo(); break;
        case 'redo': h.onRedo(); break;
        case 'delete': h.onDelete(); break;
        case 'duplicate': h.onDuplicate(); break;
        case 'nudge': h.onNudge(command.dx, command.dy); break;
        case 'order': h.onMoveLayer(command.action); break;
        // Escape puts away one thing at a time: an open sheet first (it closes itself), then the selection.
        case 'deselect': if (!uiStoreRef.current?.getState().sheet) h.onDeselect(); break;
        case 'help':
          if (uiStoreRef.current) {
            uiStoreRef.current.getState().setLibraryTab('shortcuts');
            uiStoreRef.current.getState().openSheet('library');
          }
          h.onHelp?.();
          break;
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      if (isTypingInField()) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type && item.type.indexOf('image') !== -1) {
          e.preventDefault();
          const file = item.getAsFile();
          if (file) handlersRef.current.onPasteImage(file);
          return;
        }
      }
      // No picture: a pasted web link to one is added too.
      const link = linkIn(e.clipboardData?.getData('text/plain'));
      if (link && handlersRef.current.onPasteLink) {
        e.preventDefault();
        handlersRef.current.onPasteLink(link);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
    };
  }, []);
}
