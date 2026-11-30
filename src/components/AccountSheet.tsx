// The sign-in sheet (accountSheet.css), opened by Sign in on My Studio's account card and the
// header's account button. In the pages' iOS look, frosted, from the bottom on a phone and centred on
// a wide screen; Escape, a tap outside or dragging the grabber down closes it.
// Signed out: the app's mark, "Sign in to MemeLime", Continue with Google and Apple greyed out with
// a Soon tag (there is no server for them yet), "or", email and password and an orange Sign in, a
// line that saves stay on this device for now, then "Made with ♥" (Meet the maker,
// MakerSheet.tsx; five quick taps on the mark open it too, with confetti) and Credits & licences.
// Signed in (a profile kept on this device only, utils/localProfile.ts; no password is stored): the
// user's initial, name and email, the same line, Sign out and Credits & licences.
import { useEffect, useRef, useState } from 'react';
import type { FormEvent, PointerEvent as ReactPointerEvent } from 'react';
import { CloudAlert, Eye, EyeOff, Heart } from 'lucide-react';
import useSecretTaps from './useSecretTaps';
import ModalPortal from './ModalPortal';
import { signInLocally, signOutLocally, useLocalProfile } from '../utils/localProfile';
import './pages/iosLook.css';
import './accountSheet.css';

const CLOSE_PX = 70;

// The app's mark, the ribbon cube from the header. Five quick taps on it open Meet the maker.
function AppMark({ onTap, tap }: { onTap?: () => void; tap: number }) {
  return (
    <svg
      className={`acc-mark ${tap ? `mk-tap-${tap}` : ''}`}
      width="56"
      height="56"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      onClick={onTap}
    >
      <defs>
        <linearGradient id="accMark1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ff5e36" />
          <stop offset="100%" stopColor="#ec4899" />
        </linearGradient>
        <linearGradient id="accMark2" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ec4899" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
        <linearGradient id="accMark3" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ff9100" />
          <stop offset="100%" stopColor="#ff5e36" />
        </linearGradient>
      </defs>
      <path d="M20 5L33 12.5V27.5L20 35L7 27.5V12.5L20 5Z" fill="url(#accMark1)" opacity="0.18" />
      <path d="M20 5L33 12.5L26.5 16.25L20 12.5L13.5 16.25L7 12.5L20 5Z" fill="url(#accMark3)" />
      <path d="M7 12.5L13.5 16.25V27.5L7 23.75V12.5Z" fill="url(#accMark1)" />
      <path d="M33 12.5L26.5 16.25V27.5L33 23.75V12.5Z" fill="url(#accMark2)" />
      <path d="M20 12.5L26.5 16.25L20 20L13.5 16.25L20 12.5Z" fill="#ff5e36" />
      <path d="M13.5 16.25L20 20V31.25L13.5 27.5V16.25Z" fill="url(#accMark1)" />
      <path d="M26.5 16.25L20 20V31.25L26.5 27.5V16.25Z" fill="url(#accMark2)" />
    </svg>
  );
}

function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}

interface AccountSheetProps {
  onClose: () => void;
  onOpenCredits?: () => void;
  // Meet the maker: `found` when opened by the cube's secret taps.
  onOpenMaker?: (found: boolean) => void;
}

const NO_MAKER = () => {};

export default function AccountSheet({ onClose, onOpenCredits, onOpenMaker }: AccountSheetProps) {
  const profile = useLocalProfile();
  const secret = useSecretTaps(onOpenMaker ? () => onOpenMaker(true) : NO_MAKER);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [dragY, setDragY] = useState(0);
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragFrom = useRef<number | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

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

  const ready = /\S+@\S+\.\S+/.test(email.trim()) && password.length > 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    signInLocally(email);
    setPassword('');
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

  const deviceLine = (
    <p className="acc-device">
      <CloudAlert size={16} aria-hidden="true" />
      For now, your saves stay on this device.
    </p>
  );

  return (
    <ModalPortal>
      <div className="ios ios-layer acc-backdrop" onClick={onClose} role="presentation">
        <div
          ref={sheetRef}
          className={`acc-sheet ${dragY ? 'is-dragging' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="acc-title"
          tabIndex={-1}
          style={dragY ? { transform: `translateY(${dragY}px)` } : undefined}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="acc-grab"
            onPointerDown={onGrab}
            onPointerMove={onGrabMove}
            onPointerUp={onGrabEnd}
            onPointerCancel={onGrabEnd}
            aria-hidden="true"
          >
            <span className="acc-grabber" />
          </div>

          {profile ? (
            <div className="acc-profile">
              <span className="acc-avatar" aria-hidden="true">
                {profile.name.slice(0, 1).toUpperCase()}
              </span>
              <h2 id="acc-title" className="acc-title">
                {profile.name}
              </h2>
              <p className="acc-email">{profile.email}</p>
              {deviceLine}
              <button type="button" className="acc-btn acc-btn--signout" onClick={signOutLocally}>
                Sign Out
              </button>
            </div>
          ) : (
            <>
              <div className="acc-head">
                <AppMark onTap={onOpenMaker ? secret.onTap : undefined} tap={secret.tap} />
                <h2 id="acc-title" className="acc-title">
                  Sign in to MemeLime
                </h2>
                <p className="acc-sub">Soon you’ll keep your memes safe on all your devices.</p>
              </div>

              <div className="acc-providers">
                <button type="button" className="acc-btn acc-btn--provider" disabled aria-describedby="acc-soon">
                  <GoogleMark />
                  Continue with Google
                  <span className="acc-soon">Soon</span>
                </button>
                <button type="button" className="acc-btn acc-btn--provider" disabled aria-describedby="acc-soon">
                  <AppleMark />
                  Continue with Apple
                  <span className="acc-soon">Soon</span>
                </button>
                <span id="acc-soon" className="acc-sr">
                  Coming soon
                </span>
              </div>

              <div className="acc-or" aria-hidden="true">
                <span>or</span>
              </div>

              <form className="acc-form" onSubmit={submit} noValidate>
                <label className="acc-field">
                  <span className="acc-sr">Email</span>
                  <input
                    className="acc-input"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label className="acc-field">
                  <span className="acc-sr">Password</span>
                  <input
                    className="acc-input acc-input--password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="acc-eye"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </label>
                <button type="submit" className="acc-btn acc-btn--primary" disabled={!ready}>
                  Sign In
                </button>
              </form>

              {deviceLine}
            </>
          )}

          <div className="acc-foot">
            {onOpenMaker && (
              <button type="button" className="acc-credits" onClick={() => onOpenMaker(false)}>
                Made with <Heart size={13} className="acc-heart" aria-label="love" />
              </button>
            )}
            {onOpenCredits && (
              <button type="button" className="acc-credits" onClick={onOpenCredits}>
                Credits &amp; licences
              </button>
            )}
            {/* Pages of their own (public/privacy, public/terms), opened beside the app; a row of their own. */}
            <div className="acc-legal">
              <a className="acc-credits" href="./privacy/" target="_blank" rel="noopener">Privacy</a>
              <a className="acc-credits" href="./terms/" target="_blank" rel="noopener">Terms</a>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
