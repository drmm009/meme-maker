import { useEffect, useRef, useState } from 'react';
import { useEditorStore, type VideoEditorState } from '../../store/useVideoEditorStore';
import { deleteRecentVideoDraft, listRecentVideoDrafts, loadVideoDraft, promoteRecentVideoDraft, restoreProject, saveVideoDraft } from '../../utils/videoDraftStore';
import { DEFAULT_VIDEO_BAND } from '../../utils/videoBands';

const SAVE_DELAY_MS = 700;

type SavedDraft = NonNullable<Awaited<ReturnType<typeof loadVideoDraft>>>;
// A draft that can be restored: when it was saved and how many clips it has.
export interface DraftOffer { savedAt: number; clips: number }
export type OlderDraft = DraftOffer & { id: string };

const projectChanged = (s: VideoEditorState, p: VideoEditorState) =>
  s.items !== p.items || s.canvasAspectRatio !== p.canvasAspectRatio || s.layoutSlots !== p.layoutSlots
  || s.backgroundColor !== p.backgroundColor || s.watermark !== p.watermark
  || s.videoHeader !== p.videoHeader || s.videoFooter !== p.videoFooter || s.videoFrame !== p.videoFrame;

// Auto-saves the project after each edit and offers to bring back the previous draft, or one of the
// few before it (`older`): this session's first save keeps the draft it replaces among them
// (utils/draftHistory), unless it is the draft restored here. Call it after the template hand-off so
// the hand-off itself doesn't count as an edit. Only edits count: a change that leaves no undo step
// (a draft restored, a video opened from My Studio, each loaded and then its history cleared) is
// not saved over the draft until the person edits it.
export function useVideoDraft() {
  const [offer, setOffer] = useState<DraftOffer | null>(null);
  const [older, setOlder] = useState<OlderDraft[]>([]); // the drafts before it
  const savedRef = useRef<SavedDraft | null>(null);
  const editedRef = useRef(false);
  // This session's start, and the saved time of the draft restored into it (it carries on as the
  // current draft, so its first save doesn't keep it twice).
  const sessionRef = useRef<{ start: number; continuing: number | null }>({ start: Date.now(), continuing: null });

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let firstSave = true;
    const save = () => {
      timer = null;
      const state = useEditorStore.getState();
      if (!state.items.length) return;
      const { pastStates, futureStates } = useEditorStore.temporal.getState();
      if (!pastStates.length && !futureStates.length) return;
      const session = firstSave ? sessionRef.current : undefined;
      firstSave = false;
      saveVideoDraft(state, session).catch((e) => console.warn('[video draft] save failed', e));
    };

    loadVideoDraft()
      .then((saved) => {
        if (!alive || !saved || editedRef.current) return;
        savedRef.current = saved;
        setOffer({ savedAt: saved.draft.savedAt, clips: saved.draft.project.items.length });
        return listRecentVideoDrafts().then((list) => {
          if (alive && !editedRef.current) setOlder(list);
        });
      })
      .catch(() => {});

    const unsub = useEditorStore.subscribe((s, p) => {
      if (!projectChanged(s, p)) return;
      // The first edit starts a new draft, replacing the one on offer (kept among the older ones).
      editedRef.current = true;
      savedRef.current = null;
      setOffer(null);
      setOlder([]);
      if (timer) clearTimeout(timer);
      timer = setTimeout(save, SAVE_DELAY_MS);
    });

    return () => {
      alive = false;
      unsub();
      if (timer) { clearTimeout(timer); save(); }
    };
  }, []);

  const apply = (saved: SavedDraft) => {
    const project = restoreProject(saved.draft, saved.media, (blob) => URL.createObjectURL(blob));
    useEditorStore.setState({ watermark: null, videoHeader: DEFAULT_VIDEO_BAND, videoFooter: DEFAULT_VIDEO_BAND, videoFrame: null, ...project, playhead: 0, isPlaying: false, activeItemId: null });
    useEditorStore.temporal.getState().clear();
  };

  // The draft on offer, or (`id`) one of the older ones: that one carries on as the current draft
  // (an older one swapped with the current one first, promoteRecentVideoDraft), so this session's
  // first save doesn't keep it again.
  const restore = (id?: string) => {
    if (!id) {
      const saved = savedRef.current;
      if (!saved) return;
      sessionRef.current.continuing = saved.draft.savedAt;
      apply(saved);
      return;
    }
    loadVideoDraft(id).then(async (saved) => {
      if (!saved) return;
      await promoteRecentVideoDraft(id).catch(() => {});
      sessionRef.current.continuing = saved.draft.savedAt;
      apply(saved);
    }).catch(() => {});
  };

  const dismiss = () => {
    savedRef.current = null;
    setOffer(null);
    setOlder([]);
  };

  // Deletes one of the older drafts for good (the banner's bin, after its Delete).
  const remove = (id: string) => {
    deleteRecentVideoDraft(id).catch(() => {});
    setOlder((list) => list.filter((d) => d.id !== id));
  };

  return { offer, older, restore, dismiss, remove };
}
