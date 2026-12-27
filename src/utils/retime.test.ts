import { describe, expect, it } from 'vitest';
import type { Clip } from '../model/videoProject';
import { atSpeed, endAt, mainClips, startAt, swapped, withCopies, without } from './retime';

// Clips in as few words as they need: a video, a freeze frame, words, a sound.
const clip = (type: string, id: string, startMs: number, endMs: number, more: object = {}) => ({ type, id, startMs, endMs, ...more }) as Clip;
const video = (id: string, startMs: number, endMs: number, more?: object) => clip('video', id, startMs, endMs, more);
const words = (id: string, startMs: number, endMs: number, more?: object) => clip('text', id, startMs, endMs, more);
const sound = (id: string, startMs: number, endMs: number, more?: object) => clip('audio', id, startMs, endMs, more);
const times = (items: Clip[]) => Object.fromEntries(items.map((i) => [i.id, [i.startMs, i.endMs]]));

// Three clips end to end, words over the lot, over the first and over a bit of the second, a sound on the second.
const film = () => [
  video('a', 0, 4000), video('b', 4000, 7000), video('c', 7000, 9000),
  words('all', 0, 9000), words('onA', 0, 4000), words('onB', 5000, 6000), sound('boom', 6000, 7500), sound('song', 0, 20000),
];

describe('mainClips', () => {
  it('is the videos and freeze frames in their order, not one over another, nor a grid panel’s', () => {
    const items = [video('b', 4000, 7000), video('a', 0, 4000), video('green', 1000, 3000), clip('image', 'still', 7000, 8000, { isFreeze: true }), clip('image', 'photo', 0, 8000), video('panel', 0, 9000, { slotIndex: 1 })];
    expect(mainClips(items).map((i) => i.id)).toEqual(['a', 'b', 'still']);
  });
});

describe('a clip’s speed', () => {
  it('moves the clips after it, and keeps what is over it on the same moments', () => {
    const { items, at } = atSpeed(film(), 'b', 2);
    expect(times(items)).toEqual({ a: [0, 4000], b: [4000, 5500], c: [5500, 7500], all: [0, 7500], onA: [0, 4000], onB: [4500, 5000], boom: [5000, 6500], song: [0, 20000] });
    expect(items[1]).toMatchObject({ playbackRate: 2 });
    // The playhead keeps to the picture it was on.
    expect([3000, 5000, 7000, 8000].map(at)).toEqual([3000, 4500, 5500, 6500]);
  });

  it('makes room when it gets longer', () => {
    expect(times(atSpeed(film(), 'a', 0.5).items)).toMatchObject({ a: [0, 8000], b: [8000, 11000], c: [11000, 13000], all: [0, 13000], onA: [0, 8000], onB: [9000, 10000], boom: [10000, 11500] });
  });

  it('is its own affair for a sound, or a clip playing over another', () => {
    const items = [...film(), video('green', 1000, 3000)];
    expect(times(atSpeed(items, 'green', 2).items)).toEqual({ ...times(items), green: [1000, 2000] });
    expect(times(atSpeed(items, 'boom', 0.5).items)).toEqual({ ...times(items), boom: [6000, 9000] });
  });

  it('keeps short captions from the speech, however short', () => {
    const items = [video('a', 0, 4000), words('hi', 1000, 1400, { autoCaption: true })];
    expect(times(atSpeed(items, 'a', 2).items).hi).toEqual([500, 700]);
  });

  it('leaves a gap made on purpose, only pushing what it would cover', () => {
    const items = [video('a', 0, 4000), video('b', 6000, 8000)];
    expect(times(atSpeed(items, 'a', 2).items)).toEqual({ a: [0, 2000], b: [6000, 8000] });
    expect(times(atSpeed(items, 'a', 0.5).items)).toEqual({ a: [0, 8000], b: [8000, 10000] });
  });
});

