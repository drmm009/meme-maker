// Crash reports. When the app breaks in a published build, a short note goes to MemeLime's own
// Worker (POST /crash on cloudflare/ai-worker), which writes it to its log: the error's message, the
// lines of code it came from and which screen of the app was open. Never pictures, captions,
// addresses with their queries or anything about the person: those are stripped here, and again by
// the Worker. At most three a visit, each once, and nothing is sent from a development build.
import { AI_URL } from '../services/backend/aiCaptions';

const MAX_PER_VISIT = 3;
const MAX_MESSAGE = 300;
const MAX_STACK = 2000;

// Errors that aren't the app breaking: the browser's own noise, a request given up or cut off, and
// other sites' scripts (browser extensions).
const NOISE = /ResizeObserver loop|AbortError|NotAllowedError|^Script error\.?$|Failed to fetch|Load failed|NetworkError|The play\(\) request|extension:\/\//i;

export function cleanCrashText(text: unknown, max: number): string {
  return String(text ?? '')
    .slice(0, 20000)
    .replace(/data:[^\s)'"]+/gi, 'data:…')
    .replace(/blob:[^\s)'"]+/gi, 'blob:…')
    .replace(/[^\s@()<>'"]+@[^\s@()<>'"]+\.[a-z]{2,}(?![^\s]*:\d)/gi, '[email]')
    .replace(/(https?:\/\/[^\s?#)'"]+)[?#][^\s:)'"]*/gi, '$1')
    .slice(0, max);
}

const sent = new Set<string>();

export interface CrashReporting {
  url?: string;
  on?: boolean;
}

// True when a report was sent.
export function reportCrash(error: unknown, where: string, { url = AI_URL, on = import.meta.env.PROD }: CrashReporting = {}): boolean {
  if (!on || !url || sent.size >= MAX_PER_VISIT) return false;
  const err = error as { name?: string; message?: string; stack?: string } | null | undefined;
  const message = cleanCrashText(err?.message ? `${err.name || 'Error'}: ${err.message}` : error, MAX_MESSAGE);
  const stack = cleanCrashText(err?.stack, MAX_STACK);
  if (!message || NOISE.test(message) || /extension:\/\//.test(stack) || sent.has(message)) return false;
  sent.add(message);
  try {
    void fetch(`${url}/crash`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, stack, where }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    return false;
  }
  return true;
}

export function installCrashReports(win: Window = window, options?: CrashReporting): void {
  win.addEventListener('error', (e) => {
    // A picture or script that didn't load has no error object.
    if (e.error) reportCrash(e.error, 'page', options);
  });
  win.addEventListener('unhandledrejection', (e) => reportCrash(e.reason, 'promise', options));
}
