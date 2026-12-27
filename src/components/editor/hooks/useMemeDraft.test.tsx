// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { MemeDraft } from '../../../utils/memeDraftStore';
import type { MemeDocument, MemeEditorState } from '../store/useMemeEditorStore';
import type { EditorMode } from '../editorModes';

const io = vi.hoisted(() => ({
  saved: null as unknown,
  saves: [] as MemeEditorState[],
  loaded: [] as string[],
  saveModes: [] as string[],
}));
vi.mock('../../../utils/memeDraftStore', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  loadMemeDraft: async (mode: string) => { io.loaded.push(mode); return io.saved; },
  saveMemeDraft: async (state: MemeEditorState, mode: string) => { io.saves.push(state); io.saveModes.push(mode); },
}));

// Tests share a module cache (isolate: false): load the hook fresh, so it uses this file's mock.
vi.resetModules();
const { useMemeDraft } = await import('./useMemeDraft');
const { createMemeEditorStore, MemeEditorStoreContext } = await import('../store/useMemeEditorStore');

const template = { id: 't', name: 'Drake', url: 'https://example.test/drake.png' };
const savedDraft = {
  savedAt: Date.now() - 5 * 60000,
  document: { activeTemplate: { id: 'old', name: 'Old one', url: 'https://example.test/old.png' }, captions: [{ id: 'c', text: 'SAVED', x: 0.5, y: 0.2 }], stickers: [], imageLayers: [] } as Partial<MemeDocument>,
  media: {},
} as unknown as MemeDraft & { document: Partial<MemeDocument> };

const setup = (opts: { restored?: boolean; made?: boolean; getMode?: () => EditorMode } = {}) => {
  const store = createMemeEditorStore(template);
  const onRestore = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => <MemeEditorStoreContext.Provider value={store}>{children}</MemeEditorStoreContext.Provider>;
  const hook = renderHook(() => useMemeDraft({ restored: false, onRestore, ...opts }), { wrapper });
  return { store, onRestore, ...hook };
};

beforeEach(() => {
  io.saved = null;
  io.saves = [];
  io.loaded = [];
  io.saveModes = [];
});
afterEach(() => vi.useRealTimers());

describe('useMemeDraft', () => {
  it('offers the saved draft and restores its document', async () => {
    io.saved = savedDraft;
    const { result, onRestore } = setup();
    await act(async () => {});
    expect(result.current.offer).toEqual({ savedAt: savedDraft.savedAt, name: 'Old one', layers: 1 });
    act(() => result.current.restore());
    expect(onRestore).toHaveBeenCalledWith(savedDraft.document, 'full');
  });

  it('makes no offer in a restored session', async () => {
    io.saved = savedDraft;
    const { result } = setup({ restored: true });
    await act(async () => {});
    expect(result.current.offer).toBeNull();
  });

  it('keeps what a maker has just made before anything on it is changed', async () => {
    vi.useFakeTimers();
    setup({ restored: true, made: true, getMode: () => 'ai' });
    await act(async () => { vi.advanceTimersByTime(1100); });
    expect(io.saveModes).toEqual(['ai']);
    // Not one that was only opened again.
    io.saveModes = [];
    setup({ restored: true });
    await act(async () => { vi.advanceTimersByTime(1100); });
    expect(io.saveModes).toEqual([]);
  });

  it('saves after an edit, not on setup, and the edit withdraws the offer', async () => {
    io.saved = savedDraft;
    vi.useFakeTimers();
    const { result, store } = setup();
    await act(async () => {});
    // Setup-style changes without an undo step don't count.
    act(() => store.getState().setActiveTemplate({ ...template }));
    await act(async () => { vi.advanceTimersByTime(2000); });
    expect(io.saves).toHaveLength(0);
    expect(result.current.offer).not.toBeNull();

    act(() => {
      store.getState().setCaptions((c) => [...c, { id: 'new', text: 'NEW', x: 0.5, y: 0.5 }]);
      store.getState().pushHistory();
    });
    expect(result.current.offer).toBeNull();
    await act(async () => { vi.advanceTimersByTime(1200); });
    expect(io.saves).toHaveLength(1);
    expect(io.saves[0].captions.at(-1)?.text).toBe('NEW');
  });

  it("offers the mode's own draft, restores into that mode, and saves under the mode it is in now", async () => {
    io.saved = savedDraft;
    vi.useFakeTimers();
    let mode: EditorMode = 'sticker';
    const { result, store, onRestore } = setup({ getMode: () => mode });
    await act(async () => {});
    expect(io.loaded).toEqual(['sticker']);
    act(() => result.current.restore());
    expect(onRestore).toHaveBeenCalledWith(savedDraft.document, 'sticker');
    // After Full editor, edits are the full editor's draft.
    mode = 'full';
    act(() => {
      store.getState().setCaptions([]);
      store.getState().pushHistory();
    });
    await act(async () => { vi.advanceTimersByTime(1200); });
    expect(io.saveModes).toEqual(['full']);
  });

  it('saves a pending edit on unmount', async () => {
    vi.useFakeTimers();
    const { store, unmount } = setup();
    act(() => {
      store.getState().setCaptions([]);
      store.getState().pushHistory();
    });
    unmount();
    expect(io.saves).toHaveLength(1);
  });
});

describe('createMemeEditorStore with a restored document', () => {
  it('starts from the document instead of the template, with no undo steps', () => {
    const store = createMemeEditorStore(template, savedDraft.document);
    expect(store.getState().captions).toEqual(savedDraft.document.captions);
    expect(store.getState().activeTemplate?.id).toBe('old');
    expect(store.temporal.getState().pastStates).toHaveLength(0);
  });
});
