import { describe, expect, it } from 'vitest';
import { blobs, edgeAlpha, seenBox, subjectConfidence, subjectShares, withoutSpecks } from './photoCutout';

const f = (v: number[]) => Float32Array.from(v);
const u = (v: number[]) => Uint8Array.from(v);
const round = (a: Float32Array) => Array.from(a).map((v) => +v.toFixed(2));

describe('photo cut-out', () => {
  it('says how much of the photo is something, and how much of that is people', () => {
    // Pixels: background, person, person, dog (DeepLab: 0 background, 15 person, 12 dog).
    expect(subjectShares(u([0, 15, 15, 12]))).toEqual({ subject: 0.75, people: 2 / 3 });
    expect(subjectShares(u([0, 0, 0, 0]))).toEqual({ subject: 0, people: 0 });
    expect(subjectShares(new Uint8Array(0))).toEqual({ subject: 0, people: 0 });
  });

  it('finds the box round what can be seen, a stray speck and the faintest edge aside', () => {
    // 200 x 100, see-through but for a 60 x 30 thing at 50, 20, a wisp round it and a speck far off.
    const [w, h] = [200, 100];
    const pixels = new Uint8ClampedArray(w * h * 4);
    const paint = (x0: number, y0: number, pw: number, ph: number, alpha: number) => {
      for (let y = y0; y < y0 + ph; y++) for (let x = x0; x < x0 + pw; x++) pixels[(y * w + x) * 4 + 3] = alpha;
    };
    paint(40, 10, 80, 50, 20);
    paint(50, 20, 60, 30, 255);
    paint(190, 90, 1, 1, 255);
    // Two pixels of room each way.
    expect(seenBox(pixels, w, h)).toEqual({ x: 48, y: 18, width: 64, height: 34 });
    expect(seenBox(new Uint8ClampedArray(w * h * 4), w, h)).toBeNull();
    // Filling the picture, it is the picture.
    pixels.fill(255);
    expect(seenBox(pixels, w, h)).toEqual({ x: 0, y: 0, width: w, height: h });
  });

  it('finds the separate things in a picture', () => {
    // 4 x 2: a blob on the left, background, a blob on the right.
    const { labels, count } = blobs(u([15, 15, 0, 8, 15, 0, 0, 8]), 4, 2);
    expect(count).toBe(2);
    expect(Array.from(labels)).toEqual([1, 1, 0, 2, 1, 0, 0, 2]);
  });

  it('keeps everything that is not background without the people model', () => {
    const general = { width: 4, height: 1, classes: u([0, 12, 12, 12]), background: f([0.9, 0.2, 0.5, 0]) };
    expect(round(subjectConfidence(general))).toEqual([0.1, 0.8, 0.5, 1]);
  });

  it('takes people from the people model, and keeps a pet beside them that General calls a person', () => {
    // 5 x 1: a person, a gap, a cat that General wrongly calls a person, background.
    const general = { width: 5, height: 1, classes: u([15, 15, 0, 15, 0]), background: f([0.3, 0.2, 0.9, 0.25, 0.95]) };
    // The People model: sure about the person, rightly not about the cat.
    const peopleBackground = f([0.02, 0.05, 0.98, 0.97, 0.99]);
    expect(round(subjectConfidence(general, peopleBackground))).toEqual([0.98, 0.95, 0.02, 0.75, 0.01]);
  });

  it("uses the people model's edge for a blob that is a person", () => {
    // General's sloppy halo joined to the person: the People model's background wins there.
    const general = { width: 3, height: 1, classes: u([15, 15, 15]), background: f([0.1, 0.1, 0.4]) };
    const peopleBackground = f([0.01, 0.02, 0.99]);
    expect(round(subjectConfidence(general, peopleBackground))).toEqual([0.99, 0.98, 0.01]);
  });

  it('ignores a people mask of another size', () => {
    const general = { width: 4, height: 1, classes: u([0, 15, 0, 15]), background: f([1, 0, 1, 0]) };
    expect(round(subjectConfidence(general, new Float32Array(9)))).toEqual([0, 1, 0, 1]);
  });

  it('drops a speck apart from the subject, and keeps a second thing of some size', () => {
    // 40 x 10: a subject 20 wide on the left, a thing 6 wide on the right, a speck of two pixels between them.
    const [w, h] = [40, 10];
    const c = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) c[y * w + x] = x < 20 || x > 33 ? 0.9 : 0.1;
    c[5 * w + 26] = 0.9;
    c[5 * w + 27] = 0.45;
    const out = withoutSpecks(c, w, h);
    expect(out[5 * w + 26]).toBe(0);
    expect(out[5 * w + 27]).toBe(0);
    expect(out[5 * w + 3]).toBeCloseTo(0.9);
    expect(out[5 * w + 36]).toBeCloseTo(0.9);
    expect(out[5 * w + 24]).toBeCloseTo(0.1);
  });

  it('turns confidence into a smooth edge', () => {
    expect(edgeAlpha(0)).toBe(0);
    expect(edgeAlpha(0.35)).toBe(0);
    expect(edgeAlpha(0.5)).toBeCloseTo(0.5);
    expect(edgeAlpha(0.65)).toBe(1);
    expect(edgeAlpha(1)).toBe(1);
  });
});
