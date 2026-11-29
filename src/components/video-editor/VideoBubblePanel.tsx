import { Check } from 'lucide-react';
import { BubblePreview } from '../editor/panels/BubbleSheet';
import { BUBBLE_PRESETS } from '../editor/panels/bubblePresets';
import { useEditorStore } from '../../store/useVideoEditorStore';
import { plainTextPatch, videoBubblePatch } from '../../utils/videoBubbles';
import type { TextClip } from '../../model/videoProject';
import '../editor/panels/panels.css';

// A text's Bubble sheet in the video editor: the image editor's bubble styles (BubbleSheet's cards,
// with the text's own words), a pick turning the text into that bubble; tapping the one it has turns
// it back into plain meme text.
export default function VideoBubblePanel({ item }: { item: TextClip }) {
  if (!item || item.type !== 'text') return null;
  const current = item.bubbleStyle;
  const words = typeof item.text === 'string' && item.text.length <= 26 ? item.text : '';
  const pick = (id: string) => useEditorStore.getState().updateItem(item.id, current === id ? plainTextPatch() : videoBubblePatch(id));
  return (
    <div className="ie-panels--sheet vt-ie-look">
      <div className="ie-bubble-grid" role="region" aria-label="Bubble styles">
        {BUBBLE_PRESETS.map((p) => {
          const on = current === p.id;
          return (
            <button key={p.id} type="button" className={`ie-bubble-card${on ? ' is-on' : ''}`} aria-pressed={on} title={p.description} onClick={() => pick(p.id)}>
              <span className="ie-bubble-stage">
                <BubblePreview preset={p} text={words || p.sampleText} />
              </span>
              <span className="ie-bubble-name">
                {on && <span className="ie-bubble-tick" aria-hidden="true"><Check size={10} strokeWidth={3.4} /></span>}
                <span>{p.name}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
