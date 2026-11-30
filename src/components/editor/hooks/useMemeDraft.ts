import { useEffect, useRef, useState } from 'react';
import { useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import { DRAFT_FIELDS, deleteRecentDraft, layerCount, listRecentDrafts, loadMemeDraft, promoteRecentDraft, restoreDocument, saveMemeDraft } from '../../../utils/memeDraftStore';
import type { MemeDraft, MemeDraftDocument } from '../../../utils/memeDraftStore';
import type { EditorMode } from '../editorModes';

const SAVE_DELAY_MS = 1000;

// What the restore banner shows about a saved draft (`id`: a recent one's, to restore it by).
export interface DraftOfferInfo {
  id?: string;
  savedAt: number;
  name: string;
  layers: number;
}

const offerOf = (d: MemeDraft): DraftOfferInfo => ({
  id: d.id,
  savedAt: d.savedAt,
  name: (d.document.activeTemplate as { name?: string } | undefined)?.name || '',
  layers: layerCount(d.document),
});

// The draft a restore carries on (its saved time), read by the restored session's first save so
// that draft isn't kept twice (memeDraftStore's keepsPrevious). Set just before the editor restarts.
let continuing: number | null = null;

type EditorState = Record<string, unknown>;
interface HistoryState {
  pastStates: unknown[];
  futureStates: unknown[];
}
interface EditorStoreApi {
  getState(): EditorState;
  subscribe(fn: (state: EditorState, prev: EditorState) => void): () => void;
  temporal: {
    getState(): HistoryState;
    subscribe(fn: (state: HistoryState, prev: HistoryState) => void): () => void;
  };
}

// Auto-saves the meme after each edit and offers to bring back the previous draft, or one of the
// few before it (a new session's first save keeps the draft it replaces among them). Only edits
// count (opening the template and the setup on mount don't): saving starts once there is an undo
// step. `restored` skips the offer in a session that is itself a restored draft; `onRestore`
// receives the restored document and its mode. Each editor mode has its own draft: `getMode` is
// the mode now (read on load, and again on every save, as Full editor can change it).
export function useMemeDraft({ restored, onRestore, getMode = () => 'full' }: {
  restored: boolean;
  onRestore: (doc: MemeDraftDocument, mode: EditorMode) => void;
  getMode?: () => EditorMode;
}) {
  const store = useMemeEditorStoreApi() as EditorStoreApi;
  const [offer, setOffer] = useState<DraftOfferInfo | null>(null);
  // The drafts before it, to restore one instead (the banner's Older).
  const [older, setOlder] = useState<DraftOfferInfo[]>([]);
  const olderRef = useRef<MemeDraft[]>([]);
  const savedRef = useRef<MemeDraft | null>(null);
  // This session's start; its first save keeps the draft it replaces among the recent ones.
  const sessionRef = useRef<{ start: number; continuing: number | null } | null>(null);
  // Only a restored session continues a draft; any other leaves the marker alone (it is read, not
  // used up, so a double render in development can't lose it).
  if (!sessionRef.current) sessionRef.current = { start: Date.now(), continuing: restored ? continuing : null };
  const editedRef = useRef(false);
  const modeRef = useRef(getMode);
  modeRef.current = getMode;
  // The mode whose draft is on offer.
  const offerModeRef = useRef<EditorMode>('full');

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let firstSave = true;
    const save = () => {
      timer = null;
      const session = firstSave ? sessionRef.current || undefined : undefined;
      firstSave = false;
      saveMemeDraft(store.getState(), modeRef.current(), session).catch((e) => console.warn('[meme draft] save failed', e));
    };

    if (!restored) {
      const mode = modeRef.current();
      offerModeRef.current = mode;
      loadMemeDraft(mode)
        .then((saved) => {
          if (!alive || !saved || editedRef.current) return;
          savedRef.current = saved;
          setOffer(offerOf(saved));
          return listRecentDrafts(mode).then((list) => {
            if (!alive || editedRef.current) return;
            olderRef.current = list;
            setOlder(list.map(offerOf));
          });
        })
        .catch(() => {});
    }

    const changed = () => {
      const { pastStates, futureStates } = store.temporal.getState();
      if (!pastStates.length && !futureStates.length) return;
      // The first edit starts a new draft, replacing the one on offer.
      if (!editedRef.current) {
        editedRef.current = true;
        savedRef.current = null;
        setOffer(null);
        setOlder([]);
      }
      if (timer) clearTimeout(timer);
      timer = setTimeout(save, SAVE_DELAY_MS);
    };
    const unsubDoc = store.subscribe((s, p) => {
      if (DRAFT_FIELDS.some((k) => s[k] !== p[k])) changed();
    });
    const unsubHistory = store.temporal.subscribe((s, p) => {
      if (s.pastStates !== p.pastStates) changed();
    });

    return () => {
      alive = false;
      unsubDoc();
      unsubHistory();
      if (timer) {
        clearTimeout(timer);
        save();
      }
    };
  }, [store, restored]);

  // The draft on offer, or (`id`) one of the recent ones: that one carries on as the current draft
  // (a recent one swapped with the current one first, promoteRecentDraft), so the restored session's
  // first save doesn't keep it again.
  const restore = (id?: string) => {
    const saved = id ? olderRef.current.find((d) => d.id === id) : savedRef.current;
    if (!saved) return;
    const mode = offerModeRef.current;
    const start = () => {
      continuing = saved.savedAt;
      onRestore(restoreDocument(saved, (blob) => URL.createObjectURL(blob)), mode);
    };
    if (id) promoteRecentDraft(id, mode).catch(() => {}).then(start);
    else start();
  };

  const dismiss = () => {
    savedRef.current = null;
    setOffer(null);
    setOlder([]);
  };

  // Deletes one of the older drafts for good (the banner's bin, after its Delete).
  const remove = (id: string) => {
    deleteRecentDraft(id).catch(() => {});
    olderRef.current = olderRef.current.filter((d) => d.id !== id);
    setOlder((list) => list.filter((d) => d.id !== id));
  };

  return { offer, older, restore, dismiss, remove };
}
