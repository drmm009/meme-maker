import { useEditorStore } from '../../store/useVideoEditorStore';
import type { TextClip } from '../../model/videoProject';

// A Breaking news text's News bar sheet (Meme style > Breaking news): the channel on the bar's top
// strip and the ticker along its foot, in the watermark name's pill fields. The headline is the
// text's own words (Edit). Empty, the bar shows its defaults.
export default function VideoNewsPanel({ item }: { item: TextClip }) {
  if (!item || item.type !== 'text' || !item.isBreakingNews) return null;
  const set = (patch: Partial<TextClip>) => useEditorStore.getState().updateItem(item.id, patch);
  return (
    <div className="vt-news">
      <label className="vt-news-field">
        <span className="vt-news-label">Channel</span>
        <span className="vt-wm-name">
          <input
            value={item.newsChannel ?? ''}
            maxLength={28}
            placeholder="MEME NEWS 24"
            autoCapitalize="characters"
            onChange={(e) => set({ newsChannel: e.target.value })}
          />
        </span>
      </label>
      <label className="vt-news-field">
        <span className="vt-news-label">Ticker</span>
        <span className="vt-wm-name">
          <input
            value={item.newsTicker ?? ''}
            maxLength={90}
            placeholder="DEVELOPING STORY: MORE AT ELEVEN"
            onChange={(e) => set({ newsTicker: e.target.value })}
          />
        </span>
      </label>
    </div>
  );
}
