// Writes a looping GIF in the browser, frame by frame, with no video engine to download. Frames are kept until they
// are given colours together: up to a second or few at a time, or up to where the picture cuts to another. After the
// first, a frame draws only what has changed since, so a still background costs next to nothing.
import { countPixel, emptyCounts, matchKey, matcher, pickColors } from './gifPalette';
import type { Counts, Matcher } from './gifPalette';

// At most this many frames share their colours (and wait in memory for them).
const GROUP = 15;
// A frame this different from the one before (of 255, on average) is another shot: it gets colours of its own.
const CUT = 32;
// A pixel this close to what is already there (red, green and blue together, of 765) is left as it is: closer in the
// dark, where the eye sees more.
const SAME = 14;
const SAME_DARK = 8;
const DARK = 160;
// The most a pixel is moved from its colour to blend into the few there are, in a pattern that stays put (Bayer's).
const BLEND = 6;
const CLEAR = 255;

const PATTERN = Int8Array.from({ length: 64 }, (_, i) => {
  const [x, y] = [i & 7, i >> 3];
  let v = 0;
  for (let bit = 0; bit < 3; bit++) v = (v << 2) | ((((x ^ y) >> bit) & 1) << 1) | ((y >> bit) & 1);
  return Math.round(((v + 0.5) / 64 - 0.5) * BLEND);
});

// Bytes one after another, making room as they come.
class Bytes {
  data = new Uint8Array(1 << 16);
  size = 0;
  add(...bytes: number[]): void {
    for (const b of bytes) this.put(b);
  }
  put(byte: number): void {
    if (this.size === this.data.length) {
      const larger = new Uint8Array(this.data.length * 2);
      larger.set(this.data);
      this.data = larger;
    }
    this.data[this.size++] = byte;
  }
  word(n: number): void {
    this.add(n & 255, (n >> 8) & 255);
  }
}

const TABLE = 1 << 14;
const keys = new Int32Array(TABLE);
const codes = new Uint16Array(TABLE);

// The pixels' numbers packed as GIF does (LZW, in blocks of up to 255 bytes).
function pack(out: Bytes, pixels: Uint8Array, count: number): void {
  const [clear, end] = [256, 257];
  let next = end + 1;
  let width = 9;
  let bits = 0;
  let held = 0;
  let block = out.size;
  out.put(8);
  block = out.size;
  out.put(0);
  const send = (code: number) => {
    held |= code << bits;
    bits += width;
    while (bits >= 8) {
      out.put(held & 255);
      held >>>= 8;
      bits -= 8;
      if (out.size - block === 256) {
        out.data[block] = 255;
        block = out.size;
        out.put(0);
      }
    }
  };
  keys.fill(-1);
  send(clear);
  let run = pixels[0];
  for (let i = 1; i < count; i++) {
    const pixel = pixels[i];
    const key = (run << 8) | pixel;
    let slot = (key * 2654435761) >>> 18;
    while (keys[slot] !== -1 && keys[slot] !== key) slot = (slot + 1) & (TABLE - 1);
    if (keys[slot] === key) {
      run = codes[slot];
      continue;
    }
    send(run);
    if (next === 4096) {
      send(clear);
      next = end + 1;
      width = 9;
      keys.fill(-1);
    } else {
      if (next >= 1 << width) width += 1;
      keys[slot] = key;
      codes[slot] = next++;
    }
    run = pixel;
  }
  send(run);
  send(end);
  if (bits > 0) out.put(held & 255);
  out.data[block] = out.size - block - 1;
  if (out.data[block] > 0) out.put(0);
}

// Lets the page draw and answer between frames (a message, not a timer: those wait a second each while it is hidden).
const breathe = () => new Promise<void>((resolve) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    port1.close();
    resolve();
  };
  port2.postMessage(0);
});

interface Waiting { pixels: Uint32Array; ms: number }

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

// How different two frames are, 0 to 255, from a pixel in every 37.
function difference(a: Uint32Array, b: Uint32Array): number {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < a.length; i += 37) {
    const [v, w] = [a[i], b[i]];
    sum += Math.abs((v & 255) - (w & 255)) + Math.abs(((v >> 8) & 255) - ((w >> 8) & 255)) + Math.abs(((v >> 16) & 255) - ((w >> 16) & 255));
    n += 3;
  }
  return sum / n;
}

