// Meme styles (the Canvas tab's Meme style sheet, panels/MemeStyleSheet.tsx): ready-made ways to lay
// a meme's caption out with its picture. Each is the editor's own parts set together: the header
// and footer bands, the Poster frame, the news bar, and a frame round the picture (margins in the
// frame colour, the picture's corners rounded: the doc's `memeStyle`, painted by canvas/render).
//
// A style has one caption, the meme's "style caption" (`styleCaption: true`): the one a style made
// or took over (a band's caption, the news bar's, the Poster's title, a meme's only caption, or the
// top line of one), else a new one. The rest of the layers stay as they are.
import { isColorDark } from '../../utils/captionLayout';
import { getBandHeight } from '../canvas/layout/canvasLayout';
import type { MemeCaption } from '../../model/memeDocument';
import type { Band } from '../canvas/layout/canvasLayout';
import type { Demotivational } from '../canvas/render/sceneTypes';

export type MemeStyleId = 'caption' | 'polaroid' | 'classic' | 'bars' | 'news' | 'subtitle' | 'poster';

// What the document keeps: the style picked and its frame colour.
export interface MemeStyleState {
  id: MemeStyleId;
  color: string;
}

export interface MemeStyleDef {
  id: MemeStyleId;
  name: string;
  // Shown in the row; the rest under See all.
  main: boolean;
  // Whether the Frame colours apply (the frame round the picture, or the bars), and its first colour.
  framed: boolean;
  color: string;
}

export const MEME_STYLES: MemeStyleDef[] = [
  { id: 'caption', name: 'Caption', main: true, framed: true, color: '#ffffff' },
  { id: 'polaroid', name: 'Polaroid', main: true, framed: true, color: '#ffffff' },
  { id: 'classic', name: 'Classic', main: true, framed: false, color: '#ffffff' },
  { id: 'bars', name: 'Black bars', main: true, framed: true, color: '#000000' },
  { id: 'news', name: 'Breaking news', main: true, framed: false, color: '#ffffff' },
  { id: 'subtitle', name: 'Subtitle', main: false, framed: false, color: '#ffffff' },
  { id: 'poster', name: 'Poster', main: false, framed: false, color: '#000000' },
];

export const FRAME_COLORS = ['#ffffff', '#000000', '#8b5cf6', '#ffd60a', '#ff453a', '#30d158', '#0a84ff', '#ff8fab'];

export const styleDef = (id: string | null | undefined): MemeStyleDef | null => MEME_STYLES.find((s) => s.id === id) || null;

// The frame round the picture for a style: margins (a share of the canvas width) in its colour and
// the picture's corner radius (a share of the width), or null for a style without one.
export function memeFrame(style: MemeStyleState | null | undefined): { color: string; pad: number; radius: number } | null {
  if (!style) return null;
  if (style.id === 'caption') return { color: style.color, pad: 0.035, radius: 0.035 };
  if (style.id === 'polaroid') return { color: style.color, pad: 0.05, radius: 0 };
  return null;
}

// The words a new style caption starts with.
export const STYLE_PLACEHOLDER = 'Write your caption here';

const APPLE_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const IMPACT_FONT = 'Impact, sans-serif';

type Caption = MemeCaption;

export interface StyleDoc {
  captions: Caption[];
  canvasHeader: Band;
  canvasFooter: Band;
  demotivational: Demotivational;
  stickers?: { zIndex?: number }[];
  imageLayers?: { zIndex?: number }[];
}

const isCard = (c: Partial<MemeCaption>) => Boolean(c.isTweetCard || c.isInstagramCard || c.isWhatsAppCard);

// The caption a style lays out: the one a style already has, else one a layout gave its place (a
// band's, the news bar's, the Poster's title), else a meme's only caption, else its top line (a
// caption in the top quarter); -1 for none (a style then adds one).
export function styleCaptionIndex(captions: readonly Partial<MemeCaption>[]): number {
  const own = captions.findIndex((c) => c.styleCaption);
  if (own >= 0) return own;
  const placed = captions.findIndex((c) => c.isBreakingNews || c.isDemotivationalTitle || ((c.isHeaderCaption || c.isFooterCaption) && !c.hasCustomPos));
  if (placed >= 0) return placed;
  const plain = captions.map((c, i) => ({ c, i })).filter(({ c }) => !isCard(c) && !c.isPanelLabel);
  if (plain.length === 1) return plain[0].i;
  const top = plain.filter(({ c }) => (c.y ?? 0.5) <= 0.25).sort((a, b) => (a.c.y ?? 0) - (b.c.y ?? 0))[0];
  return top ? top.i : -1;
}

