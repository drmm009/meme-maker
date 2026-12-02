// Six animated motion-design showcase cards on Home, each highlighting a core MemeLime flow:
// 1) 3D Card Fan (Trending), 2) Diagonal Kinetic Ticker (All templates), 3) AI Typewriter stage,
// 4) Sticker Peel Orbit, 5) Before/After Split Wipe (Video & FX), and 6) Floating Social Orbit.
import { useEffect, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import './motionShowcases.css';

export type MotionAction = 'trending' | 'explore' | 'ai' | 'stickers' | 'video' | 'social-feed';

export interface MotionShowcasesProps {
  onAction: (action: MotionAction) => void;
}

const DECK_TEMPLATES = [
  { id: 'batman', src: './images/creator-batman-slap.jpg', label: 'Classic' },
  { id: 'hairstyle', src: './images/desi-wifi-hairstyle.jpg', label: 'Desi' },
  { id: 'drake', src: './images/drake-smile.jpg', label: 'Trending' },
  { id: 'doakes', src: './images/James-Doakes-Staring-1024x890.webp', label: 'Reaction' },
  { id: 'arjun', src: './images/arjun-kapoor-angry-1024x1018.webp', label: 'Viral' },
] as const;

const TICKER_ROW_A = [
  './images/drake-pointing.jpg',
  './images/Akshay-Kumar-funny-crying-1024x664.webp',
  './images/aura-farming-kid.webp',
  './images/creator-batman-slap.jpg',
  './images/sunny-deol-hugging-juhi-chawla-angry-shahrukh-khan-1024x1024.jpg',
  './images/desi-wifi-hairstyle.jpg',
];

const TICKER_ROW_B = [
  './images/arjun-kapoor-angry-1024x1018.webp',
  './images/Magnus-Carlsen-table-slam-1024x419.webp',
  './images/James-Doakes-Staring-1024x890.webp',
  './images/drake-smile.jpg',
  './images/Lekin-ye-sala-kar-kya-raha-hai-yaha-1024x576.webp',
  './images/akshay-kumar-disguised-reaction-1024x955.jpg',
];

const TICKER_ROW_C = [
  './images/akshay-kumar-slapping-rajpal-yadav-1024x575.jpg',
  './images/custom-mirror-selfie-new.jpg',
  './images/drake-pointing.jpg',
  './images/creator-batman-slap.jpg',
  './images/aura-farming-kid.webp',
  './images/arjun-kapoor-angry-1024x1018.webp',
];

const AI_SCRIPTS = [
  { top: 'ME WHEN PROD BREAKS AT 5 PM', bottom: 'AND GIT BLAME SAYS MY NAME' },
  { top: 'JUST A QUICK 5-MIN FIX', bottom: '3 HOURS AND 40 TABS LATER' },
  { top: 'WORKS ON MY MACHINE', bottom: 'CLOSES LAPTOP FOR WEEKEND' },
] as const;

const STICKER_ORBIT = [
  { id: 'cat', src: './images/hero/bento-cat.webp', pos: 's1' },
  { id: 'doge', src: './images/hero/bento-doge.webp', pos: 's2' },
  { id: 'chill', src: './images/makers/cast-stickers.webp', pos: 's3' },
  { id: 'penguin', src: './images/makers/cast-ai.webp', pos: 's4' },
  { id: 'panda', src: './images/makers/cast-gif.webp', pos: 's5' },
] as const;

const SOCIAL_BUBBLES = [
  { id: 'b1', cls: 'b1', img: './images/drake-smile.jpg', text: '❤️ 14.2K likes' },
  { id: 'b2', cls: 'b2', img: './images/aura-farming-kid.webp', text: '⚡ Remixed 340×' },
  { id: 'b3', cls: 'b3', img: './images/desi-wifi-hairstyle.jpg', text: '🎬 "Wait till end"' },
  { id: 'b4', cls: 'b4', img: './images/creator-batman-slap.jpg', text: '🏆 Top Creator' },
] as const;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function slotForOffset(offset: number): string {
  // Normalize relative distance around active card across [-2, -1, 0, +1, +2].
  const len = DECK_TEMPLATES.length;
  const norm = ((offset % len) + len) % len;
  if (norm === 0) return 'mid';
  if (norm === 1) return 'r1';
  if (norm === 2) return 'r2';
  if (norm === len - 1) return 'l1';
  return 'l2';
}

export default function MotionShowcases({ onAction }: MotionShowcasesProps) {
  const [deckIndex, setDeckIndex] = useState(2);
  const [scriptIndex, setScriptIndex] = useState(0);
  const [typedLen, setTypedLen] = useState<number>(AI_SCRIPTS[0].bottom.length);

  // Auto-cycle the 3D coverflow deck smoothly every 2.8s.
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const timer = window.setInterval(() => {
      setDeckIndex((prev) => (prev + 1) % DECK_TEMPLATES.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, []);

  // Type out AI meme punchlines across multiple sample jokes.
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const target = AI_SCRIPTS[scriptIndex].bottom;
    let charPos = 0;
    let holdTimer = 0;
    setTypedLen(0);

    const typeTimer = window.setInterval(() => {
      charPos += 1;
      if (charPos <= target.length) {
        setTypedLen(charPos);
      } else {
        window.clearInterval(typeTimer);
        holdTimer = window.setTimeout(() => {
          setScriptIndex((prev) => (prev + 1) % AI_SCRIPTS.length);
        }, 1600);
      }
    }, 55);

    return () => {
      window.clearInterval(typeTimer);
      window.clearTimeout(holdTimer);
    };
  }, [scriptIndex]);

  const currentScript = AI_SCRIPTS[scriptIndex];
  const visibleBottom = currentScript.bottom.slice(0, typedLen);

  return (
    <section className="ios ms-section" aria-label="Featured Studio Showcases">
      <div className="ms-grid">
        {/* 1. 3D Card Fan / Coverflow */}
        <article className="ms-card ms-card--deck">
          <div className="ms-deck" aria-hidden="true">
            {DECK_TEMPLATES.map((item, idx) => {
              const slot = slotForOffset(idx - deckIndex);
              return (
                <div key={item.id} className={`ms-deck-item ms-deck-item--${slot}`}>
                  <img src={item.src} alt="" loading="eager" decoding="async" draggable={false} />
                  {slot === 'mid' && <span className="ms-deck-tag">⚡ {item.label}</span>}
                </div>
              );
            })}
          </div>
          <div className="ms-deck-copy">
            <h3 className="ms-title">Iconic formats, ready to remix</h3>
            <p className="ms-sub">Auto-shuffling 3D deck</p>
            <button type="button" className="ms-btn" onClick={() => onAction('trending')}>
              <span>Open Trending Deck</span>
              <ArrowRight size={13} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
        </article>

        {/* 2. Infinite Diagonal Kinetic Ticker */}
        <article className="ms-card ms-card--ticker">
          <div className="ms-ticker-tracks" aria-hidden="true">
            {[
              { items: TICKER_ROW_A, dir: 'left' },
              { items: TICKER_ROW_B, dir: 'right' },
              { items: TICKER_ROW_C, dir: 'left-fast' },
            ].map((row, rowIdx) => (
              <div key={rowIdx} className={`ms-ticker-row ms-ticker-row--${row.dir}`}>
                {[...row.items, ...row.items].map((src, i) => (
                  <div key={`${rowIdx}-${i}`} className="ms-ticker-thumb">
                    <img src={src} alt="" loading="eager" decoding="async" draggable={false} />
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="ms-ticker-scrim" aria-hidden="true" />
          <div className="ms-center-copy">
            <h3 className="ms-title">200+ templates in motion</h3>
            <p className="ms-sub">Counter-scrolling archive · Endless ideas</p>
            <button type="button" className="ms-btn" onClick={() => onAction('explore')}>
              Browse Archive
            </button>
          </div>
        </article>

        {/* 3. Typewriter AI Punchline Stage */}
        <article className="ms-card ms-card--typewriter">
          <div className="ms-split-copy">
            <span className="ms-kicker ms-kicker--ai">
              <Sparkles size={11} strokeWidth={2.5} aria-hidden="true" />
              <span>AI Writer</span>
            </span>
            <h3 className="ms-title">
              Captions write <span className="ms-grad-ai">themselves.</span>
            </h3>
            <p className="ms-sub">Pick any photo and watch punchlines stream in 1 tap.</p>
            <button type="button" className="ms-btn ms-btn--accent" onClick={() => onAction('ai')}>
              <span>Generate with AI</span>
              <ArrowRight size={13} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>

          <div className="ms-ai-stage" aria-hidden="true">
            <img src="./images/Akshay-Kumar-funny-crying-1024x664.webp" alt="" loading="eager" decoding="async" draggable={false} />
            <span className="ms-meme-cap ms-meme-cap--top">{currentScript.top}</span>
            <span className="ms-ai-pill">✨ 3× AI ideas</span>
            <span className="ms-meme-cap ms-meme-cap--bot">
              {visibleBottom}
              <span className="ms-cursor" />
            </span>
          </div>
        </article>

        {/* 4. Sticker Peel & Orbit Showcase */}
        <article className="ms-card ms-card--stickers">
          <div className="ms-sticker-grid" aria-hidden="true" />
          {STICKER_ORBIT.map((st) => (
            <img
              key={st.id}
              className={`ms-sticker ms-sticker--${st.pos}`}
              src={st.src}
              alt=""
              loading="eager"
              decoding="async"
              draggable={false}
            />
          ))}
          <div className="ms-center-copy ms-sticker-center">
            <h3 className="ms-title">
              Peel. Stick. <span className="ms-grad-mint">Go viral.</span>
            </h3>
            <p className="ms-sub">Instant die-cut PNG cutouts &amp; borders</p>
            <button type="button" className="ms-btn" onClick={() => onAction('stickers')}>
              Open Sticker Studio
            </button>
          </div>
        </article>

        {/* 5. Split-Frame Before/After Curtain Wipe */}
        <article className="ms-card ms-card--wipe">
          <div className="ms-split-copy">
            <h3 className="ms-title">
              Raw clip to <span className="ms-grad-fire">viral meme.</span>
            </h3>
            <p className="ms-sub">Animated wipe previews captions, effects &amp; crops.</p>
            <button type="button" className="ms-btn ms-btn--accent" onClick={() => onAction('video')}>
              <span>Try Video &amp; FX</span>
              <ArrowRight size={13} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>

          <div className="ms-wipe-stage" aria-hidden="true">
            <div className="ms-wipe-after">
              <img src="./images/drake-smile.jpg" alt="" loading="eager" decoding="async" draggable={false} />
              <span className="ms-wipe-tag ms-wipe-tag--final">MEMED</span>
              <span className="ms-wipe-cap">SHIPPED IT ✨</span>
            </div>
            <div className="ms-wipe-before">
              <img src="./images/drake-pointing.jpg" alt="" loading="eager" decoding="async" draggable={false} />
              <span className="ms-wipe-tag ms-wipe-tag--raw">RAW</span>
            </div>
            <div className="ms-wipe-divider" />
            <div className="ms-wipe-handle">↔</div>
          </div>
        </article>

        {/* 6. Floating Social Reaction Orbit */}
        <article className="ms-card ms-card--social">
          <div className="ms-social-bubble ms-social-bubble--b5 ms-social-blur" aria-hidden="true">😂 48.2K</div>
          <div className="ms-social-bubble ms-social-bubble--b6 ms-social-blur" aria-hidden="true">🔥 Trending</div>
          <div className="ms-social-bubble ms-social-bubble--b7 ms-social-blur" aria-hidden="true">@rohan.psd</div>
          {SOCIAL_BUBBLES.map((b) => (
            <div key={b.id} className={`ms-social-bubble ms-social-bubble--${b.cls}`} aria-hidden="true">
              <img src={b.img} alt="" loading="eager" decoding="async" draggable={false} />
              <span>{b.text}</span>
            </div>
          ))}
          <div className="ms-center-copy">
            <h3 className="ms-title">Remix the feed</h3>
            <p className="ms-sub">Live reactions rising around community hits</p>
            <button type="button" className="ms-btn" onClick={() => onAction('social-feed')}>
              Explore Social Feed
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
