import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { ImagePlus, LayoutTemplate, RefreshCw, Sparkles } from 'lucide-react';
import { useEditorUiStore, useEditorUiStoreApi } from '../store/useEditorUiStore';
import { useMemeEditorStore, type EditorTemplate } from '../store/useMemeEditorStore';
import FileInput from '../../makers/FileInput';
import MakerHeader from '../../makers/MakerHeader';
import MakerPicks from '../../makers/MakerPicks';
import MakerStart, { MakerSticker } from '../../makers/MakerStart';
import { useWideScreen } from '../../ui/useWideScreen';
import TemplatesSheet from './TemplatesSheet';
import { filterTemplates } from './mediaPickers';
import { AI_MEME_CATEGORIES, AI_MEME_IDEAS, generateMemeCaptions } from '../../../data/aiMemeCaptions';
import { aiCaptionAbout, aiCaptionBoxes, aiCaptionedTemplate, aiMemeTemplate, hasAiMeme } from '../aiMeme';
import { usePickedPhoto } from '../hooks/usePickedPhoto';
import type { EditorActions } from './selection';
import './aiMemePage.css';

interface Vibe { id: string; label: string; icon: string }
interface Idea { text: string; icon: string; category: string }

const IDEAS = 4;
// The idea chips under the prompt, and the memes offered to caption.
const IDEA_CHIPS = 6;
const MEMES = 9;
// 'All Random' reads as Anything.
const vibeLabel = (v: Vibe) => (v.id === 'all' ? 'Anything' : v.label);

// The idea and vibe typed on the page, kept in the UI store so the Templates sheet (which takes the
// page's place for a moment) carries them to the meme it picks.
function useAsk() {
  const idea = useEditorUiStore((s) => s.aiIdea);
  const vibe = useEditorUiStore((s) => s.aiVibe);
  const setIdea = useEditorUiStore((s) => s.setAiIdea);
  const setVibe = useEditorUiStore((s) => s.setAiVibe);
  return { idea, vibe, setIdea, setVibe };
}

// The AI Meme maker's Templates: the Templates browser in the makers' look (`sst-templates`), whose pick becomes the
// page's meme. Opened by Generate (`aiGo`), the captions are written as soon as one is picked.
export function AiMemeGallerySheet({ actions, onClose }: { actions: EditorActions; onClose: () => void }) {
  const { idea, vibe } = useAsk();
  const go = useEditorUiStore((s) => s.aiGo);
  return <TemplatesSheet actions={actions} onClose={onClose} title="Pick a meme" className="sst-templates" pictures onPick={(t) => actions.handleChangeMeme(aiMemeTemplate({ ...t }, idea, vibe, go))} />;
}

// The memes offered on the page: the most popular, as the Templates browser's Trending; the one in use first when it
// isn't one of them.
function useMemes(template: EditorTemplate | null | undefined, hasMeme: boolean) {
  const templates = useEditorUiStore((s) => s.openSourceTemplates);
  const popular = filterTemplates(templates, '', 'all', []).filter((t) => t.category !== 'social' && t.imageUrl).slice(0, MEMES);
  const id = hasMeme && template ? String(template.id) : null;
  const picks = popular.map((t) => ({ id: String(t.id), name: t.name || 'Meme', src: t.previewUrl || t.imageUrl }));
  if (id && template && !picks.some((p) => p.id === id)) picks.unshift({ id, name: template.name || 'Your photo', src: String(template.previewUrl || template.imageUrl) });
  return { popular, picks, picked: id };
}

