// @vitest-environment jsdom
// The parts of MemeLime accounts that run without the network: names, when Google sign-in is offered,
// and start-up with nothing to pick up (the sign-in library is never loaded then).
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';

const config = vi.hoisted(() => ({ configured: true }));
vi.mock('./config', () => ({
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_KEY: 'sb_publishable_test',
  backendConfigured: () => config.configured,
}));

// The sign-in library, stood in for: it swaps a code for a session.
const lib = vi.hoisted(() => ({
  exchanged: [] as string[],
  sent: [] as string[],
  tokens: [] as (string | null)[],
  session: null as null | { access_token: string; user: { id: string; email: string; user_metadata: Record<string, unknown> } },
}));
vi.mock('@supabase/auth-js', () => ({
  AuthClient: class {
    onAuthStateChange() {
      return { data: { subscription: { unsubscribe() {} } } };
    }
    async exchangeCodeForSession(code: string) {
      lib.exchanged.push(code);
      if (code !== 'good-code') return { data: {}, error: { message: 'invalid flow state' } };
      lib.session = { access_token: 't', user: { id: 'u1', email: 'sam@example.com', user_metadata: { full_name: 'Sam Lee' } } };
      return { data: { session: lib.session }, error: null };
    }
    async getSession() {
      return { data: { session: lib.session }, error: null };
    }
    async signInWithOtp({ email, options }: { email: string; options?: { captchaToken?: string } }) {
      lib.sent.push(email);
      lib.tokens.push(options?.captchaToken ?? null);
      return { data: {}, error: email.startsWith('busy') ? { status: 429, code: 'over_email_send_rate_limit', message: 'rate limit' } : null };
    }
    async verifyOtp({ email, token }: { email: string; token: string }) {
      if (token !== '123456') return { data: { session: null }, error: { code: 'otp_expired', message: 'Token has expired or is invalid' } };
      lib.session = { access_token: 't', user: { id: 'u2', email, user_metadata: {} } };
      return { data: { session: lib.session }, error: null };
    }
  },
}));

let auth: typeof import('./auth');
let profiles: typeof import('../../utils/localProfile');

beforeEach(async () => {
  vi.resetModules();
  config.configured = true;
  lib.exchanged = [];
  lib.sent = [];
  lib.tokens = [];
  lib.session = null;
  window.history.replaceState(null, '', '/');
  auth = await import('./auth');
  profiles = await import('../../utils/localProfile');
});

afterEach(() => {
  localStorage.clear();
  delete (window as Window & { Capacitor?: unknown }).Capacitor;
});

describe('nameFrom', () => {
  it("uses Google's name, else the start of the email", () => {
    expect(auth.nameFrom({ email: 'sam@example.com', user_metadata: { full_name: ' Sam Lee ' } })).toBe('Sam Lee');
    expect(auth.nameFrom({ email: 'sam@example.com', user_metadata: { name: 'Sammy' } })).toBe('Sammy');
    expect(auth.nameFrom({ email: 'sam@example.com', user_metadata: { full_name: '' } })).toBe('sam');
    expect(auth.nameFrom({})).toBe('MemeLime user');
  });
});

