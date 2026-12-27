import { describe, it, expect } from 'vitest';
import { cardShape, NARROWEST, wallColumns, WIDEST, WIDEST_RANKED } from './templateShape';

describe('templateShape', () => {
  it("is the picture's own shape, held between the narrowest and the widest card", () => {
    expect(cardShape({ width: 1200, height: 1000 })).toBeCloseTo(1.2);
    expect(cardShape({ width: 300, height: 1200 })).toBe(NARROWEST);
    expect(cardShape({ width: 1024, height: 419 })).toBe(WIDEST);
    expect(cardShape({ width: 1024, height: 419 }, WIDEST_RANKED)).toBe(WIDEST_RANKED);
  });

  it('is square where the size is unknown, and for a social card, whose preview is', () => {
    expect(cardShape({})).toBe(1);
    expect(cardShape({ width: 600, height: 0 })).toBe(1);
    expect(cardShape({ width: 600, height: 300, previewUrl: './tweet.svg' })).toBe(1);
  });

  it('deals each template to the shortest column, the first ones along the top', () => {
    const tall = { id: 'tall', width: 72, height: 100 };
    const wide = (id: string) => ({ id, width: 160, height: 100 });
    const columns = wallColumns([tall, wide('a'), wide('b'), wide('c')], 2);
    expect(columns.map((c) => c.map((t) => t.id))).toEqual([['tall', 'c'], ['a', 'b']]);
  });

  it('leaves the ones already placed where they are when more come', () => {
    const items = Array.from({ length: 9 }, (_, i) => ({ id: i, width: 100 + i * 13, height: 100 }));
    const first = wallColumns(items.slice(0, 5), 3);
    const more = wallColumns(items, 3);
    more.forEach((column, c) => expect(column.slice(0, first[c].length)).toEqual(first[c]));
  });
});
