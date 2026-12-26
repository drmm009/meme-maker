import { describe, it, expect } from 'vitest';
import {
  cropPlacement,
  dotSpot,
  IMAGE_LAYER_FIT, PILL_H, PILL_W, findHandle, findSlotAt, fitLayerScale, panelPlacement, pillSpot, getCaptionBox, getCaptionCenterX, getCaptionHandles,
  getImageLayerBox, getImageLayerHandles, getStickerHandles
} from './layerBoxes';
import type { Handle } from './layerBoxes';
import { as, cap, img, measuringCtx, stk } from '../testing/fixtures';

// Every character is 10px wide.
const fakeCtx = () => measuringCtx(10);

describe('getCaptionCenterX', () => {
  it('places captions by their x fraction, centred when unset', () => {
    expect(getCaptionCenterX(cap({ x: 0.25 }), 800)).toBe(200);
    expect(getCaptionCenterX(cap({}), 800)).toBe(400);
  });

  it('keeps a WhatsApp card inside the canvas', () => {
    // 0.5 * 800 = 400px card; its centre can't go further left than 200 + 14.
    expect(getCaptionCenterX(cap({ x: 0, isWhatsAppCard: true, width: 0.5 }), 800)).toBe(214);
    expect(getCaptionCenterX(cap({ x: 1, isWhatsAppCard: true, width: 0.5 }), 800)).toBe(586);
  });
});

describe('getCaptionBox', () => {
  it('measures plain text with the snug tap padding', () => {
    // "HELLO" = 50px; fontSize 50 -> padX max(8, 7.5) = 8, padY max(4, 5) = 5.
    const box = getCaptionBox(fakeCtx(), cap({ text: 'HELLO', fontSize: 50 }), 800);
    expect(box.textWidth).toBe(66);
    expect(box.boxHeight).toBe(60 + 10);
    expect(box.lines).toEqual(['HELLO']);
  });

  it('gives a word or two of plain text a frame a quarter of the canvas wide, room to grab it between its handles', () => {
    const wide = (o: object) => getCaptionBox(fakeCtx(), cap({ text: 'HELLO', fontSize: 50, ...o }), 800).boxWidth;
    expect(wide({})).toBe(200);
    // Longer words, a set width and a box behind the words are as wide as they are.
    expect(wide({ text: 'A'.repeat(30) })).toBe(316);
    expect(wide({ hasCustomWidth: true, width: 0.1 })).toBe(80);
    expect(wide({ bgColor: '#000' })).toBe(85);
  });

  it('gives selection handles a roomier box', () => {
    // padX max(16, 12.5) = 16, padY max(10, 8) = 10.
    const box = getCaptionBox(fakeCtx(), cap({ text: 'HELLO', fontSize: 50 }), 800, { handles: true });
    expect(box.textWidth).toBe(82);
    expect(box.boxHeight).toBe(60 + 20);
  });

  it('pads boxed backgrounds the same either way', () => {
    const boxed = cap({ text: 'HI', fontSize: 40, bgColor: '#000' });
    expect(getCaptionBox(fakeCtx(), boxed, 800)).toEqual(getCaptionBox(fakeCtx(), boxed, 800, { handles: true }));
  });

  it('honours a custom width and never exceeds the canvas', () => {
    expect(getCaptionBox(fakeCtx(), cap({ text: 'A', fontSize: 50, hasCustomWidth: true, width: 0.5 }), 800).boxWidth).toBe(400);
    const long = getCaptionBox(fakeCtx(), cap({ text: 'X'.repeat(200), fontSize: 50, hasCustomWidth: true, width: 2 }), 800);
    expect(long.boxWidth).toBe(784);
  });

  it('sizes breaking-news chyrons by their own layout', () => {
    const box = getCaptionBox(fakeCtx(), cap({ text: 'NEWS', isBreakingNews: true, fontSize: 26 }), 800);
    expect(box.boxWidth).toBe(752);
    expect(box.boxHeight).toBe(26 + 52 + 22);
  });

  it('works without a 2D context', () => {
    expect(getCaptionBox(null, cap({ text: 'HELLO', fontSize: 50 }), 800).lines).toEqual(['HELLO']);
  });
});

