// @vitest-environment jsdom
// The app's side of AI captions: one request to the AI Worker, and an empty list on any trouble.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

let mod: typeof import('./aiCaptions');

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('VITE_AI_URL', 'https://api.example.com/');
  mod = await import('./aiCaptions');
});

afterEach(() => {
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
