// The Stickers maker (editor mode 'sticker'): a see-through square to build one sticker on, a
// photo added to it cut out in a sticker style (a die-cut outline, by default white), exported as a transparent PNG or WebP.
import type { ExportPrefs } from './export/exportImage';
import { CANVAS_MAX_DIM } from '../canvas/layout/canvasSize';
import { PHOTO_FILTERS } from '../../data/photoFilters';
import { STICKER_SIZE } from './makerStarts';
import type { StickerStyleId } from './store/useEditorUiStore';

export { STICKER_SIZE, clearSquare, makeStickerTemplate } from './makerStarts';

// A chunky white outline, in canvas pixels.
export const STICKER_OUTLINE = { dieCut: true, dieCutColor: '#ffffff', dieCutWidth: 12 } as const;
// The die-cut outline colours the Die-cut sheet offers.
export const DIECUT_COLORS = ['#ffffff', '#000000', '#ffd60a', '#ff5a36', '#34c759', '#0a84ff', '#bf5af2', '#ff375f'];
const VINTAGE = PHOTO_FILTERS.find((f: { id: string }) => f.id === 'vintage');

// The looks a sticker can be cut in, picked on the sticker page before Generate: the cut-out
// photo layer's outline (die-cut colour and width), shadow and filter.
export const STICKER_STYLES = [
  { id: 'classic', label: 'Classic', look: STICKER_OUTLINE },
  { id: 'bold', label: 'Bold', look: { dieCut: true, dieCutColor: '#ffffff', dieCutWidth: 24 } },
  { id: 'comic', label: 'Comic', look: { dieCut: true, dieCutColor: '#000000', dieCutWidth: 9 } },
  { id: 'pop', label: 'Pop', look: { dieCut: true, dieCutColor: '#ffd60a', dieCutWidth: 14 } },
  { id: 'clean', label: 'Clean', look: { dieCut: false, shadowSize: 28, shadowColor: 'rgba(0, 0, 0, 0.45)' } },
  { id: 'retro', label: 'Retro', look: { dieCut: true, dieCutColor: '#fff1d6', dieCutWidth: 12, ...(VINTAGE && { filterId: VINTAGE.id, filter: VINTAGE.filterString, filters: VINTAGE.values }) } },
] as const;
// A cut-out photo with every style's marks taken off (outline, shadow, filter): what a style picked
// after Generate is laid over, so nothing of the style before it stays.
const ORIGINAL = PHOTO_FILTERS[0] as { id: string; filterString?: string; values?: object } | undefined;
export const STICKER_LOOK_RESET: object = {
  dieCut: false,
  shadowSize: 0,
  ...(ORIGINAL && { filterId: ORIGINAL.id, filter: ORIGINAL.filterString, filters: ORIGINAL.values }),
};
// A style's look; Classic for one this app doesn't know.
export const stickerStyleLook = (id: string): object => (STICKER_STYLES.find((s) => s.id === id) ?? STICKER_STYLES[0]).look;

/** The style a cut-out is in, by its outline and shadow; null once Die-cut has given it one of its own. */
export function stickerStyleOf(layer: { dieCut?: boolean; dieCutColor?: string; dieCutWidth?: number; shadowSize?: number } | null | undefined): StickerStyleId | null {
  if (!layer) return null;
  return STICKER_STYLES.find(({ look }) => {
    const { dieCut, dieCutColor, dieCutWidth, shadowSize = 0 } = look as typeof layer;
    return dieCut === Boolean(layer.dieCut) && shadowSize === (layer.shadowSize ?? 0) && (!dieCut || (dieCutColor === layer.dieCutColor && dieCutWidth === layer.dieCutWidth));
  })?.id ?? null;
}

// A photo added to the sticker: centred, its longest side about 85% of the square (photo layers are
// drawn fitted into 320px, times their scale, on the 1080px canvas).
export const STICKER_PHOTO = { x: 0.5, y: 0.5, scale: Math.round(((CANVAS_MAX_DIM * 0.85) / 320) * 100) / 100 } as const;

// Words on a sticker are big: it is seen an inch wide. The first go across its foot, the next across its top.
export const STICKER_TEXT_SIZE = 140;
export const STICKER_BUBBLE_SIZE = 84;
export function stickerTextSpot(captions: { y?: number }[]): { x: number; y: number } | null {
  const y = [0.87, 0.13].find((at) => !captions.some((c) => Math.abs((c.y ?? 0.5) - at) < 0.16));
  return y === undefined ? null : { x: 0.5, y };
}

// A sticker exports see-through at WhatsApp's 512px: PNG unless WebP was picked (JPG, GIF and MP4
// have no transparency or don't suit a still sticker).
export const stickerExportPrefs = (prefs: ExportPrefs): ExportPrefs => ({
  ...prefs,
  format: prefs.format === 'webp' ? 'webp' : 'png',
  transparent: true,
  width: STICKER_SIZE,
});
