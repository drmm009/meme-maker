import { describe, expect, it } from 'vitest';
import { LIME_TURN_SECONDS, limePicks, MOSAIC, mosaicTiles, RIND_INNER } from './limeTiles';
import { R_FLESH, R_RIND } from '../brand/limeGeometry';

describe('limePicks', () => {
  it("takes the lime's 28 templates from the app's catalog, each shown by a square inside its picture", () => {
    const picks = limePicks();
    expect(picks).toHaveLength(28);
    expect(new Set(picks.map((p) => p.template.id)).size).toBe(28);
    picks.forEach(({ template, crop, pixels }, i) => {
      // The app's own take turns with imgflip's, so each wedge still shows faces offline.
      expect(template.imageUrl).toMatch(i % 2 && i < 26 ? /^https:\/\/i\.imgflip\.com\// : /^\.\/images\//);
      expect(crop.x - crop.size / 2).toBeGreaterThanOrEqual(0);
      expect(crop.y - crop.size / 2).toBeGreaterThanOrEqual(0);
      expect(crop.x + crop.size / 2).toBeLessThanOrEqual(pixels[0]);
      expect(crop.y + crop.size / 2).toBeLessThanOrEqual(pixels[1]);
    });
  });

  it('leaves out a pick whose template is missing', () => {
    expect(limePicks([{ id: 'srk-kaash', name: 'Kaash', imageUrl: './images/k.jpg' }]).map((p) => p.template.id)).toEqual(['srk-kaash']);
    expect(limePicks([])).toEqual([]);
  });
});

describe('mosaicTiles', () => {
  it("fills the slice's round with tiles side by side, leaving out the corners past it", () => {
    const tiles = mosaicTiles(28);
    const inside = (x: number, y: number) => Math.hypot(x, y) < R_RIND;
    for (const t of tiles) {
      expect(t.size).toBe(MOSAIC.size);
      // Every tile reaches into the round.
      const nx = Math.max(Math.abs(t.x) - t.size / 2, 0);
      const ny = Math.max(Math.abs(t.y) - t.size / 2, 0);
      expect(inside(nx, ny)).toBe(true);
    }
    // Every point of the round is under a tile.
    for (let x = -63; x <= 63; x += 3)
      for (let y = -63; y <= 63; y += 3)
        if (inside(x, y)) expect(tiles.some((t) => Math.abs(x - t.x) <= t.size / 2 && Math.abs(y - t.y) <= t.size / 2)).toBe(true);
    expect(tiles.length).toBeLessThan(MOSAIC.across ** 2);
  });

  it('never puts the same template beside, above or below itself', () => {
    const tiles = mosaicTiles(28);
    for (const a of tiles)
      for (const b of tiles)
        if (a !== b && Math.hypot(a.x - b.x, a.y - b.y) <= MOSAIC.size) expect(a.pick).not.toBe(b.pick);
    expect(new Set(tiles.map((t) => t.pick)).size).toBe(28);
    expect(mosaicTiles(0).every((t) => t.pick === 0)).toBe(true);
  });
});

describe("the lime's cut", () => {
  it("starts its thin rind past the wedges' edge, a line between as wide as the gaps, and turns slowly", () => {
    expect(RIND_INNER - R_FLESH).toBeCloseTo(4);
    expect(R_RIND - RIND_INNER).toBeGreaterThan(3);
    expect(R_RIND - RIND_INNER).toBeLessThan(6);
    expect(LIME_TURN_SECONDS).toBeGreaterThanOrEqual(30);
  });
});