describe('getImageLayerBox', () => {
  it('fits the image in the fit square at scale 1', () => {
    const box = getImageLayerBox(img({}), { width: 640, height: 320 });
    expect(box.w).toBe(IMAGE_LAYER_FIT);
    expect(box.h).toBe(IMAGE_LAYER_FIT / 2);
  });

  it('prefers an explicit box size', () => {
    expect(getImageLayerBox(img({ boxWidth: 90, boxHeight: 40 }), { width: 10, height: 10 })).toMatchObject({ w: 90, h: 40 });
  });
});

describe('handles', () => {
  it('puts the sticker’s action pill above it and its resize dot on the corner', () => {
    const [copy, rot, del, resize] = getStickerHandles(stk({ scale: 1 }), 100, 100); // 52px box, hs = 32
    // The pill sits above the frame (hs): Copy, Rotate over the centre, Delete, 38 apart.
    expect(copy).toMatchObject({ type: 'duplicate_layer', x: 62, y: 100 - 32 - 32 });
    expect(rot).toMatchObject({ type: 'rotate_sticker', x: 100, y: 100 - 32 - 32 });
    expect(del).toMatchObject({ type: 'delete_layer', x: 138, y: 100 - 32 - 32 });
    // Each reaches halfway to the next, so a tap is never taken by its neighbour.
    expect(rot.r).toBe(19);
    expect(resize).toMatchObject({ type: 'resize_sticker_br', x: 132, y: 132 });
  });

  it('gives crop mode edge handles only, and face swaps inset corners', () => {
    expect(getImageLayerHandles(img({ fitMode: 'crop' }), 0, 0, 100, 100).map((h) => h.type))
      .toEqual(['resize_imageLayer_t', 'resize_imageLayer_b', 'resize_imageLayer_l', 'resize_imageLayer_r']);
    const face = getImageLayerHandles(img({ isFaceMorph: true }), 0, 0, 100, 100);
    expect(face.map((h) => h.type)).toEqual(['duplicate_layer', 'rotate_imageLayer', 'delete_layer', 'resize_imageLayer_br']);
    expect(face[3].x).toBeCloseTo(56 * 0.72);
  });

  it('leaves the middle of a small layer free to drag, and gives a small photo no bars to stretch it', () => {
    // 3 canvas pixels to one on screen: 22 on screen is 66, more than half of these.
    const reach = (hs: { type: string; x: number; y: number; r: number }[]) => hs.filter((h) => h.type.startsWith('resize')).map((h) => Math.hypot(h.x, h.y) - h.r);
    expect(Math.min(...reach(getStickerHandles(stk({ scale: 1.5 }), 0, 0, 3)))).toBeGreaterThan(12);
    const small = getImageLayerHandles(img({}), 0, 0, 120, 90, 3);
    expect(small.map((h) => h.type)).toEqual(['duplicate_layer', 'rotate_imageLayer', 'delete_layer', 'resize_imageLayer_br']);
    expect(Math.min(...reach(small))).toBeGreaterThan(20);
    // One wide enough for its side bars, though not tall enough for the others.
    expect(getImageLayerHandles(img({}), 0, 0, 400, 90, 3).map((h) => h.type).slice(3)).toEqual(['resize_imageLayer_br', 'resize_imageLayer_l', 'resize_imageLayer_r']);
  });

  it('finds the first handle in reach, or the closest', () => {
    const handles = as<Handle[]>([{ type: 'a', x: 0, y: 0, r: 30 }, { type: 'b', x: 20, y: 0, r: 30 }]);
    expect(findHandle({ x: 15, y: 0 }, handles)?.type).toBe('a');
    expect(findHandle({ x: 15, y: 0 }, handles, { closest: true })?.type).toBe('b');
    expect(findHandle({ x: 200, y: 0 }, handles)).toBeNull();
  });

  it('lays caption handles on the box edges', () => {
    const types = getCaptionHandles(100, 100, 80, 40, 10).map((h) => [h.type, h.x, h.y]);
    expect(types).toEqual([
      ['duplicate_layer', 62, 48],
      ['rotate_caption', 100, 48],
      ['delete_layer', 138, 48],
      ['resize_caption_l', 60, 100],
      ['resize_caption_r', 140, 100],
      ['resize_caption_br', 140, 120],
    ]);
  });
});

