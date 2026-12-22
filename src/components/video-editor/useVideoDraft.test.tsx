// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import type { DraftSession } from '../../utils/draftHistory';
import type { VideoProject } from '../../model/videoProject';
import type { NewClip } from '../../store/useVideoEditorStore';

// The video draft's auto-save (useVideoDraft), its store (IndexedDB, not in tests) replaced. Other
// test files load the store, so it is mocked for this file's own imports.
const saveVideoDraft = vi.fn((_state: Partial<VideoProject>, _session?: DraftSession) => Promise.resolve());
let useVideoDraft: typeof import('./useVideoDraft').useVideoDraft;
let useEditorStore: typeof import('../../store/useVideoEditorStore').useEditorStore;

beforeAll(async () => {
  vi.resetModules();
  vi.doMock('../../utils/videoDraftStore', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    saveVideoDraft,
    loadVideoDraft: () => Promise.resolve(null),
    listRecentVideoDrafts: () => Promise.resolve([]),
    promoteRecentVideoDraft: () => Promise.resolve(),
  }));
  ({ useVideoDraft } = await import('./useVideoDraft'));
  ({ useEditorStore } = await import('../../store/useVideoEditorStore'));
});

afterAll(() => {
  vi.doUnmock('../../utils/videoDraftStore');
  vi.resetModules();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  saveVideoDraft.mockClear();
});

const clip: NewClip = { type: 'image', url: 'https://example.test/a.png', name: 'A' };

describe('useVideoDraft', () => {
  it('saves a change the person made (an undo step), not one loaded with its history cleared', async () => {
    vi.useFakeTimers();
    useEditorStore.getState().clearItems();
    useEditorStore.temporal.getState().clear();
    renderHook(() => useVideoDraft());

    // A video opened from My Studio or a restored draft: set, then its history cleared.
    act(() => {
      useEditorStore.setState({ items: [{ type: 'image', url: 'https://example.test/a.png', name: 'A', id: 'loaded', startMs: 0, endMs: 3000 }] });
      useEditorStore.temporal.getState().clear();
    });
    await act(async () => { vi.advanceTimersByTime(1000); });
    expect(saveVideoDraft).not.toHaveBeenCalled();

    // An edit: saved, the session's first save carrying the session (to keep the draft it replaces).
    act(() => useEditorStore.getState().addItem(clip));
    await act(async () => { vi.advanceTimersByTime(1000); });
    expect(saveVideoDraft).toHaveBeenCalledTimes(1);
    expect(saveVideoDraft.mock.calls[0][1]).toMatchObject({ start: expect.any(Number) });
  });
});
