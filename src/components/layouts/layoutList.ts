// Every layout on Choose Canvas Layout (CustomLayoutBuilder.tsx): its name, a line about it, and the template its editor
// opens with, in the shape picked. An image meme's open in the image editor; a video meme's, marked `type: 'video'`, in
// the video editor, which has no poster frame, news bar or captioned collages, so it has the plain grids instead.
import { LAYOUT_OPTIONS } from '../../data/templates';
import { panelRects } from '../canvas/layout/panels';
import type { PanelLayout } from '../canvas/layout/panels';
import type { AppTemplate } from '../../app/appTemplate';

type Template = AppTemplate;
export type Kind = 'image' | 'video';
type Bars = 'header' | 'footer' | 'both';
/** Custom grid's columns and rows, 1 to MOST each. */
export interface GridSize { cols: number; rows: number }
export const MOST = 6;

/** The canvas shapes. `id` is the image editor's aspect (editor/canvasSizes), `ratio` width / height. */
export const ASPECTS = [
  { id: '1:1', name: 'Square', ratio: 1 },
  { id: '4:5', name: 'Portrait', ratio: 4 / 5 },
  { id: '9:16', name: 'Story', ratio: 9 / 16 },
  { id: '16:9', name: 'Wide', ratio: 16 / 9 },
] as const;
export type Aspect = (typeof ASPECTS)[number];
export const aspectById = (id: unknown): Aspect => ASPECTS.find((a) => a.id === id) ?? ASPECTS[0];

export interface Layout {
  id: string;
  name: string;
  /** What it is, under the page's button. */
  about: string;
  make: (aspect: Aspect, size: GridSize) => Template;
}
export interface LayoutGroup { name: string; layouts: Layout[] }

/** The panels a layout is made of, or null for one picture. */
export function panelsOf(id: string, size: GridSize): PanelLayout | null {
  if (id === 'custom') return { id: 'custom-grid', slots: size.cols * size.rows, ...size };
  const slots: Record<string, number> = { '2-vert': 2, '2-horiz': 2, '3-stacked': 3, '3-horiz': 3, '3-hybrid': 3, '4-grid': 4 };
  const grid = { 'two-photos': '2-vert', 'then-now': '2-vert', 'side-by-side': '2-horiz', 'four-photos': '4-grid' }[id] ?? id;
  return slots[grid] ? { id: grid, slots: slots[grid] } : null;
}

// ---- What the image editor opens with ----

// A blank canvas or a grid. A grid is the image editor's own panels (a native layout), each empty (with a start card
// there: ImagePanelPrompts); the picture drawn here is only the template's thumbnail.
function imageCanvas(layout: PanelLayout & { name?: string }, aspect: Aspect): Template {
  const width = 800;
  const height = 800;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const blank = layout.id === '1-panel';
  const rects = blank ? [] : panelRects(layout);
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    for (const r of rects) ctx.strokeRect(r.x * width, r.y * height, r.width * width, r.height * height);
  }
  const dataUrl = canvas.toDataURL ? canvas.toDataURL('image/png') : '';
  const base = {
    imageUrl: dataUrl,
    rawImageUrl: dataUrl,
    width,
    height,
    aspectRatio: aspect.id,
    category: 'custom',
    canvasBgColor: '#ffffff',
    defaultCaptions: [],
  };
  if (blank) {
    // A real empty canvas: the white picture is only its thumbnail, so Canvas Style's colour shows.
    // No text to start: the start card's Text pill adds some (ImageStartPrompt).
    return { ...base, id: `custom-1-panel-${Date.now()}`, name: 'Blank Canvas', layoutId: '1-panel', canvasOnly: true };
  }
  return {
    ...base,
    id: `custom-${layout.id}-${Date.now()}`,
    name: layout.name || 'Custom Layout',
    layoutId: layout.id,
    isNativeLayout: true,
    layoutDef: { id: layout.id, slots: rects.length, ...(layout.id === 'custom-grid' ? { cols: layout.cols, rows: layout.rows } : {}) },
    slotImages: rects.map(() => null),
  };
}

const blankImage = (aspect: Aspect) => imageCanvas({ id: '1-panel', slots: 1 }, aspect);

// The canvas's width beside a square's: type set for a square is made smaller on a narrow one.
const narrow = (aspect: Aspect) => Math.max(0.62, Math.min(1, aspect.ratio));