describe('cutting a clip', () => {
  it('at its end, brings what comes after it up', () => {
    const { items } = endAt(film(), 'b', 5500);
    expect(times(items)).toEqual({ a: [0, 4000], b: [4000, 5500], c: [5500, 7500], all: [0, 7500], onA: [0, 4000], onB: [5000, 5500], boom: [5500, 7000], song: [0, 20000] });
  });

  it('moves words and sounds over the part that went back over what is left', () => {
    const items = [video('a', 0, 4000), words('late', 3000, 4000), sound('boom', 3200, 4000), words('said', 3100, 3900, { autoCaption: true })];
    expect(times(endAt(items, 'a', 2500).items)).toEqual({ a: [0, 2500], late: [1500, 2500], boom: [1700, 2500] });
  });

  it('at its start, keeps it joined to the clip before it', () => {
    const { items, at } = startAt(film(), 'b', 5000);
    expect(times(items)).toMatchObject({ a: [0, 4000], b: [4000, 6000], c: [6000, 8000], all: [0, 8000], onB: [4000, 5000], boom: [5000, 6500] });
    expect(items[1]).toMatchObject({ trimStartMs: 1000 });
    expect([4500, 5500].map(at)).toEqual([4000, 4500]);
    // And more of its start back.
    expect(times(startAt(items, 'b', 3000).items)).toMatchObject({ b: [4000, 7000], c: [7000, 9000] });
  });

  it('at the start of one standing apart, leaves the rest alone', () => {
    const items = [video('a', 0, 4000), video('b', 6000, 9000, { playbackRate: 2 }), video('c', 9000, 10000)];
    const cut = startAt(items, 'b', 7000).items;
    expect(times(cut)).toEqual({ a: [0, 4000], b: [7000, 9000], c: [9000, 10000] });
    expect(cut[1]).toMatchObject({ trimStartMs: 2000 });
  });
});

describe('taking clips away', () => {
  it('closes up after them', () => {
    const { items, at } = without(film(), ['b']);
    expect(times(items)).toEqual({ a: [0, 4000], c: [4000, 6000], all: [0, 6000], onA: [0, 4000], onB: [5000, 6000], boom: [4000, 5500], song: [0, 20000] });
    expect([2000, 5000, 8000].map(at)).toEqual([2000, 4000, 5000]);
    expect(times(without(film(), ['a', 'b', 'song']).items)).toMatchObject({ c: [0, 2000], all: [0, 2000] });
  });

  it('brings what was over the last one back into the video', () => {
    const items = [video('a', 0, 4000), video('b', 4000, 7000), words('onB', 5000, 6000), words('said', 4500, 5000, { autoCaption: true })];
    expect(times(without(items, ['b']).items)).toEqual({ a: [0, 4000], onB: [3000, 4000] });
  });

  it('touches nothing else when it is words, a sound or a clip over another', () => {
    const items = [...film(), video('green', 1000, 3000)];
    const { green: _, onA: __, boom: ___, ...rest } = times(items);
    expect(times(without(items, ['green', 'onA', 'boom']).items)).toEqual(rest);
  });
});

describe('copying clips', () => {
  const ids = () => { let n = 0; return () => `copy${++n}`; };

  it('puts the copy right after, with room made for it', () => {
    const out = withCopies(film(), ['b'], ids(), 100000);
    expect(times(out!.items)).toEqual({ a: [0, 4000], b: [4000, 7000], copy1: [7000, 10000], c: [10000, 12000], all: [0, 12000], onA: [0, 4000], onB: [5000, 6000], boom: [6000, 7500], song: [0, 20000] });
    expect(out!.copies.map((i) => i.id)).toEqual(['copy1']);
  });

  it('keeps words over the whole video over its copy too, and copies what was picked with it', () => {
    const out = withCopies([video('a', 0, 4000), words('all', 0, 4000), words('bit', 1000, 2000)], ['a', 'bit'], ids(), 100000);
    expect(times(out!.items)).toEqual({ a: [0, 4000], all: [0, 8000], bit: [1000, 2000], copy1: [4000, 8000], copy2: [5000, 6000] });
  });

  it('is for the clips that play one after another; there is no copy past the longest a video can be', () => {
    expect(withCopies(film(), ['boom'], ids(), 100000)).toBeNull();
    expect(withCopies([video('a', 0, 100000)], ['a'], ids(), 100000)!.copies).toEqual([]);
  });
});

describe('changing places', () => {
  it('takes what is over each clip along', () => {
    const { items, at } = swapped(film(), 'b', -1);
    expect(times(items)).toEqual({ b: [0, 3000], a: [3000, 7000], c: [7000, 9000], all: [0, 9000], onA: [3000, 7000], onB: [1000, 2000], boom: [6000, 7500], song: [0, 20000] });
    expect([1000, 5000, 8000].map(at)).toEqual([4000, 1000, 8000]);
    expect(times(swapped(film(), 'a', 1).items)).toEqual(times(items));
  });

  it('does nothing at either end', () => {
    const items = film();
    expect(swapped(items, 'a', -1).items).toBe(items);
    expect(swapped(items, 'c', 1).items).toBe(items);
  });
});
