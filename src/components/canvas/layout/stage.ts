// Where a meme's picture sits on its canvas, and moving everything laid on it along when the canvas changes shape: another
// size, a bar above or below, a meme style's frame. Layers are kept as shares of the canvas and in its pixels, so left alone
// they would drift off what they label, and change size beside it.
import { fitBandsToFrame, getBandHeight, getCanvasSize } from './canvasLayout';
import { getImageArea } from '../render/imageArea';
import { memeFrame } from '../../editor/memeStyles';
import { isDragDrawing } from '../interaction/drawingHits';
import { inPanel } from './panels';
import type { PanelRect } from './panels';
import type { MemeDocument } from '../../editor/store/useMemeEditorStore';
import type { MemeCaption, MemeSticker } from '../../../model/memeDocument';
import type { Rect } from '../draw/shapes';
import type { LayerBox } from '../render/sceneTypes';

/** What decides the canvas's shape. */
export type Shaped = Pick<MemeDocument, 'aspectRatio' | 'activeTemplate' | 'canvasHeader' | 'canvasFooter' | 'demotivational' | 'memeStyle'>;
/** What is laid on it. */
export type Laid = Pick<MemeDocument, 'captions' | 'stickers' | 'imageLayers' | 'drawings'>;

export interface Stage {
  // The whole canvas, bars included.
  w: number;
  h: number;
  // The room between the bars (layers' x and y are shares of it).
  area: Rect;
  // The picture in it. None on an empty canvas or a grid of panels.
  picture: Rect | null;
  panels: boolean;
}

// A picture of `w` x `h` in a box, whole, or covering it.
const fitIn = (w: number, h: number, box: Rect, cover = false): Rect => {
  const s = (cover ? Math.max : Math.min)(box.w / w, box.h / h);
  return { x: box.x + (box.w - w * s) / 2, y: box.y + (box.h - h * s) / 2, w: w * s, h: h * s };
};

/** The stage of a meme whose picture is `natural` big (null: not loaded). */
export function stageOf(doc: Shaped, natural: { w: number; h: number } | null, imageFit = 'contain'): Stage {
  const template = doc.activeTemplate;
  const frame = getCanvasSize(doc.aspectRatio, template, natural ?? { w: 0, h: 0 });
  const w = frame.canvasW;
  const { imageH, headerH, totalH } = fitBandsToFrame(doc.aspectRatio, frame.canvasH, getBandHeight(doc.canvasHeader, null, w), getBandHeight(doc.canvasFooter, null, w));
  const style = memeFrame(doc.memeStyle);
  const { imageAreaX, imageAreaY, imageAreaW, imageAreaH } = getImageArea({ canvasH: imageH, canvasW: w, demotivational: doc.demotivational, headerExtH: headerH, frame: style });
  const area = { x: 0, y: headerH, w, h: imageH };
  const inner = { x: imageAreaX, y: imageAreaY, w: imageAreaW, h: imageAreaH };
  const panels = Boolean(template?.isNativeLayout);
  const has = Boolean(natural && natural.w > 0 && natural.h > 0 && template && !template.canvasOnly && !panels);
  // (As paintBase draws it.)
  const picture = !has || !natural ? null : imageFit === 'stretch' ? inner : fitIn(natural.w, natural.h, inner, Boolean(style) || imageFit === 'cover');
  return { w, h: totalH, area, picture, panels };
}

export const sameStage = (a: Stage, b: Stage): boolean =>
  JSON.stringify([a.w, a.h, a.area, a.picture]) === JSON.stringify([b.w, b.h, b.area, b.picture]);

// Without a picture of its own, a canvas's photos together are its picture; with none, all of it is.
const photosOn = (laid: Laid, boxes: Record<string, LayerBox>): Rect | null => {
  const all = laid.imageLayers.filter((l) => !l.hidden).flatMap((l) => boxes[l.id] || []);
  if (!all.length) return null;
  const x = Math.min(...all.map((b) => b.x - b.w / 2));
  const y = Math.min(...all.map((b) => b.y - b.h / 2));
  return { x, y, w: Math.max(...all.map((b) => b.x + b.w / 2)) - x, h: Math.max(...all.map((b) => b.y + b.h / 2)) - y };
};

// Where what fills `from` goes on the new stage: as much of it as it filled of the old one, about the same middle.
const moved = (from: Rect, a: Stage, b: Stage): Rect => {
  const filled = Math.min(1, Math.max(from.w / a.area.w, from.h / a.area.h));
  const s = Math.min(b.area.w / from.w, b.area.h / from.h) * filled;
  const cx = b.area.x + ((from.x + from.w / 2 - a.area.x) / a.area.w) * b.area.w;
  const cy = b.area.y + ((from.y + from.h / 2 - a.area.y) / a.area.h) * b.area.h;
  return { x: cx - (from.w * s) / 2, y: cy - (from.h * s) / 2, w: from.w * s, h: from.h * s };
};

// Not on the picture: a bar's own text, and what a style lays out itself (the news bar, the Poster's words).
const setApart = (c: MemeCaption) =>
  Boolean(((c.isHeaderCaption || c.isFooterCaption) && !c.hasCustomPos) || c.isBreakingNews || c.isDemotivationalTitle || c.isDemotivationalSubtitle || c.styleCaption);

