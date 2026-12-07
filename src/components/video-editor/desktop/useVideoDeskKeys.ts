import { useEffect } from 'react';
import { useEditorStore } from '../../../store/useVideoEditorStore';
import { splitAtPlayhead } from './splitClip';

const FRAME_MS = 1000 / 30;

interface Store {
  playhead: number;
  activeItemId: string | null;
  selectedIds: string[];
  setPlayhead: (ms: number) => void;
  setIsPlaying: (on: boolean) => void;
  setActiveItem: (id: string | null) => void;
  duplicateItem: (id: string) => void;
  duplicateItems: (ids: string[]) => void;
}

// The desktop editor's keys, beside Space and Delete (VideoEditor): Ctrl+Z and Ctrl+Y (or Shift+Z), Ctrl+D, S to
// split, the arrows a frame at a time (a second with Shift), Escape to let go of a clip. Not while typing.
export function useVideoDeskKeys(active: boolean) {
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.defaultPrevented || el.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const s = useEditorStore.getState() as unknown as Store;
      const { undo, redo } = useEditorStore.temporal.getState();
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (key === 'z') (e.shiftKey ? redo : undo)();
        else if (key === 'y') redo();
        else if (key === 'd' && s.activeItemId) s.duplicateItem(s.activeItemId);
        else if (key === 'd' && s.selectedIds.length) s.duplicateItems(s.selectedIds);
        else return;
        e.preventDefault();
        return;
      }
      if (e.altKey) return;
      if (key === 's') splitAtPlayhead();
      else if (key === 'escape') s.setActiveItem(null);
      else if (key === 'arrowleft' || key === 'arrowright') {
        e.preventDefault();
        s.setIsPlaying(false);
        s.setPlayhead(s.playhead + (key === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 1000 : FRAME_MS));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);
}
