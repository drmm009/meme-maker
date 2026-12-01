// The sign-in sheet (accountSheet.css), opened by Sign in on My Studio's account card and the
// header's account button. In the pages' iOS look, frosted, from the bottom on a phone and centred on
// a wide screen; Escape, a tap outside or dragging the grabber down closes it.
// Signed out: the app's mark, "Sign in to MemeLime", Continue with Google (a real MemeLime account,
// services/backend/auth; "Soon" where there's no backend or in the Android app), Apple greyed out with
// a Soon tag, and Continue with email: an email field and Send Code, then the 6-digit code from the
// email (it signs in as soon as six digits are in; Send a new code after a minute, Use a different
// email). Sending a code waits for Cloudflare Turnstile's bot check (services/backend/turnstile),
// invisible unless a visitor looks automated. Then a line that saves stay on this device for now, then "Made with ♥" (Meet
// the maker, MakerSheet.tsx; five quick taps on the mark open it too, with confetti), Credits &
// licences, Privacy and Terms. Signed in (utils/localProfile.ts): the user's initial, name and email,
// a green line that memes, stickers and GIFs back up to the account (videos stay on the device) with
// how much of the 200 MB they use (services/backend/studioSync), Sign out and Delete account (asked twice; the account goes from the server, saves
// on the device stay). A sign-in problem shows as a red line.
import { useEffect, useRef, useState } from 'react';
import type { FormEvent, PointerEvent as ReactPointerEvent } from 'react';
import { CloudAlert, CloudCheck, Heart, Mail } from 'lucide-react';
import useSecretTaps from './useSecretTaps';
import ModalPortal from './ModalPortal';
import { useLocalProfile } from '../utils/localProfile';
import {
  deleteAccount,
  emailSignInAvailable,
  googleSignInAvailable,
  looksLikeEmail,
  sendEmailCode,
  signInWithGoogle,
  signOut,
  verifyEmailCode,
} from '../services/backend/auth';
import { useStudioSync } from '../services/backend/studioSync';
import { useTurnstile } from '../services/backend/turnstile';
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
  // A message to show as the sheet opens, such as a sign-in that came back from Google with a problem.
  notice?: string;
}

const NO_MAKER = () => {};

