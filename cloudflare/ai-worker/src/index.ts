// MemeLime's AI Worker (api.memelime.com). POST /ai/captions with { prompt, templateName, category,
// count, boxes? } answers { captions: string[] } (one line per text box when the app sends `boxes`): meme captions written by an open model on Cloudflare
// Workers AI, reached through the Worker's AI binding, so there is no API key to keep anywhere.
//
// Models: Llama 3.3 70B (the funniest, on-format captions in a side-by-side test), given 6 seconds;
// if it's slower or fails, Llama 3.1 8B (half a second). Limits: 20 requests a minute per visitor
// (the LIMITER binding) and Workers AI's free 10,000 neurons a day (a few hundred requests with the
// 70B), shared out by the DAILY counters:
//   - the whole site gets AI_SITE_PER_DAY, which is what bounds the cost on a paid plan;
//   - someone signed in (the app sends their access token) gets 60 a day for their account;
//   - someone not signed in gets 60 a day per visitor (an IPv4 address or IPv6 /64), 150 a day per
//     wider network (an IPv4 /24 or IPv6 /48), and all of them together at most ANON_SHARE of the
//     site's day. So however many addresses one person has, they can't use up the day for people
//     who are signed in.
// Someone not signed in also passes a bot check first (botcheck.ts: a Cloudflare Turnstile token,
// then an hour's pass for their address), once TURNSTILE_SECRET is set; without it, nobody is checked.
// Past any of them, it answers 429 or 503 (403 for the bot check) and the app falls back to its
// built-in caption library.
// Only the app's own pages may ask. What people ask isn't stored; each day's counts wipe themselves
// after a day, and an account is only looked up to count it.
//
// POST /crash with { message, stack, where } writes the app's crash report (src/utils/crashReport.ts)
// to this Worker's log: Cloudflare dashboard, Workers, memelime-ai, Logs, search "app-crash".
// PUT /admin/upload stores a picture or clip for the catalog, and DELETE /admin/template deletes a
// template and its files, for admins only (src/admin.ts).
// Deploy: npx wrangler deploy (from this folder).
import { type AdminEnv, handleDelete, handleUpload } from './admin';
import { makePass, passValid, verifyTurnstile } from './botcheck';
import { ORIGINS, answerText, buildMessages, dropSpeakers, linesFor, parseCaptions, readAsk } from './captions';
import { networkKey, readCrash, readSmallJson, visitorKey } from './limits';

// The runtime finds the counter's class here (wrangler.toml).
export { DailyCounter } from './limits';

// One visitor or one account, a day.
const PER_DAY = 60;
// One wider network (networkKey), a day, when not signed in.
const NETWORK_PER_DAY = 150;
// Everyone together, a day, unless wrangler.toml's AI_SITE_PER_DAY says otherwise.
const SITE_PER_DAY = 1000;
// How much of the site's day everyone not signed in may use together; the rest is kept for accounts.
const ANON_SHARE = 0.6;
// The counters' names: a visitor's is an IP address, so it can't be one of these.
const SITE = '*';
const ANON = 'anon *';
const MAX_BODY = 8192;

interface Env extends AdminEnv {
  AI_SITE_PER_DAY?: string;
  // The Turnstile widget's secret (npx wrangler secret put TURNSTILE_SECRET); unset, no bot check.
  TURNSTILE_SECRET?: string;
  AI: { run: (model: string, input: Record<string, unknown>) => Promise<unknown> };
  LIMITER: { limit: (opts: { key: string }) => Promise<{ success: boolean }> };
  DAILY: { idFromName: (name: string) => unknown; get: (id: unknown) => { fetch: (url: string) => Promise<Response> } };
}

// Today's caption requests by `who` (a visitor, or SITE for everyone together), this one counted.
async function countToday(env: Env, who: string): Promise<number> {
  const name = `${new Date().toISOString().slice(0, 10)} ${who}`;
  const res = await env.DAILY.get(env.DAILY.idFromName(name)).fetch('https://counter/');
  return Number(await res.text());
}

// Whether `who` has asked more than `cap` times today, this time counted. A visitor's, network's or
// account's counter that can't answer lets the request through (the minute's limit still holds); a
// shared one (the site's, or everyone not signed in) refuses, and the app uses its built-in captions.
async function pastToday(env: Env, who: string, cap: number, shared = false): Promise<boolean> {
  try {
    return (await countToday(env, who)) > cap;
  } catch (err) {
    console.error('ai-captions', shared ? 'shared counter' : 'daily counter', (err as Error)?.message || err);
    return shared;
  }
}

const siteCap = (env: Env): number => Number(env.AI_SITE_PER_DAY) || SITE_PER_DAY;

// The signed-in account a request's access token is for, asked of Supabase Auth with the project's
// public key; null when there's none, or it's not valid (then the request counts as not signed in).
async function accountOf(env: Env, req: Request): Promise<string | null> {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token || !env.SUPABASE_URL || !env.SUPABASE_KEY) return null;
  try {
    const res = await within(
      fetch(`${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1/user`, { headers: { apikey: env.SUPABASE_KEY, Authorization: `Bearer ${token}` } }),
      3000
    );
    if (!res.ok) return null;
    const id = ((await res.json()) as { id?: unknown }).id;
    return typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
  } catch (err) {
    console.error('ai-captions', 'account', (err as Error)?.message || err);
    return null;
  }
}

