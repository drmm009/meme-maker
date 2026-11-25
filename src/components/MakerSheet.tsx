// Meet the maker (makerSheet.css): the app's easter egg. Tapping the cube logo five times (the header,
// the sign-in sheet) opens it with a burst of confetti, "You found me! 👀" and the shades dropping onto
// the cat; "Made with ♥" at the foot of the sign-in sheet opens it too, as "Meet the maker". In the
// pages' iOS look, frosted, from the bottom on a phone and centred on a wide screen: a tabby cat in
// pixel deal-with-it shades peeking over an orange circle, with sparkles; "I'm just another software
// developer who loves memes."; a card on why Meme Studio was built (a laptop); a quote pill (the cat,
// small); "Hope you have fun with it!" and a tilted "Stay meme-y" pill; ideas, wishes and complaints by
// email (data/maker.ts; until the address is set, Email me says it's coming soon); Help keep it free,
// hidden for now (support.show). Escape, a tap outside or dragging the grabber down closes it.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { Check, Coffee, Copy, ExternalLink, Heart, Laptop, Mail } from 'lucide-react';
import ModalPortal from './ModalPortal';
import { MAKER, feedbackLink, hasSupport, upiLink } from '../data/maker';
import './pages/iosLook.css';
import './makerSheet.css';

const CLOSE_PX = 70;
const CONFETTI_COLOURS = ['#ff5a36', '#ec4899', '#a78bfa', '#c4f04d', '#38bdf8', '#ffcc33', '#2fd39b'];

