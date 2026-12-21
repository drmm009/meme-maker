// The site's Content-Security-Policy: which outside code the browser may run on MemeLime's pages. If
// someone ever got a script of theirs into a page, this is what stops the browser running it.
// GitHub Pages can't send headers, so it's a <meta> tag, put into each built page by vite.config.js
// (builds only: the dev server needs inline scripts of its own).
//
// Pictures, sound, video and data may come from any https site, because templates, GIFs and saved
// memes do. A new script from another site, or a library that loads one, must be added here: check it
// in a build (`npm run build`, `npx vite preview`), as `npm run dev` has no policy. Workers built as
// files (FFmpeg, speech) aren't covered: they follow their own headers, not the page's tag.
const POLICY: Record<string, string> = {
  'default-src': "'self'",
  // wasm-unsafe-eval: lets MediaPipe's WebAssembly start (it doesn't allow eval of text).
  // The last two: MediaPipe (background removal, faces), and Turnstile's bot check.
  'script-src': "'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net/npm/@mediapipe/ https://challenges.cloudflare.com",
  'style-src': "'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src': "'self' data: blob: https://fonts.gstatic.com",
  'img-src': "'self' data: blob: https:",
  'media-src': "'self' data: blob: https:",
  'connect-src': "'self' data: blob: https:",
  'worker-src': "'self' blob:",
  'frame-src': 'https://challenges.cloudflare.com',
  'object-src': "'none'",
  'base-uri': "'self'",
  'form-action': "'self'",
};

const CHARSET = /<meta charset=["']?utf-8["']?\s*\/?>/i;

// The page's own inline scripts, as the browser hashes them (a browser reads every line break as \n).
async function inlineScriptHashes(html: string): Promise<string[]> {
  const hashes: string[] = [];
  for (const [, attrs, code] of html.replace(/\r\n?/g, '\n').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=/i.test(attrs) || /application\/ld\+json/i.test(attrs)) continue;
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
    hashes.push(`'sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}'`);
  }
  return hashes;
}

// Clickjacking: another site showing MemeLime in an invisible frame, so a click meant for its own page
// lands on ours (Delete account, Sign out). The usual answer, frame-ancestors or X-Frame-Options, is a
// header, which GitHub Pages can't send (and a <meta> CSP ignores frame-ancestors). So each page starts
// hidden and shows itself only as the top window. In a frame it stays blank, nothing to click, and asks
// to take the whole tab, which browsers refuse a frame from another site until it's clicked (and a
// sandboxed frame always). Without scripts the page shows: the app does
// nothing then, and the other pages are only text and a form that needs its script to send.
const FRAME_GUARD = [
  '<style id="frame-guard">html{display:none!important}</style>',
  '<noscript><style>html{display:block!important}</style></noscript>',
  "<script>if (window.top === window.self) document.getElementById('frame-guard').remove(); else try { window.top.location = window.self.location.href; } catch {}</script>",
].join('\n    ');

// The page with its frame guard, first thing after the charset (withCsp then puts the policy before it).
export function withFrameGuard(html: string): string {
  if (!CHARSET.test(html)) throw new Error('No <meta charset="utf-8"> to put the frame guard after.');
  return html.replace(CHARSET, (charset) => `${charset}\n    ${FRAME_GUARD}`);
}

// The page with its policy, as early as it can be (it only covers what comes after it).
export async function withCsp(html: string): Promise<string> {
  if (!CHARSET.test(html)) throw new Error('No <meta charset="utf-8"> to put the Content-Security-Policy after.');
  const hashes = await inlineScriptHashes(html);
  const policy = Object.entries(POLICY)
    .map(([name, value]) => [name, value, ...(name === 'script-src' ? hashes : [])].join(' '))
    .join('; ');
  return html.replace(CHARSET, (charset) => `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
}