describe('pillSpot', () => {
  const canvas = { canvasW: 1080, canvasH: 720 };
  // Where the pill's middle is on the canvas, and whether all of it is on it.
  const onCanvas = (o: { cx: number; cy: number; hh: number; rotation?: number; screenScale?: number }) => {
    const { dx, dy } = pillSpot({ ...canvas, ...o });
    const a = ((o.rotation || 0) * Math.PI) / 180;
    const [x, y] = [o.cx + dx * Math.cos(a) - dy * Math.sin(a), o.cy + dx * Math.sin(a) + dy * Math.cos(a)];
    const k = o.screenScale ?? 1;
    const ex = ((Math.abs(PILL_W * Math.cos(a)) + Math.abs(PILL_H * Math.sin(a))) * k) / 2;
    const ey = ((Math.abs(PILL_W * Math.sin(a)) + Math.abs(PILL_H * Math.cos(a))) * k) / 2;
    return { dx, dy, inside: x - ex >= 0 && x + ex <= canvas.canvasW && y - ey >= 0 && y + ey <= canvas.canvasH };
  };

  it('is straight above a layer with room over it, turned or not', () => {
    expect(onCanvas({ cx: 540, cy: 360, hh: 40 })).toEqual({ dx: 0, dy: -72, inside: true });
    const turned = onCanvas({ cx: 540, cy: 360, hh: 40, rotation: 60 });
    expect([turned.dx, turned.dy]).toEqual([0, -72]);
  });

  it('goes under one at the top of the canvas', () => {
    expect(onCanvas({ cx: 540, cy: 60, hh: 40, screenScale: 3 })).toEqual({ dx: 0, dy: 40 + 96, inside: true });
  });

  it('slides along for one by the side', () => {
    const left = onCanvas({ cx: 40, cy: 360, hh: 40 });
    expect(left.dy).toBe(-72);
    expect(left.dx).toBeGreaterThan(0);
    expect(left.inside).toBe(true);
  });

  it('lies over one that fills the canvas, and is on the canvas however the layer is placed and turned', () => {
    expect(onCanvas({ cx: 540, cy: 360, hh: 366, screenScale: 3 }).inside).toBe(true);
    for (const rotation of [0, 30, 90, 135, 180, 250]) {
      for (const [cx, cy] of [[0, 0], [1080, 0], [540, 20], [1060, 700], [30, 360]]) {
        expect(onCanvas({ cx, cy, hh: 60, rotation, screenScale: 2.9 }).inside, `${rotation} at ${cx}, ${cy}`).toBe(true);
      }
    }
  });
});

describe('findSlotAt', () => {
  const size = { canvasW: 800, canvasH: 600, headerExtH: 100 };
  it('finds panels in stacked, side-by-side, grid and hybrid layouts', () => {
    expect(findSlotAt({ x: 10, y: 450 }, { id: '2-vert', slots: 2 }, size)).toBe(1);
    expect(findSlotAt({ x: 700, y: 300 }, { id: '3-horiz', slots: 3 }, size)).toBe(2);
    expect(findSlotAt({ x: 500, y: 450 }, { id: '4-grid', slots: 4 }, size)).toBe(3);
    expect(findSlotAt({ x: 500, y: 200 }, { id: '3-hybrid', slots: 3 }, size)).toBe(0);
    expect(findSlotAt({ x: 500, y: 500 }, { id: '3-hybrid', slots: 3 }, size)).toBe(2);
  });

  it('misses the header band', () => {
    expect(findSlotAt({ x: 10, y: 50 }, { id: '2-vert', slots: 2 }, size)).toBe(-1);
  });
});

describe('fitLayerScale', () => {
  it('fits a picture whole in the image area, as large as it can be', () => {
    // A 2:1 photo in a 1080 square: as wide as the canvas.
    const wide = fitLayerScale({ w: 2000, h: 1000 }, { w: 1080, h: 1080 });
    expect(2000 * (IMAGE_LAYER_FIT / 2000) * wide).toBeCloseTo(1080);
    // A tall one: as tall as the area.
    const tall = fitLayerScale({ w: 600, h: 1200 }, { w: 1080, h: 740 });
    expect(1200 * (IMAGE_LAYER_FIT / 1200) * tall).toBeCloseTo(740);
  });
});