// The confetti: pieces scattered across the top, each with its own colour, shape, drift and delay.
function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => ({
        left: (i * 37) % 100,
        delay: (i % 7) * 0.06,
        drift: ((i * 53) % 120) - 60,
        spin: 180 + ((i * 97) % 540),
        colour: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
        round: i % 3 === 0,
      })),
    []
  );
  return (
    <div className="mk-confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className={`mk-bit ${p.round ? 'mk-bit--round' : ''}`}
          style={
            {
              left: `${p.left}%`,
              background: p.colour,
              animationDelay: `${p.delay}s`,
              '--mk-drift': `${p.drift}px`,
              '--mk-spin': `${p.spin}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

// Pixel deal-with-it shades: a bar across, two stepped lenses, a glint in each.
const SHADES = [
  '111111111111111111111111',
  '011221111110011221111110',
  '011122111110011122111110',
  '001111111100001111111100',
  '000111111000000111111000',
];

// The pixel shades as rects, for an SVG to place where it wants them.
function ShadeRects() {
  return (
    <>
      {SHADES.flatMap((row, y) =>
        [...row].map((cell, x) =>
          cell === '0' ? null : (
            <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill={cell === '2' ? '#ffffff' : '#000000'} />
          )
        )
      )}
    </>
  );
}

const INK = '#2a2523';
const FUR = '#efe8e1';
const STRIPE = '#a39686';
const CREAM = '#fffaf6';

// A tabby cat in pixel shades, paws over the edge. `head` crops to the face (the quote's small one).
function Cat({ head = false, className = '' }: { head?: boolean; className?: string }) {
  return (
    <svg className={`mk-cat ${className}`} viewBox={head ? '28 12 104 104' : '0 0 160 132'} aria-hidden="true">
      <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        <path d="M36 62 L41 14 L76 42 Z" fill={FUR} />
        <path d="M124 62 L119 14 L84 42 Z" fill={FUR} />
        <ellipse cx="80" cy="74" rx="52" ry="43" fill={FUR} />
      </g>
      <path d="M45 50 L47 27 L65 41 Z" fill="#f4b3b3" />
      <path d="M115 50 L113 27 L95 41 Z" fill="#f4b3b3" />
      <g stroke={STRIPE} strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M70 34 l2 11" />
        <path d="M80 32 v12" />
        <path d="M90 34 l-2 11" />
        <path d="M31 74 h11" />
        <path d="M33 83 h9" />
        <path d="M129 74 h-11" />
        <path d="M127 83 h-9" />
      </g>
      <ellipse cx="80" cy="95" rx="21" ry="14" fill={CREAM} />
      <ellipse cx="52" cy="92" rx="7" ry="4" fill="#f6b8b8" opacity="0.7" />
      <ellipse cx="108" cy="92" rx="7" ry="4" fill="#f6b8b8" opacity="0.7" />
      <path d="M75 87 h10 l-5 6 Z" fill="#ef8b8b" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M80 93 q-4 6 -9 3 M80 93 q4 6 9 3" stroke={INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <g className="mk-cat-shades">
        <ShadeRects />
      </g>
      {!head && (
        <g stroke={INK} strokeWidth="3" strokeLinecap="round" fill={CREAM}>
          <ellipse cx="50" cy="121" rx="17" ry="10" />
          <ellipse cx="110" cy="121" rx="17" ry="10" />
          <path d="M44 116 v6 M50 115 v7 M56 116 v6 M104 116 v6 M110 115 v7 M116 116 v6" fill="none" strokeWidth="2.2" />
        </g>
      )}
    </svg>
  );
}

// Words between asterisks, in orange.
function Words({ text }: { text: string }) {
  return (
    <>
      {text.split('*').map((part, i) => (i % 2 ? <em key={i} className="mk-em">{part}</em> : part))}
    </>
  );
}

// Two four-point sparkles and three strokes of action round the photo.
function Sparkles() {
  return (
    <svg className="mk-sparkles" viewBox="0 0 240 150" aria-hidden="true">
      <path d="M52 52 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" fill="#ffcc33" />
      <path d="M190 92 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#ffcc33" />
      <g stroke="#ff5a36" strokeWidth="5" strokeLinecap="round">
        <path d="M176 30 l12 -16" />
        <path d="M184 46 l18 -8" />
      </g>
      <g stroke="rgba(150,150,160,0.5)" strokeWidth="5" strokeLinecap="round">
        <path d="M40 104 l-14 -10" />
        <path d="M30 82 l-18 -16" />
      </g>
    </svg>
  );
}

interface MakerSheetProps {
  onClose: () => void;
  // Opened by the secret taps: confetti, "You found me!" and the shades dropping on.
  found?: boolean;
  maker?: typeof MAKER;
}

export default function MakerSheet({ onClose, found = false, maker = MAKER }: MakerSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragFrom = useRef<number | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [dragY, setDragY] = useState(0);
  const [copied, setCopied] = useState<'upi' | 'email' | null>(null);
  // Before there are payment details, the donate buttons only say it's coming soon.
  const [soon, setSoon] = useState(false);
  // Before there is a feedback address, Email me only says it's coming soon.
  const [mailSoon, setMailSoon] = useState(false);
  // A phone opens upi:// links in its UPI app; a computer can't, so it gets the ID to copy.
  const [phone] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches);
  const { support } = maker;

  useEffect(() => {
    const opener = document.activeElement;
    sheetRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async (what: 'upi' | 'email', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      // No clipboard: the text is on screen to copy by hand.
    }
  };

  const onGrab = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragFrom.current = e.clientY;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onGrabMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragFrom.current !== null) setDragY(Math.max(0, e.clientY - dragFrom.current));
  };
  const onGrabEnd = () => {
    if (dragFrom.current === null) return;
    dragFrom.current = null;
    if (dragY > CLOSE_PX) onClose();
    else setDragY(0);
  };

  return (
    <ModalPortal>
      <div className="ios ios-layer mk-backdrop" onClick={onClose} role="presentation">
        <div
          ref={sheetRef}
          className={`mk-sheet ${dragY ? 'is-dragging' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="mk-title"
          tabIndex={-1}
          style={dragY ? { transform: `translateY(${dragY}px)` } : undefined}
          onClick={(e) => e.stopPropagation()}
        >
          {found && <Confetti />}
          <div
            className="mk-grab"
            onPointerDown={onGrab}
            onPointerMove={onGrabMove}
            onPointerUp={onGrabEnd}
            onPointerCancel={onGrabEnd}
            aria-hidden="true"
          >
            <span className="mk-grabber" />
          </div>

          <div className="mk-head">
            <div className={`mk-portrait ${found ? 'is-found' : ''}`}>
              <span className="mk-sun" aria-hidden="true" />
              <Sparkles />
              <Cat className="mk-cat--big" />
            </div>
            <h2 id="mk-title" className="mk-title">
              {found ? (
                <>
                  You found <span className="mk-em">me!</span> 👀
                </>
              ) : (
                <>
                  Meet the <span className="mk-em">maker</span>
                </>
              )}
            </h2>
            <p className="mk-byline">{maker.intro}</p>
          </div>

          <div className="mk-card">
            <span className="mk-card-icon" aria-hidden="true">
              <Laptop size={30} strokeWidth={1.8} />
            </span>
            <p className="mk-card-text">
              <Words text={maker.built} />
            </p>
          </div>

          <figure className="mk-quote">
            <span className="mk-quote-cat" aria-hidden="true">
              <Cat head />
            </span>
            <blockquote className="mk-quote-text">
              <Words text={maker.quote} />
            </blockquote>
          </figure>

          <p className="mk-outro">{maker.outro}</p>
          <p className="mk-signoff">
            {maker.signoff}
            <Heart size={18} className="mk-signoff-heart" aria-hidden="true" />
          </p>

          <section className="mk-feedback" aria-labelledby="mk-feedback-title">
            <h3 id="mk-feedback-title" className="mk-support-title">
              <Mail size={18} aria-hidden="true" />
              Ideas, wishes or complaints?
            </h3>
            <p className="mk-support-text">
              Tell me a feature you want, an idea you have, or what’s bugging you. I read every email.
            </p>
            {maker.feedbackEmail ? (
              <>
                <a className="mk-coffee" href={feedbackLink(maker.feedbackEmail)}>
                  <Mail size={18} aria-hidden="true" />
                  Email me
                </a>
                <div className="mk-upi">
                  <span className="mk-upi-id">{maker.feedbackEmail}</span>
                  <button type="button" className="mk-upi-copy" onClick={() => copy('email', maker.feedbackEmail)}>
                    {copied === 'email' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                    {copied === 'email' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </>
            ) : (
              <button type="button" className="mk-coffee" onClick={() => setMailSoon(true)}>
                <Mail size={18} aria-hidden="true" />
                Email me
              </button>
            )}
            <p className={`mk-soon ${mailSoon ? 'is-shown' : ''}`} role="status">
              {mailSoon ? 'The email address is coming soon. Thanks for wanting to share!' : ''}
            </p>
          </section>

          {maker.links.length > 0 && (
            <div className="mk-links">
              {maker.links.map((link) => (
                <a key={link.url} className="mk-link" href={link.url} target="_blank" rel="noopener noreferrer">
                  {link.label}
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              ))}
            </div>
          )}

          {support.show && (
          <section className="mk-support" aria-labelledby="mk-support-title">
            <h3 id="mk-support-title" className="mk-support-title">
              <Heart size={17} aria-hidden="true" />
              Help keep it free
            </h3>
            <p className="mk-support-text">If Meme Studio made you laugh, a small tip helps keep it free for everyone.</p>

            {hasSupport(support) ? (
              <>
                {support.upiId &&
                  (phone ? (
                    <div className="mk-amounts">
                      {support.upiAmounts.map((amount) => (
                        <a key={amount} className="mk-amount" href={upiLink(support, amount)}>
                          ₹{amount}
                        </a>
                      ))}
                      <a className="mk-amount mk-amount--any" href={upiLink(support)}>
                        Other
                      </a>
                    </div>
                  ) : (
                    <div className="mk-upi">
                      <span className="mk-upi-label">UPI</span>
                      <span className="mk-upi-id">{support.upiId}</span>
                      <button type="button" className="mk-upi-copy" onClick={() => copy('upi', support.upiId)}>
                        {copied === 'upi' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                        {copied === 'upi' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  ))}

                {support.supportUrl && (
                  <a className="mk-coffee" href={support.supportUrl} target="_blank" rel="noopener noreferrer">
                    <Coffee size={18} aria-hidden="true" />
                    Buy me a coffee
                  </a>
                )}
              </>
            ) : (
              // No payment details yet (data/maker.ts): the same buttons, which only say it's coming soon.
              <>
                <div className="mk-amounts">
                  {support.upiAmounts.map((amount) => (
                    <button key={amount} type="button" className="mk-amount" onClick={() => setSoon(true)}>
                      ₹{amount}
                    </button>
                  ))}
                  <button type="button" className="mk-amount mk-amount--any" onClick={() => setSoon(true)}>
                    Other
                  </button>
                </div>
                <button type="button" className="mk-coffee mk-coffee--soon" onClick={() => setSoon(true)}>
                  <Coffee size={18} aria-hidden="true" />
                  Buy me a coffee
                </button>
              </>
            )}
            <p className={`mk-soon ${soon ? 'is-shown' : ''}`} role="status">
              {soon ? 'Donations are coming soon. Thanks for wanting to help!' : ''}
            </p>
          </section>
          )}

          <p className="mk-thanks">
            Thanks for being here! <Heart size={13} aria-hidden="true" />
          </p>
        </div>
      </div>
    </ModalPortal>
  );
}
