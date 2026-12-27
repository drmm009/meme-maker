import { describe, it, expect } from 'vitest';
import { isAnimatedGif, isGifUrl, gifPaletteFilter, frameIndexAt, gifFramesRGBA } from './gif';

describe('gif helpers', () => {
  it('spots GIF URLs, with or without a query', () => {
    expect(isGifUrl('https://media.giphy.com/media/abc/200w.gif')).toBe(true);
    expect(isGifUrl('https://x/a.GIF?cid=1')).toBe(true);
    expect(isGifUrl('https://x/a.gifv')).toBe(false);
    expect(isGifUrl('/images/a.png')).toBe(false);
    expect(isGifUrl(null)).toBe(false);
  });

  it('tells a GIF that moves from one that doesn’t', () => {
    // A frame: a graphic control block, then its picture.
    const frame = [0x21, 0xf9, 0x04, 0x00, 0x0a, 0x00, 0x00, 0x00, 0x2c, 1, 2, 3];
    const gif = (count: number) => new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x00, ...Array.from({ length: count }, () => [...frame, 0x00]).flat(), 0x3b]);
    expect(isAnimatedGif(gif(1))).toBe(false);
    expect(isAnimatedGif(gif(2))).toBe(true);
  });

  it('builds a palette GIF chain sized by the long side', () => {
    const wide = gifPaletteFilter('[bg3]', 1280, 720, '[out]');
    expect(wide.startsWith('[bg3]fps=15,scale=480:-2:flags=lanczos,split[gifa][gifb];')).toBe(true);
    // One more frame at the end, so that a still last scene's colours count.
    expect(wide).toContain('[gifa]tpad=stop=1:stop_mode=add:color=0x010203,palettegen=stats_mode=diff[gifpal]');
    expect(wide.endsWith('[gifb][gifpal]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle[out]')).toBe(true);
    expect(gifPaletteFilter('[0:v]', 720, 1280, '[o]')).toContain('scale=-2:480');
  });

  it('finds the showing frame in a looping animation', () => {
    const d = [100, 50, 150];
    expect(frameIndexAt(d, 0)).toBe(0);
    expect(frameIndexAt(d, 120)).toBe(1);
    expect(frameIndexAt(d, 299)).toBe(2);
    expect(frameIndexAt(d, 300)).toBe(0);
    expect(frameIndexAt(d, 420)).toBe(1);
    expect(frameIndexAt(d, -10)).toBe(2);
    expect(frameIndexAt([], 50)).toBe(0);
  });
});

describe('GIFs without ImageDecoder (Safari)', () => {
  // 4x4, two frames: all red for 50ms, then the left half green (the right half see-through, so the
  // red stays) for 120ms.
  const GIF = 'R0lGODlhBAAEAIEAAP8AAAD/AAAAAP///yH/C05FVFNDQVBFMi4wAwEAAAAh+QQFBQACACwAAAAABAAEAAAICQABCBxIsCCAgAAh+QQFDAACACwAAAAABAAEAIH/AAAA/wAAAAD///8IDgADBBAgQCBBgwUHCggIADs=';
  const bytes = Uint8Array.from(atob(GIF), (c) => c.charCodeAt(0));
  const pixel = (rgba: Uint8ClampedArray, x: number, y: number) => Array.from(rgba.slice((y * 4 + x) * 4, (y * 4 + x) * 4 + 4));

  it('decodes every frame as the whole picture at that moment, with its timing', async () => {
    const { GifReader } = await import('omggif');
    const gif = gifFramesRGBA(bytes, GifReader);
    expect([gif.width, gif.height]).toEqual([4, 4]);
    expect(gif.durations).toEqual([50, 120]);
    expect(pixel(gif.frames[0], 3, 0)).toEqual([255, 0, 0, 255]);
    expect(pixel(gif.frames[1], 0, 0)).toEqual([0, 255, 0, 255]);
    // Drawn over the first frame: its see-through half keeps the red.
    expect(pixel(gif.frames[1], 3, 3)).toEqual([255, 0, 0, 255]);
  });
});
