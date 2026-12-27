import type { MemeCaption } from '../../../model/memeDocument';

// How far below a row's first text (a share of the meme's height) one may be and still be in that row.
const ROW = 0.12;
const down = (c: MemeCaption) => (c.isHeaderCaption && !c.hasCustomPos ? -1 : c.isFooterCaption && !c.hasCustomPos ? 2 : c.y ?? 0.5);

/** The texts as a page is read: down in rows, each from left to right; a header bar's first and a footer bar's last. */
export function inReadingOrder(captions: MemeCaption[]): MemeCaption[] {
  const rows: MemeCaption[][] = [];
  for (const c of [...captions].sort((a, b) => down(a) - down(b))) {
    const row = rows.at(-1);
    if (row && down(c) - down(row[0]) < ROW) row.push(c);
    else rows.push([c]);
  }
  return rows.flatMap((row) => row.sort((a, b) => (a.x ?? 0.5) - (b.x ?? 0.5)));
}