/** Everything on the meme moved and sized with its picture from one stage to the other. `boxes`: where the layers were
    painted (canvas.layerBoxes). */
export function carry(laid: Laid, a: Stage, b: Stage, boxes: Record<string, LayerBox> = {}): Laid {
  const from = a.picture ?? (a.panels ? a.area : photosOn(laid, boxes) ?? a.area);
  const to = a.picture && b.picture ? b.picture : moved(from, a, b);
  const s = a.panels ? Math.min(b.area.w / a.area.w, b.area.h / a.area.h) : to.w / from.w;
  if (!Number.isFinite(s) || s <= 0) return laid;
  // A grid's layers keep their place in their panel.
  const at = (x: number, y: number) => (a.panels
    ? { x: b.area.x + ((x - a.area.x) / a.area.w) * b.area.w, y: b.area.y + ((y - a.area.y) / a.area.h) * b.area.h }
    : { x: to.x + (x - from.x) * s, y: to.y + (y - from.y) * s });
  const place = <T extends { x: number; y: number }>(l: T): { x: number; y: number } => {
    const p = at(a.area.x + l.x * a.area.w, a.area.y + l.y * a.area.h);
    return { x: (p.x - b.area.x) / b.area.w, y: (p.y - b.area.y) / b.area.h };
  };
  const sized = <K extends string>(o: Partial<Record<K, number | null>>, ...keys: K[]) =>
    Object.fromEntries(keys.flatMap((k) => (typeof o[k] === 'number' ? [[k, (o[k] as number) * s]] : []))) as Partial<Record<K, number>>;

  const captions = laid.captions.map((c): MemeCaption => {
    if (setApart(c)) return c;
    // (A bar's text dragged out of it is placed on the whole canvas.)
    const free = c.isHeaderCaption || c.isFooterCaption;
    const p = free ? at(c.x * a.w, c.y * a.h) : null;
    return {
      ...c,
      ...(p ? { x: p.x / b.w, y: p.y / b.h } : place(c)),
      fontSize: Math.max(8, Math.round((c.fontSize || 50) * s * 100) / 100),
      width: Math.min(0.98, ((c.width || 0.9) * a.w * s) / b.w),
      ...sized(c, 'strokeWidth', 'shadowSize'),
    };
  });
  const stickers = laid.stickers.map((l) => ({ ...l, ...place(l), scale: (l.scale || 1) * s }));
  const imageLayers = laid.imageLayers.map((l) => ({ ...l, ...place(l), scale: (l.scale || 1) * s, ...sized(l, 'width', 'height', 'boxWidth', 'boxHeight', 'borderWidth', 'shadowSize') }));
  const drawings = laid.drawings.map((d) => {
    const points = d.points.map((q) => at(q.x, q.y));
    if (isDragDrawing(d)) return { ...d, points: [points[0], points[1]] as [typeof points[0], typeof points[1]], ...(d.type === 'censor' ? { strength: d.strength * s } : { size: d.size * s }) };
    return { ...d, points, size: d.size * s };
  }) as Laid['drawings'];
  return { captions, stickers, imageLayers, drawings };
}

// A sticker with words on it, or an emoji of letters or numbers (a flag too): back to front they can't be read.
const LETTERED = /[\u{1F170}-\u{1F251}\u{1F4AF}\u{1F519}-\u{1F51E}\u{1F520}-\u{1F524}\u{1F3E7}\u{1F4C5}\u{1F4C6}\u{2122}\u{2139}\u{24C2}]|\u{20E3}/u;
const hasWords = (s: MemeSticker) => /%3Ctext|<text|hundred.points|_button_/i.test(s.url || '') || LETTERED.test(s.emoji || '');

/** Everything on the meme moved to its place on the picture turned left to right (paintBase's canvasFlipX): words and
    stickers with words stay readable, all else turns round too. In a grid (`panels`) each panel is turned in place. */
export function mirror(laid: Laid, canvasW: number, panels: PanelRect[] = []): Laid {
  // The other side of the picture, or of the panel a point is in.
  const across = (x: number, y: number) => {
    const r = panels.find((p) => inPanel(p, x, y));
    return r ? 2 * r.x + r.width - x : 1 - x;
  };
  const turn = <T extends { x: number; y: number; rotation?: number }>(l: T): T => ({ ...l, x: across(l.x, l.y), ...(l.rotation ? { rotation: -l.rotation } : {}) });
  const drawings = laid.drawings.map((d) => {
    const xs = d.points.map((q) => q.x);
    const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
    const to = across(middle / canvasW, 0) * canvasW;
    return { ...d, points: d.points.map((q) => ({ ...q, x: to + middle - q.x })) };
  }) as Laid['drawings'];
  return {
    captions: laid.captions.map((c) => (setApart(c) ? c : turn(c))),
    stickers: laid.stickers.map((l) => (hasWords(l) ? turn(l) : { ...turn(l), flipX: !l.flipX })),
    imageLayers: laid.imageLayers.map((l) => ({ ...turn(l), flipX: !l.flipX })),
    drawings,
  };
}
