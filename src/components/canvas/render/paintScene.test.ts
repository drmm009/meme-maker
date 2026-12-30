// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { paintBase } from './paintBase';
import { WHITE_PIXEL_URL } from '../../editor/store/useMemeEditorStore';
import { getImageArea } from './imageArea';
import { paintHeaderFooter } from './paintHeaderFooter';
import { paintDrawings } from './paintDrawings';
import { paintWatermark } from './paintWatermark';
import { paintOverlays } from './paintOverlays';
import { renderScene } from './renderScene';
import { createRecordingCanvas, createRecordingContext, callsNamed, textsDrawn } from '../testing/recordingContext';
import type { RecordingContext } from '../testing/recordingContext';
import type { Scene } from './renderScene';
import type { CachedPicture, Demotivational, Drawing, EditorCanvasApi, HandleDrawer, Ref, Watermark } from './sceneTypes';
import { as } from '../testing/fixtures';

// A picture stand-in that loads when a test says so.
type Loadable = { onload: () => void; onerror: () => void };

describe('paintBase', () => {
  const img = { width: 400, height: 200 }; // 2:1 on a 4:3 image area
  const paint = (opts: { headerExtH?: number; demotivational?: Demotivational; frame?: { pad: number; radius?: number; color?: string }; [k: string]: unknown } = {}) => {
    const ctx = createRecordingContext();
    const area = getImageArea({ canvasW: 800, canvasH: 600, headerExtH: opts.headerExtH || 0, demotivational: opts.demotivational, frame: opts.frame });
    paintBase(as<Parameters<typeof paintBase>[0]>({
      activeIsNativeLayout: false, activeLayoutDef: null, baseImgRef: { current: img }, bgFilterCss: 'none',
      canvasFlipX: false, demotivational: null, imageCacheRef: { current: {} }, imageFit: 'contain', img,
      isNativeLayout: false, liveBgColor: '#123456', renderCanvas: () => {}, slotImages: [], slotTransforms: [],
      targetCtx: ctx, ...area, ...opts
    }));
    return ctx;
  };
  const drawn = (ctx: RecordingContext) => callsNamed(ctx, 'drawImage')[0].args.slice(1);

  it('letterboxes with "contain", crops with "cover" and fills with "stretch"', () => {
    expect(drawn(paint())).toEqual([0, 100, 800, 400]);
    expect(drawn(paint({ imageFit: 'cover' }))).toEqual([-200, 0, 1200, 600]);
    expect(drawn(paint({ imageFit: 'stretch' }))).toEqual([0, 0, 800, 600]);
  });

  it('places the image below a header band', () => {
    expect(drawn(paint({ headerExtH: 100 }))).toEqual([0, 200, 800, 400]);
  });

  it('mirrors the image when the canvas is flipped', () => {
    expect(callsNamed(paint({ canvasFlipX: true }), 'drawImage')[0].state.matrix[0]).toBe(-1);
  });

  it('insets the picture in a meme style’s frame, clipped to rounded corners', () => {
    const ctx = paint({ frame: { pad: 0.05, radius: 0.04 }, framed: true, frameRadius: 32, imageFit: 'stretch' });
    expect(callsNamed(ctx, 'roundRect')[0].args).toEqual([40, 40, 720, 520, 32]);
    expect(callsNamed(ctx, 'clip')).toHaveLength(1);
    expect(drawn(ctx)).toEqual([40, 40, 720, 520]);
  });

  it('frames a demotivational poster inside a white border', () => {
    const ctx = paint({ demotivational: { enabled: true } });
    expect(callsNamed(ctx, 'strokeRect')[0]).toMatchObject({ args: [59, 43, 682, 394], state: { strokeStyle: '#ffffff' } });
  });

  it('draws multi-panel layouts panel by panel, with borders and empty panels filled', () => {
    const panel = { width: 800, height: 300 };
    const ctx = paint({
      activeIsNativeLayout: true, activeLayoutDef: { id: '2-vert', slots: 2 },
      slotImages: ['top.png', null], imageCacheRef: { current: { 'top.png': panel } }
    });
    // Panel 1: the default 1.5x zoom, centred and clipped to its panel.
    expect(callsNamed(ctx, 'rect')[0].args).toEqual([0, 0, 800, 300]);
    expect(drawn(ctx)).toEqual([-200, -75, 1200, 450]);
    // Panel 2 is empty.
    expect(callsNamed(ctx, 'fillRect')[0]).toMatchObject({ args: [0, 300, 800, 300], state: { fillStyle: '#123456' } });
    expect(callsNamed(ctx, 'strokeRect').map((c) => c.args)).toEqual([[0, 0, 800, 300], [0, 300, 800, 300]]);
  });

  it('treats WHITE_PIXEL_URL panels as empty so the canvas background shows through', () => {
    const whitePixel = { width: 1, height: 1 };
    const ctx = paint({
      activeIsNativeLayout: true, activeLayoutDef: { id: '2-vert', slots: 2 },
      slotImages: [WHITE_PIXEL_URL, WHITE_PIXEL_URL], imageCacheRef: { current: { [WHITE_PIXEL_URL]: whitePixel } },
      liveBgColor: '#ff5a36'
    });
    expect(callsNamed(ctx, 'drawImage')).toHaveLength(0);
    expect(callsNamed(ctx, 'fillRect').map((c) => ({ args: c.args, fill: c.state.fillStyle }))).toEqual([
      { args: [0, 0, 800, 300], fill: '#ff5a36' },
      { args: [0, 300, 800, 300], fill: '#ff5a36' },
    ]);

    const gradCtx = paint({
      activeIsNativeLayout: true, activeLayoutDef: { id: '2-vert', slots: 2 },
      slotImages: [WHITE_PIXEL_URL, WHITE_PIXEL_URL], imageCacheRef: { current: { [WHITE_PIXEL_URL]: whitePixel } },
      skipEmptyFill: true
    });
    expect(callsNamed(gradCtx, 'drawImage')).toHaveLength(0);
    expect(callsNamed(gradCtx, 'fillRect')).toHaveLength(0);
  });
});

