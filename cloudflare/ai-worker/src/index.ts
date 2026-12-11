// MemeLime's AI Worker (api.memelime.com). POST /ai/captions with { prompt, templateName, category,
// count, boxes? } answers { captions: string[] } (one line per text box when the app sends `boxes`): meme captions written by an open model on Cloudflare
// Workers AI, reached through the Worker's AI binding, so there is no API key to keep anywhere.
//
// Models: Llama 3.3 70B (the funniest, on-format captions in a side-by-side test), given 6 seconds;
// if it's slower or fails, Llama 3.1 8B (half a second). Limits: 20 requests a minute per visitor
// (the LIMITER binding) and Workers AI's free 10,000 neurons a day (a few hundred requests with the
// 70B), of which one visitor gets 60 requests a day and the whole site AI_SITE_PER_DAY (the DAILY
// counters; the site's cap is what bounds the cost on a paid plan). Past any of them, it answers
// 429 or 503 and the app falls back to its built-in caption library. Only the app's own pages may ask.
// What people ask isn't stored; the day's count per visitor wipes itself after a day.
//
// POST /crash with { message, stack, where } writes the app's crash report (src/utils/crashReport.ts)
// to this Worker's log: Cloudflare dashboard, Workers, memelime-ai, Logs, search "app-crash".
// PUT /admin/upload stores a picture or clip for the catalog, and DELETE /admin/template deletes a
// template and its files, for admins only (src/admin.ts).
// Deploy: npx wrangler deploy (from this folder).
import { type AdminEnv, handleDelete, handleUpload } from './admin';
import { ORIGINS, answerText, buildMessages, dropSpeakers, linesFor, parseCaptions, readAsk } from './captions';
import { readCrash, readSmallJson, visitorKey } from './limits';

// The runtime finds the counter's class here (wrangler.toml).
export { DailyCounter } from './limits';

const PER_DAY = 60;
// Everyone together, a day, unless wrangler.toml's AI_SITE_PER_DAY says otherwise.
const SITE_PER_DAY = 1000;
// The site's counter's name (a visitor's is an IP address, so it can't be this).
const SITE = '*';
const MAX_BODY = 8192;

interface Env extends AdminEnv {
  AI_SITE_PER_DAY?: string;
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

// A visitor's counter that can't answer lets the request through: the minute's limit still holds.
async function pastToday(env: Env, visitor: string): Promise<boolean> {
  try {
    return (await countToday(env, visitor)) > PER_DAY;
  } catch (err) {
    console.error('ai-captions', 'daily counter', (err as Error)?.message || err);
    return false;
  }
}

// The whole site's day: however many visitors (or addresses) ask, the AI answers at most this many
// requests, so its cost has a ceiling (Workers AI bills past the free allowance on a paid plan). A
// counter that can't answer refuses: the app then uses its built-in captions.
async function sitePastToday(env: Env): Promise<boolean> {
  const cap = Number(env.AI_SITE_PER_DAY) || SITE_PER_DAY;
  try {
    return (await countToday(env, SITE)) > cap;
  } catch (err) {
    console.error('ai-captions', 'site counter', (err as Error)?.message || err);
    return true;
  }
}

const MODELS: { id: string; waitMs: number }[] = [
  // Within the app's 12 seconds together (src/services/backend/aiCaptions.ts).
  { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', waitMs: 7000 },
  { id: '@cf/meta/llama-3.1-8b-instruct-fp8-fast', waitMs: 4500 },
];

const cors = (origin: string | null, admin = false): Record<string, string> => ({
  'Access-Control-Allow-Origin': origin && ORIGINS.has(origin) ? origin : 'https://memelime.com',
  'Access-Control-Allow-Methods': admin ? 'PUT, DELETE, OPTIONS' : 'POST, OPTIONS',
  'Access-Control-Allow-Headers': admin ? 'authorization, content-type' : 'content-type',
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

    if (await pastToday(env, visitor)) return reply(429, { error: 'That is all for today. Try again tomorrow.' });
    if (await sitePastToday(env)) return reply(503, { error: 'AI captions are resting. Try again later.' });

    const ask = readAsk(body);
    const messages = buildMessages(ask);
    for (const model of MODELS) {
      try {
        // Room for a line per text box in every caption.
        const lines = linesFor(ask);
        const out = await within(env.AI.run(model.id, { messages, max_tokens: 200 + 50 * lines * ask.count, temperature: 0.9 }), model.waitMs);
        const captions = parseCaptions(answerText(out), ask.count, lines).map((c) => dropSpeakers(c, ask));
        if (captions.length) return reply(200, { captions });
        console.error('ai-captions', model.id, 'no captions in the answer');
      } catch (err) {
        console.error('ai-captions', model.id, (err as Error)?.message || err);
      }
    }
    return reply(503, { error: 'AI captions are resting. Try again later.' });
  },
};
