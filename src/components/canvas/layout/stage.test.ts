import { describe, it, expect } from 'vitest';
import { carry, mirror, sameStage, stageOf } from './stage';
import type { Laid, Shaped, Stage } from './stage';
import { as, cap, img, stk } from '../testing/fixtures';

const OFF = { enabled: false, height: 140 };
const doc = (o: object = {}): Shaped => as<Shaped>({ aspectRatio: 'original', activeTemplate: { id: 't', imageUrl: 'a.jpg' }, canvasHeader: OFF, canvasFooter: OFF, demotivational: { enabled: false }, memeStyle: null, ...o });
const photo = { w: 1500, h: 1000 };
const laid = (o: object = {}): Laid => as<Laid>({ captions: [], stickers: [], imageLayers: [], drawings: [], ...o });

// Where a layer is on the picture, as shares of it.
const onPicture = (s: Stage, l: { x: number; y: number }) => {
  const p = s.picture!;
  return [(s.area.x + l.x * s.area.w - p.x) / p.w, (s.area.y + l.y * s.area.h - p.y) / p.h].map((v) => Math.round(v * 1e6) / 1e6);
};

describe('stageOf', () => {
  it('has the picture whole in the middle of the canvas’s shape', () => {
    expect(stageOf(doc(), photo)).toMatchObject({ w: 1080, h: 720, picture: { x: 0, y: 0, w: 1080, h: 720 } });
    expect(stageOf(doc({ aspectRatio: '1:1' }), photo).picture).toEqual({ x: 0, y: 180, w: 1080, h: 720 });
    expect(stageOf(doc({ aspectRatio: '9:16' }), photo)).toMatchObject({ w: 608, h: 1080 });
  });

  it('has the bars above and below it, and none on an empty canvas', () => {
    const s = stageOf(doc({ canvasHeader: { enabled: true, height: 140 } }), photo);
    expect(s).toMatchObject({ h: 860, area: { y: 140, h: 720 }, picture: { y: 140, h: 720 } });
    expect(stageOf(doc({ activeTemplate: { id: 'b', canvasOnly: true } }), null).picture).toBeNull();
  });
});

describe('carry', () => {
  const from = stageOf(doc(), photo);
  const label = cap({ id: 'c', text: 'DEVELOPER', x: 0.55, y: 0.65, width: 0.25, fontSize: 45, strokeWidth: 6 });

  it('keeps words, stickers and photos on the same part of the picture, and as big beside it, at every size', () => {
    const start = laid({ captions: [label], stickers: [stk({ id: 's', x: 0.2, y: 0.3, scale: 2 })], imageLayers: [img({ id: 'i', x: 0.8, y: 0.9, scale: 1.5, boxWidth: 300, boxHeight: 200 })] });
    for (const aspectRatio of ['1:1', '4:5', '9:16', '16:9']) {
      const to = stageOf(doc({ aspectRatio }), photo);
      const out = carry(start, from, to);
      const s = to.picture!.w / 1080;
      expect(onPicture(to, out.captions[0]), aspectRatio).toEqual([0.55, 0.65]);
      expect(onPicture(to, out.stickers[0]), aspectRatio).toEqual([0.2, 0.3]);
      expect(onPicture(to, out.imageLayers[0]), aspectRatio).toEqual([0.8, 0.9]);
      expect(out.captions[0].fontSize! / 45).toBeCloseTo(s, 2);
      expect((out.captions[0].width! * to.w) / (0.25 * 1080)).toBeCloseTo(s, 5);
      expect([out.stickers[0].scale! / 2, out.imageLayers[0].boxWidth! / 300, out.captions[0].strokeWidth! / 6].map((v) => v.toFixed(4))).toEqual(Array(3).fill(s.toFixed(4)));
    }
  });

  it('moves drawings with the picture, under a new bar too', () => {
    const ring = { id: 'r', type: 'shape', shape: 'ellipse', color: '#f00', size: 10, points: [{ x: 100, y: 100 }, { x: 300, y: 200 }] };
    const to = stageOf(doc({ canvasHeader: { enabled: true, height: 140 } }), photo);
    const out = carry(laid({ drawings: [ring], captions: [label] }), from, to);
    expect(out.drawings[0].points).toEqual([{ x: 100, y: 240 }, { x: 300, y: 340 }]);
    // (A caption's place is a share of the picture's room, which is as it was.)
    expect(out.captions[0]).toMatchObject({ x: 0.55, fontSize: 45 });
    expect(out.captions[0].y).toBeCloseTo(0.65);
  });

  it('leaves a bar’s own text, the news bar and a style’s caption to what lays them out', () => {
    const own = [cap({ id: 'h', isHeaderCaption: true, x: 0.5, y: 0.08 }), cap({ id: 'n', isBreakingNews: true, y: 0.86 }), cap({ id: 's', styleCaption: true, y: 0.1 })];
    const out = carry(laid({ captions: own }), from, stageOf(doc({ aspectRatio: '1:1' }), photo));
    expect(out.captions).toEqual(own);
  });

  it('fits what is on an empty canvas to its new shape: its photo fills it as it did', () => {
    const blank = (aspectRatio: string) => stageOf(doc({ aspectRatio, activeTemplate: { id: 'b', canvasOnly: true } }), null);
    const start = laid({ imageLayers: [img({ id: 'i', x: 0.5, y: 0.5, scale: 3.375 })], captions: [cap({ id: 'c', x: 0.5, y: 0.3, fontSize: 60 })] });
    const boxes = { i: { x: 540, y: 540, w: 1080, h: 720 } };
    const tall = carry(start, blank('1:1'), blank('9:16'), boxes);
    expect(tall.imageLayers[0]).toMatchObject({ x: 0.5, y: 0.5 });
    expect(tall.imageLayers[0].scale).toBeCloseTo(3.375 * (608 / 1080), 4);
    const wide = carry(start, blank('1:1'), blank('16:9'), boxes);
    expect(wide.imageLayers[0].scale).toBeCloseTo(3.375 * (608 / 720), 4);
    // One that filled half of it still does.
    const half = carry(start, blank('1:1'), blank('9:16'), { i: { x: 540, y: 540, w: 540, h: 360 } });
    expect(half.imageLayers[0].scale).toBeCloseTo(3.375 * (608 / 1080), 4);
  });

  it('keeps a grid’s photos in their panels', () => {
    const grid = (aspectRatio: string) => stageOf(doc({ aspectRatio, activeTemplate: { id: 'g', canvasOnly: false, isNativeLayout: true } }), null);
    const out = carry(laid({ imageLayers: [img({ id: 'i', x: 0.25, y: 0.75, scale: 1 })] }), grid('1:1'), grid('9:16'));
    expect(out.imageLayers[0]).toMatchObject({ x: 0.25, y: 0.75 });
    expect(out.imageLayers[0].scale).toBeCloseTo(608 / 1080, 4);
  });
});