describe('paintHeaderFooter', () => {
  const paint = (opts: object) => {
    const ctx = createRecordingContext();
    paintHeaderFooter(as<Parameters<typeof paintHeaderFooter>[0]>({
      canvasBgColor: '#ffffff', canvasFooter: {}, canvasH: 600, canvasHeader: {}, canvasW: 800,
      footerExtH: 80, headerExtH: 100, isFooterEnabled: false, isHeaderEnabled: false, liveBgColor: null, targetCtx: ctx, ...opts
    }));
    return ctx;
  };

  it('fills the bands in the canvas colour with a divider line', () => {
    const ctx = paint({ isHeaderEnabled: true, isFooterEnabled: true });
    expect(callsNamed(ctx, 'fillRect').map((c) => c.args)).toEqual([[0, 0, 800, 100], [0, 700, 800, 80]]);
    expect(callsNamed(ctx, 'stroke')[0].state.strokeStyle).toBe('rgba(0, 0, 0, 0.08)');
  });

  it('leaves the divider line out of the export (divider off), keeping the bands', () => {
    const ctx = paint({ isHeaderEnabled: true, isFooterEnabled: true, divider: false });
    expect(callsNamed(ctx, 'fillRect')).toHaveLength(2);
    expect(callsNamed(ctx, 'stroke')).toHaveLength(0);
  });

  it('uses a colour picked for the band over the canvas colour', () => {
    const ctx = paint({ isHeaderEnabled: true, isFooterEnabled: true, liveBgColor: '#000000',
      canvasHeader: { bgColor: '#ff5a36', ownColor: true }, canvasFooter: { bgColor: '#ff5a36' } });
    expect(callsNamed(ctx, 'fillRect').map((c) => c.state.fillStyle)).toEqual(['#ff5a36', '#000000']);
  });

  it('uses a light divider on a dark canvas, and the live colour while picking', () => {
    const ctx = paint({ isHeaderEnabled: true, liveBgColor: '#000000' });
    expect(callsNamed(ctx, 'fillRect')[0].state.fillStyle).toBe('#000000');
    expect(callsNamed(ctx, 'stroke')[0].state.strokeStyle).toBe('rgba(255, 255, 255, 0.15)');
  });

  it('draws nothing when the bands are off', () => {
    expect(paint({}).calls).toHaveLength(0);
  });
});

