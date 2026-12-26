import type { Clip } from '../model/videoProject';
import { MAX_TIMELINE_MS } from './clipGroup';

type Ending = Pick<Clip, 'type' | 'startMs' | 'endMs' | 'hidden'>;

const latest = (items: readonly Ending[]): number => Math.max(0, ...items.map((i) => i.endMs).filter((t) => Number.isFinite(t)));

/** Where the video ends (ms; 0 when there is nothing on the timeline): with its last video or photo. Words and stickers
    that only start there make it longer (a line on its own after the clip); words, stickers and sounds that merely run on
    past it are cut off there, so a long song doesn't leave the screen empty. With no video or photo, the words and
    stickers say, and without those the sounds. Never past the longest a video can be. */
export function videoEndMs(items: readonly Ending[]): number {
  const shown = items.filter((i) => !i.hidden);
  const over = shown.filter((i) => i.type === 'text' || i.type === 'sticker');
  const pictures = latest(shown.filter((i) => i.type === 'video' || i.type === 'image'));
  const end = pictures ? Math.max(pictures, latest(over.filter((i) => i.startMs >= pictures - 1))) : latest(over) || latest(items.filter((i) => i.type === 'audio'));
  return Math.min(MAX_TIMELINE_MS, end);
}

// Less of the video than this left at the playhead is as good as none.
const HEARD_MS = 200;

/** Where a new sound goes: at the playhead; or, with nothing of the video left there, so that it ends with the video. */
export function soundStartMs(items: readonly Ending[], playhead: number, lengthMs: number): number {
  const end = videoEndMs(items);
  return playhead > end - HEARD_MS && items.some((i) => i.type !== 'audio' && !i.hidden) ? Math.max(0, end - lengthMs) : playhead;
}

/** The clips with no sound running on past the video's end, so that its fade out is heard. */
export const soundsCutAt = <T extends Ending>(items: T[], endMs: number): T[] => items.map((i) => (i.type === 'audio' && i.endMs > endMs && i.startMs < endMs ? { ...i, endMs } : i));
