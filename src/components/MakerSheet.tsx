// Meet the maker (makerSheet.css): the app's easter egg. Tapping the slice logo five times (the header,
// the sign-in sheet) opens it with a burst of confetti, "You found me! 👀" and the photo popping in;
// "Made with ♥" at the foot of the sign-in sheet opens it too, as "Meet the maker". In the pages' iOS
// look, frosted, from the bottom on a phone and centred on a wide screen: the maker's photo (in pixel
// deal-with-it shades) in an orange ring, with sparkles; "Hey! I'm just another software guy who loves
// memes."; a quote pill (the photo, small); "It's 100% free." and "Hope you have fun with it!"; a
// tilted "Meme responsibly" pill; ideas, wishes and complaints by email (data/maker.ts); Help keep it free, hidden for now
// (support.show). Escape, a tap outside or dragging the grabber down closes it.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { Check, Coffee, Copy, ExternalLink, Heart, Mail } from 'lucide-react';
import ModalPortal from './ModalPortal';
import { MAKER, feedbackLink, hasSupport, upiLink } from '../data/maker';
import WindowClose from './pages/WindowClose';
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

// The maker's photo (in pixel deal-with-it shades), served from public/: relative, as vite.config's base.
const PHOTO = './images/maker/maker.webp';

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
          <WindowClose onClose={onClose} />

          <div className="mk-head">
            <div className={`mk-portrait ${found ? 'is-found' : ''}`}>
              <Sparkles />
              <img className="mk-photo" src={PHOTO} alt="The maker, in deal-with-it shades" width={136} height={136} />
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

          <figure className="mk-quote">
            <img className="mk-quote-face" src={PHOTO} alt="" width={48} height={48} />
            <blockquote className="mk-quote-text">
              <Words text={maker.quote} />
            </blockquote>
          </figure>

          <p className="mk-free">
            <Words text={maker.free} />
          </p>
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
            <p className="mk-support-text">If MemeLime made you laugh, a small tip helps keep it free for everyone.</p>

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
