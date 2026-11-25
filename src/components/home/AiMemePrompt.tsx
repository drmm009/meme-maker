// Home's way into the AI meme maker, below the makers: a heading like the shelves' ("Meme from an
// idea"), then a card that shows what you get. A meme picture with its caption, a field for your idea,
// and four ideas to try. The picture steps through the four ideas' memes (each idea's chip lights up
// with it), and stops while you type, hover or point at the card, and when motion is reduced. The field
// or an idea opens the AI meme maker through `onOpen`, starting from that idea. On a wide card the
// field and ideas sit beside the picture. Styles: aiPrompt.css.
import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowUp, Code, Flame, Heart, Laugh, Wand2, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import '../pages/iosLook.css';
import '../pages/templateShelf.css';
import './aiPrompt.css';

interface Idea {
  id: string;
  label: string;
  Icon: LucideIcon;
  prompt: string;
  // The meme it makes: one of the app's pictures (public/images) and its caption.
  picture: string;
  caption: string;
}

const IDEAS: Idea[] = [
  {
    id: 'roast',
    label: 'Roast',
    Icon: Flame,
    prompt: 'Roast my morning routine',
    picture: './images/Akshay-Kumar-funny-crying-1024x664.webp',
    caption: 'Me at 7:58 when the meeting is at 8',
  },
  {
    id: 'sarcastic',
    label: 'Sarcastic',
    Icon: Laugh,
    prompt: 'When the code works on the first try',
    picture: './images/James-Doakes-Staring-1024x890.webp',
    caption: 'Me watching my code work on the first try',
  },
  {
    id: 'wholesome',
    label: 'Wholesome',
    Icon: Heart,
    prompt: 'My cat when I come home',
    picture: './images/drake-smile.jpg',
    caption: 'My cat pretending he didn’t miss me all day',
  },
  {
    id: 'tech',
    label: 'Tech',
    Icon: Code,
    prompt: 'Pushing to production on a Friday',
    picture: './images/aura-farming-kid.webp',
    caption: 'Me pushing to production at 5 PM on a Friday',
  },
];

const STEP_MS = 4200;

export default function AiMemePrompt({ onOpen }: { onOpen: (prompt: string) => void }) {
  const id = useId();
  const [text, setText] = useState('');
  const [shown, setShown] = useState(0);
  const [held, setHeld] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // Step only while the card is on screen.
  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!onScreen || held || text) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setShown((i) => (i + 1) % IDEAS.length), STEP_MS);
    return () => window.clearInterval(timer);
  }, [onScreen, held, text]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onOpen(text.trim());
  };

  const idea = IDEAS[shown];

  return (
    <section className="ios ex-section aph" aria-labelledby={`${id}-title`}>
      <div className="ex-section-head">
        <div className="ex-head-left">
          <span className="ex-head-icon aph-head-icon" aria-hidden="true">
            <Wand2 size={18} />
          </span>
          <div className="ex-head-words">
            <h2 id={`${id}-title`} className="ios-section-title">
              Meme from an idea
            </h2>
            <span className="ex-head-sub">Type it, get the captions</span>
          </div>
        </div>
      </div>

      <div
        ref={cardRef}
        className="aph-card"
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false);
        }}
      >
        {/* What an idea turns into. Every picture is stacked, so stepping is a fade, not a load. */}
        <div className="aph-meme" aria-hidden="true">
          {IDEAS.map((it, i) => (
            <div key={it.id} className="aph-meme-frame" data-shown={i === shown || undefined}>
              <img src={it.picture} alt="" draggable={false} loading="lazy" decoding="async" />
              <span className="aph-meme-caption">{it.caption}</span>
            </div>
          ))}
          <span className="aph-meme-idea">
            <Wand2 size={12} strokeWidth={2.4} />
            <span key={idea.id}>{idea.prompt}</span>
          </span>
        </div>

        <div className="aph-controls">
          <form className="aph-form" onSubmit={submit}>
            <div className="aph-field">
              <label htmlFor={`${id}-idea`} className="aph-sr">
                Your meme idea
              </label>
              <input
                id={`${id}-idea`}
                className="aph-input"
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Describe your meme…"
                enterKeyHint="go"
                autoComplete="off"
              />
              {text && (
                <button type="button" className="aph-clear" onClick={() => setText('')} aria-label="Clear">
                  <X size={14} strokeWidth={2.6} />
                </button>
              )}
              <button type="submit" className="aph-go" aria-label="Make this meme">
                <ArrowUp size={18} strokeWidth={2.6} />
              </button>
            </div>
          </form>

          <div className="aph-ideas" role="group" aria-label="Ideas to try">
            {IDEAS.map((it, i) => (
              <button
                key={it.id}
                type="button"
                className="aph-idea"
                data-current={(i === shown && !text) || undefined}
                onClick={() => onOpen(it.prompt)}
                aria-label={`${it.label}: ${it.prompt}`}
              >
                <it.Icon size={14} strokeWidth={2.4} aria-hidden="true" />
                {it.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
