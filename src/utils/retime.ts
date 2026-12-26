import type { Clip, ClipFields, ImageClip, VideoClip } from '../model/videoProject';
import { isEndCard } from './brandCard';

// Clips that stay together when one of them changes. The videos (and freeze frames) of a meme play one after another:
// make one faster, cut it, take it away or copy it, and what plays after it keeps joined to it, with no empty screen
// between them and nothing hidden under them. What is over the clips (words, stickers, photos, sounds) stays with the
// moment of the picture it was put on.

/** The clips after a change, and where a moment of the timeline has gone to (the playhead's). */
export interface Retimed {
  items: Clip[];
  at: (ms: number) => number;
}
type Main = VideoClip | ImageClip;

// Clips this close are joined.
const JOINED_MS = 40;
// Words left on for less than this can't be read: they are moved instead.
const READABLE_MS = 300;

const same = (items: Clip[]): Retimed => ({ items, at: (ms) => ms });
const lengthOf = (i: Clip) => i.endMs - i.startMs;
const moved = <T extends Clip>(item: T, startMs: number, endMs: number): T => (item.startMs === startMs && item.endMs === endMs ? item : { ...item, startMs, endMs });

const has = (clips: readonly Clip[], item: Clip): boolean => clips.includes(item);
const inSequence = (i: Clip): i is Main => (i.type === 'video' || (i.type === 'image' && Boolean(i.isFreeze))) && (i.slotIndex === undefined || i.slotIndex === null);

/** The clips that play one after another, in their order: the videos and freeze frames, less any that plays over another
    one (a green-screen clip, a small one in a corner) and those in a grid's panels. */
export function mainClips(items: Clip[]): Main[] {
  const main: Main[] = [];
  for (const item of items) {
    if (!inSequence(item)) continue;
    const covered = main.reduce((ms, m) => ms + Math.max(0, Math.min(item.endMs, m.endMs) - Math.max(item.startMs, m.startMs)), 0);
    if (covered * 2 < lengthOf(item)) main.push(item);
  }
  return main.sort((a, b) => a.startMs - b.startMs);
}

// A caption made from the speech goes with the footage it was heard in, unless a voiceover is what it's from.
const wentWith = (item: Clip, items: Clip[]): boolean => item.type === 'text' && Boolean(item.autoCaption)
  && !items.some((o) => o.type === 'audio' && o.isVoiceover && o.startMs <= item.startMs && o.endMs >= item.endMs);

// Everything but `clip` when it (one of the main clips) comes to end at `newEnd`; `within` says where a moment inside it goes.
function follow(items: Clip[], clip: Main, newEnd: number, within: (ms: number) => number): Retimed {
  const { startMs: start, endMs: end } = clip;
  const main = mainClips(items);
  const after = main.filter((m) => m !== clip && m.startMs > (start + end) / 2);
  const next = after.at(0);
  const joined = !next || next.startMs <= end + JOINED_MS;
  // What comes after moves with the clip's end; past a gap left on purpose, only as far as the clip now needs.
  const shift = joined ? Math.max(newEnd - end, next ? start - next.startMs : -Infinity) : Math.max(0, newEnd - next.startMs);
  const resumes = joined ? end : next.startMs;
  const at = (ms: number) => {
    if (ms <= start) return ms;
    if (ms < end - 1) return within(ms);
    if (ms <= end + 1) return newEnd;
    return ms >= resumes ? ms + shift : Math.min(Math.max(ms, newEnd), resumes + shift);
  };
  const result = items.flatMap((item): Clip[] => {
    if (item === clip || isEndCard(item)) return [item];
    if (has(after, item)) return [moved(item, item.startMs + shift, item.endMs + shift)];
    if (has(main, item) || (item.type !== 'audio' && item.type !== 'text' && (item.slotIndex ?? null) !== null)) return [item];
    const length = lengthOf(item);
    let from = at(item.startMs);
    // Over a part that is gone: back over what is left of the clip.
    const backIn = Math.max(start, Math.min(from, newEnd - length));
    if (item.type === 'audio' || item.type === 'video') {
      const inside = item.endMs <= end + 1;
      if (item.startMs > start && item.startMs < end && from >= newEnd - 1 && (inside || !next)) from = backIn;
      return [moved(item, from, item.type === 'video' && inside && !next ? Math.min(from + length, newEnd) : from + length)];
    }
    const to = at(item.endMs);
    const cutAway = to - from < 1;
    if (!cutAway && ((item.type === 'text' && item.autoCaption) || to - from >= Math.min(length, READABLE_MS))) return [moved(item, from, to)];
    return cutAway && wentWith(item, items) ? [] : [moved(item, backIn, Math.min(backIn + length, Math.max(newEnd, backIn + 1)))];
  });
  return { items: result, at };
}

