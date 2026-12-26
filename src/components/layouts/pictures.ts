// MemeLime's animals, the photos in the layouts' drawings (LayoutArt.tsx): public/images/layouts.
export const SHIBA = 'shiba.webp';
export const CAT = 'grumpy-cat.webp';
/** A panel each, in turn. */
export const CAST = ['capybara.svg', CAT, 'penguin.svg', 'raccoon.svg', SHIBA, 'hamster.svg'];
/** Where a face is, across its picture: a tall canvas shows only part of the width. */
export const FACE: Record<string, string> = { [SHIBA]: '64%', [CAT]: '36%' };

export const pictureUrl = (name: string) => `./images/layouts/${name}`;
export const PICTURES = CAST.map(pictureUrl);
