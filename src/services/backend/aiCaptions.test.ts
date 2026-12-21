// @vitest-environment jsdom
// The app's side of AI captions: one request to the AI Worker, and an empty list on any trouble.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

let mod: typeof import('./aiCaptions');

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('VITE_AI_URL', 'https://api.example.com/');
  vi.doMock('./auth', () => ({ accountSession: async () => null }));
  mod = await import('./aiCaptions');
});

afterEach(() => {
  vi.doUnmock('./auth');
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('fetchAiCaptions', () => {
  it('posts the ask to /ai/captions and returns the captions', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ captions: ['a', '', 'b', 3] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await mod.fetchAiCaptions({ prompt: 'Exams', templateName: 'Drake', category: 'students', count: 2 })).toEqual(['a', 'b']);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.example.com/ai/captions');
    expect(JSON.parse(String(init.body))).toEqual({ prompt: 'Exams', templateName: 'Drake', category: 'students', count: 2 });
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
  });

  it('sends the access token when someone is signed in, so the Worker counts their account', async () => {
    vi.resetModules();
    vi.doMock('./auth', () => ({ accountSession: async () => ({ token: 'tok-123', userId: 'u1' }) }));
    const signedIn = await import('./aiCaptions');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ captions: ['a'] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await signedIn.fetchAiCaptions({})).toEqual(['a']);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', Authorization: 'Bearer tok-123' });
  });

  it('still asks, without a token, when the session can\'t be read', async () => {
    vi.resetModules();
    vi.doMock('./auth', () => ({ accountSession: async () => { throw new Error('storage blocked'); } }));
    const broken = await import('./aiCaptions');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ captions: ['a'] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await broken.fetchAiCaptions({})).toEqual(['a']);
    expect((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].headers).toEqual({ 'Content-Type': 'application/json' });
  });

  it('gives an empty list when the Worker is busy, out of allowance or unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 429 })));
    expect(await mod.fetchAiCaptions({})).toEqual([]);
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
    expect(await mod.fetchAiCaptions({})).toEqual([]);
  });

  it('does nothing without an address', async () => {
    vi.stubEnv('VITE_AI_URL', '');
    vi.resetModules();
    const fresh = await import('./aiCaptions');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await fresh.fetchAiCaptions({})).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