// 12.3 MB, 840 KB.
const size = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(bytes >= 100 * 1024 * 1024 ? 0 : 1)} MB` : `${Math.max(0, Math.round(bytes / 1024))} KB`;

type Busy = 'google' | 'signout' | 'delete' | 'send' | 'verify' | null;
// Signed out: the sign-in choices, the email field, or the code from the email.
type Step = 'choose' | 'email' | 'code';
const CODE_LENGTH = 6;
const RESEND_AFTER_S = 60;

export default function AccountSheet({ onClose, onOpenCredits, onOpenMaker, notice }: AccountSheetProps) {
  const profile = useLocalProfile();
  const sync = useStudioSync();
  const secret = useSecretTaps(onOpenMaker ? () => onOpenMaker(true) : NO_MAKER);
  const googleOn = googleSignInAvailable();
  const emailOn = emailSignInAvailable();
  const [busy, setBusy] = useState<Busy>(null);
  const [step, setStep] = useState<Step>('choose');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const captcha = useTurnstile(!profile && step !== 'choose');
  const captchaReady = !captcha.needed || Boolean(captcha.token);
  const [error, setError] = useState(notice || '');
  const [confirmDelete, setConfirmDelete] = useState(false);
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

  // A minute before another code can be asked for.
  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const sendCode = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!looksLikeEmail(email) || busy || !captchaReady) return;
    setError('');
    setBusy('send');
    try {
      await sendEmailCode(email, captcha.token || undefined);
      setCode('');
      setStep('code');
      setResendIn(RESEND_AFTER_S);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
      // A token works once; the next code needs a new one.
      if (captcha.needed) captcha.reset();
    }
  };

  const verify = async (value = code) => {
    if (value.length < CODE_LENGTH || busy) return;
    setError('');
    setBusy('verify');
    try {
      await verifyEmailCode(email, value);
      setStep('choose');
    } catch (err) {
      setError((err as Error).message);
      setCode('');
    } finally {
      setBusy(null);
    }
  };

  const typeCode = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (digits.length === CODE_LENGTH) verify(digits);
  };

  // Off to Google; the page comes back signed in (App picks it up with startAuth).
  const google = async () => {
    setError('');
    setBusy('google');
    try {
      await signInWithGoogle();
    } catch {
      setBusy(null);
      setError("Couldn't open Google sign-in. Check your connection and try again.");
    }
  };

  const leave = async () => {
    setError('');
    setBusy('signout');
    try {
      await signOut();
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setError('');
    setBusy('delete');
    try {
      await deleteAccount();
      setConfirmDelete(false);
    } catch (err) {
      setError((err as Error)?.message || "Your account couldn't be deleted just now. Please try again.");
    } finally {
      setBusy(null);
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

  const deviceLine = (
    <p className="acc-device">
      <CloudAlert size={16} aria-hidden="true" />
      For now, your saves stay on this device.
    </p>
  );

  const errorLine = error ? (
    <p className="acc-error" role="alert">
      {error}
    </p>
  ) : null;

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
              {profile.account ? (
                <div className="acc-cloud">
                  <p className="acc-device acc-device--ok">
                    <CloudCheck size={16} aria-hidden="true" />
                    Memes, stickers and GIFs back up to your account.
                  </p>
                  <p className="acc-cloud-note">
                    {sync.used !== null && sync.limit
                      ? `${size(sync.used)} of ${size(sync.limit)} used. `
                      : ''}
                    {sync.phase === 'full' ? 'Backup is full: delete some saves to back up new ones. ' : ''}
                    {sync.tooBig ? `${sync.tooBig === 1 ? '1 save is' : `${sync.tooBig} saves are`} too big to back up. ` : ''}
                    Videos stay on this device.
                  </p>
                </div>
              ) : (
                deviceLine
              )}
              {confirmDelete ? (
                <div className="acc-confirm" role="group" aria-labelledby="acc-confirm-title">
                  <p id="acc-confirm-title" className="acc-confirm-title">
                    Delete your MemeLime account?
                  </p>
                  <p className="acc-confirm-text">
                    Your account goes from our servers for good. Memes saved on this device stay here.
                  </p>
                  <button type="button" className="acc-btn acc-btn--danger" onClick={remove} disabled={busy !== null}>
                    {busy === 'delete' ? 'Deleting…' : 'Delete Account'}
                  </button>
                  <button
                    type="button"
                    className="acc-btn acc-btn--quiet"
                    onClick={() => setConfirmDelete(false)}
                    disabled={busy !== null}
                  >
                    Keep Account
                  </button>
                </div>
              ) : (
                <>
                  <button type="button" className="acc-btn acc-btn--signout" onClick={leave} disabled={busy !== null}>
                    {busy === 'signout' ? 'Signing out…' : 'Sign Out'}
                  </button>
                  {profile.account && (
                    <button type="button" className="acc-delete" onClick={() => setConfirmDelete(true)}>
                      Delete account
                    </button>
                  )}
                </>
              )}
              {errorLine}
            </div>
          ) : (
            <>
              <div className="acc-head">
                <AppMark onTap={onOpenMaker ? secret.onTap : undefined} tap={secret.tap} />
                <h2 id="acc-title" className="acc-title">
                  {step === 'code' ? 'Check your email' : 'Sign in to MemeLime'}
                </h2>
                <p className="acc-sub">
                  {step === 'choose' && 'Back up your memes, stickers and GIFs and get them on all your devices.'}
                  {step === 'email' && 'We’ll email you a 6-digit code. No password needed.'}
                  {step === 'code' && (
                    <>
                      Enter the 6-digit code we sent to <strong className="acc-to">{email.trim()}</strong>.
                    </>
                  )}
                </p>
              </div>

              {step === 'email' && (
                <form className="acc-form" onSubmit={sendCode} noValidate>
                  <label className="acc-sr" htmlFor="acc-email-input">
                    Email
                  </label>
                  <input
                    id="acc-email-input"
                    className="acc-input"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoFocus
                  />
                  <button type="submit" className="acc-btn acc-btn--primary" disabled={!looksLikeEmail(email) || busy !== null || !captchaReady}>
                    {busy === 'send' ? 'Sending…' : 'Send Code'}
                  </button>
                  <button type="button" className="acc-link" onClick={() => { setStep('choose'); setError(''); }}>
                    Other ways to sign in
                  </button>
                </form>
              )}

              {step === 'code' && (
                <form className="acc-form" onSubmit={(e) => { e.preventDefault(); verify(); }} noValidate>
                  <label className="acc-sr" htmlFor="acc-code-input">
                    6-digit code
                  </label>
                  <input
                    id="acc-code-input"
                    className="acc-input acc-input--code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]*"
                    placeholder="••••••"
                    maxLength={CODE_LENGTH}
                    value={code}
                    onChange={(e) => typeCode(e.target.value)}
                    disabled={busy === 'verify'}
                    autoFocus
                  />
                  <button type="submit" className="acc-btn acc-btn--primary" disabled={code.length < CODE_LENGTH || busy !== null}>
                    {busy === 'verify' ? 'Signing in…' : 'Sign In'}
                  </button>
                  <div className="acc-links">
                    <button type="button" className="acc-link" onClick={() => sendCode()} disabled={resendIn > 0 || busy !== null || !captchaReady}>
                      {resendIn > 0 ? `Send a new code in ${resendIn}s` : 'Send a new code'}
                    </button>
                    <button type="button" className="acc-link" onClick={() => { setStep('email'); setCode(''); setError(''); }}>
                      Use a different email
                    </button>
                  </div>
                </form>
              )}

              {step !== 'choose' && captcha.needed && (
                <>
                  <div ref={captcha.ref} className="acc-captcha" />
                  {captcha.failed && !error && (
                    <p className="acc-error" role="alert">
                      Couldn't check that you're not a robot. Check your connection, then close this and try again.
                    </p>
                  )}
                </>
              )}

              {step === 'choose' && (
              <div className="acc-providers">
                <button
                  type="button"
                  className="acc-btn acc-btn--provider"
                  disabled={!googleOn || busy === 'google'}
                  aria-describedby={googleOn ? undefined : 'acc-soon'}
                  onClick={google}
                >
                  <GoogleMark />
                  {busy === 'google' ? 'Opening Google…' : 'Continue with Google'}
                  {!googleOn && <span className="acc-soon">Soon</span>}
                </button>
                <button type="button" className="acc-btn acc-btn--provider" disabled aria-describedby="acc-soon">
                  <AppleMark />
                  Continue with Apple
                  <span className="acc-soon">Soon</span>
                </button>
                <button
                  type="button"
                  className="acc-btn acc-btn--provider"
                  disabled={!emailOn}
                  aria-describedby={emailOn ? undefined : 'acc-soon'}
                  onClick={() => { setStep('email'); setError(''); }}
                >
                  <Mail size={19} aria-hidden="true" />
                  Continue with email
                  {!emailOn && <span className="acc-soon">Soon</span>}
                </button>
                <span id="acc-soon" className="acc-sr">
                  Coming soon
                </span>
              </div>
              )}

              {errorLine}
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
              <a className="acc-credits" href="./report/" target="_blank" rel="noopener">Report a template</a>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