// The AI Meme maker's page, until its meme is made (EditorPanels shows it in the canvas's place): one of the makers'
// pages (makers/makerPage.css; its own parts in aiMemePage.css). On a phone, the AI meme card from Home grown large
// with the question on it, the idea to type and ideas to start from as chips (a tap sends one); on it the cat who
// can't believe it, or, once one is picked, the meme as a print stuck to the card (a tap opens Templates). Under it
// the memes to caption (your own picture first, See all for the rest), the vibes, and Generate captions. It opens with
// no meme (aiBlankTemplate): Generate then opens Templates, and writes the captions for the pick. On a desktop the
// meme has the stage at the left (or the card, asking for one) over the memes, the question and vibes at the right.
// Sending asks for four captions (the AI, or the built-in library), puts the first on the meme and opens the editing
// page, where the four stand under it (AiStrip).
export default function AiMemeStudio({ actions, onBack }: { actions: EditorActions; onClose?: () => void; onBack?: () => void }) {
  const template = useMemeEditorStore((s) => s.activeTemplate);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const { idea, vibe, setIdea, setVibe } = useAsk();
  const uiStore = useEditorUiStoreApi();
  const open = usePickedPhoto();
  const wide = useWideScreen();
  // What was sent, while the captions are being written.
  const [sent, setSent] = useState<string | null>(null);
  const busy = sent !== null;
  const memeName = template?.name || 'your meme';
  // The maker opens with none (aiBlankTemplate): the page asks for one first.
  const hasMeme = hasAiMeme(template);
  const { popular, picks, picked } = useMemes(template, hasMeme);

  const pickMeme = (t: EditorTemplate) => actions.handleChangeMeme(aiMemeTemplate(t, idea, vibe));
  const pickPopular = (id: string) => {
    const t = popular.find((m) => String(m.id) === id);
    if (t && id !== picked) pickMeme({ ...t } as EditorTemplate);
  };
  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const photo = await open(e);
    if (photo) pickMeme({ id: `upload-${Date.now()}`, name: 'Your photo', imageUrl: photo.url, rawImageUrl: photo.url, width: photo.width, height: photo.height, category: 'custom', defaultCaptions: [] });
  };
  const openTemplates = () => openSheet('aiGallery');

  const send = async (prompt = idea, category = vibe) => {
    if (busy || !template) return;
    setIdea(prompt);
    setVibe(category);
    if (!hasMeme) {
      uiStore.getState().setAiGo(true);
      openTemplates();
      return;
    }
    setSent(prompt.trim() || 'Surprise me');
    const { captions: ideas, written } = await generateMemeCaptions({ prompt, templateName: template.name, category, count: IDEAS, boxes: aiCaptionBoxes(template), about: aiCaptionAbout(template) }).catch(() => ({ captions: [], written: false }));
    setSent(null);
    if (ideas.length) actions.handleChangeMeme(aiCaptionedTemplate(template, ideas[0], { prompt, category, ideas, ready: !written }));
  };
  // Back from the Templates that Generate opened: a meme was picked, so write its captions; closed
  // without one, it's as before.
  useEffect(() => {
    if (!uiStore.getState().aiGo) return;
    uiStore.getState().setAiGo(false);
    if (hasMeme) void send();
    // Only as the page opens, with what it opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The vibe picked, in sight as the page comes up again.
  const vibeRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = vibeRow.current;
    const on = row?.querySelector<HTMLElement>('.is-on');
    if (row && on) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  }, [wide]);
  // Enter sends, as in a chat; Shift+Enter starts a new line.
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  // The meme in use: a print on the card, or on a desktop its own stage.
  const meme = (
    <>
      <button type="button" className="aip-print" aria-label={`Meme: ${memeName}`} title="Change the meme" disabled={busy} onClick={openTemplates}>
        <img src={template?.imageUrl} alt="" draggable={false} />
        {busy && <span className="aip-sweep" aria-hidden="true" />}
      </button>
      {busy && (
        <span className="maker-chip is-still aip-busy" role="status">
          <span className="maker-spinner" aria-hidden="true" />
          <span>Writing captions on {memeName}… <i>“{sent}”</i></span>
        </span>
      )}
    </>
  );
  const question = (
    <>
      <textarea
        className="aip-field"
        rows={2}
        aria-label="What's it about?"
        enterKeyHint="send"
        placeholder="Mondays at work, my code finally running…"
        value={idea}
        disabled={busy}
        onChange={(e) => setIdea(e.target.value)}
        onKeyDown={onKey}
      />
      <div className="aip-ideas" role="group" aria-label="Ideas">
        {(AI_MEME_IDEAS as Idea[]).slice(0, IDEA_CHIPS).map((s) => (
          <button key={s.text} type="button" className="aip-idea" disabled={busy} onClick={() => void send(s.text, s.category)}>
            <span aria-hidden="true">{s.icon}</span>{s.text}
          </button>
        ))}
      </div>
    </>
  );
  const memes = (
    <MakerPicks
      title={hasMeme ? memeName : wide ? 'Popular right now' : 'Pick a meme to caption'}
      oneRow
      picks={picks}
      picked={picked}
      disabled={busy}
      onPick={pickPopular}
      onSeeAll={openTemplates}
      lead={(
        <label className="maker-pick maker-pick--own">
          <ImagePlus size={22} strokeWidth={2.2} aria-hidden="true" />
          Yours
          <FileInput accept="image/*" label="Upload a photo" disabled={busy} onFile={(e) => void upload(e)} />
        </label>
      )}
    />
  );
  const vibes = (
    <div ref={vibeRow} className="aip-vibes" role="radiogroup" aria-label="Choose a vibe">
      {AI_MEME_CATEGORIES.map((c: Vibe) => (
        <button key={c.id} type="button" role="radio" aria-checked={vibe === c.id} className={`aip-vibe${vibe === c.id ? ' is-on' : ''}`} disabled={busy} onClick={() => setVibe(c.id)}>
          <span className="aip-vibe-icon" aria-hidden="true">{c.icon}</span>
          {vibeLabel(c)}
        </button>
      ))}
    </div>
  );
  const header = <MakerHeader title="AI Meme Studio" status={hasMeme ? 'Pick a meme and an idea' : 'Pick a meme'} onBack={() => (onBack ? onBack() : window.history.back())} />;
  const foot = (
    <div className="maker-foot">
      <button type="button" className="maker-main" aria-label="Generate captions" disabled={busy} onClick={() => void send()}>
        <Sparkles size={20} strokeWidth={2.3} aria-hidden="true" />
        {busy ? 'Writing captions…' : 'Generate captions'}
      </button>
      <p className="maker-note">{busy ? 'This takes a moment' : hasMeme ? 'Four captions to pick from' : 'You pick the meme next'}</p>
    </div>
  );

  if (wide) {
    return (
      <section className="maker-page maker-page--work aip" data-maker="ai" aria-label="Make an AI meme">
        {header}
        <div className="maker-body">
          <div className="aip-left">
            {hasMeme ? (
              <div className="maker-stage aip-stage">
                {meme}
                {!busy && (
                  <button type="button" className="maker-chip aip-change" onClick={openTemplates}>
                    <RefreshCw size={15} strokeWidth={2.6} aria-hidden="true" />
                    Change
                  </button>
                )}
              </div>
            ) : (
              <MakerStart
                maker="ai"
                title="Pick a meme to caption"
                hint="A well-known one, or a photo of your own"
                go={{ label: 'Browse memes', Icon: LayoutTemplate, onPick: openTemplates }}
              />
            )}
            {memes}
          </div>
          <div className="maker-side maker-boxes">
            <form className="maker-box aip-ask" onSubmit={(e) => { e.preventDefault(); void send(); }}>
              <h2 className="maker-box-title">What should the meme be about?</h2>
              {question}
            </form>
            <div className="maker-box">
              <h2 className="maker-box-title">Vibe</h2>
              {vibes}
            </div>
          </div>
        </div>
        {foot}
      </section>
    );
  }

  return (
    <section className="maker-page aip" data-maker="ai" aria-label="Make an AI meme">
      {header}
      <div className="maker-body">
        <form className="maker-start aip-ask" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <div className="maker-start-in">
            {hasMeme ? <div className="maker-sticker aip-meme">{meme}</div> : <MakerSticker maker="ai" />}
            <h2 className="maker-start-title">What should the meme be about?</h2>
            {question}
          </div>
        </form>
        {memes}
        {vibes}
      </div>
      {foot}
    </section>
  );
}
