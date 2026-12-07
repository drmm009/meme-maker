import { Captions, ChevronLeft, ChevronRight, Palette, Sparkles } from 'lucide-react';
import { Sheet } from '../../ui';
import { AI_CAPTION_STYLES } from '../aiMeme';
import type { AiCaptions } from './useAiCaptions';
import './aiMemeStudio.css';

interface SheetProps { ai: AiCaptions; onClose: () => void }

// The caption card: which of the AI captions is on the meme, the caption itself, and arrows to step back
// and on through them (on past the last asks for four more).
export function AiCaptionCardSheet({ ai, onClose }: SheetProps) {
  return (
    <Sheet Icon={Captions} className="ie-ai-sheet ie-tool-sheet" title="Caption" onClose={onClose}>
      <div className={`ie-ai-caption${ai.shuffling ? ' is-turning' : ''}`}>
        <div className="ie-ai-caption-main">
          <span className="ie-ai-caption-kicker" aria-live="polite">
            <Sparkles size={13} aria-hidden="true" />
            {ai.kicker}
          </span>
          <p className="ie-ai-caption-text">{ai.text || 'Tap › for an AI caption'}</p>
        </div>
        <div className="ie-ai-caption-nav">
          <button type="button" aria-label="Previous caption" title="Previous caption" disabled={ai.busy || ai.index <= 0} onClick={ai.prev}>
            <ChevronLeft size={18} strokeWidth={2.6} />
          </button>
          <button type="button" className="ie-ai-caption-next" aria-label="Next caption" title={ai.last ? 'Four new captions' : 'Next caption'} disabled={ai.busy} onClick={() => void ai.next()}>
            <ChevronRight size={18} strokeWidth={2.6} />
          </button>
        </div>
      </div>
    </Sheet>
  );
}

// The looks for the AI caption.
export function AiCaptionStyleSheet({ ai, onClose }: SheetProps) {
  return (
    <Sheet Icon={Palette} className="ie-ai-sheet ie-tool-sheet" title="Caption style" onClose={onClose}>
      <div className="ie-ai-choices" role="radiogroup" aria-label="Caption style">
        {AI_CAPTION_STYLES.map((st) => (
          <button key={st.id} type="button" role="radio" aria-checked={ai.look === st.id} className={`ie-ai-choice${ai.look === st.id ? ' is-on' : ''}`} disabled={!ai.has} onClick={() => ai.restyle({ bgStyle: undefined, shadowColor: undefined, ...st.look })}>
            <span className={`ie-ai-look ie-ai-look--${st.id}`} aria-hidden="true">Aa</span>
            {st.label}
          </button>
        ))}
      </div>
    </Sheet>
  );
}