// Leaves in a frame only what differs from what is `shown` (the rest made see-through), which moves on with it, and
// counts those pixels' colours: all of the first frame's, and one in three after, which is plenty.
function keepChanges(frame: Uint32Array, shown: Uint32Array, first: boolean, counts: Counts): void {
  let turn = 0;
  for (let i = 0; i < frame.length; i++) {
    const v = frame[i];
    const w = shown[i];
    const r = v & 255;
    const g = (v >> 8) & 255;
    const b = (v >> 16) & 255;
    if (!first && (v === w || Math.abs(r - (w & 255)) + Math.abs(g - ((w >> 8) & 255)) + Math.abs(b - ((w >> 16) & 255)) <= (r + g + b < DARK ? SAME_DARK : SAME))) {
      frame[i] = 0;
      continue;
    }
    shown[i] = v;
    if (first || turn === 0) countPixel(counts, r, g, b);
    turn = turn === 2 ? 0 : turn + 1;
  }
}

export interface GifEncoder {
  /** The next frame (red, green, blue, alpha per pixel, as ImageData has them; it is written over) and how long it shows. */
  add(pixels: Uint8ClampedArray, ms: number): Promise<void>;
  /** The GIF, once every frame is in. */
  finish(): Promise<Uint8Array<ArrayBuffer>>;
}

/** A GIF `width` x `height` that loops for ever. `onWritten` hears how many frames are done, as they are; it may throw, to stop. */
export function createGifEncoder(width: number, height: number, onWritten?: (frames: number) => void): GifEncoder {
  const size = width * height;
  const out = new Bytes();
  // What is on the screen: each pixel as it was when last drawn.
  const shown = new Uint32Array(size);
  const indexed = new Uint8Array(size);
  let waiting: Waiting[] = [];
  let written = 0;
  // Time is kept in hundredths of a second: what is lost in rounding a frame goes to the next.
  let clock = 0;
  let told = 0;
  let lastDelay = -1;

  const table = (colors: Uint8Array) => {
    for (let i = 0; i < 768; i++) out.put(colors[i] ?? 0);
  };

  const write = (frame: Uint32Array, { known, find }: Matcher, own: Uint8Array | null, ms: number) => {
    clock += ms / 10;
    const delay = Math.round(clock) - told;
    told += delay;
    // The part of the picture that changed.
    let [x0, y0, x1, y1] = [width, height, -1, -1];
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0; x < width; x++, i++) {
        if (frame[i] === 0) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        y1 = y;
      }
    }
    if (x1 < 0) {
      // Nothing new in it: the frame before stays on for longer.
      const longer = out.data[lastDelay] + (out.data[lastDelay + 1] << 8) + delay;
      out.data[lastDelay] = longer & 255;
      out.data[lastDelay + 1] = (longer >> 8) & 255;
      return;
    }
    let n = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0, i = y * width + x0; x <= x1; x++, i++) {
        const v = frame[i];
        if (v === 0) {
          indexed[n++] = CLEAR;
          continue;
        }
        const d = PATTERN[((y & 7) << 3) | (x & 7)];
        const key = matchKey(clamp((v & 255) + d), clamp(((v >> 8) & 255) + d), clamp(((v >> 16) & 255) + d));
        const color = known[key];
        indexed[n++] = color < 0 ? find(key) : color;
      }
    }
    // Kept on the screen under the next one; its clear pixels leave what is there.
    out.add(0x21, 0xf9, 4, (1 << 2) | 1);
    lastDelay = out.size;
    out.word(delay);
    out.add(CLEAR, 0, 0x2c);
    for (const v of [x0, y0, x1 - x0 + 1, y1 - y0 + 1]) out.word(v);
    out.put(own ? 0x87 : 0);
    if (own) table(own);
    pack(out, indexed, n);
  };

  // Gives the frames waiting their colours, and writes them.
  const flush = async () => {
    if (!waiting.length) return;
    const frames = waiting;
    waiting = [];
    const start = !written;
    const counts = emptyCounts();
    for (const [i, f] of frames.entries()) {
      keepChanges(f.pixels, shown, start && i === 0, counts);
      await breathe();
    }
    const colors = pickColors(counts);
    const nearest = matcher(colors);
    if (start) {
      for (const c of 'GIF89a') out.put(c.charCodeAt(0));
      out.word(width);
      out.word(height);
      out.add(0xf7, 0, 0);
      table(colors);
      out.add(0x21, 0xff, 11);
      for (const c of 'NETSCAPE2.0') out.put(c.charCodeAt(0));
      out.add(3, 1, 0, 0, 0);
    }
    for (const f of frames) {
      write(f.pixels, nearest, start ? null : colors, f.ms);
      written += 1;
      onWritten?.(written);
      await breathe();
    }
  };

  return {
    async add(pixels, ms) {
      const frame = new Uint32Array(pixels.buffer, pixels.byteOffset, size);
      const last = waiting.at(-1);
      if (last && (waiting.length >= GROUP || difference(last.pixels, frame) > CUT)) await flush();
      waiting.push({ pixels: frame, ms });
    },
    async finish() {
      await flush();
      out.put(0x3b);
      return out.data.slice(0, out.size);
    },
  };
}