describe('paintDrawings', () => {
  const paint = (drawings: object[]) => {
    const ctx = createRecordingContext();
    paintDrawings({ drawings: as<Drawing[]>(drawings), targetCtx: ctx });
    return ctx;
  };

  it('draws a single point as a dot and a stroke as a line through its points', () => {
    const ctx = paint([
      { mode: 'pen', color: '#ff0000', size: 10, points: [{ x: 5, y: 5 }] },
      { mode: 'pen', color: '#00ff00', size: 4, points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }] },
    ]);
    expect(callsNamed(ctx, 'arc')[0].args.slice(0, 3)).toEqual([5, 5, 5]);
    expect(callsNamed(ctx, 'lineTo').map((c) => c.args)).toEqual([[10, 0], [10, 10]]);
    expect(callsNamed(ctx, 'stroke')[0].state).toMatchObject({ strokeStyle: '#00ff00', lineWidth: 4, lineCap: 'round' });
  });

  it('rubs out only ink: strokes go on their own layer and the eraser cuts it', () => {
    const ctx = createRecordingContext();
    const layerCtx = createRecordingContext();
    const layer = { width: 0, height: 0, getContext: () => layerCtx };
    const realCreate = document.createElement.bind(document);
    const spy = vi.spyOn(document, 'createElement').mockImplementation((tag: string) => (tag === 'canvas' ? as<HTMLElement>(layer) : realCreate(tag)));
    as<{ canvas: unknown }>(ctx).canvas = { width: 50, height: 40 };
    const line = [{ x: 0, y: 0 }, { x: 10, y: 0 }];
    paintDrawings({ drawings: as<Drawing[]>([{ mode: 'pen', color: '#f00', size: 4, points: line }, { mode: 'eraser', size: 8, points: line }]), targetCtx: ctx });
    spy.mockRestore();
    const strokes = callsNamed(layerCtx, 'stroke');
    expect(strokes.map((c) => c.state.globalCompositeOperation)).toEqual(['source-over', 'destination-out']);
    expect(callsNamed(ctx, 'stroke')).toHaveLength(0);
    expect(callsNamed(ctx, 'drawImage')[0].args[0]).toBe(layer);
  });

  it('makes the marker see-through and the glow brush glow', () => {
    const line = [{ x: 0, y: 0 }, { x: 1, y: 1 }];
    expect(callsNamed(paint([{ mode: 'highlighter', points: line }]), 'stroke')[0].state.globalAlpha).toBe(0.45);
    expect(callsNamed(paint([{ type: 'glow', size: 10, color: '#0ff', points: line }]), 'stroke')[0].state).toMatchObject({ shadowColor: '#0ff', shadowBlur: 15 });
  });
});

describe('paintWatermark', () => {
  const paint = (watermark: Watermark) => {
    const canvas = createRecordingCanvas(800, 600);
    paintWatermark({ canvas, imageCacheRef: { current: { 'logo.png': { width: 100, height: 50 } } }, targetCtx: canvas.ctx, watermark });
    return canvas.ctx;
  };

  it('puts text in the chosen corner, 20px in, half transparent by default', () => {
    // "@MEMES" = 6 chars x 24px x 0.6 = 86.4px wide, 24px tall.
    const [t] = textsDrawn(paint({ enabled: true, text: '@MEMES', size: 24 }));
    expect(t.at!.x).toBeCloseTo(800 - 20 - 86.4);
    expect(t.at!.y).toBe(600 - 20 - 24);
    expect(t.alpha).toBe(0.5);
    expect(textsDrawn(paint({ enabled: true, text: '@MEMES', position: 'top-left' }))[0].at).toEqual({ x: 20, y: 20 });
  });

  it('outlines black text in white', () => {
    expect(callsNamed(paint({ enabled: true, text: 'X', color: '#000000' }), 'strokeText')[0].state.strokeStyle).toBe('#ffffff');
  });

  it('loads a logo that is not cached yet once, then paints again', () => {
    const OrigImage = globalThis.Image;
    const made: Loadable[] = [];
    globalThis.Image = as<typeof Image>(class { constructor() { made.push(as<Loadable>(this)); } });
    try {
      const canvas = createRecordingCanvas(800, 600);
      const imageCacheRef: Ref<Record<string, unknown>> = { current: {} };
      const renderCanvas = vi.fn();
      const baseImgRef = as<Ref<CachedPicture | null>>({ current: 'base' });
      const args = { baseImgRef, canvas, imageCacheRef, renderCanvas, targetCtx: canvas.ctx, watermark: { enabled: true, imageUrl: 'new.svg' } };
      paintWatermark(args);
      paintWatermark(args);
      expect(made).toHaveLength(1);
      made[0].onload();
      expect(imageCacheRef.current['new.svg']).toBe(made[0]);
      expect(renderCanvas).toHaveBeenCalledWith('base');
    } finally {
      globalThis.Image = OrigImage;
    }
  });

  it('draws an image watermark scaled to 3x its size setting', () => {
    const [draw] = callsNamed(paint({ enabled: true, imageUrl: 'logo.png', size: 20 }), 'drawImage');
    expect(draw.args.slice(1)).toEqual([800 - 20 - 60, 600 - 20 - 30, 60, 30]);
  });

  it('draws nothing when off', () => {
    expect(paint({ enabled: false, text: 'X' }).calls).toHaveLength(0);
  });
});

