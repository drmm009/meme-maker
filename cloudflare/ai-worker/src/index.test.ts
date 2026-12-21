// @vitest-environment node
import { describe, it, expect, vi, afterEach } from 'vitest';
import worker, { DailyCounter } from './index';
import { networkKey, readCrash, visitorKey } from './limits';

type Env = Parameters<typeof worker.fetch>[1];

function counter() {
  const data = new Map<string, number>();
  const storage = {
    get: async (k: string) => data.get(k),
    put: async (k: string, v: number) => void data.set(k, v),
    setAlarm: vi.fn(async () => {}),
    deleteAll: async () => data.clear(),
  };
  return { data, storage, object: new DailyCounter({ storage }) };
}

function setup() {
  const counters = new Map<string, DailyCounter>();
  const run = vi.fn(async () => ({ response: '["One caption"]' }));
  const env: Env = {
    SUPABASE_URL: 'https://db.example.com',
    SUPABASE_KEY: 'sb_publishable_test',
    AI: { run },
    LIMITER: { limit: vi.fn(async () => ({ success: true })) },
    DAILY: {
      idFromName: (name) => name,
      get: (id) => {
        const name = String(id);
        if (!counters.has(name)) counters.set(name, counter().object);
        return counters.get(name)!;
      },
    },
  };
  // A plain object where a header matters: Request drops Origin in some runtimes.
  // Supabase Auth, for a signed-in ask: a token 'good-<n>' is account n's; any other isn't valid.
  const authLookups = vi.fn(async (_url: string, init: RequestInit) => {
    const m = /^Bearer good-(\d+)$/.exec(new Headers(init.headers).get('authorization') || '');
    return m
      ? new Response(JSON.stringify({ id: `00000000-0000-4000-8000-${m[1].padStart(12, '0')}` }), { status: 200 })
      : new Response('{"msg":"bad jwt"}', { status: 401 });
  });
  vi.stubGlobal('fetch', authLookups);
  const ask = (
    path: string,
    body: unknown,
    { origin = 'https://memelime.com', ip = '1.2.3.4', token }: { origin?: string | null; ip?: string; token?: string } = {}
  ) => {
    const req = new Request(`https://api.memelime.com${path}`, { method: 'POST', body: JSON.stringify(body) });
    const headers = new Headers({ 'cf-connecting-ip': ip, ...(origin && { origin }), ...(token && { authorization: `Bearer ${token}` }) });
    return worker.fetch({ url: req.url, method: req.method, headers, body: req.body } as Request, env);
  };
  return { env, run, ask, authLookups };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the AI Worker', () => {
  it('answers the app, and nobody else', async () => {
    const { ask, run } = setup();
    expect((await ask('/ai/captions', { prompt: 'mondays', count: 1 })).status).toBe(200);
    expect((await ask('/ai/captions', {}, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await ask('/ai/captions', {}, { origin: null })).status).toBe(403);
    expect((await ask('/ai/captions', { prompt: 'x'.repeat(9000) })).status).toBe(413);
    expect((await ask('/other', {})).status).toBe(404);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('gives a visitor 60 caption requests a day', async () => {
    const { ask } = setup();
    for (let i = 0; i < 60; i++) expect((await ask('/ai/captions', { count: 1 })).status).toBe(200);
    expect((await ask('/ai/captions', { count: 1 })).status).toBe(429);
    expect((await ask('/ai/captions', { count: 1 }, { ip: '5.6.7.8' })).status).toBe(200);
  });

  it('gives one wider network (IPv6 /48, IPv4 /24) 150 a day, however many visitors it holds', async () => {
    const { ask } = setup();
    for (let i = 0; i < 150; i++) expect((await ask('/ai/captions', { count: 1 }, { ip: `2001:db8:77:${i.toString(16)}::1` })).status).toBe(200);
    expect((await ask('/ai/captions', { count: 1 }, { ip: '2001:db8:77:ffff::1' })).status).toBe(429);
    expect((await ask('/ai/captions', { count: 1 }, { ip: '2001:db8:78::1' })).status).toBe(200);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 50; j++) await ask('/ai/captions', { count: 1 }, { ip: `198.51.100.${i}` });
    }
    expect((await ask('/ai/captions', { count: 1 }, { ip: '198.51.100.200' })).status).toBe(429);
    expect((await ask('/ai/captions', { count: 1 }, { ip: '198.51.101.1' })).status).toBe(200);
  });

  it('keeps part of the site\'s day for people signed in, however many addresses ask', async () => {
    const { ask, env, run } = setup();
    env.AI_SITE_PER_DAY = '10';
    // Not signed in: 6 of the 10, from anywhere.
    for (let i = 1; i <= 6; i++) expect((await ask('/ai/captions', { count: 1 }, { ip: `10.${i}.0.1` })).status).toBe(200);
    expect((await ask('/ai/captions', { count: 1 }, { ip: '10.7.0.1' })).status).toBe(503);
    // Signed in: the rest, then the site's day is over for everyone.
    for (let i = 1; i <= 4; i++) expect((await ask('/ai/captions', { count: 1 }, { ip: '10.7.0.1', token: `good-${i}` })).status).toBe(200);
    expect((await ask('/ai/captions', { count: 1 }, { token: 'good-5' })).status).toBe(503);
    expect(run).toHaveBeenCalledTimes(10);
  });

  it('counts someone signed in by account, not address, and a bad token as not signed in', async () => {
    const { ask, authLookups } = setup();
    for (let i = 0; i < 60; i++) await ask('/ai/captions', { count: 1 });
    expect((await ask('/ai/captions', { count: 1 })).status).toBe(429);
    expect((await ask('/ai/captions', { count: 1 }, { token: 'forged' })).status).toBe(429);
    // The same address, signed in: their own 60.
    for (let i = 0; i < 60; i++) expect((await ask('/ai/captions', { count: 1 }, { token: 'good-1' })).status).toBe(200);
    expect((await ask('/ai/captions', { count: 1 }, { ip: '5.6.7.8', token: 'good-1' })).status).toBe(429);
    expect((await ask('/ai/captions', { count: 1 }, { token: 'good-2' })).status).toBe(200);
    const [url, init] = authLookups.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://db.example.com/auth/v1/user');
    expect(new Headers(init.headers).get('apikey')).toBe('sb_publishable_test');
  });

  it('counts as not signed in when Supabase Auth can\'t answer', async () => {
    const { ask, env } = setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('down'); }));
    env.AI_SITE_PER_DAY = '10';
    for (let i = 1; i <= 6; i++) expect((await ask('/ai/captions', { count: 1 }, { ip: `10.${i}.0.1`, token: 'good-1' })).status).toBe(200);
    expect((await ask('/ai/captions', { count: 1 }, { ip: '10.7.0.1', token: 'good-1' })).status).toBe(503);
  });

  it('lets the app send its sign-in (CORS)', async () => {
    const { env } = setup();
    const res = await worker.fetch({ url: 'https://api.memelime.com/ai/captions', method: 'OPTIONS', headers: new Headers({ origin: 'https://memelime.com' }) } as Request, env);
    expect(res.headers.get('Access-Control-Allow-Headers')).toBe('authorization, content-type');
  });

  it('still answers when a visitor\'s counter is down, but not when the site\'s is', async () => {
    const { ask, env } = setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const get = env.DAILY.get;
    const down = { fetch: async (): Promise<Response> => { throw new Error('down'); } };
    env.DAILY.get = (id) => (String(id).endsWith(' *') ? get(id) : down);
    expect((await ask('/ai/captions', { count: 1 })).status).toBe(200);
    env.DAILY.get = (id) => (String(id).endsWith(' *') ? down : get(id));
    expect((await ask('/ai/captions', { count: 1 })).status).toBe(503);
  });

  it('logs a crash report, with no AI behind it', async () => {
    const { ask, env, run } = setup();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await ask('/crash', { message: 'Error: boom', stack: 'at a.js:1:2', where: 'screen' })).status).toBe(204);
    expect(log).toHaveBeenCalledWith('app-crash', JSON.stringify({ message: 'Error: boom', stack: 'at a.js:1:2', where: 'screen' }));
    expect(env.LIMITER.limit).toHaveBeenCalledWith({ key: 'crash:1.2.3.4' });
    expect((await ask('/crash', { nothing: 1 })).status).toBe(400);
    expect(run).not.toHaveBeenCalled();
  });
});

