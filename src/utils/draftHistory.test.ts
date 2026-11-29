import { describe, it, expect } from 'vitest';
import { keepsPrevious, overflowDrafts } from './draftHistory';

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
});
