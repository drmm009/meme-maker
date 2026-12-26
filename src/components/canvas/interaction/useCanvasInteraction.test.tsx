// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { RenderHookResult } from '@testing-library/react';
import type { CanvasHandlers } from './useCanvasInteraction';
import { as } from '../testing/fixtures';
import type { EditorUiStore } from '../../editor/store/useEditorUiStore';
import type { MemeCaption } from '../../../model/memeDocument';

type HookModule = typeof import('./useCanvasInteraction');
type DocModule = typeof import('../../editor/store/useMemeEditorStore');
type UiModule = typeof import('../../editor/store/useEditorUiStore');
type HookOptions = Parameters<HookModule['useCanvasInteraction']>[0];
type CanvasEvent = Parameters<CanvasHandlers['handlePointerDown']>[0];
type HookResult = RenderHookResult<CanvasHandlers, unknown>['result'];

// Taps and drags on the meme canvas (useCanvasInteraction), the hit test stubbed to say which layer
// is under the finger. Other test files load hitTest, so it is mocked for this file's own imports.
let under: object | null = null;
let useCanvasInteraction: HookModule['useCanvasInteraction'];
let createMemeEditorStore: DocModule['createMemeEditorStore'], MemeEditorStoreContext: DocModule['MemeEditorStoreContext'];
let createEditorUiStore: UiModule['createEditorUiStore'], EditorUiStoreContext: UiModule['EditorUiStoreContext'];
let ui: EditorUiStore;

beforeAll(async () => {
  vi.resetModules();
  vi.doMock('./hitTest', async (importOriginal) => ({
    ...(await importOriginal<object>()),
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
const footerCaption = { id: 'foot', text: 'FOOTER', x: 0.5, y: 0.5, fontSize: 50, width: 0.9, isFooterCaption: true, stroke: 'transparent' };

let canvas: HTMLCanvasElement;

type Bounds = { x: number; y: number; hasCustomPos?: boolean; stroke?: string };
const makeProps = () => ({
  activeIsNativeLayout: false, activeLayoutDef: null, canvasH: SIZE, canvasW: SIZE, totalCanvasH: SIZE,
  canvasRef: { current: canvas }, wrapperRef: { current: null },
  canvasView: { startPinch: vi.fn(), isZoomed: () => false, startPan: vi.fn(), endGesture: () => false, moveGesture: () => false, gesture: { current: null } },
  dragTarget: { current: null }, isDragging: { current: false }, snappingLines: { current: { horizontal: null, vertical: null } },
  imageCacheRef: { current: {} },
  getCaptionCenterY: (c: { y: number }) => c.y * SIZE, getStickerCenterY: (s: { y: number }) => s.y * SIZE,
  getImageLayerCenterY: (l: { y: number }) => l.y * SIZE,
  headerExtH: 0, footerExtH: 0, isHeaderEnabled: false, isFooterEnabled: false, isDrawingMode: false,
  onSelectLayer: vi.fn(), onUpdateCaptionBounds: vi.fn<(id: string, patch: Bounds) => void>(), onUpdateStickerBounds: vi.fn(),
  onUpdateImageLayerBounds: vi.fn(), onMoveLayers: vi.fn(), onDeleteLayer: vi.fn(), onDuplicateLayer: vi.fn(), requestRedraw: vi.fn(),
});
let props: ReturnType<typeof makeProps>;

const template = { id: 't', name: 'Test', url: 'https://example.test/photo.png', defaultCaptions: [] };

// The editor's stores with `captions` (and `activeLayerId` selected), and the hook running.
function setup(captions: Partial<MemeCaption>[], activeLayerId: string | null = null, overrides: Partial<ReturnType<typeof makeProps>> = {}): HookResult {
  const doc = createMemeEditorStore(template);
  doc.setState({ captions: as<MemeCaption[]>(captions), stickers: [], imageLayers: [], drawings: [], activeLayerId });
  ui = createEditorUiStore(template);
  canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.getContext = as<HTMLCanvasElement['getContext']>(() => ({}));
  canvas.getBoundingClientRect = () => as<DOMRect>({ left: 0, top: 0, width: SIZE, height: SIZE, right: SIZE, bottom: SIZE });
  props = { ...makeProps(), ...overrides };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemeEditorStoreContext.Provider value={doc}>
      <EditorUiStoreContext.Provider value={ui}>{children}</EditorUiStoreContext.Provider>
    </MemeEditorStoreContext.Provider>
  );
  return renderHook(() => useCanvasInteraction(as<HookOptions>(props)), { wrapper }).result;
}

const at = (x: number, y: number) => as<CanvasEvent>({ clientX: x, clientY: y, target: canvas, cancelable: false });

// Press on `layer` at (x, y), move through `path`, and let go.
function gesture(result: HookResult, layer: object, [x, y]: [number, number], path: [number, number][] = []) {
  under = { ...layer, type: 'caption' };
  act(() => result.current.handlePointerDown(at(x, y)));
  for (const [px, py] of path) act(() => result.current.handlePointerMove(at(px, py)));
  act(() => result.current.handlePointerEnd());
  under = null;
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (fn: () => void) => setTimeout(fn, 0));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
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
    const [id, patch] = props.onUpdateCaptionBounds.mock.calls.at(-1)!;
    expect(id).toBe('cap');
    expect(patch.x).toBeCloseTo(0.55, 2);
    expect(patch.y).toBeCloseTo(0.25, 2);
    expect(patch).not.toHaveProperty('hasCustomPos');
  });

  it('frees a header caption from its band as it is dragged, giving bare text an outline', () => {
    const result = setup([headerCaption]);
    gesture(result, headerCaption, [400, 400], [[400, 500]]);
    const [id, patch] = props.onUpdateCaptionBounds.mock.calls.at(-1)!;
    expect(id).toBe('head');
    expect(patch).toMatchObject({ hasCustomPos: true, stroke: '#000000' });
  });

  it('moves a footer caption by the whole canvas\'s height, as a header one', () => {
    // An 800px canvas with a 400px image area: 80px down is a tenth of the canvas.
    const result = setup([footerCaption], null, { canvasH: 400 });
    gesture(result, footerCaption, [400, 400], [[400, 480]]);
    const [id, patch] = props.onUpdateCaptionBounds.mock.calls.at(-1)!;
    expect(id).toBe('foot');
    // (Less the 4 pixels a drag starts after.)
    expect(patch.y).toBeCloseTo(0.595, 3);
  });
});