describe('paintOverlays', () => {
  interface OverlayOptions {
    dragging?: boolean;
    horizontal?: number | null;
    vertical?: number | null;
    skipHandles?: boolean;
    drawer?: HandleDrawer | null;
  }
  const paint = ({ dragging = true, horizontal = null, vertical = null, skipHandles = false, drawer = null }: OverlayOptions = {}) => {
    const canvas = createRecordingCanvas(800, 700);
    paintOverlays({
      activeCaption: null, activeHandleDrawer: drawer, applyGlobalFilter: false, canvas, canvasH: 600,
      compCanvas: null, ctx: canvas.ctx, filterCss: 'none', headerExtH: 100,
      isDragging: { current: dragging }, skipHandles, snappingLines: { current: { horizontal, vertical } }
    });
    return canvas.ctx;
  };

  it('draws snap guides only mid-drag, in the app\'s orange (a little thicker through the centre)', () => {
    const ctx = paint({ horizontal: 0.5, vertical: 0.25 });
    const [h, v] = callsNamed(ctx, 'stroke');
    expect(h.state.strokeStyle).toBe('#ff5a36');
    expect(h.state.lineWidth).toBe(2);
    expect(callsNamed(ctx, 'moveTo')[0].args).toEqual([0, 400]); // below the 100px header
    expect(v.state.strokeStyle).toBe('#ff5a36');
    expect(v.state.lineWidth).toBe(1.5);
    expect(paint({ dragging: false, horizontal: 0.5 }).calls).toHaveLength(0);
  });

  it('draws the selection handles unless exporting', () => {
    let drawn = 0;
    paint({ dragging: false, drawer: () => { drawn += 1; } });
    paint({ dragging: false, drawer: () => { drawn += 1; }, skipHandles: true });
    expect(drawn).toBe(1);
  });
});

