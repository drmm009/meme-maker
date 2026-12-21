// AI meme captions from MemeLime's AI Worker (cloudflare/ai-worker: an open model on Cloudflare
// Workers AI at VITE_AI_URL, https://api.memelime.com). The idea, the template's name and the vibe
// go to it, and no pictures. Someone signed in also sends their access token, only so the Worker
// counts their day by account (and from the share kept for accounts) instead of by address. When the
// Worker answers that someone not signed in needs a bot check (403, check), the app gets a Cloudflare
// Turnstile token (usually invisible) and asks again with it; the Worker then answers with a pass for
// an hour from this address, which the app sends from then on, until it's refused. Any trouble (no address set, offline, slow, rate limited, the free daily allowance used up) resolves to
// an empty list, and the caller falls back to the built-in caption library.
import { accountSession } from './auth';
import { captchaOn, turnstileToken } from './turnstile';

const env = import.meta.env as Record<string, string | undefined>;
export const AI_URL = (env.VITE_AI_URL || '').replace(/\/+$/, '');
export const aiCaptionsOn = (): boolean => Boolean(AI_URL);

const TIMEOUT_MS = 12000;

// The Worker's pass after a bot check, while it holds (in memory: a new visit checks again).
let pass = '';

// The signed-in person's access token, or none (signed out, or the session can't be read).
async function signInHeader(): Promise<Record<string, string>> {
  try {
    const session = await accountSession();
    return session ? { Authorization: `Bearer ${session.token}` } : {};
  } catch {
    return {};
  }
}

export interface CaptionAsk {
  prompt?: string;
  templateName?: string;
  category?: string;
  count?: number;
  // The meme's text boxes (aiCaptionBoxes in editor/aiMeme.ts): one line of each caption per box.
  boxes?: string[];
  // What the meme's joke is, if its template says (aiCaptionAbout): `boxes` is then what each is for.
  about?: string;
}

export async function fetchAiCaptions(ask: CaptionAsk): Promise<string[]> {
  if (!aiCaptionsOn()) return [];
  const body = {
    prompt: ask.prompt || '',
    templateName: ask.templateName || '',
    category: ask.category || 'all',
    count: ask.count || 4,
    ...(ask.boxes?.length && { boxes: ask.boxes }),
    ...(ask.about && { about: ask.about }),
  };
  try {
    const auth = await signInHeader();
    let res = await post(body, !auth.Authorization && pass ? { pass } : {}, auth);
    // No pass, one from another address, or a sign-in the Worker didn't take: check once, ask again.
    if (res.status === 403 && captchaOn() && ((await res.json().catch(() => null)) as { check?: unknown } | null)?.check) {
      pass = '';
      const turnstile = await turnstileToken('ai-captions');
      if (!turnstile) return [];
      res = await post(body, { turnstile }, auth);
    }
    if (!res.ok) return [];
    const out = (await res.json()) as { captions?: unknown; pass?: unknown };
    if (typeof out.pass === 'string') pass = out.pass;
    return Array.isArray(out.captions) ? out.captions.filter((c): c is string => typeof c === 'string' && c.trim().length > 0) : [];
  } catch {
    return [];
  }
}

async function post(body: Record<string, unknown>, check: { pass?: string; turnstile?: string }, auth: Record<string, string>): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(`${AI_URL}/ai/captions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth },
      body: JSON.stringify({ ...body, ...check }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}
