import { AiCaptionIcon } from './editorIcons';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent, MouseEvent } from 'react';
import { ArrowUp, Check, Copy, Plus, RefreshCw, Sparkles, X } from 'lucide-react';
import { Sheet } from '../../ui';
import { useMemeEditorStore, useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import { AI_MEME_CATEGORIES, generateMemeCaptions } from '../../../data/aiMemeCaptions';
import { AI_CAPTION_PREFIX, AI_NEW_CAPTION, aiCaptionBoxes, aiCaptionText, fillWithAiCaption, isUnwrittenCaption } from '../aiMeme';
import type { EditorActions } from './selection';
import './aiCaptionSheet.css';

interface Caption { id: string; text: string; zIndex?: number; [key: string]: unknown }
interface Layer { zIndex?: number }
interface Vibe { id: string; label: string; icon: string }
interface Template { id?: string | number; name?: string; defaultCaptions?: unknown[]; [key: string]: unknown }
interface CaptionStore {
  captions: Caption[];
  stickers: Layer[];
  imageLayers?: Layer[];
  activeLayerId: string | null;
  activeTemplate: Template | null;
  setCaptions: (captions: Caption[]) => void;
  patchLayer: (key: string, id: string, patch: Record<string, unknown>) => void;
  pushHistory: () => void;
}

const COUNT = 4;

// What the sheet showed when it was closed (the idea, vibe and captions), so opening it again on the
// same meme comes back to them rather than writing new ones. Another meme starts afresh.
interface Kept { meme: string; idea: string; vibe: string; list: string[] }
let kept: Kept | null = null;
const memeOf = (t: Template | null) => String(t?.id ?? t?.name ?? '');

// AI > AI Caption: captions for this meme written by MemeLime's AI (generateMemeCaptions, which
// knows the template's name and text boxes, and falls back to the built-in library), in one screen:
// the idea (optional; Enter or the arrow writes), the vibes (a tap writes for that vibe), then the
// captions. It writes four on opening for a meme it has none for. A tap puts a caption on the meme
// (fillWithAiCaption: the boxes nobody has written in take its lines, one per box, in the meme's
// places; text you typed stays; one line into the text you selected, if you wrote that one), the
// one on the meme ticked; each can be copied or added as new text. Four more under the list.
export default function AiCaptionSheet({ onClose }: { actions: EditorActions; onClose: () => void }) {
  const store = useMemeEditorStoreApi() as unknown as { getState(): CaptionStore };
  // Subscribe to captions so the tick follows what's on the meme.
  const captions: Caption[] = useMemeEditorStore((s: { captions: Caption[] }) => s.captions);
  const template: Template | null = useMemeEditorStore((s: { activeTemplate: Template | null }) => s.activeTemplate);
  const [meme] = useState(() => memeOf(store.getState().activeTemplate));
  const [last] = useState(() => (kept?.meme === meme ? kept : null));
  const [idea, setIdea] = useState(last?.idea ?? '');
  const [vibe, setVibe] = useState(last?.vibe ?? 'all');
  const [list, setList] = useState<string[]>(last?.list ?? []);
  const [busy, setBusy] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  // Only the latest request's answer is shown.
  const asked = useRef(0);
  useEffect(() => {
    kept = { meme, idea, vibe, list };
  }, [meme, idea, vibe, list]);

  // The text you selected, if you wrote it yourself (a box nobody has written in is filled instead).
  const ownSelected = () => {
    const { captions: caps, activeLayerId, activeTemplate } = store.getState();
    const c = caps.find((x) => x.id === activeLayerId);
    return c && !isUnwrittenCaption(c, activeTemplate) ? c : null;
  };

  const apply = (text: string) => {
    const s = store.getState();
    const own = ownSelected();
    if (own && !text.includes('\n')) s.patchLayer('captions', own.id, { text });
    else s.setCaptions(fillWithAiCaption(s.captions, s.activeTemplate, text) as Caption[]);
    s.pushHistory();
  };

  // The caption as new text of its own, above everything, kept by the next caption picked.
  const addAsNew = (text: string) => {
    const s = store.getState();
    const top = Math.max(-1, ...s.captions.map((c) => c.zIndex ?? -1), ...s.stickers.map((l) => l.zIndex ?? -1), ...(s.imageLayers || []).map((l) => l.zIndex ?? -1));
    s.setCaptions([...s.captions, { ...AI_NEW_CAPTION, id: `cap-${Date.now()}`, text, x: 0.5, y: 0.5, fontSize: 44, width: 0.9, zIndex: top + 1 }]);
    s.pushHistory();
  };

  // Four captions for the idea and vibe; `put` puts the first on the meme (writing on purpose, not
  // when the sheet opens).
  const write = async (put: boolean, nextVibe = vibe) => {
    const id = ++asked.current;
    setBusy(true);
    const t = store.getState().activeTemplate;
    const fresh: string[] = await generateMemeCaptions({ prompt: idea.trim(), templateName: t?.name || '', category: nextVibe, count: COUNT, boxes: aiCaptionBoxes(t) }).catch(() => []);
    if (id !== asked.current) return;
    setBusy(false);
    if (!fresh.length) return;
    setList(fresh);
    if (put) apply(fresh[0]);
  };

  // Opening on a meme with no captions written yet writes four.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    if (!list.length) void write(false);
  });

  const pickVibe = (id: string) => {
    if (id === vibe || busy) return;
    setVibe(id);
    void write(true, id);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!busy) void write(true);
  };

  const handleCopy = (e: MouseEvent, text: string) => {
    e.stopPropagation();
    if (navigator?.clipboard?.writeText) navigator.clipboard.writeText(text).catch(() => {});
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 1600);
  };

  // What's on the meme now: the AI caption's lines, or the selected text.
  const onMeme = aiCaptionText(captions.filter((c) => c.id.startsWith(AI_CAPTION_PREFIX)));
  const selectedText = ownSelected()?.text;
  const isOn = (text: string) => text === onMeme || text === selectedText;
  const memeName = template?.name ? String(template.name) : 'your meme';

  return (
    <Sheet Icon={AiCaptionIcon} className="ie-ai-caption-sheet ie-tool-sheet" title="AI Caption" onClose={onClose}>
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

      {/* Vibes: one scrolling row; a tap writes captions in that vibe. */}
      <div className="ie-aic-vibes" role="radiogroup" aria-label="Vibe">
        {AI_MEME_CATEGORIES.map((c: Vibe) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={vibe === c.id}
            className={`ie-aic-btn ie-aic-vibe${vibe === c.id ? ' is-on' : ''}`}
            onClick={() => pickVibe(c.id)}
          >
            <span aria-hidden="true">{c.icon}</span>
            {c.id === 'all' ? 'Anything' : c.label}
          </button>
        ))}
      </div>

      {/* The captions: tap one to put it on the meme. */}
      <div className={`ie-aic-results${busy ? ' is-busy' : ''}`}>
        {busy ? (
          <div className="ie-aic-loading" role="status">
            <span className="ie-aic-status"><span className="ie-aic-spinner" aria-hidden="true" />Writing captions for {memeName}…</span>
            {Array.from({ length: COUNT }, (_, i) => <span key={i} className="ie-aic-ghost" aria-hidden="true" />)}
          </div>
        ) : (
          <div className="ie-aic-list" role="list" aria-label="Captions">
            {list.map((text, i) => {
              const applied = isOn(text);
              return (
                <div key={`${text}-${i}`} role="listitem" className={`ie-aic-row${applied ? ' is-on' : ''}`}>
                  <button type="button" className="ie-aic-btn ie-aic-pick" aria-pressed={applied} onClick={() => apply(text)}>
                    <span className="ie-aic-mark" aria-hidden="true">{applied ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
                    <span className="ie-aic-text">{text}</span>
                  </button>
                  <button type="button" className="ie-aic-btn ie-aic-tool" title="Copy caption" aria-label="Copy caption" onClick={(e) => handleCopy(e, text)}>
                    {copiedText === text ? <Check size={15} strokeWidth={2.6} className="ie-aic-copied" /> : <Copy size={15} />}
                  </button>
                  <button type="button" className="ie-aic-btn ie-aic-tool" title="Add as new text" aria-label="Add as new text" onClick={() => addAsNew(text)}>
                    <Plus size={16} strokeWidth={2.4} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
        <div className="ie-aic-bar">
          <span className="ie-aic-hint">Tap a caption to put it on the meme</span>
          <button type="button" className="ie-aic-btn ie-aic-more" title="Four new captions" disabled={busy} onClick={() => void write(true)}>
            <RefreshCw size={14} strokeWidth={2.4} aria-hidden="true" />
            New captions
          </button>
        </div>
      </div>
    </Sheet>
  );
}
