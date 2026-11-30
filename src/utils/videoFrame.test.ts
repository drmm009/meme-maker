import { describe, it, expect } from 'vitest';
import { fitUnderFrame, frameFit, frameHole } from './videoFrame';
import { bandsOn } from './videoBands';

const off = { enabled: false, bgColor: '#000000', height: 120 };

describe('videoFrame', () => {
  it("leaves Caption's rounded hole below its header bar, the margins a share of the width", () => {
    const header = { enabled: true, bgColor: '#ffffff', height: 100 };
    expect(frameHole({ id: 'caption', color: '#ffffff' }, header, off, 800, 450)).toEqual({ x: 28, y: 128, width: 744, height: 294, radius: 28 });
    // At an export's size (unit: pixels per stage unit), the bar scales with it.
    expect(frameHole({ id: 'caption', color: '#ffffff' }, header, off, 1600, 900, 2)).toEqual({ x: 56, y: 256, width: 1488, height: 588, radius: 56 });
  });

  it("gives the Poster its room under the picture, and nothing without a frame", () => {
    expect(frameHole({ id: 'poster', color: '#000000' }, off, off, 800, 600)).toEqual({ x: 64, y: 48, width: 672, height: 384, radius: 0 });
    expect(frameHole(null, off, off, 800, 600)).toBeNull();
  });

  it('puts the bars layer in the draw order for a frame alone', () => {
    expect(bandsOn(off, off)).toBe(false);
    expect(bandsOn(off, off, { id: 'polaroid', color: '#ffffff' })).toBe(true);
  });

  it('fits the picture between the bars over the hole, as the image editor covers its frame', () => {
    const header = { enabled: true, bgColor: '#ffffff', height: 100 };
    const fit = frameFit({ id: 'caption', color: '#ffffff' }, header, off, 800, 450);
    // 800 x 350 between the bars, scaled to cover the 744 x 294 hole and centred on it.
    expect(fit?.scale).toBeCloseTo(0.93);
    expect(fit?.x).toBeCloseTo(28);
    expect(fit?.y).toBeCloseTo(128 + (294 - 350 * 0.93) / 2 - 100 * 0.93);
    // A clip filling the picture area lands over the hole.
    const clip = fitUnderFrame({ x: 0, y: 100, width: 800, height: 350 }, fit);
    expect(clip.x).toBeCloseTo(28);
    expect(clip.width).toBeCloseTo(744);
    expect(clip.y + clip.height / 2).toBeCloseTo(128 + 294 / 2);
    expect(frameFit(null, header, off, 800, 450)).toBeNull();
  });
});