describe('sign-in by email code', () => {
  it('sends a code, then signs in with it, showing the account', async () => {
    await auth.sendEmailCode('  ana@example.com ');
    await auth.sendEmailCode('ana@example.com', 'turnstile-token');
    expect(lib.sent).toEqual(['ana@example.com', 'ana@example.com']);
    expect(lib.tokens).toEqual([null, 'turnstile-token']);
    await expect(auth.verifyEmailCode('ana@example.com', '000000')).rejects.toThrow(/isn't right or has expired/);
    await auth.verifyEmailCode('ana@example.com', '123 456');
    expect(profiles.readProfile()).toEqual({ email: 'ana@example.com', name: 'ana', account: true });
  });

  it('turns the library\'s problems into words a person can act on', async () => {
    await expect(auth.sendEmailCode('busy@example.com')).rejects.toThrow(/wait a minute/);
    expect(auth.emailAuthMessage({ code: 'email_address_invalid' })).toMatch(/doesn't look right/);
    expect(auth.emailAuthMessage({ code: 'captcha_failed', message: 'captcha protection: request disallowed' })).toMatch(/not a robot/);
    expect(auth.emailAuthMessage({ code: 'email_provider_disabled' })).toMatch(/use Google/);
    expect(auth.emailAuthMessage(null)).toMatch(/connection/);
  });

  it('checks an email looks like one, and works wherever there is a backend', () => {
    expect(auth.looksLikeEmail(' sam@example.com ')).toBe(true);
    expect(auth.looksLikeEmail('sam@example')).toBe(false);
    expect(auth.looksLikeEmail('sam example.com')).toBe(false);
    (window as Window & { Capacitor?: unknown }).Capacitor = { isNativePlatform: () => true };
    expect(auth.emailSignInAvailable()).toBe(true);
    config.configured = false;
    expect(auth.emailSignInAvailable()).toBe(false);
  });
});

describe('googleSignInAvailable', () => {
  it('needs a backend, and is off in the Android app', () => {
    expect(auth.googleSignInAvailable()).toBe(true);
    (window as Window & { Capacitor?: unknown }).Capacitor = { isNativePlatform: () => true };
    expect(auth.googleSignInAvailable()).toBe(false);
    delete (window as Window & { Capacitor?: unknown }).Capacitor;
    config.configured = false;
    expect(auth.googleSignInAvailable()).toBe(false);
  });
});

describe('startAuth', () => {
  it('with no session and no sign-in coming back, clears a profile from the old device-only sign-in', async () => {
    localStorage.setItem('meme_studio_profile', JSON.stringify({ email: 'old@example.com', name: 'old' }));
    expect(await auth.startAuth()).toEqual({ justSignedIn: false });
    expect(profiles.readProfile()).toBeNull();
  });

  it('clears an account profile whose session has gone', async () => {
    profiles.setAccountProfile({ email: 'sam@example.com', name: 'Sam' });
    expect(await auth.startAuth()).toEqual({ justSignedIn: false });
    expect(profiles.readProfile()).toBeNull();
  });

  it('finishes a sign-in back from Google once, even if the address changes first, and tidies it', async () => {
    window.history.replaceState(null, '', '/?code=good-code#/stickers');
    const first = auth.startAuth();
    // The app records its first history entry before the library has loaded.
    window.history.replaceState({ view: 'templates' }, '', '/');
    const again = auth.startAuth();
    expect(await first).toEqual({ justSignedIn: true, error: undefined });
    expect(await again).toEqual({ justSignedIn: true, error: undefined });
    expect(lib.exchanged).toEqual(['good-code']);
    expect(profiles.readProfile()).toEqual({ email: 'sam@example.com', name: 'Sam Lee', account: true });
  });

  it('says why a sign-in failed, and removes the code from the address', async () => {
    window.history.replaceState(null, '', '/?code=used-code&keep=1#/stickers');
    expect(await auth.startAuth()).toEqual({ justSignedIn: false, error: 'invalid flow state' });
    expect(window.location.search).toBe('?keep=1');
    expect(window.location.hash).toBe('#/stickers');
  });

  it('shows the problem Google sent back, without trying a code', async () => {
    window.history.replaceState(null, '', '/?error=access_denied&error_description=Access+denied');
    expect(await auth.startAuth()).toEqual({ justSignedIn: false, error: 'Access denied' });
    expect(lib.exchanged).toEqual([]);
    expect(window.location.search).toBe('');
  });

  it('does nothing without a backend', async () => {
    config.configured = false;
    localStorage.setItem('meme_studio_profile', JSON.stringify({ email: 'old@example.com', name: 'old' }));
    expect(await auth.startAuth()).toEqual({ justSignedIn: false });
    expect(profiles.readProfile()?.email).toBe('old@example.com');
  });
});