// The bot check for someone not signed in (botcheck.ts): null when they haven't passed it; '' when
// their pass holds (or Cloudflare didn't answer about their token, and the day's limits still hold);
// otherwise their token passed, and this is a new pass for the app to send next time.
async function botCheck(secret: string, body: unknown, ip: string | null, visitor: string): Promise<string | null> {
  const b = (body && typeof body === 'object' ? body : {}) as { pass?: unknown; turnstile?: unknown };
  if (await passValid(secret, b.pass, visitor)) return '';
  const token = typeof b.turnstile === 'string' ? b.turnstile : '';
  const verdict = await verifyTurnstile(secret, token, ip);
  if (verdict === 'pass') return makePass(secret, visitor);
  return verdict === 'unknown' && token ? '' : null;
}

// Why the day's limits refuse this request (429: theirs; 503: the shared ones), or null to answer it.
async function refusedToday(env: Env, account: string | null, ip: string | null): Promise<429 | 503 | null> {
  if (account) {
    if (await pastToday(env, `account ${account}`, PER_DAY)) return 429;
  } else {
    if (await pastToday(env, visitorKey(ip), PER_DAY)) return 429;
    if (await pastToday(env, `network ${networkKey(ip)}`, NETWORK_PER_DAY)) return 429;
    if (await pastToday(env, ANON, Math.floor(siteCap(env) * ANON_SHARE), true)) return 503;
  }
  if (await pastToday(env, SITE, siteCap(env), true)) return 503;
  return null;
}

const MODELS: { id: string; waitMs: number }[] = [
  // Within the app's 12 seconds together (src/services/backend/aiCaptions.ts).
  { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', waitMs: 7000 },
  { id: '@cf/meta/llama-3.1-8b-instruct-fp8-fast', waitMs: 4500 },
];

const cors = (origin: string | null, admin = false): Record<string, string> => ({
  'Access-Control-Allow-Origin': origin && ORIGINS.has(origin) ? origin : 'https://memelime.com',
  'Access-Control-Allow-Methods': admin ? 'PUT, DELETE, OPTIONS' : 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin',
});

const within = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([promise, new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`no answer in ${ms} ms`)), ms))]);

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('origin');
    const { pathname } = new URL(req.url);
    const admin = pathname === '/admin/upload' || pathname === '/admin/template';
    const headers = cors(origin, admin);
    const reply = (status: number, body: Record<string, unknown>) =>
      new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

    if (admin) {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
      if (!origin || !ORIGINS.has(origin)) return reply(403, { error: 'Only MemeLime can ask.' });
      return pathname === '/admin/upload' ? handleUpload(req, env, reply) : handleDelete(req, env, reply);
    }
    if (pathname !== '/ai/captions' && pathname !== '/crash') return reply(404, { error: 'Not found.' });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method !== 'POST') return reply(405, { error: 'Use POST.' });
    if (!origin || !ORIGINS.has(origin)) return reply(403, { error: 'Only MemeLime can ask.' });

    const visitor = visitorKey(req.headers.get('cf-connecting-ip'));
    const { success } = await env.LIMITER.limit({ key: pathname === '/crash' ? `crash:${visitor}` : visitor });
    if (!success) return reply(429, { error: 'Too many requests. Try again in a minute.' });

    const { big, body } = await readSmallJson(req, MAX_BODY);
    if (big) return reply(413, { error: 'Too long.' });

    if (pathname === '/crash') {
      const crash = readCrash(body);
      if (!crash) return reply(400, { error: 'Not a crash report.' });
      console.error('app-crash', JSON.stringify(crash));
      return new Response(null, { status: 204, headers });
    }

    const ip = req.headers.get('cf-connecting-ip');
    const account = await accountOf(env, req);
    let pass = '';
    if (!account && env.TURNSTILE_SECRET) {
      const checked = await botCheck(env.TURNSTILE_SECRET, body, ip, visitor);
      if (checked === null) return reply(403, { error: 'Bot check needed.', check: true });
      pass = checked;
    }

    const refused = await refusedToday(env, account, ip);
    if (refused === 429) return reply(429, { error: 'That is all for today. Try again tomorrow.' });
    if (refused === 503) return reply(503, { error: 'AI captions are resting. Try again later.' });

    const ask = readAsk(body);
    const messages = buildMessages(ask);
    for (const model of MODELS) {
      try {
        // Room for a line per text box in every caption.
        const lines = linesFor(ask);
        const out = await within(env.AI.run(model.id, { messages, max_tokens: 200 + 50 * lines * ask.count, temperature: 0.9 }), model.waitMs);
        const captions = parseCaptions(answerText(out), ask.count, lines).map((c) => dropSpeakers(c, ask));
        if (captions.length) return reply(200, pass ? { captions, pass } : { captions });
        console.error('ai-captions', model.id, 'no captions in the answer');
      } catch (err) {
        console.error('ai-captions', model.id, (err as Error)?.message || err);
      }
    }
    return reply(503, { error: 'AI captions are resting. Try again later.' });
  },
};
