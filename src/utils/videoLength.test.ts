import { describe, expect, it } from 'vitest';
import type { Clip } from '../model/videoProject';
import { soundsCutAt, videoEndMs } from './videoLength';

const clip = (type: string, startMs: number, endMs: number, more: object = {}) => ({ type, startMs, endMs, ...more }) as Clip;

describe('videoEndMs', () => {
  it('ends the video with its last picture, not with a song or words that run on', () => {
    expect(videoEndMs([clip('video', 0, 4000), clip('audio', 0, 20000), clip('text', 1000, 9000)])).toBe(4000);
    expect(videoEndMs([clip('video', 0, 4000), clip('image', 3000, 6000)])).toBe(6000);
  });

  it('counts words put after the last picture, and not a hidden clip', () => {
    expect(videoEndMs([clip('video', 0, 4000), clip('text', 4000, 6000)])).toBe(6000);
    expect(videoEndMs([clip('video', 0, 4000), clip('video', 4000, 9000, { hidden: true })])).toBe(4000);
  });

  it('without pictures goes by the words, then the sounds; and stops at the longest a video can be', () => {
    expect(videoEndMs([clip('text', 0, 7000), clip('audio', 0, 20000)])).toBe(7000);
    expect(videoEndMs([clip('audio', 0, 3000)])).toBe(3000);
    expect(videoEndMs([])).toBe(0);
    expect(videoEndMs([clip('video', 0, 400000)])).toBe(100000);
  });
});

it('soundsCutAt ends a song with the video', () => {
  const items = [clip('audio', 0, 20000), clip('audio', 1000, 2000), clip('text', 0, 9000)];
  expect(soundsCutAt(items, 4000).map((i) => i.endMs)).toEqual([4000, 2000, 9000]);
});
