// Curated iconic meme photos for Choose Canvas Layout's previews (LayoutArt.tsx), chosen from the full
// catalog (Imgflip/memegen/local CC0 animals) for clean text-free framing, crisp resolution, and comedy fit.
export const CHEERS = 'layouts/cheers.webp'; // Leonardo DiCaprio Cheers (600x400)
export const ROLL_SAFE = 'layouts/roll-safe.webp'; // Roll Safe Think About It (702x395)
export const CINEMA = 'layouts/absolute-cinema.webp'; // Absolute Cinema (720x558)
export const MORDOR = 'layouts/mordor.webp'; // One Does Not Simply (568x335)
export const SCIENTIST = 'layouts/scientist.webp'; // I'm Something of a Scientist Myself (760x380)
export const DISASTER = 'layouts/disaster-girl.webp'; // Disaster Girl (500x375)
export const CRYING = 'Akshay-Kumar-funny-crying-1024x664.webp';
export const DOAKES = 'James-Doakes-Staring-1024x890.webp';
export const SAD_PUG = 'animals/sad-pug.webp';
export const DONE_DOG = 'animals/done-dog.webp';
export const HAPPIEST_DOG = 'animals/happiest-dog.webp';
export const JUDGING_CAT = 'animals/judging-cat.webp';
export const SHOCKED_CAT = 'animals/shocked-cat.webp';
export const SUSPICIOUS_MONKEY = 'animals/suspicious-monkey.webp';

/** Default panel cast for grids (3 rows, 3 cols, 1 over 2, 2 by 2, Custom): clean, text-free, varied moods. */
export const CAST = [
  CHEERS,
  SHOCKED_CAT,
  ROLL_SAFE,
  SUSPICIOUS_MONKEY,
  DISASTER,
  CRYING,
  DOAKES,
  JUDGING_CAT,
  CINEMA,
];

/** Explicit CSS object-position per photo so faces stay framed cleanly across 1:1, 4:5, 9:16, and 16:9. */
export const FACE: Record<string, string> = {
  [CHEERS]: '50% 24%',
  [ROLL_SAFE]: '31% 32%',
  [CINEMA]: '50% 22%',
  [MORDOR]: '48% 24%',
  [SCIENTIST]: '52% 24%',
  [DISASTER]: '74% 58%',
  [CRYING]: '52% 30%',
  [DOAKES]: '50% 26%',
  [SAD_PUG]: '54% 34%',
  [DONE_DOG]: '50% 42%',
  [HAPPIEST_DOG]: '50% 34%',
  [JUDGING_CAT]: '66% 36%',
  [SHOCKED_CAT]: '50% 36%',
  [SUSPICIOUS_MONKEY]: '50% 32%',
};

export const pictureUrl = (name: string) => `./images/${name}`;
export const PICTURES = [
  CHEERS, ROLL_SAFE, CINEMA, MORDOR, SCIENTIST, DISASTER,
  CRYING, DOAKES, SAD_PUG, DONE_DOG, HAPPIEST_DOG,
  JUDGING_CAT, SHOCKED_CAT, SUSPICIOUS_MONKEY,
].map(pictureUrl);
