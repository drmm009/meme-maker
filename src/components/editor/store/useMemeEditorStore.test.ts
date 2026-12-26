import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  createMemeEditorStore,
  buildInitialDocument,
  HISTORY_LIMIT,
  HISTORY_DEBOUNCE_MS,
} from './useMemeEditorStore';
import type { EditorTemplate, MemeEditorStore } from './useMemeEditorStore';
import type { MemeCaption } from '../../../model/memeDocument';
import { as, stk } from '../../canvas/testing/fixtures';
import type { Drawing } from '../../canvas/render/sceneTypes';

const TEMPLATE: EditorTemplate = { id: 't1', name: 'Test', imageUrl: '/images/a.jpg' };
// A template with only the fields a test sets.
const tpl = (o: unknown) => as<EditorTemplate>(o);

const texts = (store: MemeEditorStore) => store.getState().captions.map((c) => c.text);
const canUndo = (store: MemeEditorStore) => store.temporal.getState().pastStates.length > 0;
const canRedo = (store: MemeEditorStore) => store.temporal.getState().futureStates.length > 0;

function addCaption(store: MemeEditorStore, text: string) {
  store.getState().setCaptions((caps) => [...caps, as<MemeCaption>({ id: `cap-${text}`, text })]);
  store.getState().pushHistory();
}

describe('buildInitialDocument', () => {
  it('gives a plain template TOP/BOTTOM captions at font size 50', () => {
    const doc = buildInitialDocument(TEMPLATE);
    expect(doc.captions.map((c) => [c.text, c.fontSize])).toEqual([['TOP TEXT', 50], ['BOTTOM TEXT', 50]]);
    // As wide as their words, wrapping near the picture's sides: a sentence isn't a thin column.
    expect(doc.captions.map((c) => [c.width, Boolean(c.hasCustomWidth)])).toEqual([[0.9, false], [0.9, false]]);
    expect(doc.activeTemplate).toBe(TEMPLATE);
    // Bands start black, their own colour, as the video editor's bars.
    expect(doc.canvasHeader).toEqual({ enabled: false, bgColor: '#000000', ownColor: true, height: 140 });
  });

  it('opens a sticker saved with its square as the number 1 on the 1:1 shape', () => {
    expect(buildInitialDocument(as<EditorTemplate>({ ...TEMPLATE, aspectRatio: 1 })).aspectRatio).toBe('1:1');
    expect(buildInitialDocument(as<EditorTemplate>({ ...TEMPLATE, aspectRatio: undefined })).aspectRatio).toBe('original');
  });

  it('creates one caption per text panel for native layouts', () => {
    const doc = buildInitialDocument({
      isNativeLayout: true,
      layoutDef: { id: '2-vert', slots: 2 },
      slotImages: ['TEXT_PANEL', '/images/b.jpg'],
    });
    expect(doc.captions).toHaveLength(1);
    expect(doc.captions[0]).toMatchObject({ text: 'ADD TEXT', x: 0.5, y: 0.25 });
    expect(doc.slotImages[0]).toMatch(/^data:image\/png/);
    expect(doc.slotImages[1]).toBe('/images/b.jpg');
  });

  it('selects the social card caption on social templates', () => {
    const doc = buildInitialDocument(tpl({ defaultCaptions: [{ id: 'tw', isTweetCard: true, text: 'hi' }] }));
    expect(doc.activeLayerId).toBe('tw');
  });

  it('stacks image layers, then stickers, then captions', () => {
    const doc = buildInitialDocument(tpl({
      imageLayers: [{ url: 'a' }],
      stickers: [{ emoji: 'x' }],
      captions: [{ text: 'c' }],
    }));
    expect(doc.imageLayers[0].zIndex).toBe(0);
    expect(doc.stickers[0].zIndex).toBe(1);
    expect(doc.captions[0].zIndex).toBe(2);
  });
});

