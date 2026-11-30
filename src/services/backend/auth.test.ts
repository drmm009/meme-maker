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

let auth: typeof import('./auth');
let profiles: typeof import('../../utils/localProfile');

beforeEach(async () => {
  vi.resetModules();
  config.configured = true;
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

  it('does nothing without a backend', async () => {
    config.configured = false;
    localStorage.setItem('meme_studio_profile', JSON.stringify({ email: 'old@example.com', name: 'old' }));
    expect(await auth.startAuth()).toEqual({ justSignedIn: false });
    expect(profiles.readProfile()?.email).toBe('old@example.com');
  });
});
