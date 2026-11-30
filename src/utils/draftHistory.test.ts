import { describe, it, expect } from 'vitest';
import { keepsPrevious, overflowDrafts, staleDrafts } from './draftHistory';

describe('draftHistory', () => {
  it('keeps a draft from before this session, unless it is the one this session continues', () => {
    expect(keepsPrevious({ savedAt: 100 }, 200)).toBe(true);
    // Saved during this session: this session's own work, not kept twice.
    expect(keepsPrevious({ savedAt: 250 }, 200)).toBe(false);
    // The draft restored into this session carries on as the current one.
    expect(keepsPrevious({ savedAt: 100 }, 200, 100)).toBe(false);
    // Restoring an older draft: the current one (saved at 150) is kept.
    expect(keepsPrevious({ savedAt: 150 }, 200, 100)).toBe(true);
    expect(keepsPrevious(null, 200)).toBe(false);
  });

  it('drops the oldest past the limit', () => {
    const list = [{ id: 'a', savedAt: 1 }, { id: 'c', savedAt: 3 }, { id: 'b', savedAt: 2 }, { id: 'd', savedAt: 4 }];
    expect(overflowDrafts(list, 2)).toEqual(['b', 'a']);
    expect(overflowDrafts(list, 5)).toEqual([]);
  });

  it('keeps the newest few always, then others while they are recent, up to a limit', () => {
    const day = 24 * 60 * 60 * 1000;
    const now = 100 * day;
    const at = (id: string, daysAgo: number) => ({ id, savedAt: now - daysAgo * day });
    const opts = { keep: 2, max: 5, maxAgeMs: 3 * day, now };
    // Two old ones: kept, however old.
    expect(staleDrafts([at('a', 30), at('b', 20)], opts)).toEqual([]);
    // A third, old: goes; a third, recent: stays.
    expect(staleDrafts([at('a', 0.1), at('b', 0.2), at('c', 10)], opts)).toEqual(['c']);
    expect(staleDrafts([at('a', 0.1), at('b', 0.2), at('c', 1)], opts)).toEqual([]);
    // Never more than five.
    const many = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7].map((d, i) => at(`d${i}`, d));
    expect(staleDrafts(many, opts)).toEqual(['d5', 'd6']);
  });
});