describe('createMemeEditorStore', () => {
  let store: MemeEditorStore;

  beforeEach(() => {
    store = createMemeEditorStore(TEMPLATE);
  });

  afterEach(() => {
    store.getState().cancelPendingHistory();
    vi.useRealTimers();
  });

  it('setters accept a value or an updater', () => {
    store.getState().setCanvasFlipX(true);
    expect(store.getState().canvasFlipX).toBe(true);
    store.getState().setCanvasFlipX((v) => !v);
    expect(store.getState().canvasFlipX).toBe(false);
  });

  it('starts with nothing to undo or redo', () => {
    expect(canUndo(store)).toBe(false);
    expect(canRedo(store)).toBe(false);
  });

  it('does not record history for plain sets', () => {
    store.getState().setCaptions([]);
    expect(canUndo(store)).toBe(false);
  });

  it('undoes the canvas too: panel framing, background, size and filters', () => {
    const before = store.getState();
    const start = { bg: before.canvasBgColor, ratio: before.aspectRatio, filters: before.imageFilters };
    store.getState().setCanvasBgColor('#ff0000');
    store.getState().setCanvasBgGradient(['#000000', '#ffffff']);
    store.getState().setAspectRatio('9:16');
    store.getState().setImageFilters((f) => ({ ...f, brightness: 150 }));
    store.getState().setSlotTransforms([{ offsetX: 10, offsetY: 0, scale: 2 }]);
    store.getState().pushHistory();

    store.getState().undo();
    const after = store.getState();
    expect(after.canvasBgColor).toBe(start.bg);
    expect(after.canvasBgGradient).toBeNull();
    expect(after.aspectRatio).toBe(start.ratio);
    expect(after.imageFilters).toEqual(start.filters);
    expect(after.slotTransforms).toEqual([]);

    store.getState().redo();
    expect(store.getState().canvasBgColor).toBe('#ff0000');
    expect(store.getState().aspectRatio).toBe('9:16');
    expect(store.getState().imageFilters.brightness).toBe(150);
  });

  it('undoes and redoes checkpoints', () => {
    addCaption(store, 'A');
    addCaption(store, 'B');
    expect(texts(store)).toEqual(['TOP TEXT', 'BOTTOM TEXT', 'A', 'B']);

    store.getState().undo();
    expect(texts(store)).toEqual(['TOP TEXT', 'BOTTOM TEXT', 'A']);
    store.getState().undo();
    expect(texts(store)).toEqual(['TOP TEXT', 'BOTTOM TEXT']);
    expect(canUndo(store)).toBe(false);

    store.getState().redo();
    store.getState().redo();
    expect(texts(store)).toEqual(['TOP TEXT', 'BOTTOM TEXT', 'A', 'B']);
    expect(canRedo(store)).toBe(false);
  });

  it('undo back to the start restores the exact initial captions', () => {
    const initial = store.getState().captions;
    addCaption(store, 'A');
    store.getState().undo();
    expect(store.getState().captions).toEqual(initial);
  });

  it('a new checkpoint clears redo', () => {
    addCaption(store, 'A');
    store.getState().undo();
    expect(canRedo(store)).toBe(true);
    addCaption(store, 'B');
    expect(canRedo(store)).toBe(false);
    expect(texts(store)).toEqual(['TOP TEXT', 'BOTTOM TEXT', 'B']);
  });

  it('restores every history field but leaves selection alone', () => {
    store.getState().setActiveLayerId('cap-A');
    store.getState().setCanvasFlipX(true);
    store.getState().setDrawings([as<Drawing>({ points: [0, 0, 1, 1] })]);
    store.getState().setCanvasHeader((h) => ({ ...h, enabled: true }));
    store.getState().setActiveTemplate((t) => ({ ...t, imageUrl: '/swapped.jpg', originalUrl: '/images/a.jpg' }));
    store.getState().pushHistory();

    store.getState().undo();
    const s = store.getState();
    expect(s.canvasFlipX).toBe(false);
    expect(s.drawings).toEqual([]);
    expect(s.canvasHeader.enabled).toBe(false);
    expect(s.activeTemplate?.imageUrl).toBe('/images/a.jpg');
    expect(s.activeTemplate?.originalUrl).toBeUndefined();
    expect(s.activeLayerId).toBe('cap-A');
  });

  it('snapshots are copies, so later in-place edits do not leak into history', () => {
    addCaption(store, 'A');
    addCaption(store, 'B');
    store.getState().captions[2].text = 'MUTATED';
    store.getState().undo();
    expect(texts(store)).toEqual(['TOP TEXT', 'BOTTOM TEXT', 'A']);
  });

  it('keeps at most HISTORY_LIMIT undo steps', () => {
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) addCaption(store, `C${i}`);
    expect(store.temporal.getState().pastStates).toHaveLength(HISTORY_LIMIT);
  });

  it('debounced checkpoints group rapid edits into one step', () => {
    vi.useFakeTimers();
    for (const t of ['H', 'HE', 'HEY']) {
      store.getState().setCaptions((caps) => caps.map((c, i) => (i === 0 ? { ...c, text: t } : c)));
      store.getState().pushHistoryDebounced();
      vi.advanceTimersByTime(HISTORY_DEBOUNCE_MS / 2);
    }
    expect(canUndo(store)).toBe(false);
    vi.advanceTimersByTime(HISTORY_DEBOUNCE_MS);
    expect(store.temporal.getState().pastStates).toHaveLength(1);

    store.getState().undo();
    expect(texts(store)[0]).toBe('TOP TEXT');
  });

  it('undo takes back a change not yet recorded and nothing before it, and redo brings it back', () => {
    vi.useFakeTimers();
    addCaption(store, 'A');
    store.getState().setCaptions((caps) => caps.map((c, i) => (i === 0 ? { ...c, text: 'typing' } : c)));
    store.getState().pushHistoryDebounced();
    store.getState().undo();
    expect(texts(store)).toEqual(['TOP TEXT', 'BOTTOM TEXT', 'A']);
    // Nothing is left waiting to clear what can be redone.
    vi.advanceTimersByTime(HISTORY_DEBOUNCE_MS * 2);
    expect(canRedo(store)).toBe(true);
    store.getState().redo();
    expect(texts(store)).toEqual(['typing', 'BOTTOM TEXT', 'A']);
  });

  it('a change made after undoing is the last there is: redo has nothing to bring back over it', () => {
    vi.useFakeTimers();
    addCaption(store, 'A');
    store.getState().undo();
    store.getState().setCaptions((caps) => caps.map((c, i) => (i === 0 ? { ...c, text: 'typing' } : c)));
    store.getState().pushHistoryDebounced();
    store.getState().redo();
    expect(texts(store)).toEqual(['typing', 'BOTTOM TEXT']);
    expect(canRedo(store)).toBe(false);
  });

  it('records no step for a change that changes nothing, and keeps what can be redone', () => {
    addCaption(store, 'A');
    addCaption(store, 'B');
    store.getState().undo();
    store.getState().setCaptions((caps) => caps.map((c) => ({ ...c, strokeWidth: undefined })));
    store.getState().pushHistory();
    expect(store.temporal.getState().pastStates).toHaveLength(1);
    expect(canRedo(store)).toBe(true);
  });

  it('nudgeLayer moves the matching caption, sticker or image layer', () => {
    vi.useFakeTimers();
    store.getState().setStickers([{ id: 'stk', x: 0.2, y: 0.2 }]);
    const top = store.getState().captions[0];
    store.getState().nudgeLayer(top.id, 0.01, -0.02);
    store.getState().nudgeLayer('stk', 0.1, 0);
    store.getState().nudgeLayer('missing', 1, 1);
    expect(store.getState().captions[0]).toMatchObject({ x: top.x + 0.01, y: top.y - 0.02 });
    expect(store.getState().stickers[0].x).toBeCloseTo(0.3);
    vi.advanceTimersByTime(HISTORY_DEBOUNCE_MS);
    expect(store.temporal.getState().pastStates).toHaveLength(1);
  });

  it('patchLayer merges props into one layer and records a debounced step', () => {
    vi.useFakeTimers();
    store.getState().setStickers([stk({ id: 'a', x: 0.1 }), stk({ id: 'b', x: 0.2 })]);
    store.getState().patchLayer('stickers', 'b', { x: 0.5, rotation: 30 });
    expect(store.getState().stickers).toEqual([{ id: 'a', x: 0.1 }, { id: 'b', x: 0.5, rotation: 30 }]);
    vi.advanceTimersByTime(HISTORY_DEBOUNCE_MS);
    expect(store.temporal.getState().pastStates).toHaveLength(1);
  });

  it('updateCaptionText sets text, or merges an object of props', () => {
    vi.useFakeTimers();
    const [top] = store.getState().captions;
    store.getState().updateCaptionText(top.id, 'HELLO');
    expect(store.getState().captions[0].text).toBe('HELLO');
    store.getState().updateCaptionText(top.id, { text: 'BYE', fontSize: 70 });
    expect(store.getState().captions[0]).toMatchObject({ text: 'BYE', fontSize: 70 });
  });

  it('separate stores do not share state', () => {
    const other = createMemeEditorStore(TEMPLATE);
    addCaption(store, 'A');
    expect(other.getState().captions).toHaveLength(2);
    expect(other.temporal.getState().pastStates).toHaveLength(0);
  });
});
