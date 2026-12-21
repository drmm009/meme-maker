// Bot protection for sign-in by email code: Cloudflare Turnstile. Before Supabase emails a code it
// checks a Turnstile token (Authentication > Attack Protection, with the widget's secret key), so
// nobody can script the form to send codes to other people. The widget is invisible for almost
// everyone ("Managed" mode, shown only when a visitor looks automated). Its site key is public
// (VITE_TURNSTILE_SITE_KEY); without one, sign-in sends no token, as before. Cloudflare's script
// loads only when the email step opens. The same widget checks AI captions asked by someone not
// signed in (turnstileToken, for services/backend/aiCaptions.ts).
import { useEffect, useRef, useState } from 'react';

const env = import.meta.env as Record<string, string | undefined>;
export const TURNSTILE_SITE_KEY = env.VITE_TURNSTILE_SITE_KEY || '';
export const captchaOn = (): boolean => Boolean(TURNSTILE_SITE_KEY);

interface TurnstileApi {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
}

// How long a one-off check may take: a few seconds while invisible, and a minute once Cloudflare
// shows the box to tick.
const QUIET_MS = 10000;
const TICK_MS = 60000;

declare global {
  interface Window {
    turnstile?: TurnstileApi;
    __memelimeTurnstileReady?: () => void;
  }
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__memelimeTurnstileReady';
let loading: Promise<TurnstileApi> | null = null;

export function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loading) {
    loading = new Promise<TurnstileApi>((resolve, reject) => {
      window.__memelimeTurnstileReady = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile missing')));
      const s = document.createElement('script');
      s.src = SCRIPT;
      s.async = true;
      s.onerror = () => {
        loading = null;
        reject(new Error('Turnstile failed to load'));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

export interface Captcha {
  // Where the widget goes (it shows only when Cloudflare wants the visitor to tick a box).
  ref: React.RefObject<HTMLDivElement | null>;
  // A fresh token, or '' while there isn't one yet (or no bot check is set up: see `needed`).
  token: string;
  needed: boolean;
  failed: boolean;
  // A token works once: call after using it, for the next code.
  reset: () => void;
}

// The bot check for as long as `active` (the email steps are open).
export function useTurnstile(active: boolean): Captcha {
  const ref = useRef<HTMLDivElement | null>(null);
  const widget = useRef<string | null>(null);
  const [token, setToken] = useState('');
  const [failed, setFailed] = useState(false);
  const needed = captchaOn();

  useEffect(() => {
    if (!needed || !active) return undefined;
    let gone = false;
    loadTurnstile()
      .then((api) => {
        if (gone || !ref.current || widget.current) return;
        widget.current = api.render(ref.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action: 'email-sign-in',
          appearance: 'interaction-only',
          callback: (t: string) => {
            setToken(t);
            setFailed(false);
          },
          'expired-callback': () => setToken(''),
          'error-callback': () => {
            setToken('');
            setFailed(true);
          },
        });
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
      setToken('');
    };
  }, [needed, active]);

  const reset = () => {
    setToken('');
    if (widget.current) window.turnstile?.reset(widget.current);
  };

  return { ref, token, needed, failed, reset };
}

// One token for `action`, from a widget made just for it in a box floating at the foot of the screen,
// empty unless Cloudflare wants the visitor to tick it. '' when there's no bot check set up, or it
// can't load, fails or takes too long.
export async function turnstileToken(action: string): Promise<string> {
  if (!captchaOn()) return '';
  let api: TurnstileApi;
  try {
    // Cloudflare's script may never answer (a blocker, a stalled network): don't wait forever.
    api = await new Promise<TurnstileApi>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Turnstile took too long')), QUIET_MS);
      loadTurnstile().then(resolve, reject).finally(() => clearTimeout(timer));
    });
  } catch {
    return '';
  }
  const box = document.createElement('div');
  box.className = 'turnstile-float';
  document.body.appendChild(box);
  return new Promise<string>((resolve) => {
    let id: string | null = null;
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const done = (token: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        if (id) api.remove(id);
      } catch {
        // Already gone.
      }
      box.remove();
      resolve(token);
    };
    const giveUpIn = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => done(''), ms);
    };
    giveUpIn(QUIET_MS);
    try {
      id = api.render(box, {
        sitekey: TURNSTILE_SITE_KEY,
        action,
        appearance: 'interaction-only',
        callback: (t: string) => done(t),
        'error-callback': () => done(''),
        'expired-callback': () => done(''),
        'before-interactive-callback': () => giveUpIn(TICK_MS),
      });
    } catch {
      done('');
    }
  });
}
