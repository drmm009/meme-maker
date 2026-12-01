// MemeLime accounts (optional): sign in with Google through Supabase Auth, sign out, delete the
// account. Supabase's sign-in library (@supabase/auth-js) loads only when it's needed: when someone
// taps Continue with Google, comes back from Google, or already has a session on this device. Nobody
// who never signs in downloads it.
//
// The signed-in person shows through utils/localProfile (the account card and the sign-in sheet read
// it): on sign-in their name and email are written there, marked as an account; on sign-out they're
// cleared. Without a backend configured nothing here runs and the app works as before.
import type { GoTrueClient, Session } from '@supabase/auth-js';
import { SUPABASE_KEY, SUPABASE_URL, backendConfigured } from './config';
import { readProfile, setAccountProfile, signOutLocally } from '../../utils/localProfile';

const STORAGE_KEY = 'memelime-auth';

let client: Promise<GoTrueClient> | null = null;

function getClient(): Promise<GoTrueClient> {
  if (!client) {
    client = import('@supabase/auth-js').then(({ AuthClient: Client }) => {
      const auth = new Client({
        url: `${SUPABASE_URL}/auth/v1`,
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
        storageKey: STORAGE_KEY,
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        // startAuth finishes a sign-in coming back from Google itself, with the code it read from the
        // address as the page started (the app may tidy the address before this library loads).
        detectSessionInUrl: false,
        // The library's own log, for finding sign-in trouble: localStorage memelime_auth_debug = 1.
        debug: (() => {
          try {
            return localStorage.getItem('memelime_auth_debug') === '1';
          } catch {
            return false;
          }
        })(),
      });
      auth.onAuthStateChange((_event, session) => showSession(session));
      return auth;
    });
  }
  return client;
}

// The person's name: Google's full name, else the part of their email before the @.
export function nameFrom(user: { email?: string; user_metadata?: Record<string, unknown> }): string {
  const meta = user.user_metadata || {};
  const full = [meta.full_name, meta.name].find((v): v is string => typeof v === 'string' && v.trim().length > 0);
  if (full) return full.trim();
  const email = user.email || '';
  return email.split('@')[0] || 'MemeLime user';
}

function showSession(session: Session | null) {
  if (session?.user) {
    setAccountProfile({ email: session.user.email || '', name: nameFrom(session.user) });
  } else if (readProfile()?.account) {
    signOutLocally();
  }
}

