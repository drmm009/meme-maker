// MemeLime's AI Worker (api.memelime.com). POST /ai/captions with { prompt, templateName, category,
// count, boxes? } answers { captions: string[] } (one line per text box when the app sends `boxes`): meme captions written by an open model on Cloudflare
// Workers AI, reached through the Worker's AI binding, so there is no API key to keep anywhere.
//
// Models: Llama 3.3 70B (the funniest, on-format captions in a side-by-side test), given 6 seconds;
// if it's slower or fails, Llama 3.1 8B (half a second). Limits: 20 requests a minute per visitor
// (the LIMITER binding) and Workers AI's free 10,000 neurons a day (a few hundred requests with the
// 70B). Past either, it answers 429 or 503 and the app falls back to its built-in caption library.
// Nothing is stored. Deploy: npx wrangler deploy (from this folder).
import { ORIGINS, answerText, buildMessages, linesFor, parseCaptions, readAsk } from './captions';

interface Env {
  AI: { run: (model: string, input: Record<string, unknown>) => Promise<unknown> };
  LIMITER: { limit: (opts: { key: string }) => Promise<{ success: boolean }> };
}

const MODELS: { id: string; waitMs: number }[] = [
  // Within the app's 12 seconds together (src/services/backend/aiCaptions.ts).
  { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', waitMs: 7000 },
  { id: '@cf/meta/llama-3.1-8b-instruct-fp8-fast', waitMs: 4500 },
];

const cors = (origin: string | null): Record<string, string> => ({
  'Access-Control-Allow-Origin': origin && ORIGINS.has(origin) ? origin : 'https://memelime.com',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin',
});

const within = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([promise, new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`no answer in ${ms} ms`)), ms))]);

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const headers = cors(req.headers.get('origin'));
    const reply = (status: number, body: Record<string, unknown>) =>
      new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

    const url = new URL(req.url);
    if (url.pathname !== '/ai/captions') return reply(404, { error: 'Not found.' });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method !== 'POST') return reply(405, { error: 'Use POST.' });

    const visitor = req.headers.get('cf-connecting-ip') || 'unknown';
    const { success } = await env.LIMITER.limit({ key: visitor });
    if (!success) return reply(429, { error: 'Too many requests. Try again in a minute.' });

    const ask = readAsk(await req.json().catch(() => null));
    const messages = buildMessages(ask);
    for (const model of MODELS) {
      try {
        // Room for a line per text box in every caption.
        const lines = linesFor(ask);
        const out = await within(env.AI.run(model.id, { messages, max_tokens: 200 + 50 * lines * ask.count, temperature: 0.9 }), model.waitMs);
        const captions = parseCaptions(answerText(out), ask.count, lines);
        if (captions.length) return reply(200, { captions });
        console.error('ai-captions', model.id, 'no captions in the answer');
      } catch (err) {
        console.error('ai-captions', model.id, (err as Error)?.message || err);
      }
    }
    return reply(503, { error: 'AI captions are resting. Try again later.' });
  },
};
