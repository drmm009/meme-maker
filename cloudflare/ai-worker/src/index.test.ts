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
  // Cloudflare's siteverify, for the bot check: 'human' passes, 'robot' doesn't, 'sign-in' is a token
  // for another action, 'elsewhere' one from another site, and 'down' gets no answer.
  const verdicts = { human: {}, robot: { success: false }, 'sign-in': { action: 'email-sign-in' }, elsewhere: { hostname: 'evil.example' } };
  const siteverify = vi.fn(async (init: RequestInit) => {
    const token = String((init.body as FormData).get('response'));
    if (token === 'down') throw new Error('network');
    const v = verdicts[token as keyof typeof verdicts] ?? { success: false };
    return new Response(JSON.stringify({ success: true, action: 'ai-captions', hostname: 'memelime.com', ...v }), { status: 200 });
  });
  const authLookups = vi.fn(async (url: string, init: RequestInit) => {
    if (url.includes('/turnstile/')) return siteverify(init);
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
  return { env, run, ask, authLookups, siteverify };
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

describe('the bot check, once TURNSTILE_SECRET is set', () => {
  const checked = () => {
    const t = setup();
    t.env.TURNSTILE_SECRET = 'turnstile-secret';
    return t;
  };

  it('asks someone not signed in for a Turnstile token, and answers with a pass for next time', async () => {
    const { ask, run } = checked();
    const none = await ask('/ai/captions', { count: 1 });
    expect(none.status).toBe(403);
    expect(await none.json()).toMatchObject({ check: true });
    const res = await ask('/ai/captions', { count: 1, turnstile: 'human' });
    expect(res.status).toBe(200);
    const { pass } = (await res.json()) as { pass: string };
    expect(pass).toMatch(/^\d{10}\.[\w-]{43}$/);
    // The pass works again and again from the same address, with no new token.
    const again = await ask('/ai/captions', { count: 1, pass });
    expect(again.status).toBe(200);
    expect(await again.json()).not.toHaveProperty('pass');
    expect((await ask('/ai/captions', { count: 1, pass })).status).toBe(200);
    expect(run).toHaveBeenCalledTimes(3);
  });

  it("refuses a token Cloudflare turns down, one for another action or site, and a pass from another address", async () => {
    const { ask, run } = checked();
    for (const turnstile of ['robot', 'sign-in', 'elsewhere', 'x'.repeat(3000)]) {
      expect((await ask('/ai/captions', { count: 1, turnstile })).status).toBe(403);
    }
    const { pass } = (await (await ask('/ai/captions', { count: 1, turnstile: 'human' })).json()) as { pass: string };
    expect((await ask('/ai/captions', { count: 1, pass }, { ip: '9.9.9.9' })).status).toBe(403);
    // The same /64 is the same visitor.
    const { pass: v6 } = (await (await ask('/ai/captions', { count: 1, turnstile: 'human' }, { ip: '2001:db8:1:2::1' })).json()) as { pass: string };
    expect((await ask('/ai/captions', { count: 1, pass: v6 }, { ip: '2001:db8:1:2::ffff' })).status).toBe(200);
    expect((await ask('/ai/captions', { count: 1, pass: v6 }, { ip: '2001:db8:1:3::1' })).status).toBe(403);
    // A forged or tampered pass.
    expect((await ask('/ai/captions', { count: 1, pass: `${pass.slice(0, -1)}${pass.endsWith('A') ? 'B' : 'A'}` })).status).toBe(403);
    expect((await ask('/ai/captions', { count: 1, pass: '9999999999.' + 'a'.repeat(43) })).status).toBe(403);
    expect(run).toHaveBeenCalledTimes(3);
  });

  it("doesn't count a refused check against the day", async () => {
    const { ask } = checked();
    for (let i = 0; i < 70; i++) expect((await ask('/ai/captions', { count: 1 })).status).toBe(403);
    expect((await ask('/ai/captions', { count: 1, turnstile: 'human' })).status).toBe(200);
  });

  it('lets a token through when Cloudflare does not answer, without a pass', async () => {
    const { ask } = checked();
    const res = await ask('/ai/captions', { count: 1, turnstile: 'down' });
    expect(res.status).toBe(200);
    expect(await res.json()).not.toHaveProperty('pass');
    expect((await ask('/ai/captions', { count: 1 })).status).toBe(403);
  });

  it("doesn't check someone signed in, but checks a forged sign-in", async () => {
    const { ask, siteverify } = checked();
    expect((await ask('/ai/captions', { count: 1 }, { token: 'good-1' })).status).toBe(200);
    expect((await ask('/ai/captions', { count: 1 }, { token: 'forged' })).status).toBe(403);
    expect(siteverify).not.toHaveBeenCalled();
  });

  it('runs out after an hour', async () => {
    const { ask } = checked();
    const { pass } = (await (await ask('/ai/captions', { count: 1, turnstile: 'human' })).json()) as { pass: string };
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 3601 * 1000);
    expect((await ask('/ai/captions', { count: 1, pass })).status).toBe(403);
  });

  it("doesn't check crash reports", async () => {
    const { ask } = checked();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await ask('/crash', { message: 'boom', stack: '', where: 'test' })).status).toBe(204);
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
