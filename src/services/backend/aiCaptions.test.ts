// @vitest-environment jsdom
// The app's side of AI captions: one request to the AI Worker, and an empty list on any trouble.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

let mod: typeof import('./aiCaptions');

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('VITE_AI_URL', 'https://api.example.com/');
  vi.doMock('./auth', () => ({ accountSession: async () => null }));
  vi.doMock('./turnstile', () => ({ captchaOn: () => false, turnstileToken: async () => '' }));
  mod = await import('./aiCaptions');
});

afterEach(() => {
  vi.doUnmock('./auth');
  vi.doUnmock('./turnstile');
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

  describe('with the bot check on', () => {
    let tokens: ReturnType<typeof vi.fn>;
    const load = async (session: unknown = null, token = true) => {
      vi.resetModules();
      let n = 0;
      tokens = vi.fn(async () => (token ? `token-${++n}` : ''));
      vi.doMock('./auth', () => ({ accountSession: async () => session }));
      vi.doMock('./turnstile', () => ({ captchaOn: () => true, turnstileToken: tokens }));
      return import('./aiCaptions');
    };
    const sent = (fetchMock: ReturnType<typeof vi.fn>, i: number) =>
      JSON.parse(String((fetchMock.mock.calls[i] as unknown as [string, RequestInit])[1].body)) as Record<string, unknown>;
    const ok = (body: Record<string, unknown>) => new Response(JSON.stringify(body), { status: 200 });
    const checkNeeded = () => new Response(JSON.stringify({ check: true }), { status: 403 });

    it("doesn't check until the Worker asks to", async () => {
      const ai = await load();
      const fetchMock = vi.fn(async () => ok({ captions: ['a'] }));
      vi.stubGlobal('fetch', fetchMock);
      expect(await ai.fetchAiCaptions({})).toEqual(['a']);
      expect(tokens).not.toHaveBeenCalled();
      expect(sent(fetchMock, 0)).not.toHaveProperty('turnstile');
    });

    it('checks when asked, asks again with the token, then sends the pass it gets back', async () => {
      const ai = await load();
      const answers = [checkNeeded(), ok({ captions: ['a'], pass: 'pass-1' }), ok({ captions: ['b'] })];
      const fetchMock = vi.fn(async () => answers.shift()!);
      vi.stubGlobal('fetch', fetchMock);
      expect(await ai.fetchAiCaptions({ prompt: 'x' })).toEqual(['a']);
      expect(tokens).toHaveBeenCalledWith('ai-captions');
      expect(sent(fetchMock, 1)).toMatchObject({ prompt: 'x', turnstile: 'token-1' });
      expect(await ai.fetchAiCaptions({})).toEqual(['b']);
      expect(sent(fetchMock, 2)).toMatchObject({ pass: 'pass-1' });
      expect(sent(fetchMock, 2)).not.toHaveProperty('turnstile');
      expect(tokens).toHaveBeenCalledTimes(1);
    });

    it('checks again when the Worker refuses the pass, and asks only once more', async () => {
      const ai = await load();
      const answers = [checkNeeded(), ok({ captions: ['a'], pass: 'pass-1' }), checkNeeded(), checkNeeded()];
      const fetchMock = vi.fn(async () => answers.shift()!);
      vi.stubGlobal('fetch', fetchMock);
      await ai.fetchAiCaptions({});
      expect(await ai.fetchAiCaptions({})).toEqual([]);
      expect(sent(fetchMock, 2)).toMatchObject({ pass: 'pass-1' });
      expect(sent(fetchMock, 3)).toMatchObject({ turnstile: 'token-2' });
      expect(fetchMock).toHaveBeenCalledTimes(4);
    });

    it("gives up, for the built-in captions, when there's no token", async () => {
      const ai = await load(null, false);
      const fetchMock = vi.fn(async () => checkNeeded());
      vi.stubGlobal('fetch', fetchMock);
      expect(await ai.fetchAiCaptions({})).toEqual([]);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("doesn't send a pass for someone signed in, and checks them only if the Worker refuses their sign-in", async () => {
      const ai = await load({ token: 'tok-123', userId: 'u1' });
      const answers = [checkNeeded(), ok({ captions: ['a'], pass: 'pass-1' }), ok({ captions: ['b'] })];
      const fetchMock = vi.fn(async () => answers.shift()!);
      vi.stubGlobal('fetch', fetchMock);
      expect(await ai.fetchAiCaptions({})).toEqual(['a']);
      expect(sent(fetchMock, 1)).toMatchObject({ turnstile: 'token-1' });
      await ai.fetchAiCaptions({});
      expect(sent(fetchMock, 2)).not.toHaveProperty('pass');
    });
  });
});