describe('panelPlacement', () => {
  const panel = { w: 1080, h: 540 }; // a 2:1 panel (top half of a square canvas)

  it('fits the whole picture inside the panel, with no crop or set box', () => {
    const fit = panelPlacement({ w: 1000, h: 1000 }, panel, 'fit');
    expect(fit.crop).toBeNull();
    expect(fit.boxWidth).toBeUndefined();
    // A square picture in a 2:1 panel: as tall as the panel.
    expect(1000 * (IMAGE_LAYER_FIT / 1000) * fit.scale).toBeCloseTo(540);
  });

  it("fills the panel exactly, cropping a square picture top and bottom to the panel's shape", () => {
    const fill = panelPlacement({ w: 1000, h: 1000 }, panel, 'fill');
    expect([fill.boxWidth, fill.boxHeight]).toEqual([1080, 540]);
    expect(fill.crop).toEqual({ x: 0, y: 0.25, width: 1, height: 0.5 });
    expect(fill.fitMode).toBe('stretch');
  });

  it('stretches the whole picture to the panel: the panel as its box, no crop', () => {
    const stretch = panelPlacement({ w: 1000, h: 1000 }, panel, 'stretch');
    expect([stretch.boxWidth, stretch.boxHeight]).toEqual([1080, 540]);
    expect(stretch.crop).toBeNull();
    expect(stretch.fitMode).toBe('stretch');
  });

  it('crops a wide picture at the sides', () => {
    const fill = panelPlacement({ w: 4000, h: 1000 }, panel, 'fill');
    expect(fill.crop!.width).toBeCloseTo(0.5);
    expect(fill.crop!.x).toBeCloseTo(0.25);
    expect(fill.crop!.height).toBe(1);
  });
});

describe('cropPlacement', () => {
  const natural = { w: 1500, h: 1000 };
  const full = { x: 0, y: 0, width: 1, height: 1 };
  const stage = { w: 1080, h: 720 };
  // Fitted to the canvas: 1080 x 720.
  const photo = img({ id: 'p', x: 0.5, y: 0.5, scale: 3.375 });

  it('keeps what is left where it was and as big as it was', () => {
    const left = cropPlacement(photo, natural, full, { x: 0, y: 0, width: 2 / 3, height: 1 }, stage);
    expect(left.boxWidth).toBeCloseTo(720);
    expect(left.boxHeight).toBeCloseTo(720);
    expect(left.x).toBeCloseTo(1 / 3);
    expect(left.y).toBeCloseTo(0.5);
    // And all of it back again.
    const back = cropPlacement({ ...photo, ...left }, natural, { x: 0, y: 0, width: 2 / 3, height: 1 }, full, stage);
    expect([back.boxWidth, back.boxHeight, back.x, back.y].map((v) => +v.toFixed(4))).toEqual([1080, 720, 0.5, 0.5]);
  });

  it('goes the way a turned or mirrored photo faces', () => {
    const half = { x: 0, y: 0, width: 0.5, height: 1 };
    expect(cropPlacement({ ...photo, flipX: true }, natural, full, half, stage).x).toBeCloseTo(0.75);
    const turned = cropPlacement({ ...photo, rotation: 90 }, natural, full, half, stage);
    expect([turned.x, turned.y].map((v) => +v.toFixed(4))).toEqual([0.5, +(0.5 - 270 / 720).toFixed(4)]);
  });
});

describe('dotSpot', () => {
  const canvas = { canvasW: 1080, canvasH: 720, screenScale: 3 };

  it('is on the corner where there is room, else whole on the canvas beside it', () => {
    expect(dotSpot({ ...canvas, cx: 540, cy: 360 }, 200, 100)).toEqual({ dx: 200, dy: 100 });
    // A photo that fills the canvas, and one far bigger.
    expect(dotSpot({ ...canvas, cx: 540, cy: 360 }, 546, 366)).toEqual({ dx: 501, dy: 321 });
    expect(dotSpot({ ...canvas, cx: 540, cy: 360 }, 2000, 1500)).toEqual({ dx: 501, dy: 321 });
  });

  it('minds the layer’s turn', () => {
    // Turned a quarter, its corner points down and to the left.
    const { dx, dy } = dotSpot({ ...canvas, cx: 540, cy: 360, rotation: 90 }, 366, 546);
    expect([Math.round(540 - dy), Math.round(360 + dx)]).toEqual([39, 681]);
  });

  it('is where the dot is hit too', () => {
    const at = (dx: number, dy: number) => dotSpot({ ...canvas, cx: 540, cy: 360 }, dx, dy);
    const dot = getImageLayerHandles(img({ id: 'p' }), 540, 360, 1080, 720, 3, undefined, at).find((h) => h.type === 'resize_imageLayer_br')!;
    expect([dot.x, dot.y]).toEqual([1041, 681]);
  });
});
