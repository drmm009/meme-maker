// The shape of a template's card (TemplateShelf.tsx, TemplateWall.tsx): its picture's own, width over
// height, so the whole meme shows, held within what still makes a good card. Square where the size isn't
// known, and for the social cards, whose previews are drawn square. Pure, so tested.

export interface Shaped {
  width?: number;
  height?: number;
  previewUrl?: string;
}

export const NARROWEST = 0.72;
export const WIDEST = 1.6;
/** On a chart, whose cards are taller: any wider and one would fill a phone, hiding that there are more. */
export const WIDEST_RANKED = 1.22;

export function cardShape({ width, height, previewUrl }: Shaped, widest: number = WIDEST): number {
  if (previewUrl || !width || !height) return 1;
  return Math.min(widest, Math.max(NARROWEST, width / height));
}

// A card's name under its picture, as a share of the card's width.
const NAME_ROOM = 0.24;

/** The templates dealt into `count` columns, each to the shortest so far, so the columns end about
 * level. The first ones start each column, and adding more at the end moves none already placed. */
export function wallColumns<T extends Shaped>(templates: readonly T[], count: number): T[][] {
  const columns = Array.from({ length: count }, (): T[] => []);
  const heights = new Array<number>(count).fill(0);
  for (const template of templates) {
    const at = heights.indexOf(Math.min(...heights));
    columns[at].push(template);
    heights[at] += 1 / cardShape(template) + NAME_ROOM;
  }
  return columns;
}
