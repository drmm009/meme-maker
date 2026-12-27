import { describe, expect, it } from 'vitest';
import { GifReader } from 'omggif';
import { createGifEncoder } from './gifEncoder';
import { countPixel, emptyCounts, matchKey, matcher, pickColors } from './gifPalette';

type Color = [number, number, number];
const [RED, LIME, YELLOW, WHITE]: Color[] = [[255, 0, 0], [0, 255, 0], [255, 255, 0], [255, 255, 255]];

// A frame of one colour, with a square of another on it.
function frame(w: number, h: number, back: Color, square?: { x: number; y: number; size: number; color: Color }) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const inside = square && x >= square.x && x < square.x + square.size && y >= square.y && y < square.y + square.size;
      px.set([...(inside ? square.color : back), 255], (y * w + x) * 4);
    }
  }
  return px;
}

// The GIF read back by another reader: each frame as it looks on the screen, and how long it shows (ms).
function read(bytes: Uint8Array) {
  const gif = new GifReader(bytes);
  const screen = new Uint8ClampedArray(gif.width * gif.height * 4);
  const frames = Array.from({ length: gif.numFrames() }, (_, i) => {
    gif.decodeAndBlitFrameRGBA(i, screen);
    const { delay, x, y, width, height } = gif.frameInfo(i);
    return { px: screen.slice(), ms: delay * 10, box: [x, y, width, height] };
  });
  return { gif, frames, at: (i: number, x: number, y: number) => [...frames[i].px.slice((y * gif.width + x) * 4, (y * gif.width + x) * 4 + 3)] };
}
const near = (a: number[], b: number[], by = 6) => a.every((v, i) => Math.abs(v - b[i]) <= by);

describe('createGifEncoder', () => {
  it('writes frames another reader sees as they were, looping for ever', async () => {
    const gif = createGifEncoder(40, 20);
    await gif.add(frame(40, 20, RED), 100);
    await gif.add(frame(40, 20, RED, { x: 5, y: 5, size: 6, color: WHITE }), 100);
    const out = read(await gif.finish());
    expect([out.gif.width, out.gif.height, out.gif.loopCount()]).toEqual([40, 20, 0]);
    expect(near(out.at(0, 7, 7), RED)).toBe(true);
    expect(near(out.at(1, 7, 7), WHITE)).toBe(true);
    expect(near(out.at(1, 30, 10), RED)).toBe(true);
    // Only the square is drawn the second time.
    expect(out.frames[1].box).toEqual([5, 5, 6, 6]);
  });

  it('keeps the colours of a last shot that never moves', async () => {
    const gif = createGifEncoder(32, 18);
    for (const c of [RED, LIME, YELLOW]) for (let i = 0; i < 5; i++) await gif.add(frame(32, 18, c), 1000 / 15);
    const out = read(await gif.finish());
    // Five the same are one frame that shows five times as long.
    expect(out.frames.map((f) => f.ms)).toEqual([330, 340, 330]);
    expect(near(out.at(0, 9, 9), RED) && near(out.at(1, 9, 9), LIME) && near(out.at(2, 9, 9), YELLOW)).toBe(true);
  });

  it('stays true to a picture with many colours, over many frames, and says how far it is', async () => {
    const [w, h] = [64, 48];
    const seen: number[] = [];
    const gif = createGifEncoder(w, h, (n) => seen.push(n));
    const picture = (t: number) => {
      const px = new Uint8ClampedArray(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        const light = 130 + 100 * Math.sin((i % w) / 9 + t / 5) * Math.cos(i / w / 20);
        px.set([light, light * 0.7, light * 0.4 + i / w, 255], i * 4);
      }
      return px;
    };
    const frames = Array.from({ length: 60 }, (_, t) => picture(t));
    // (Copies: the encoder writes over what it is given.)
    for (const f of frames) await gif.add(f.slice(), 1000 / 15);
    const out = read(await gif.finish());
    expect(out.frames).toHaveLength(60);
    expect(out.frames.reduce((ms, f) => ms + f.ms, 0)).toBe(4000);
    expect(seen).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
    for (const t of [0, 20, 59]) {
      let off = 0;
      for (let i = 0; i < w * h * 4; i++) if (i % 4 !== 3) off += Math.abs(out.frames[t].px[i] - frames[t][i]);
      expect(off / (w * h * 3)).toBeLessThan(4);
    }
  });
});

describe('the colours', () => {
  it('are the picture’s own when there are few', () => {
    const counts = emptyCounts();
    for (const c of [RED, LIME, YELLOW]) for (let i = 0; i < 10; i++) countPixel(counts, ...c);
    const colors = pickColors(counts);
    expect(colors.length / 3).toBe(3);
    const { find } = matcher(colors);
    for (const c of [RED, LIME, YELLOW]) {
      const at = find(matchKey(...c)) * 3;
      expect([...colors.slice(at, at + 3)]).toEqual(c);
    }
  });

  it('are never more than a GIF can have', () => {
    const counts = emptyCounts();
    for (let i = 0; i < 20000; i++) countPixel(counts, (i * 7) % 256, (i * 13) % 256, (i * 29) % 256);
    expect(pickColors(counts).length / 3).toBe(255);
  });
});
