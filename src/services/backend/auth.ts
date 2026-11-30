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
        detectSessionInUrl: true,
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

const returningFromSignIn = (): boolean => {
  const q = new URLSearchParams(window.location.search);
  return q.has('code') || q.has('error_description');
};

// At start-up: pick up a sign-in that just came back from Google, or a session kept on this device.
// With neither, a profile shown on this device has nothing behind it (one left by the old device-only
// sign-in, or a session that was cleared), so it goes. Resolves to whether someone just signed in.
export async function startAuth(): Promise<{ justSignedIn: boolean; error?: string }> {
  if (!backendConfigured()) return { justSignedIn: false };
  const returning = returningFromSignIn();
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
  const error = returning ? new URLSearchParams(window.location.search).get('error_description') || undefined : undefined;
  try {
    const auth = await getClient();
    const { data } = await auth.getSession();
    showSession(data.session);
    return { justSignedIn: returning && Boolean(data.session), error };
  } catch (err) {
    if (import.meta.env?.DEV) console.warn('[auth]', err);
    return { justSignedIn: false, error: error || 'Sign-in failed. Please try again.' };
  } finally {
    if (returning) {
      // Tidy the address: drop the one-time code Google's round trip left in it.
      const url = new URL(window.location.href);
      for (const k of ['code', 'error', 'error_code', 'error_description', 'state']) url.searchParams.delete(k);
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }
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