describe('renderScene', () => {
  const makeScene = (overrides: object = {}) => {
    const canvas: ReturnType<typeof createRecordingCanvas> & EditorCanvasApi = createRecordingCanvas(100, 100);
    const base = { src: 'base.png', width: 400, height: 300 };
    return {
      canvas,
      scene: as<Scene>({
        activeCaption: null, activeFilters: { brightness: 100, contrast: 100, saturation: 100, grayscale: 0, blur: 0 },
        activeIsNativeLayout: false, activeLayerId: null, activeLayoutDef: null,
        baseImgRef: { current: base }, canvasBgColor: '#ffffff', canvasFlipX: false, canvasFooter: { enabled: false },
        canvasH: 600, canvasHeader: { enabled: true }, canvasRef: { current: canvas }, canvasW: 800,
        captions: [{ id: 'c1', text: 'HELLO', x: 0.5, y: 0.5, fontSize: 40 }], compCanvasRef: { current: null },
        demotivational: null, dragTarget: { current: null }, drawings: [], footerExtH: 0,
        getCaptionCenterY: (c: { y: number }) => 100 + c.y * 600, getImageLayerCenterY: (l: { y: number }) => 100 + l.y * 600,
        getStickerCenterY: (s: { y: number }) => 100 + s.y * 600, headerExtH: 100, imageCacheRef: { current: {} },
        imageFit: 'contain', imageLayers: [], imgSrc: 'base.png', isDragging: { current: false },
        isDrawingMode: false, isFooterEnabled: false, isHeaderEnabled: true, isNativeLayout: false,
        liveBgColor: '#ffffff', loadingMediaRef: { current: {} }, naturalSize: { w: 400, h: 300 },
        setNaturalSize: () => {}, slotImages: [], slotTransforms: [], snappingLines: { current: { horizontal: null, vertical: null } },
        stickers: [], totalCanvasH: 700, watermark: { enabled: false }, ...overrides
      })
    };
  };

  it('sizes the canvas, then paints background, image, header band and captions in order', () => {
    const { canvas, scene } = makeScene();
    renderScene(scene);
    expect([canvas.width, canvas.height]).toEqual([800, 700]);
    const order = canvas.ctx.calls.filter((c) => ['fillRect', 'drawImage', 'fillText'].includes(c.name)).map((c) => c.name);
    expect(order).toEqual(['fillRect', 'drawImage', 'fillRect', 'fillText']);
    expect(callsNamed(canvas.ctx, 'drawImage')[0].args.slice(1)).toEqual([0, 100, 800, 600]);
    expect(textsDrawn(canvas.ctx)[0].at).toEqual({ x: 400, y: 400 });
  });

  it('draws the selected layer\'s handles on screen but leaves them out of a clean export', () => {
    const { canvas, scene } = makeScene({ activeLayerId: 'c1' });
    renderScene(scene);
    // The selection box, its two side bars and the action pill are rounded rects; plain captions draw none.
    const handleShapes = () => callsNamed(canvas.ctx, 'roundRect').length;
    const perPass = handleShapes();
    expect(perPass).toBe(4);

    let shapesAtExport: number | null = null;
    canvas.toDataURL = () => { shapesAtExport = handleShapes(); return 'data:'; };
    canvas.exportCleanImage!();
    expect(shapesAtExport).toBe(perPass); // the clean pass added no handles
    expect(handleShapes()).toBe(perPass * 2); // and they're back on screen afterwards
  });

  it('leaves texts nobody has written out of a clean export, and keeps them on screen', () => {
    const { canvas, scene } = makeScene({});
    scene.captions = [{ ...scene.captions[0], id: 'a', text: 'TEXT 1' }, { ...scene.captions[0], id: 'b', text: 'Mine' }];
    const words = () => callsNamed(canvas.ctx, 'fillText').map((c) => String(c.args[0]));
    renderScene(scene);
    expect(words()).toEqual(expect.arrayContaining(['TEXT 1', 'Mine']));
    const before = words().length;
    let exported: string[] = [];
    canvas.toDataURL = () => { exported = words().slice(before); return 'data:'; };
    canvas.exportCleanImage!();
    expect(exported).toContain('Mine');
    expect(exported).not.toContain('TEXT 1');
    expect(words().at(-1)).toBeTruthy();
    expect(words().slice(before + exported.length)).toContain('TEXT 1');
  });

  describe('loading the picture', () => {
    // An <img> stand-in that reads its src back absolute, as browsers do.
    let made: FakeImage[];
    class FakeImage {
      width = 400;
      height = 300;
      asked = '';
      onload!: () => void;
      onerror!: () => void;
      constructor() { made.push(this); }
      set src(v: string) { this.asked = v; }
      get src() { return new URL(this.asked, 'http://localhost/app/').href; }
    }
    const withFakeImage = (test: () => void) => () => {
      made = [];
      vi.stubGlobal('Image', FakeImage);
      try { test(); } finally { vi.unstubAllGlobals(); }
    };

    it('loads a picture once, however often the scene redraws meanwhile, then draws at once', withFakeImage(() => {
      const { canvas, scene } = makeScene({ baseImgRef: { current: null }, imgSrc: './images/a.jpg' });
      renderScene(scene);
      renderScene({ ...scene, captions: [] });
      expect(made).toHaveLength(1);
      expect(callsNamed(canvas.ctx, 'drawImage')).toHaveLength(0);

      made[0].onload();
      expect(scene.baseImgRef.current).toBe(made[0]);
      const drawn = callsNamed(canvas.ctx, 'drawImage').length;
      expect(drawn).toBe(1);
      // A relative address matches its loaded picture: no second load, drawn straight away.
      renderScene({ ...scene, captions: [] });
      expect(made).toHaveLength(1);
      expect(callsNamed(canvas.ctx, 'drawImage')).toHaveLength(drawn + 1);
    }));

    it('draws the newest scene once the picture arrives', withFakeImage(() => {
      const { canvas, scene } = makeScene({ baseImgRef: { current: null }, imgSrc: './images/a.jpg' });
      const newest = { ...scene, captions: [{ id: 'c2', text: 'NEWEST', x: 0.5, y: 0.5, fontSize: 40 }] };
      renderScene({ ...scene, latest: () => newest });
      made[0].onload();
      expect(textsDrawn(canvas.ctx).map((t) => t.text)).toEqual(['NEWEST']);
    }));

    it('ignores a picture that was replaced while it loaded', withFakeImage(() => {
      const { scene } = makeScene({ baseImgRef: { current: null }, imgSrc: './images/a.jpg' });
      renderScene(scene);
      renderScene({ ...scene, imgSrc: './images/b.jpg' });
      expect(made).toHaveLength(2);
      made[0].onload();
      expect(scene.baseImgRef.current).toBe(null);
      made[1].onload();
      expect(scene.baseImgRef.current).toBe(made[1]);
    }));

    it('tries again after a failed load', withFakeImage(() => {
      const setFailedSrc = vi.fn();
      const { scene } = makeScene({ baseImgRef: { current: null }, imgSrc: './images/a.jpg', setFailedSrc });
      renderScene(scene);
      made[0].onerror();
      expect(setFailedSrc).toHaveBeenCalledWith('./images/a.jpg');
      renderScene(scene);
      expect(made).toHaveLength(2);
    }));
  });
});