// A blank canvas with the header bar, the footer bar or both switched on, black as the video editor's, each with its
// caption in it (white), big enough to read at a glance; the bar shrinks longer text to fit (canvasLayout's
// fitCaptionsToBands).
function imageBars(bars: Bars, aspect: Aspect): Template {
  const top = bars !== 'footer';
  const bottom = bars !== 'header';
  const look = { x: 0.5, fontSize: 84, color: '#ffffff', stroke: 'transparent', fontFamily: 'Impact, sans-serif', align: 'center' };
  const stamp = Date.now();
  return {
    ...blankImage(aspect),
    id: `custom-caption-${bars}-${stamp}`,
    name: 'Caption Layout',
    canvasHeader: { enabled: top, bgColor: '#000000', ownColor: true, height: 170 },
    canvasFooter: { enabled: bottom, bgColor: '#000000', ownColor: true, height: 170 },
    defaultCaptions: [
      ...(top ? [{ ...look, id: `cap-header-${stamp}`, text: 'TOP TEXT', y: 0.08, isHeaderCaption: true }] : []),
      ...(bottom ? [{ ...look, id: `cap-footer-${stamp}`, text: 'BOTTOM TEXT', y: 0.92, isFooterCaption: true }] : []),
    ],
  };
}

// The classic meme look for a caption: Impact, white with a black outline.
const IMPACT = { x: 0.5, color: '#ffffff', stroke: '#000000', fontFamily: 'Impact, sans-serif', align: 'center' };
// A white bar's words.
const PLAIN = { x: 0.5, fontSize: 56, color: '#000000', stroke: 'transparent', fontFamily: 'Arial, sans-serif', align: 'center' };

// A grid's name as the editors know it (data/templates' LAYOUT_OPTIONS), e.g. "2 Panels (Top/Bottom)".
const gridName = (id: string) => (LAYOUT_OPTIONS as { id: string; name?: string }[]).find((l) => l.id === id)?.name;

const imageGrid = (id: string, aspect: Aspect, size: GridSize = { cols: 1, rows: 1 }) => {
  const layout = panelsOf(id, size) as PanelLayout;
  return imageCanvas({ ...layout, name: id === 'custom' ? `Custom ${size.cols}x${size.rows}` : gridName(layout.id) }, aspect);
};

// A collage: a grid with words already in place.
const collage = (id: string, aspect: Aspect, words: (stamp: number) => Partial<Template>): Template => ({ ...imageGrid(id, aspect), ...words(Date.now()) });

