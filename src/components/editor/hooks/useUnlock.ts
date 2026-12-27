import { useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import type { MemeDocument } from '../store/useMemeEditorStore';
import { useEditorUiStoreApi } from '../store/useEditorUiStore';
import { clearNote } from '../note';

/** What stands in the way of changing one (showNote). */
export const LOCKED = 'This layer is locked. Unlock it to change it.';

/** Whether a layer, a shape or a censor region is locked (the Layers sheet's padlock). */
export const isLocked = (doc: Pick<MemeDocument, 'captions' | 'stickers' | 'imageLayers' | 'drawings'>, id: string | null): boolean =>
  [...doc.captions, ...doc.stickers, ...doc.imageLayers, ...doc.drawings].some((l) => l.id === id && 'locked' in l && Boolean(l.locked));

/** Unlocks one, as an undo step. */
export function useUnlock(): (id: string) => void {
  const store = useMemeEditorStoreApi();
  const ui = useEditorUiStoreApi();
  return (id) => {
    clearNote(ui);
    const s = store.getState();
    if (!s.drawings.some((d) => d.id === id)) { s.patchLayers([id], { locked: false }); return; }
    s.setDrawings(s.drawings.map((d) => (d.id === id ? { ...d, locked: false } as typeof d : d)));
    s.pushHistory();
  };
}
