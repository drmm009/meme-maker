// The GIF last worked on, kept while the app is open, so that Back, another page or saving it (which goes to My Studio)
// loses nothing: the maker's start card offers it again. Not over a reload: its video may be hundreds of megabytes.
import { defaultTrim } from './gifPlan';
import type { CaptionPlace, GifSize, Loop, Trim } from './gifPlan';

export interface GifWork {
  file: File;
  duration: number;
  w: number;
  h: number;
  trim: Trim;
  speed: number;
  loop: Loop;
  size: GifSize;
  caption: string;
  place: CaptionPlace;
}

export const FRESH = { speed: 1, loop: 'loop', size: 480, caption: '', place: 'top' } as const;

let kept: GifWork | null = null;

export const keptWork = () => kept;
export const forgetWork = () => { kept = null; };

/** Keeps it once there is something to lose: a video only just picked is as easily picked again. */
export function keepWork(work: GifWork): void {
  const { start, end } = defaultTrim(work.duration);
  const touched = work.trim.start !== start || work.trim.end !== end || work.speed !== FRESH.speed || work.loop !== FRESH.loop || work.size !== FRESH.size || Boolean(work.caption.trim());
  if (touched) kept = work;
}