const IMAGE: LayoutGroup[] = [
  {
    name: 'Basics',
    layouts: [
      { id: 'blank', name: 'Blank', about: 'An empty canvas, yours to fill', make: blankImage },
      { id: 'top-bar', name: 'Top bar', about: 'Words in a black bar over your photo', make: (a) => imageBars('header', a) },
      { id: 'bottom-bar', name: 'Bottom bar', about: 'Words in a black bar under your photo', make: (a) => imageBars('footer', a) },
      { id: 'two-bars', name: 'Two bars', about: 'The setup on top, the punchline below', make: (a) => imageBars('both', a) },
    ],
  },
  {
    name: 'Meme formats',
    layouts: [
      {
        id: 'classic',
        name: 'Classic',
        about: 'Big white words on your photo',
        make: (aspect) => {
          const stamp = Date.now();
          return {
            ...blankImage(aspect),
            id: `custom-classic-${stamp}`,
            name: 'Classic Meme',
            defaultCaptions: [
              { ...IMPACT, id: `cap-top-${stamp}`, text: 'TOP TEXT', y: 0.1, fontSize: 72 },
              { ...IMPACT, id: `cap-bottom-${stamp}`, text: 'BOTTOM TEXT', y: 0.9, fontSize: 72 },
            ],
          };
        },
      },
      {
        id: 'subtitle',
        name: 'Subtitle',
        about: 'One line, as in a film',
        make: (aspect) => {
          const stamp = Date.now();
          return {
            ...blankImage(aspect),
            id: `custom-subtitle-${stamp}`,
            name: 'Subtitle Meme',
            defaultCaptions: [
              { id: `cap-sub-${stamp}`, text: 'Your text', x: 0.5, y: 0.9, fontSize: Math.round(50 * narrow(aspect)), color: '#ffffff', stroke: '#000000', fontFamily: 'Arial, sans-serif', bold: false, align: 'center' },
            ],
          };
        },
      },
      {
        id: 'poster',
        name: 'Poster',
        about: 'A framed photo with a title and a line',
        make: (aspect) => {
          const stamp = Date.now();
          const k = narrow(aspect);
          return {
            ...blankImage(aspect),
            id: `custom-poster-${stamp}`,
            name: 'Poster',
            canvasBgColor: '#000000',
            demotivational: { enabled: true, title: 'YOUR TEXT', subtitle: 'goes here' },
            defaultCaptions: [
              { id: `cap-title-${stamp}`, text: 'YOUR TEXT', x: 0.5, y: 0.81, fontSize: Math.round(68 * k), color: '#ffffff', stroke: 'transparent', align: 'center', fontFamily: 'Times New Roman, serif', isDemotivationalTitle: true },
              { id: `cap-subtitle-${stamp}`, text: 'goes here', x: 0.5, y: 0.9, fontSize: Math.round(30 * k), fontStyle: 'italic', color: '#cccccc', stroke: 'transparent', align: 'center', fontFamily: 'Georgia, serif', isDemotivationalSubtitle: true },
            ],
          };
        },
      },
      {
        id: 'news',
        name: 'News flash',
        about: 'Your photo as the top story',
        make: (aspect) => {
          const stamp = Date.now();
          const k = narrow(aspect);
          return {
            ...blankImage(aspect),
            id: `custom-news-${stamp}`,
            name: 'Breaking News',
            defaultCaptions: [
              { id: `cap-news-${stamp}`, text: 'YOUR HEADLINE HERE', x: 0.5, y: 0.86, width: 0.94, fontSize: Math.round(58 * k), chyronScale: 1.9 * k, isBreakingNews: true, newsChannel: 'MEME NEWS 24', newsTicker: 'DEVELOPING STORY: MORE AT ELEVEN' },
            ],
          };
        },
      },
    ],
  },
  {
    name: 'Collages',
    layouts: [
      {
        id: 'two-photos',
        name: 'Two photos',
        about: 'One over the other, words on each',
        make: (aspect) => collage('two-photos', aspect, (stamp) => ({
          defaultCaptions: [
            { ...IMPACT, id: `cap-p1-${stamp}`, text: 'YOUR TEXT', y: 0.43, fontSize: 60, isPanelLabel: true },
            { ...IMPACT, id: `cap-p2-${stamp}`, text: 'GOES HERE', y: 0.93, fontSize: 60, isPanelLabel: true },
          ],
        })),
      },
      {
        id: 'then-now',
        name: 'Then & now',
        about: 'How it started, how it’s going',
        make: (aspect) => collage('then-now', aspect, (stamp) => ({
          defaultCaptions: [
            { ...IMPACT, id: `cap-p1-${stamp}`, text: 'HOW IT STARTED', y: 0.43, fontSize: 48, isPanelLabel: true },
            { ...IMPACT, id: `cap-p2-${stamp}`, text: "HOW IT'S GOING", y: 0.93, fontSize: 48, isPanelLabel: true },
          ],
        })),
      },
      {
        id: 'side-by-side',
        name: 'Side by side',
        about: 'Two photos, one caption under them',
        make: (aspect) => collage('side-by-side', aspect, (stamp) => ({
          canvasFooter: { enabled: true, bgColor: '#ffffff', ownColor: true, height: 150 },
          defaultCaptions: [{ ...PLAIN, id: `cap-footer-${stamp}`, text: 'Your text', y: 0.92, isFooterCaption: true }],
        })),
      },
      {
        id: 'four-photos',
        name: 'Four photos',
        about: 'Two by two, one caption over them',
        make: (aspect) => collage('four-photos', aspect, (stamp) => ({
          canvasHeader: { enabled: true, bgColor: '#ffffff', ownColor: true, height: 150 },
          defaultCaptions: [{ ...PLAIN, id: `cap-header-${stamp}`, text: 'Your text', y: 0.08, isHeaderCaption: true }],
        })),
      },
    ],
  },
  {
    // (Without the grids the collages already have.)
    name: 'Grids',
    layouts: [
      { id: '3-stacked', name: '3 rows', about: 'Three photos, one over another', make: (a) => imageGrid('3-stacked', a) },
      { id: '3-horiz', name: '3 columns', about: 'Three photos side by side', make: (a) => imageGrid('3-horiz', a) },
      { id: '3-hybrid', name: '1 over 2', about: 'A wide photo over two small ones', make: (a) => imageGrid('3-hybrid', a) },
      { id: 'custom', name: 'Custom', about: 'Your own rows and columns, up to 6 by 6', make: (a, size) => imageGrid('custom', a, size) },
    ],
  },
];