describe('limits', () => {
  it('counts up, and wipes itself after a day', async () => {
    const { object, storage, data } = counter();
    expect(await (await object.fetch()).text()).toBe('1');
    expect(await (await object.fetch()).text()).toBe('2');
    expect(storage.setAlarm).toHaveBeenCalledTimes(1);
    await object.alarm();
    expect(data.size).toBe(0);
  });

  it('takes an IPv6 home as one visitor', () => {
    expect(visitorKey('1.2.3.4')).toBe('1.2.3.4');
    expect(visitorKey('2001:db8:1:2:aaaa:bbbb:cccc:dddd')).toBe('2001:db8:1:2');
    expect(visitorKey('2001:db8::1')).toBe('2001:db8:0:0');
    expect(visitorKey(null)).toBe('unknown');
    expect(visitorKey('::ffff:1.2.3.4')).toBe('1.2.3.4');
    expect(visitorKey('2001:DB8:1:2::1')).toBe('2001:db8:1:2');
  });

  it('finds the wider network: an IPv4 /24 or an IPv6 /48', () => {
    expect(networkKey('203.0.113.77')).toBe('203.0.113.0/24');
    expect(networkKey('::ffff:203.0.113.77')).toBe('203.0.113.0/24');
    expect(networkKey('2001:db8:aa:bb:cc::1')).toBe('2001:db8:aa::/48');
    expect(networkKey('2001:db8::1')).toBe('2001:db8:0::/48');
    expect(networkKey(null)).toBe('unknown');
  });

  it('cleans a crash report', () => {
    expect(readCrash({ message: 'a\tb https://x.y/z?token=1 data:image/png;base64,AA', stack: 5 })).toEqual({ message: 'a b https://x.y/z data:…', stack: '', where: '' });
    expect(readCrash(null)).toBeNull();
  });
});