const replace = (items: Clip[], clip: Clip, change: ClipFields): Clip[] => items.map((i) => (i === clip ? { ...i, ...change } as Clip : i));
// `clip` changed by `change`, which moves its end, and everything else after it.
function change(items: Clip[], clip: Clip, patch: ClipFields & { endMs: number }, within: (ms: number) => number): Retimed {
  if (!has(mainClips(items), clip)) return { ...same(items), items: replace(items, clip, patch) };
  const next = follow(items, clip as Main, patch.endMs, within);
  return { ...next, items: replace(next.items, clip, patch) };
}

/** A clip played at another speed, over the same footage: longer or shorter by it. */
export function atSpeed(items: Clip[], id: string, rate: number): Retimed {
  const clip = items.find((i) => i.id === id);
  const now = (clip as ClipFields | undefined)?.playbackRate || 1;
  if (!clip || rate === now) return same(items);
  const k = now / rate;
  return change(items, clip, { playbackRate: rate, endMs: clip.startMs + lengthOf(clip) * k }, (ms) => clip.startMs + (ms - clip.startMs) * k);
}

/** A clip made to end at `endMs`, with whatever else changes in it (another file: reversed, a boomerang). */
export function endAt(items: Clip[], id: string, endMs: number, patch: ClipFields = {}): Retimed {
  const clip = items.find((i) => i.id === id);
  if (!clip) return same(items);
  return change(items, clip, { ...patch, endMs }, (ms) => Math.min(ms, endMs));
}

// A clip with its start moved, less of its footage (or more) before it.
const startCut = (clip: Clip, startMs: number): ClipFields => ({
  startMs,
  ...(clip.type === 'video' || clip.type === 'audio' ? { trimStartMs: Math.max(0, (clip.trimStartMs || 0) + (startMs - clip.startMs) * (clip.playbackRate || 1)) } : {}),
});

/** A clip cut to start at `startMs`, and nothing else: how it goes while its start is dragged (startAt closes up after). */
export const startOnly = (items: Clip[], id: string, startMs: number): Retimed => ({ ...same(items), items: items.map((i) => (i.id === id ? { ...i, ...startCut(i, startMs) } as Clip : i)) });

/** A clip cut to start at `startMs`, or with more of its footage from there. Joined to the clip before it (or to the
    video's start), it stays joined: it keeps its place and ends sooner, or later. */
export function startAt(items: Clip[], id: string, startMs: number): Retimed {
  const clip = items.find((i) => i.id === id);
  if (!clip) return same(items);
  const cut = startMs - clip.startMs;
  const main = mainClips(items);
  const joined = has(main, clip) && (clip.startMs <= JOINED_MS || main.some((m) => m !== clip && m.startMs < clip.startMs && m.endMs >= clip.startMs - JOINED_MS));
  if (!joined) return { ...same(items), items: replace(items, clip, startCut(clip, startMs)) };
  return change(items, clip, { ...startCut(clip, startMs), startMs: clip.startMs, endMs: clip.endMs - cut }, (ms) => Math.max(clip.startMs, ms - cut));
}

// The video lasts this much longer, at most, for a sound to be heard out.
const HOLD_MS = 3000;

/** The clips, the video's last picture (it ends at `videoEnd`) held on until `untilMs` when that's not long after. */
export function heldUntil(items: Clip[], videoEnd: number, untilMs: number): Clip[] {
  if (untilMs <= videoEnd || untilMs > videoEnd + HOLD_MS) return items;
  const last = (clips: Clip[]) => clips.filter((i) => !i.hidden && (i.type === 'video' || i.type === 'image') && Math.abs(i.endMs - videoEnd) < 1).at(-1);
  const clip = last(mainClips(items)) ?? last(items);
  return clip ? endAt(items, clip.id, untilMs).items : items;
}