// ---- What the video editor opens with ----

// A blank video or one with caption bars, on as the image editor's, the captions in them (TOP TEXT / BOTTOM TEXT,
// each box hugging its words).
function videoCanvas(bars: Bars | 'none', aspect: Aspect): Template {
  const top = bars === 'header' || bars === 'both';
  const bottom = bars === 'footer' || bars === 'both';
  const caption = (id: string, text: string, y: number) => ({ id, text, fontSize: 60, y, align: 'center', color: '#ffffff' });
  return {
    id: `custom-video-${bars}-${Date.now()}`,
    name: bars === 'none' ? 'Blank Canvas' : 'Caption Layout',
    type: 'video',
    category: 'custom',
    width: 1080,
    height: Math.round(1080 / aspect.ratio),
    aspectRatio: aspect.ratio,
    videoLayout: bars === 'none' ? undefined : bars,
    ...(bars === 'none' ? {} : {
      videoHeader: { enabled: top, bgColor: '#000000', height: 120 },
      videoFooter: { enabled: bottom, bgColor: '#000000', height: 120 },
    }),
    defaultCaptions: [
      ...(top ? [caption('v-cap-top', 'TOP TEXT', 0.1)] : []),
      ...(bottom ? [caption('v-cap-bottom', 'BOTTOM TEXT', 0.9)] : []),
    ],
  };
}

// A grid: its panels (`slots`, on the editor's 800-wide canvas of the chosen shape) take a clip or photo each, and
// `layoutId` draws the divider lines.
function videoGrid(id: string, aspect: Aspect, size: GridSize = { cols: 1, rows: 1 }): Template {
  const layout = panelsOf(id, size) as PanelLayout;
  const width = 800;
  const height = Math.round(800 / aspect.ratio);
  return {
    id: `custom-video-${layout.id}-${Date.now()}`,
    name: (id === 'custom' ? `Custom ${size.cols}x${size.rows}` : gridName(layout.id)) || 'Custom Layout',
    type: 'video',
    category: 'custom',
    layoutId: layout.id,
    slots: panelRects(layout).map((r) => ({ x: r.x * width, y: r.y * height, width: r.width * width, height: r.height * height })),
    width,
    height,
    defaultCaptions: [],
  };
}

const VIDEO: LayoutGroup[] = [
  {
    name: 'Basics',
    layouts: [
      { id: 'blank', name: 'Blank', about: 'An empty video, yours to fill', make: (a) => videoCanvas('none', a) },
      { id: 'top-bar', name: 'Top bar', about: 'Words in a black bar over your clip', make: (a) => videoCanvas('header', a) },
      { id: 'bottom-bar', name: 'Bottom bar', about: 'Words in a black bar under your clip', make: (a) => videoCanvas('footer', a) },
      { id: 'two-bars', name: 'Two bars', about: 'The setup on top, the punchline below', make: (a) => videoCanvas('both', a) },
    ],
  },
  {
    name: 'Grids',
    layouts: [
      { id: '2-vert', name: '2 rows', about: 'Two clips, one over the other', make: (a) => videoGrid('2-vert', a) },
      { id: '2-horiz', name: '2 columns', about: 'Two clips side by side', make: (a) => videoGrid('2-horiz', a) },
      { id: '3-stacked', name: '3 rows', about: 'Three clips, one over another', make: (a) => videoGrid('3-stacked', a) },
      { id: '3-horiz', name: '3 columns', about: 'Three clips side by side', make: (a) => videoGrid('3-horiz', a) },
      { id: '3-hybrid', name: '1 over 2', about: 'A wide clip over two small ones', make: (a) => videoGrid('3-hybrid', a) },
      { id: '4-grid', name: '2 by 2', about: 'Four clips in a grid', make: (a) => videoGrid('4-grid', a) },
      { id: 'custom', name: 'Custom', about: 'Your own rows and columns, up to 6 by 6', make: (a, size) => videoGrid('custom', a, size) },
    ],
  },
];

export const layoutsFor = (kind: Kind): LayoutGroup[] => (kind === 'video' ? VIDEO : IMAGE);
