import { AiCaptionIcon } from './editorIcons';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowUp, ChevronLeft, ChevronRight, RefreshCw, Sparkles, X } from 'lucide-react';
import { Sheet } from '../../ui';
import { useMemeEditorStore, useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import { AI_MEME_CATEGORIES, generateMemeCaptions } from '../../../data/aiMemeCaptions';
import { AI_CAPTION_PREFIX, aiCaptionAbout, aiCaptionBoxes, aiCaptionText, fillWithAiCaption } from '../aiMeme';
import type { EditorActions } from './selection';
import './aiMemeStudio.css';
import './aiCaptionSheet.css';

interface Caption { id: string; text: string; zIndex?: number; [key: string]: unknown }
interface Vibe { id: string; label: string; icon: string }
interface Template { id?: string | number; name?: string; [key: string]: unknown }
interface CaptionStore {
  captions: Caption[];
  activeTemplate: Template | null;
  setCaptions: (captions: Caption[]) => void;
  pushHistory: () => void;
}

const COUNT = 4;

// What the sheet showed when it was closed (the idea, vibe, captions, which one and which view), so
// opening it again on the same meme comes back to them. Another meme starts afresh.
interface Kept { meme: string; idea: string; vibe: string; list: string[]; pos: number; asking: boolean }
let kept: Kept | null = null;
const memeOf = (t: Template | null) => String(t?.id ?? t?.name ?? '');

// AI > AI Caption, two views. Asking: the idea (optional) with its arrow, and the vibes; the arrow
// asks MemeLime's AI (generateMemeCaptions, which knows the template's name and text boxes, and
// falls back to the built-in library) for four captions and puts the first on the meme. Then the
// caption card alone, as on the AI Meme page: which caption it is over the caption, ‹ and › to step
// through them on the meme (› past the last writes four more), and Regenerate at the top right back
// to asking. A caption fills the meme's boxes nobody has written in (fillWithAiCaption: one line per
// box, in the meme's places); text you typed stays.
export default function AiCaptionSheet({ onClose }: { actions: EditorActions; onClose: () => void }) {
  const store = useMemeEditorStoreApi() as unknown as { getState(): CaptionStore };
  const captions: Caption[] = useMemeEditorStore((s: { captions: Caption[] }) => s.captions);
  const [meme] = useState(() => memeOf(store.getState().activeTemplate));
  const [last] = useState(() => (kept?.meme === meme ? kept : null));
  const [idea, setIdea] = useState(last?.idea ?? '');
  const [vibe, setVibe] = useState(last?.vibe ?? 'all');
  const [list, setList] = useState<string[]>(last?.list ?? []);
  const [pos, setPos] = useState(last?.pos ?? 0);
  const [busy, setBusy] = useState(false);
  // Asking (the idea and vibes) or the caption card; the card once there are captions.
  const [asking, setAsking] = useState(last ? last.asking : true);
  const [turning, setTurning] = useState(false);
  const turnTimer = useRef<number | null>(null);
  // Only the latest request's answer is used.
  const asked = useRef(0);
  useEffect(() => {
    kept = { meme, idea, vibe, list, pos, asking };
  }, [meme, idea, vibe, list, pos, asking]);
  useEffect(() => () => {
    if (turnTimer.current) window.clearTimeout(turnTimer.current);
  }, []);

  const turn = () => {
    setTurning(true);
    if (turnTimer.current) window.clearTimeout(turnTimer.current);
    turnTimer.current = window.setTimeout(() => setTurning(false), 450);
  };

  const apply = (text: string, at: number) => {
    const s = store.getState();
    s.setCaptions(fillWithAiCaption(s.captions, s.activeTemplate, text) as Caption[]);
    s.pushHistory();
    setPos(at);
    turn();
  };

  // Four captions for the idea and vibe, the first put on the meme, shown in the card.
  const write = async () => {
    const id = ++asked.current;
    setBusy(true);
    setAsking(false);
    const t = store.getState().activeTemplate;
    const fresh: string[] = await generateMemeCaptions({ prompt: idea.trim(), templateName: t?.name || '', category: vibe, count: COUNT, boxes: aiCaptionBoxes(t), about: aiCaptionAbout(t) }).catch(() => []);
    if (id !== asked.current) return;
    setBusy(false);
    if (!fresh.length) {
      setAsking(true);
      return;
    }
    setList(fresh);
    apply(fresh[0], 0);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!busy) void write();
  };

  // Which of the captions is on the meme (none once you've edited it): the card counts from it.
  const onMeme = aiCaptionText(captions.filter((c) => c.id.startsWith(AI_CAPTION_PREFIX)));
  const found = list.indexOf(onMeme);
  const at = found >= 0 ? found : pos;
  const next = () => {
    if (busy) return;
    if (at < list.length - 1) apply(list[at + 1], at + 1);
    else void write();
  };
  const prev = () => {
    if (!busy && at > 0) apply(list[at - 1], at - 1);
  };

  return (
    <Sheet
      Icon={AiCaptionIcon}
      className="ie-ai-caption-sheet ie-tool-sheet"
      title="AI Caption"
      onClose={onClose}
      action={asking ? undefined : { label: 'Regenerate', Icon: RefreshCw, variant: 'plain', disabled: busy, onClick: () => setAsking(true) }}
    >
      {asking ? (
        <>
          {/* The idea, optional: Enter or the arrow writes four captions for it. */}
          <form className="ie-aic-composer" onSubmit={onSubmit}>
            <Sparkles size={17} className="ie-aic-field-icon" aria-hidden="true" />
            <input
              className="ie-ai-input-field"
              type="text"
              aria-label="What's the meme about?"
              enterKeyHint="go"
              placeholder="What's it about? (optional)"
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
            />
            {idea && (
              <button type="button" className="ie-aic-btn ie-aic-clear" aria-label="Clear the idea" onClick={() => setIdea('')}>
                <X size={13} strokeWidth={2.6} />
              </button>
            )}
            <button type="submit" className="ie-aic-btn ie-aic-send" aria-label="Write captions" title="Write captions" disabled={busy}>
              <ArrowUp size={18} strokeWidth={2.6} />
            </button>
          </form>

          {/* Vibes: one scrolling row. */}
          <div className="ie-aic-vibes" role="radiogroup" aria-label="Vibe">
            {AI_MEME_CATEGORIES.map((c: Vibe) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={vibe === c.id}
                className={`ie-aic-btn ie-aic-vibe${vibe === c.id ? ' is-on' : ''}`}
                onClick={() => setVibe(c.id)}
              >
                <span aria-hidden="true">{c.icon}</span>
                {c.id === 'all' ? 'Anything' : c.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className={`ie-ai-caption${turning ? ' is-turning' : ''}`}>
          <div className="ie-ai-caption-main">
            <span className="ie-ai-caption-kicker" aria-live="polite">
              <Sparkles size={13} aria-hidden="true" />
              {busy ? 'Writing captions…' : found >= 0 ? `Caption ${found + 1} of ${list.length}` : 'Your caption'}
            </span>
            <p className="ie-ai-caption-text">{busy && !list.length ? 'One moment…' : found >= 0 ? list[found] : onMeme || list[at]}</p>
          </div>
          <div className="ie-ai-caption-nav">
            <button type="button" aria-label="Previous caption" title="Previous caption" disabled={busy || at <= 0} onClick={prev}>
              <ChevronLeft size={18} strokeWidth={2.6} />
            </button>
            <button type="button" className="ie-ai-caption-next" aria-label="Next caption" title={at < list.length - 1 ? 'Next caption' : 'Four new captions'} disabled={busy} onClick={next}>
              <ChevronRight size={18} strokeWidth={2.6} />
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
