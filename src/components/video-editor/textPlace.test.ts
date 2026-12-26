import { describe, expect, it } from 'vitest';
import { resizedPlace } from './textPlace';

const canvas = { width: 800, height: 450 };
const at = (x: number, y: number, more = {}) => ({ x, y, rotation: 0, ...more });

describe('resizedPlace', () => {
  it('grows a text about its middle, or from the side it is aligned to', () => {
    expect(resizedPlace(at(300, 200), { width: 200, height: 50 }, { width: 300, height: 100 }, canvas)).toEqual({ x: 250, y: 175 });
    expect(resizedPlace(at(300, 200, { align: 'left' }), { width: 200, height: 50 }, { width: 300, height: 50 }, canvas)).toEqual({ x: 300, y: 200 });
    expect(resizedPlace(at(300, 200, { align: 'right' }), { width: 200, height: 50 }, { width: 300, height: 50 }, canvas)).toEqual({ x: 200, y: 200 });
  });

  it('keeps one that was on the canvas on it, in the middle when it is too big to fit', () => {
    expect(resizedPlace(at(600, 10), { width: 180, height: 60 }, { width: 400, height: 200 }, canvas)).toEqual({ x: 400, y: 0 });
    expect(resizedPlace(at(600, 10), { width: 180, height: 60 }, { width: 700, height: 600 }, canvas)).toEqual({ x: 100, y: -75 });
  });

  it('leaves one partly off the canvas where it was put', () => {
    expect(resizedPlace(at(-100, 200), { width: 200, height: 50 }, { width: 300, height: 50 }, canvas)).toEqual({ x: -150, y: 200 });
  });

  it('knows a turned text by its own height and width', () => {
    // On its side at the right edge: its height is what reaches across.
    const place = resizedPlace(at(780, 100, { rotation: 90 }), { width: 200, height: 60 }, { width: 200, height: 120 }, canvas);
    expect(place.x).toBeCloseTo(800);
    expect(place.y).toBeCloseTo(100);
  });
});