describe('sameStage', () => {
  it('is about the shapes', () => {
    expect(sameStage(stageOf(doc(), photo), stageOf(doc(), photo))).toBe(true);
    expect(sameStage(stageOf(doc(), photo), stageOf(doc({ aspectRatio: '1:1' }), photo))).toBe(false);
  });
});

describe('mirror', () => {
  const s = (o: object) => stk({ x: 0.2, y: 0.3, ...o });

  it('moves everything to the other side with the picture, and turns round what can be', () => {
    const arrow = { id: 'a', type: 'shape', shape: 'arrow', color: '#f00', size: 10, points: [{ x: 100, y: 50 }, { x: 300, y: 80 }] };
    const out = mirror(laid({ captions: [cap({ id: 'c', text: 'HI', x: 0.55, y: 0.65, rotation: 10 })], stickers: [s({ emoji: '👉', rotation: 20 })], imageLayers: [img({ id: 'i', x: 0.8, y: 0.9, flipX: true })], drawings: [arrow] }), 1080);
    expect(out.captions[0]).toMatchObject({ text: 'HI', x: 1 - 0.55, y: 0.65, rotation: -10 });
    expect(out.stickers[0]).toMatchObject({ x: 0.8, y: 0.3, rotation: -20, flipX: true });
    expect(out.imageLayers[0]).toMatchObject({ x: 1 - 0.8, y: 0.9, flipX: false });
    expect(out.drawings[0].points).toEqual([{ x: 980, y: 50 }, { x: 780, y: 80 }]);
  });

  it('keeps stickers with words the right way round', () => {
    const words = [s({ url: 'data:image/svg+xml;utf8,%3Csvg%3E%3Ctext%3EWOW' }), s({ emoji: '💯' }), s({ emoji: '🇮🇳' }), s({ url: 'https://x.test/assets/OK%20button/3D/ok_button_3d.png' })];
    expect(mirror(laid({ stickers: words }), 1080).stickers.map((l) => [l.x, l.flipX])).toEqual(words.map(() => [0.8, undefined]));
  });

  it('leaves a bar’s own text, and turns each panel of a grid in place', () => {
    const header = cap({ id: 'h', isHeaderCaption: true, x: 0.4, y: 0.08 });
    const panels = [{ x: 0, y: 0, width: 0.5, height: 1 }, { x: 0.5, y: 0, width: 0.5, height: 1 }];
    const out = mirror(laid({ captions: [header, cap({ id: 'c', x: 0.6, y: 0.5 })], imageLayers: [img({ id: 'i', x: 0.25, y: 0.5 })] }), 1080, panels);
    expect(out.captions[0]).toBe(header);
    expect(out.captions[1].x).toBeCloseTo(0.9);
    expect(out.imageLayers[0]).toMatchObject({ x: 0.25, flipX: true });
  });
});