// `clip` (one of the main clips) taken away, and its place closed up.
function closeUp(items: Clip[], clip: Main): Retimed {
  const { startMs: start, endMs: end } = clip;
  const main = mainClips(items);
  const [before, after] = [main.filter((m) => m !== clip && m.startMs <= (start + end) / 2), main.filter((m) => m !== clip && m.startMs > (start + end) / 2)];
  const to = Math.max(start, ...before.map((m) => m.endMs));
  const shift = to - Math.min(end, after.at(0)?.startMs ?? end);
  const at = (ms: number) => (ms <= start ? ms : ms < end - 1 ? to : ms + shift);
  const result = items.flatMap((item): Clip[] => {
    if (item === clip) return [];
    if (isEndCard(item)) return [item];
    if (has(after, item)) return [moved(item, item.startMs + shift, item.endMs + shift)];
    if (has(before, item) || (item.type !== 'audio' && item.type !== 'text' && (item.slotIndex ?? null) !== null)) return [item];
    const length = lengthOf(item);
    if (item.startMs >= start - 1 && item.endMs <= end + 1) {
      if (wentWith(item, items)) return [];
      // It was over this clip alone: it's now over the one that takes its place, or the end of the one before.
      const back = after.length || !before.length ? item.startMs : Math.max(0, to - length);
      return [moved(item, back, back + length)];
    }
    const from = at(item.startMs);
    if (item.type === 'audio' || item.type === 'video') return [moved(item, from, from + length)];
    return [moved(item, from, Math.max(at(item.endMs), from + Math.min(length, READABLE_MS)))];
  });
  return { items: result, at };
}

/** The clips without the ones in `ids`, those after them closed up. */
export function without(items: Clip[], ids: string[]): Retimed {
  const gone = mainClips(items).filter((m) => ids.includes(m.id));
  // The last first: closing up after it leaves the ones before where they were.
  return gone.reverse().reduce<Retimed>((r, clip) => {
    const next = closeUp(r.items, clip);
    return { items: next.items, at: (ms) => next.at(r.at(ms)) };
  }, same(items.filter((i) => !ids.includes(i.id) || has(gone, i))));
}

/** Copies of the main clips in `ids` (and of what was picked with them) right after them, the rest moved along to make
    room; null when none of them is a main clip. */
export function withCopies(items: Clip[], ids: string[], newId: () => string, maxMs: number): (Retimed & { copies: Clip[] }) | null {
  const main = mainClips(items);
  const picked = main.filter((m) => ids.includes(m.id));
  if (!picked.length) return null;
  const first = Math.min(...picked.map((m) => m.startMs));
  const last = Math.max(...picked.map((m) => m.endMs));
  const length = last - first;
  const copies = items.filter((i) => ids.includes(i.id) && !isEndCard(i))
    .map((i): Clip => ({ ...i, id: newId(), startMs: i.startMs + length, endMs: Math.min(maxMs, i.endMs + length) }))
    .filter((i) => lengthOf(i) >= 100);
  if (!copies.length) return { ...same(items), copies };
  const next = main.find((m) => !ids.includes(m.id) && m.startMs >= last - JOINED_MS);
  const resumes = next ? next.startMs : last;
  const push = next ? Math.max(0, last + length - next.startMs) : length;
  // Words, stickers and photos over the whole of it are over the copies too.
  const whole = (i: Clip) => !next && i.startMs <= 1 && Math.abs(i.endMs - last) <= JOINED_MS;
  const result = items.map((item): Clip => {
    if (ids.includes(item.id) || isEndCard(item)) return item;
    if (item.startMs >= resumes - 1) return moved(item, item.startMs + push, item.endMs + push);
    if (item.type === 'audio' || item.type === 'video' || has(main, item)) return item;
    return item.endMs > resumes + 1 || whole(item) ? moved(item, item.startMs, item.endMs + push) : item;
  });
  return { items: [...result, ...copies], copies, at: (ms) => (ms >= resumes + 1 ? ms + push : ms) };
}

/** Whether a clip is one that plays after another (`dir` -1) or before one (1), so that it can change places with it. */
export const canSwap = (items: Clip[], id: string | null, dir: 1 | -1): boolean => {
  const main = mainClips(items);
  const index = main.findIndex((m) => m.id === id);
  return index >= 0 && Boolean(main[index + dir]);
};

/** A main clip changing places with the one after it (`dir` 1) or before it (-1), each with what is over it alone. */
export function swapped(items: Clip[], id: string, dir: 1 | -1): Retimed {
  const main = mainClips(items);
  const index = main.findIndex((m) => m.id === id);
  const [a, b] = [main[Math.min(index, index + dir)], main[Math.max(index, index + dir)]];
  if (index < 0 || !a || !b) return same(items);
  const [later, sooner] = [lengthOf(b) + Math.max(0, b.startMs - a.endMs), b.startMs - a.startMs];
  const over = (item: Clip, clip: Main) => item === clip || (!isEndCard(item) && !has(main, item) && item.startMs >= clip.startMs - 1 && item.endMs <= clip.endMs + 1);
  const at = (ms: number) => (ms >= a.startMs && ms < a.endMs ? ms + later : ms >= b.startMs && ms < b.endMs ? ms - sooner : ms);
  return {
    items: items.map((i) => (over(i, a) ? moved(i, i.startMs + later, i.endMs + later) : over(i, b) ? moved(i, i.startMs - sooner, i.endMs - sooner) : i)),
    at,
  };
}
