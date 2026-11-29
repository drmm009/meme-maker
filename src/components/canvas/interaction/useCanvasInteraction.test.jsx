// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';

// Taps and drags on the meme canvas (useCanvasInteraction), the hit test stubbed to say which layer
// is under the finger. Other test files load hitTest, so it is mocked for this file's own imports.
let under = null;
let useCanvasInteraction;
let createMemeEditorStore, MemeEditorStoreContext;
let createEditorUiStore, EditorUiStoreContext;
let ui;

beforeAll(async () => {
  vi.resetModules();
  vi.doMock('./hitTest', async (importOriginal) => ({
    ...(await importOriginal()),
    hitActiveHandle: () => null,
    hitLayerAt: () => under,
    hitBandCaption: () => null,
  }));
  vi.doMock('../../editor/panels/textWriterKeyboard', () => ({ primeKeyboard: () => {} }));
  ({ useCanvasInteraction } = await import('./useCanvasInteraction'));
  ({ createMemeEditorStore, MemeEditorStoreContext } = await import('../../editor/store/useMemeEditorStore'));
  ({ createEditorUiStore, EditorUiStoreContext } = await import('../../editor/store/useEditorUiStore'));
});

afterAll(() => {
  vi.doUnmock('./hitTest');
  vi.doUnmock('../../editor/panels/textWriterKeyboard');
  vi.resetModules();
});

const SIZE = 800;
const caption = { id: 'cap', text: 'TOP TEXT', x: 0.5, y: 0.1, fontSize: 50, width: 0.9 };
const headerCaption = { id: 'head', text: 'HEADER', x: 0.5, y: 0.5, fontSize: 50, width: 0.9, isHeaderCaption: true, stroke: 'transparent' };

let canvas;
let props;

const template = { id: 't', name: 'Test', url: 'https://example.test/photo.png', defaultCaptions: [] };

// The editor's stores with `captions` (and `activeLayerId` selected), and the hook running.
function setup(captions, activeLayerId = null) {
  const doc = createMemeEditorStore(template);
  doc.setState({ captions, stickers: [], imageLayers: [], drawings: [], activeLayerId });
  ui = createEditorUiStore(template);
  canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.getContext = () => ({});
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: SIZE, height: SIZE, right: SIZE, bottom: SIZE });
  props = {
    activeIsNativeLayout: false, activeLayoutDef: null, canvasH: SIZE, canvasW: SIZE, totalCanvasH: SIZE,
    canvasRef: { current: canvas }, wrapperRef: { current: null },
    canvasView: { startPinch: vi.fn(), isZoomed: () => false, startPan: vi.fn(), endGesture: () => false, moveGesture: () => false, gesture: { current: null } },
    dragTarget: { current: null }, isDragging: { current: false }, snappingLines: { current: { horizontal: null, vertical: null } },
    imageCacheRef: { current: {} },
    getCaptionCenterY: (c) => c.y * SIZE, getStickerCenterY: (s) => s.y * SIZE, getImageLayerCenterY: (l) => l.y * SIZE,
    headerExtH: 0, footerExtH: 0, isHeaderEnabled: false, isFooterEnabled: false, isDrawingMode: false,
    onSelectLayer: vi.fn(), onUpdateCaptionBounds: vi.fn(), onUpdateStickerBounds: vi.fn(), onUpdateImageLayerBounds: vi.fn(),
    onMoveLayers: vi.fn(), onDeleteLayer: vi.fn(), onDuplicateLayer: vi.fn(), requestRedraw: vi.fn(),
  };
  const wrapper = ({ children }) => (
    <MemeEditorStoreContext.Provider value={doc}>
      <EditorUiStoreContext.Provider value={ui}>{children}</EditorUiStoreContext.Provider>
    </MemeEditorStoreContext.Provider>
  );
  return renderHook(() => useCanvasInteraction(props), { wrapper }).result;
}

const at = (x, y) => ({ clientX: x, clientY: y, target: canvas, cancelable: false });

// Press on `layer` at (x, y), move through `path`, and let go.
function gesture(result, layer, [x, y], path = []) {
  under = { ...layer, type: 'caption' };
  act(() => result.current.handlePointerDown(at(x, y)));
  for (const [px, py] of path) act(() => result.current.handlePointerMove(at(px, py)));
  act(() => result.current.handlePointerEnd());
  under = null;
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (fn) => setTimeout(fn, 0));
  vi.stubGlobal('cancelAnimationFrame', (id) => clearTimeout(id));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('useCanvasInteraction', () => {
  it('selects a caption on a tap, without opening it for writing', () => {
    const result = setup([caption]);
    gesture(result, caption, [400, 80]);
    expect(props.onSelectLayer).toHaveBeenLastCalledWith('cap');
    expect(ui.getState().writingId).toBeNull();
  });

  it('opens the caption already selected in the writing mode on a tap', () => {
    const result = setup([caption], 'cap');
    gesture(result, caption, [400, 80]);
    expect(ui.getState().writingId).toBe('cap');
  });

  it('counts a shaky tap (under the drag threshold) as a tap', () => {
    const result = setup([caption], 'cap');
    gesture(result, caption, [400, 80], [[403, 82]]);
    expect(ui.getState().writingId).toBe('cap');
  });

  it('moves the selected caption on a drag, and does not open it for writing', () => {
    const result = setup([caption], 'cap');
    gesture(result, caption, [400, 80], [[420, 120], [440, 200]]);
    expect(ui.getState().writingId).toBeNull();
    const [id, patch] = props.onUpdateCaptionBounds.mock.calls.at(-1);
    expect(id).toBe('cap');
    expect(patch.x).toBeCloseTo(0.55, 2);
    expect(patch.y).toBeCloseTo(0.25, 2);
    expect(patch).not.toHaveProperty('hasCustomPos');
  });

  it('frees a header caption from its band as it is dragged, giving bare text an outline', () => {
    const result = setup([headerCaption]);
    gesture(result, headerCaption, [400, 400], [[400, 500]]);
    const [id, patch] = props.onUpdateCaptionBounds.mock.calls.at(-1);
    expect(id).toBe('head');
    expect(patch).toMatchObject({ hasCustomPos: true, stroke: '#000000' });
  });
});
