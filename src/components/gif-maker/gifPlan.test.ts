import { describe, it, expect } from 'vitest';
import { MAX_CLIP_S, clock, defaultTrim, frameTimes, gifDimensions, gifFileName, gifSeconds, moveTrim, slideTrim, wrapCaption } from './gifPlan';

describe('gifPlan', () => {
  it('starts a video on its first five seconds, or the whole of a shorter one', () => {
    expect(defaultTrim(30)).toEqual({ start: 0, end: 5 });
    expect(defaultTrim(2.4)).toEqual({ start: 0, end: 2.4 });
  });

  it('keeps a trim inside the video, at least half a second and at most ten long', () => {
    const d = 60;
    expect(moveTrim({ start: 0, end: 5 }, 'end', 30, d)).toEqual({ start: 30 - MAX_CLIP_S, end: 30 });
    expect(moveTrim({ start: 10, end: 15 }, 'start', 2, d)).toEqual({ start: 2, end: 12 });
    expect(moveTrim({ start: 10, end: 15 }, 'start', 14.9, d)).toEqual({ start: 14.5, end: 15 });
    expect(moveTrim({ start: 10, end: 15 }, 'end', 99, d)).toEqual({ start: 50, end: 60 });
    expect(moveTrim({ start: 0, end: 5 }, 'start', -3, d)).toEqual({ start: 0, end: 5 });
    expect(slideTrim({ start: 0, end: 5 }, 58, d)).toEqual({ start: 55, end: 60 });
  });

  it('sizes the GIF by its longer side, never larger than the picture, both sides even', () => {
    expect(gifDimensions(1920, 1080, 480)).toEqual({ w: 480, h: 270 });
    expect(gifDimensions(1080, 1920, 320)).toEqual({ w: 180, h: 320 });
    expect(gifDimensions(201, 151, 480)).toEqual({ w: 202, h: 152 });
  });

  it('times the GIF: the clip at its speed, twice as long for a bounce', () => {
    expect(gifSeconds({ clip: 4, speed: 2, loop: 'loop' })).toBe(2);
    expect(gifSeconds({ clip: 3, speed: 1, loop: 'bounce' })).toBe(6);
  });

  it('takes fifteen frames a second of the GIF, each from the middle of its own moment', () => {
    const times = frameTimes({ start: 2, end: 3 }, 1);
    expect(times).toHaveLength(15);
    expect(times[0]).toBeCloseTo(2 + 1 / 30);
    expect(times[14]).toBeCloseTo(3 - 1 / 30);
    // Twice as fast takes half as many, twice as far apart; half as fast, twice as many.
    expect(frameTimes({ start: 0, end: 2 }, 2)).toHaveLength(15);
    expect(frameTimes({ start: 0, end: 2 }, 0.5)).toHaveLength(60);
    // Never past the end, and always one at least.
    for (const end of [0.01, 0.52, 1.03, 4.98]) {
      const all = frameTimes({ start: 0, end }, 1);
      expect(all.length).toBeGreaterThan(0);
      expect(Math.max(...all.slice(1), 0)).toBeLessThanOrEqual(end);
    }
  });

  it('wraps a caption in upper case to the width', () => {
    const measure = (s: string) => s.length * 10;
    expect(wrapCaption('when the code works', 100, measure)).toEqual(['WHEN THE', 'CODE WORKS']);
    expect(wrapCaption('   ', 100, measure)).toEqual([]);
    expect(clock(3.5)).toBe('0:03.5');
    expect(clock(65)).toBe('1:05.0');
  });
});

describe('gifFileName', () => {
  it('turns the name into a dashed lower-case file name', () => {
    expect(gifFileName('When it WORKS!')).toBe('when-it-works.gif');
    expect(gifFileName('  My GIF  ')).toBe('my-gif.gif');
  });
  it('falls back to meme-<time> for a name with no letters or digits', () => {
    expect(gifFileName('  !!  ')).toMatch(/^meme-\d+\.gif$/);
  });
});
