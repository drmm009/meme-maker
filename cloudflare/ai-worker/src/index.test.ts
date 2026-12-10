// @vitest-environment node
import { describe, it, expect, vi, afterEach } from 'vitest';
import worker, { DailyCounter } from './index';
import { readCrash, visitorKey } from './limits';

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
  const ask = (path: string, body: unknown, { origin = 'https://memelime.com', ip = '1.2.3.4' }: { origin?: string | null; ip?: string } = {}) => {
    const req = new Request(`https://api.memelime.com${path}`, { method: 'POST', body: JSON.stringify(body) });
    const headers = new Headers({ 'cf-connecting-ip': ip, ...(origin && { origin }) });
    return worker.fetch({ url: req.url, method: req.method, headers, body: req.body } as Request, env);
  };
  return { env, run, ask };
}

afterEach(() => vi.restoreAllMocks());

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

  it('caps the whole site\'s day, however many visitors ask', async () => {
    const { ask, env, run } = setup();
    env.AI_SITE_PER_DAY = '3';
    for (let i = 1; i <= 3; i++) expect((await ask('/ai/captions', { count: 1 }, { ip: `10.0.0.${i}` })).status).toBe(200);
    expect((await ask('/ai/captions', { count: 1 }, { ip: '10.0.0.4' })).status).toBe(503);
    expect(run).toHaveBeenCalledTimes(3);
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
  });

  it('cleans a crash report', () => {
    expect(readCrash({ message: 'a\tb https://x.y/z?token=1 data:image/png;base64,AA', stack: 5 })).toEqual({ message: 'a b https://x.y/z data:…', stack: '', where: '' });
    expect(readCrash(null)).toBeNull();
  });
});
