// The bot check for AI captions asked by someone not signed in: a Cloudflare Turnstile token (the
// app's widget, action 'ai-captions'), checked with Cloudflare's siteverify using the widget's secret
// (TURNSTILE_SECRET, a Worker secret). One check earns a pass for an hour, tied to the visitor's
// address (visitorKey), so a person isn't checked on every request but someone with many addresses
// has to pass the check on each of them. The pass is signed with a key made from the same secret.

// Where the app's widget may be: the site, and the Android app and dev server (both localhost).
const HOSTNAMES = new Set(['memelime.com', 'www.memelime.com', 'localhost']);
export const ACTION = 'ai-captions';
export const PASS_SECONDS = 3600;
const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

// 'pass': Cloudflare says a person; 'fail': it says not (or the token is used, old or for something
// else); 'unknown': Cloudflare didn't answer, so the caller decides.
export type Verdict = 'pass' | 'fail' | 'unknown';

export async function verifyTurnstile(secret: string, token: string, ip: string | null, waitMs = 3000): Promise<Verdict> {
  if (!token || token.length > 2048) return 'fail';
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);
  if (ip) form.append('remoteip', ip);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), waitMs);
    const res = await fetch(SITEVERIFY, { method: 'POST', body: form, signal: controller.signal }).finally(() => clearTimeout(timer));
    if (!res.ok) return 'unknown';
    const out = (await res.json()) as { success?: boolean; action?: string; hostname?: string };
    return out.success === true && out.action === ACTION && HOSTNAMES.has(String(out.hostname)) ? 'pass' : 'fail';
  } catch (err) {
    console.error('ai-captions', 'turnstile', (err as Error)?.message || err);
    return 'unknown';
  }
}

const encoder = new TextEncoder();
const b64url = (bytes: ArrayBuffer): string =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function sign(secret: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(`ai-caption-pass ${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, encoder.encode(text)));
}

// A pass for `visitor` until an hour from `now` (seconds): "<until>.<signature>".
export async function makePass(secret: string, visitor: string, now = Math.floor(Date.now() / 1000)): Promise<string> {
  const until = now + PASS_SECONDS;
  return `${until}.${await sign(secret, `${until} ${visitor}`)}`;
}

// Whether `pass` is one this Worker made for `visitor` and it hasn't run out.
export async function passValid(secret: string, pass: unknown, visitor: string, now = Math.floor(Date.now() / 1000)): Promise<boolean> {
  if (typeof pass !== 'string' || pass.length > 100) return false;
  const m = /^(\d{10})\.([\w-]{43})$/.exec(pass);
  if (!m || Number(m[1]) <= now || Number(m[1]) > now + PASS_SECONDS) return false;
  const expected = await sign(secret, `${m[1]} ${visitor}`);
  // Same length always (43); compare every character so timing says nothing.
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ m[2].charCodeAt(i);
  return diff === 0;
}
