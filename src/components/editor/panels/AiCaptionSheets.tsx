import { useEffect, useRef } from 'react';
import { Palette, Sparkles } from 'lucide-react';
import { Sheet } from '../../ui';
import { READY_MADE } from '../../../data/aiMemeCaptions';
import { AI_CAPTION_STYLES } from '../aiMeme';
import type { AiCaptions } from './useAiCaptions';
import './aiMemeStudio.css';

/** The captions the AI wrote for the meme, all to be seen: a tap puts one on it, and the last tile writes four more; a
    line over them says so when they are ready-made ones, as the AI couldn't be reached. A row over the phone's dock (AiStrip), a column in the desktop's inspector. */
export function AiCaptionPicks({ ai, column = false }: { ai: AiCaptions; column?: boolean }) {
  const row = useRef<HTMLDivElement>(null);
  // The one on the meme is kept in sight.
  useEffect(() => {
    const el = row.current;
    const on = el?.querySelector<HTMLElement>('.is-on');
    if (!el || !on || column) return;
    el.scrollTo?.({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  }, [ai.index, ai.ideas, column]);

  return (
    <>
    {ai.ready && !ai.busy && <p className={`aic-ready${column ? ' aic-ready--column' : ''}`} role="status">{READY_MADE}</p>}
    <div ref={row} className={`aic-picks${column ? ' aic-picks--column' : ''}${ai.busy ? ' is-busy' : ''}`}>
      <div className="aic-list" role="radiogroup" aria-label="AI captions">
        {ai.ideas.map((text, i) => (
          <button key={`${i} ${text}`} type="button" role="radio" aria-checked={i === ai.index} className={`aic-pick${i === ai.index ? ' is-on' : ''}`} disabled={ai.busy} onClick={() => ai.pick(i)}>
            <span className="aic-pick-words">{text}</span>
          </button>
        ))}
      </div>
      <button type="button" className="aic-pick aic-more" disabled={ai.busy} onClick={() => void ai.more()}>
        {ai.busy ? <span className="maker-spinner" aria-hidden="true" /> : <Sparkles size={19} strokeWidth={2.3} aria-hidden="true" />}
        <span aria-live="polite">{ai.busy ? 'Writing…' : ai.ready ? 'Try the AI' : 'Four more'}</span>
      </button>
    </div>
    </>
  );
}

/** The looks for the AI caption. */
export function AiCaptionLooks({ ai }: { ai: AiCaptions }) {
  return (
    <div className="ie-ai-choices" role="radiogroup" aria-label="Caption style">
      {AI_CAPTION_STYLES.map((st) => (
        <button key={st.id} type="button" role="radio" aria-checked={ai.look === st.id} className={`ie-ai-choice${ai.look === st.id ? ' is-on' : ''}`} disabled={!ai.has} onClick={() => ai.restyle({ bgStyle: undefined, shadowColor: undefined, ...st.look })}>
          <span className={`ie-ai-look ie-ai-look--${st.id}`} aria-hidden="true">Aa</span>
          {st.label}
        </button>
      ))}
    </div>
  );
}

// The two as the desktop inspector's sections.
interface SheetProps { ai: AiCaptions; onClose: () => void }

export function AiCaptionPicksSheet({ ai, onClose }: SheetProps) {
  return (
    <Sheet Icon={Sparkles} className="ie-ai-sheet ie-tool-sheet" title="Captions" onClose={onClose}>
      <AiCaptionPicks ai={ai} column />
    </Sheet>
  );
}

export function AiCaptionStyleSheet({ ai, onClose }: SheetProps) {
  return (
    <Sheet Icon={Palette} className="ie-ai-sheet ie-tool-sheet" title="Caption style" onClose={onClose}>
      <AiCaptionLooks ai={ai} />
    </Sheet>
  );
}
