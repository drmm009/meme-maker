import { describe, expect, it } from 'vitest';
import {
  buildPieces,
  frameAt,
  GAP,
  LIME_SECONDS,
  mixShapes,
  NP,
  PIECES,
  PIECE_CENTER,
  pieceTransform,
  R_RIND,
  resample,
  SEGMENTS,
  segmentOutline,
  staticSliceMarkup,
  type Shape,
} from './limeGeometry';
import favicon from '../../../public/favicon.svg?raw';
import appIcon from '../../../public/app-icon.svg?raw';

describe('slice geometry', () => {
  const pieces = buildPieces();

  it('cuts the 8 segments in two: 16 pieces evenly round the circle', () => {
    expect(SEGMENTS).toBe(8);
    expect(pieces).toHaveLength(PIECES);
    expect(PIECES).toBe(16);
    const step = (2 * Math.PI) / PIECES;
    pieces.forEach((p, i) => expect(p.angle).toBeCloseTo(step * (i + 0.5)));
  });

  it('gives every stage of every layer the same number of points, so they morph point for point', () => {
    for (const p of pieces) {
      for (const layer of [p.rind, p.pith, p.flesh]) {
        expect(layer).toHaveLength(5); // wedge, dot, petal, star, wedge
        for (const shape of layer) {
          expect(shape).toHaveLength(NP);
          for (const [x, y] of shape) expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
        }
        expect(layer[4]).toBe(layer[0]);
      }
    }
  });

  it('puts the rind of a whole piece back on the slice’s edge', () => {
    // The first rind point (the outer middle) lies on the rind's circle, along the piece's own +x.
    const [x, y] = pieces[0].rind[0][0];
    expect(PIECE_CENTER + x).toBeCloseTo(R_RIND, 0);
    expect(y).toBeCloseTo(0, 1);
  });

  it('keeps each segment inside its own wedge, the gap clear on both walls', () => {
    const angle = (2 * Math.PI) / SEGMENTS;
    for (let s = 0; s < SEGMENTS; s++) {
      for (const [x, y] of segmentOutline(s)) {
        for (const wall of [s * angle, (s + 1) * angle]) {
          // Distance from the wall's line through the center.
          const d = Math.abs(Math.cos(wall) * y - Math.sin(wall) * x);
          expect(d).toBeGreaterThanOrEqual(GAP / 2 - 0.01);
        }
      }
    }
  });

  it('resamples a square into evenly spaced points', () => {
    const square: Shape = [
      [0, 0],
      [4, 0],
      [4, 4],
      [0, 4],
    ];
    const out = resample(square, 8);
    expect(out).toHaveLength(8);
    expect(out[1][0]).toBeCloseTo(2);
    expect(out[2]).toEqual([4, 0]);
  });

  it('mixes two shapes part of the way', () => {
    const a: Shape = [[0, 0]];
    const b: Shape = [[10, 20]];
    expect(mixShapes(a, b, 0)).toBe(a);
    expect(mixShapes(a, b, 1)).toBe(b);
    expect(mixShapes(a, b, 0.5)).toEqual([[5, 10]]);
  });

  it('is the slice in public/favicon.svg and public/app-icon.svg', () => {
    for (const svg of [favicon, appIcon]) expect(svg).toContain(staticSliceMarkup());
  });
});

describe('slice timeline', () => {
  const isWhole = (t: number) => {
    const f = frameAt(t);
    return (
      f.rotate === 0 &&
      f.scale === 1 &&
      f.lineOpacity === 0 &&
      f.detailOpacity === 1 &&
      f.pieces.every((p) => p.dist === 0 && p.scale === 1 && p.mix === 0 && p.from === 0 && p.to === 0)
    );
  };

  it('starts and ends whole and still, with its details shown', () => {
    expect(isWhole(0)).toBe(true);
    expect(isWhole(LIME_SECONDS)).toBe(true);
    expect(isWhole(-1)).toBe(true);
    expect(frameAt(LIME_SECONDS - 0.01).detailOpacity).toBe(1);
  });

  it('flies the pieces out, small, while they morph, with the details hidden', () => {
    const f = frameAt(2);
    expect(f.detailOpacity).toBe(0);
    for (const p of f.pieces) {
      expect(p.dist).toBe(34);
      expect(p.scale).toBeCloseTo(0.36);
      expect(p.to).toBe(p.from + 1);
    }
  });

  it('turns the ring while they morph and brings the pieces home by the end', () => {
    const mid = frameAt(3);
    expect(mid.rotate).toBeGreaterThan(0);
    expect(mid.rotate).toBeLessThan(360);
    const joined = frameAt(LIME_SECONDS - 0.2);
    for (const p of joined.pieces) {
      expect(p.dist).toBe(0);
      expect(p.scale).toBe(1);
    }
  });

  it('places a piece with a transform the SVG understands', () => {
    const t = pieceTransform(0, { dist: 0, scale: 1, from: 0, to: 0, mix: 0 });
    expect(t).toBe(`translate(${PIECE_CENTER.toFixed(2)} 0.00) rotate(0.00) scale(1.000)`);
  });
});
