// The GIF maker (GifMaker.tsx): a video clip made into a looping GIF with an optional meme caption.
// The rules here are pure: how long a clip may be, how a trim handle moves, the GIF's size, how long
// it plays, and which of the video's frames are in it.
import { GIF_FPS } from '../../utils/gif';

// The GIF maker's link (as in location.hash): App opens the page on it.
export const GIF_MAKER_LINK = '#/gif';

// At most this many seconds of a video go in a GIF; a new video starts on its first DEFAULT_CLIP_S.
export const MAX_CLIP_S = 10;
export const DEFAULT_CLIP_S = 5;
// The shortest clip a trim leaves.
export const MIN_CLIP_S = 0.5;

export type Loop = 'loop' | 'bounce';
export type GifSize = 320 | 480;
export type CaptionPlace = 'top' | 'bottom';

export interface Trim {
  start: number;
  end: number;
}

// A video's clip when it's picked: from the start, DEFAULT_CLIP_S long (or the whole video).
export const defaultTrim = (duration: number): Trim => ({ start: 0, end: Math.min(duration, DEFAULT_CLIP_S) });

// A trim with one handle moved to `to` seconds: kept inside the video, at least MIN_CLIP_S long
// and at most MAX_CLIP_S (the other handle following when the clip would grow past it).
export function moveTrim(trim: Trim, handle: 'start' | 'end', to: number, duration: number): Trim {
  const minLen = Math.min(MIN_CLIP_S, duration);
  const t = Math.max(0, Math.min(duration, to));
  if (handle === 'start') {
    const start = Math.min(t, trim.end - minLen);
    const end = Math.min(trim.end, start + MAX_CLIP_S);
    return { start: Math.max(0, start), end };
  }
  const end = Math.max(t, trim.start + minLen);
  const start = Math.max(trim.start, end - MAX_CLIP_S);
  return { start, end: Math.min(duration, end) };
}

// The whole clip slid so it starts at `to` (its length kept), inside the video.
export function slideTrim(trim: Trim, to: number, duration: number): Trim {
  const len = trim.end - trim.start;
  const start = Math.max(0, Math.min(duration - len, to));
  return { start, end: start + len };
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

// The GIF's size: the picture's shape with its longer side `size` px (never larger than it is), both
// sides even.
export function gifDimensions(width: number, height: number, size: GifSize): { w: number; h: number } {
  if (!(width > 0) || !(height > 0)) return { w: size, h: size };
  const k = Math.min(1, size / Math.max(width, height));
  return { w: even(width * k), h: even(height * k) };
}

// How long the GIF plays, in seconds: the clip at its speed; a bounce plays it forwards then back.
export function gifSeconds(o: { clip: number; speed: number; loop: Loop }): number {
  const once = o.clip / (o.speed || 1);
  return o.loop === 'bounce' ? once * 2 : once;
}

// When each of the GIF's frames is in the video, in seconds: GIF_FPS of them a second at the clip's speed, each from the
// middle of its own moment, so a clip that starts or ends on a cut shows nothing of the other shot.
export function frameTimes(trim: Trim, speed: number): number[] {
  const step = speed / GIF_FPS;
  const count = Math.max(1, Math.round((trim.end - trim.start) / step));
  return Array.from({ length: count }, (_, i) => trim.start + (i + 0.5) * step);
}

// A caption's lines: upper case, broken between words so none is wider than `maxWidth` by
// `measure` (a canvas's measureText in the app).
export function wrapCaption(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const words = text.trim().toUpperCase().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Seconds as the trim shows them: 0:03.5.
export function clock(s: number): string {
  const safe = Math.max(0, s);
  const m = Math.floor(safe / 60);
  const rest = safe - m * 60;
  return `${m}:${rest < 10 ? '0' : ''}${rest.toFixed(1)}`;
}

// The GIF's file name: its name in lower case, words joined by dashes (meme-<time> when it has none).
export const gifFileName = (name: string) => {
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return `${slug || `meme-${Date.now()}`}.gif`;
};
