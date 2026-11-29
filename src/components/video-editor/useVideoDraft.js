import { useEffect, useRef, useState } from 'react';
import { useEditorStore } from '../../store/useVideoEditorStore';
import { forgetRecentVideoDraft, listRecentVideoDrafts, loadVideoDraft, restoreProject, saveVideoDraft } from '../../utils/videoDraftStore';
import { DEFAULT_VIDEO_BAND } from '../../utils/videoBands';

const SAVE_DELAY_MS = 700;

const projectChanged = (s, p) =>
  s.items !== p.items || s.canvasAspectRatio !== p.canvasAspectRatio || s.layoutSlots !== p.layoutSlots
  || s.backgroundColor !== p.backgroundColor || s.watermark !== p.watermark
  || s.videoHeader !== p.videoHeader || s.videoFooter !== p.videoFooter;

// Auto-saves the project after each edit and offers to bring back the previous draft, or one of the
// two before it (`older`): this session's first save keeps the draft it replaces among them
// (utils/draftHistory), unless it is the draft restored here. Call it after the template hand-off so
// the hand-off itself doesn't count as an edit.
export function useVideoDraft() {
  const [offer, setOffer] = useState(null); // { savedAt, clips } of a draft that can be restored
  const [older, setOlder] = useState([]); // [{ id, savedAt, clips }] of the drafts before it
  const savedRef = useRef(null);
  const editedRef = useRef(false);
  // This session's start, and the saved time of the draft restored into it (it carries on as the
  // current draft, so its first save doesn't keep it twice).
  const sessionRef = useRef({ start: Date.now(), continuing: null });

  useEffect(() => {
    let alive = true;
    let timer = null;
    let firstSave = true;
    const save = () => {
      timer = null;
      const state = useEditorStore.getState();
      if (!state.items.length) return;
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
      clearTimeout(timer);
      timer = setTimeout(save, SAVE_DELAY_MS);
    });

    return () => {
      alive = false;
      unsub();
      if (timer) { clearTimeout(timer); save(); }
    };
  }, []);

  const apply = (saved) => {
    const project = restoreProject(saved.draft, saved.media, (blob) => URL.createObjectURL(blob));
    useEditorStore.setState({ watermark: null, videoHeader: DEFAULT_VIDEO_BAND, videoFooter: DEFAULT_VIDEO_BAND, ...project, playhead: 0, isPlaying: false, activeItemId: null });
    useEditorStore.temporal.getState().clear();
  };

  // The draft on offer, or (`id`) one of the older ones: that one carries on as the current draft,
  // and the current one is kept among the older ones by this session's first save.
  const restore = (id) => {
    if (!id) {
      const saved = savedRef.current;
      if (!saved) return;
      sessionRef.current.continuing = saved.draft.savedAt;
      apply(saved);
      return;
    }
    loadVideoDraft(id).then((saved) => {
      if (!saved) return;
      forgetRecentVideoDraft(id).catch(() => {});
      sessionRef.current.continuing = null;
      apply(saved);
    }).catch(() => {});
  };

  const dismiss = () => {
    savedRef.current = null;
    setOffer(null);
    setOlder([]);
  };

  return { offer, older, restore, dismiss };
}