// Everything a style sets on its caption, cleared before the next style sets its own.
const STYLE_FIELDS = [
  'isHeaderCaption', 'isFooterCaption', 'hasCustomPos', 'hasCustomWidth', 'isBreakingNews', 'newsChannel', 'newsTicker',
  'isDemotivationalTitle', 'bgColor', 'bgStyle', 'bubbleStyle', 'effect', 'curve', 'gradient', 'shadowSize', 'shadowColor',
  'strokeWidth', 'autoFit', 'maxLines', 'italic', 'underline', 'letterSpacing', 'lineHeight',
];

const ink = (color: string) => (isColorDark(color) ? '#ffffff' : '#111111');

// The caption's look in each style (its place too).
function captionLook(id: MemeStyleId, color: string): Partial<Caption> & { x: number; y: number } {
  switch (id) {
    case 'caption':
      return { isHeaderCaption: true, x: 0.5, y: 0.08, width: 0.93, hasCustomWidth: true, align: 'left', fontFamily: APPLE_FONT, bold: false, fontSize: 58, color: ink(color), stroke: 'transparent' };
    case 'polaroid':
      return { isFooterCaption: true, x: 0.5, y: 0.92, width: 0.86, align: 'center', fontFamily: APPLE_FONT, bold: false, fontSize: 50, color: ink(color), stroke: 'transparent' };
    case 'bars':
      return { isHeaderCaption: true, x: 0.5, y: 0.08, width: 0.92, align: 'center', fontFamily: IMPACT_FONT, bold: true, fontSize: 64, color: ink(color), stroke: 'transparent' };
    case 'news':
      return { isBreakingNews: true, newsChannel: 'MEME NEWS 24', newsTicker: 'DEVELOPING STORY: MORE AT ELEVEN', x: 0.5, y: 0.86, width: 0.94, fontSize: 30 };
    case 'subtitle':
      return { x: 0.5, y: 0.9, width: 0.86, align: 'center', fontFamily: APPLE_FONT, bold: true, fontSize: 36, color: '#ffffff', stroke: '#000000', strokeWidth: 4 };
    case 'poster':
      return { isDemotivationalTitle: true, x: 0.5, y: 0.81, width: 0.84, align: 'center', fontFamily: 'Times New Roman, serif', bold: false, fontSize: 44, color: '#ffffff', stroke: 'transparent' };
    case 'classic':
    default:
      return { x: 0.5, y: 0.1, width: 0.92, align: 'center', fontFamily: IMPACT_FONT, bold: true, fontSize: 64, color: '#ffffff', stroke: '#000000' };
  }
}

// The document after laying the meme out in style `id` with frame colour `color` (for the framed
// styles): its captions (the style caption laid out, or added), bands, Poster frame and memeStyle.
// `canvasW` sizes a band to fit its caption.
export function applyMemeStyle(doc: StyleDoc, id: MemeStyleId, color: string, canvasW = 1080, newId = `cap-style-${Date.now()}`) {
  const def = styleDef(id) || MEME_STYLES[0];
  const tint = def.framed ? color : def.color;
  const at = styleCaptionIndex(doc.captions);
  const old = at >= 0 ? doc.captions[at] : null;
  const base: Partial<Caption> & { id: string } = old ? { ...old } : {
    id: newId,
    text: STYLE_PLACEHOLDER,
    zIndex: Math.max(-1, ...[...doc.captions, ...(doc.stickers || []), ...(doc.imageLayers || [])].map((l) => l.zIndex ?? -1)) + 1,
  };
  for (const key of STYLE_FIELDS) delete (base as Record<string, unknown>)[key];
  // (A new caption has the placeholder text; every look sets the place.)
  const cap = { ...base, ...captionLook(def.id, tint), styleCaption: true } as Caption;
  const captions = old ? doc.captions.map((c, i) => (i === at ? cap : c)) : [...doc.captions, cap];

  const band = (on: boolean, prev: Band): Band => {
    if (!on) return { ...prev, enabled: false };
    const next = { ...prev, enabled: true, bgColor: tint, ownColor: true };
    return { ...next, height: getBandHeight(next, cap as Parameters<typeof getBandHeight>[1], canvasW) };
  };
  const inHeader = def.id === 'caption' || def.id === 'bars';
  const canvasHeader = band(inHeader, doc.canvasHeader);
  // Black bars' footer is empty: as tall as its header.
  const canvasFooter = def.id === 'bars'
    ? { ...doc.canvasFooter, enabled: true, bgColor: tint, ownColor: true, height: canvasHeader.height }
    : band(def.id === 'polaroid', doc.canvasFooter);
  const demotivational = { ...doc.demotivational, enabled: def.id === 'poster', ...(def.id === 'poster' ? { title: cap.text } : {}) };
  return { captions, canvasHeader, canvasFooter, demotivational, memeStyle: { id: def.id, color: tint } as MemeStyleState };
}
