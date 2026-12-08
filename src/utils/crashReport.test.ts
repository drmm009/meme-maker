import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

type Mod = typeof import('./crashReport');
let crash: Mod;
const fetchMock = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
const ON = { url: 'https://api.test', on: true };

beforeEach(async () => {
  vi.resetModules();
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  crash = await import('./crashReport');
});
afterEach(() => vi.unstubAllGlobals());

const body = (call = 0) => JSON.parse((fetchMock.mock.calls[call] as unknown as [string, RequestInit])[1].body as string);

describe('crash reports', () => {
  it('strips pictures, emails and queries, and keeps the code lines', () => {
    const error = new Error('bad data:image/png;base64,AAAA for me@example.com');
    error.stack = 'at draw (https://memelime.com/assets/a.js?token=secret:10:5)\nhook@https://memelime.com/assets/b.js:3:9';
    expect(crash.reportCrash(error, 'screen', ON)).toBe(true);
    expect(body().message).toBe('Error: bad data:… for [email]');
    expect(body().stack).not.toContain('secret');
    expect(body().stack).toContain('https://memelime.com/assets/a.js:10:5');
    expect(body().stack).toContain('b.js:3:9');
  });

  it('sends each crash once and at most three a visit', () => {
    for (const m of ['a', 'a', 'b', 'c', 'd']) crash.reportCrash(new Error(m), 'page', ON);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('ignores noise, and sends nothing from a development build', () => {
    expect(crash.reportCrash(new Error('ResizeObserver loop completed'), 'page', ON)).toBe(false);
    expect(crash.reportCrash(new TypeError('Failed to fetch'), 'page', ON)).toBe(false);
    expect(crash.reportCrash(new Error('real'), 'page', { ...ON, on: false })).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