// Whether this device runs the Android (Capacitor) app, where Google's sign-in page won't open inside
// the app's web view; Google sign-in there needs the native setup, so it shows as coming soon.
const inNativeApp = (): boolean => Boolean((window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());

export const googleSignInAvailable = (): boolean => backendConfigured() && !inNativeApp();

type StartResult = { justSignedIn: boolean; error?: string };
let starting: Promise<StartResult> | null = null;

// At start-up: pick up a sign-in that just came back from Google, or a session kept on this device.
// With neither, a profile shown on this device has nothing behind it (one left by the old device-only
// sign-in, or a session that was cleared), so it goes. Resolves to whether someone just signed in.
// Runs once a page load (a returning code can be used only once), however often it's called.
export function startAuth(): Promise<StartResult> {
  if (!starting) starting = startAuthOnce();
  return starting;
}

async function startAuthOnce(): Promise<StartResult> {
  if (!backendConfigured()) return { justSignedIn: false };
  // Read straight away, before anything changes the address.
  const q = new URLSearchParams(window.location.search);
  const code = q.get('code');
  const urlError = q.get('error_description') || undefined;
  const returning = Boolean(code || urlError);
  let stored = false;
  try {
    stored = Boolean(localStorage.getItem(STORAGE_KEY));
  } catch {
    stored = false;
  }
  if (!returning && !stored) {
    if (readProfile()) signOutLocally();
    return { justSignedIn: false };
  }
  let error = urlError;
  try {
    const auth = await getClient();
    if (code && !urlError) {
      // Swap Google's one-time code for a session (PKCE: with the verifier kept when the sign-in began).
      const { error: exchangeError } = await auth.exchangeCodeForSession(code);
      if (exchangeError) error = exchangeError.message || 'Sign-in failed. Please try again.';
    }
    const { data } = await auth.getSession();
    showSession(data.session);
    if (returning && !data.session && !error) error = 'Sign-in failed. Please try again.';
    return { justSignedIn: returning && Boolean(data.session), error };
  } catch (err) {
    if (import.meta.env?.DEV) console.warn('[auth]', err);
    return { justSignedIn: false, error: error || 'Sign-in failed. Please try again.' };
  } finally {
    if (returning) {
      // Tidy the address: drop the one-time code Google's round trip left in it.
      const url = new URL(window.location.href);
      for (const k of ['code', 'error', 'error_code', 'error_description', 'state', 'sb_flow_id']) url.searchParams.delete(k);
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }
}

// The signed-in person's id and current access token (refreshed by the library when it's old), for
// calls made as them (cloud backup, services/backend/studioSync); null when nobody is signed in.
export async function accountSession(): Promise<{ token: string; userId: string } | null> {
  if (!backendConfigured() || !readProfile()?.account) return null;
  const { data } = await (await getClient()).getSession();
  const session = data.session;
  return session ? { token: session.access_token, userId: session.user.id } : null;
}

// ---- Sign in with a code by email (works in the Android app too: nothing leaves the page) ----

export const emailSignInAvailable = (): boolean => backendConfigured();

export const looksLikeEmail = (email: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());

// A sign-in problem in words a person can act on (the library's codes: rate limits, wrong or old codes).
export function emailAuthMessage(err: { code?: string; status?: number; message?: string } | null | undefined): string {
  const code = err?.code || '';
  const message = (err?.message || '').toLowerCase();
  if (err?.status === 429 || code.includes('rate_limit') || message.includes('rate limit') || message.includes('security purposes')) {
    return 'Too many codes asked for. Please wait a minute, then try again.';
  }
  if (code === 'captcha_failed' || message.includes('captcha')) {
    return "Couldn't check that you're not a robot. Please try again.";
  }
  if (code === 'otp_expired' || message.includes('expired') || message.includes('invalid')) {
    return "That code isn't right or has expired. Check it, or send a new one.";
  }
  if (code === 'email_address_invalid' || message.includes('email address')) return "That email address doesn't look right.";
  if (code === 'signup_disabled' || code === 'email_provider_disabled') return 'Email sign-in is switched off just now. Please use Google.';
  return "Couldn't sign in just now. Check your connection and try again.";
}

// Emails a 6-digit code to `email` (making their account the first time), with the bot check's
// token when there is one (services/backend/turnstile). Throws with a message to show.
export async function sendEmailCode(email: string, captchaToken?: string): Promise<void> {
  const auth = await getClient();
  const { error } = await auth.signInWithOtp({
    email: email.trim(),
    options: { shouldCreateUser: true, ...(captchaToken ? { captchaToken } : {}) },
  });
  if (error) throw new Error(emailAuthMessage(error));
}

// Signs in with the code from the email. The sheet shows the account once the session arrives.
export async function verifyEmailCode(email: string, code: string): Promise<void> {
  const auth = await getClient();
  const { data, error } = await auth.verifyOtp({ email: email.trim(), token: code.replace(/\D/g, ''), type: 'email' });
  if (error || !data.session) throw new Error(emailAuthMessage(error));
  showSession(data.session);
}

// Off to Google; it comes back to this page, where startAuth finishes the sign-in.
export async function signInWithGoogle(): Promise<void> {
  const auth = await getClient();
  const back = `${window.location.origin}${window.location.pathname}`;
  const { error } = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back } });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  try {
    if (backendConfigured()) await (await getClient()).signOut();
  } finally {
    signOutLocally();
  }
}

// Deletes the account on the server (supabase/functions/delete-account: the account, its profile and
// favourites), then signs out here. Memes saved on this device stay.
export async function deleteAccount(): Promise<void> {
  const auth = await getClient();
  const { data } = await auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Please sign in again first.');
  const res = await fetch(`${SUPABASE_URL}/functions/v1/delete-account`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Your account couldn't be deleted just now. Please try again.");
  await signOut();
}
