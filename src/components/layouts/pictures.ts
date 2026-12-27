// Real meme photos for Choose Canvas Layout's previews (LayoutArt.tsx), reused from public/images.
export const LEAD = 'Akshay-Kumar-funny-crying-1024x664.webp';
export const SECOND = 'James-Doakes-Staring-1024x890.webp';
export const CAT = 'animals/judging-cat.webp';
export const DOG = 'animals/done-dog.webp';
export const ANGRY = 'arjun-kapoor-angry-1024x1018.webp';
/** A panel each, in turn (mix of iconic meme photos and real pet reactions). */
export const CAST = [
  'creator-drake.jpg',
  CAT,
  'aura-farming-kid.webp',
  ANGRY,
  DOG,
  'akshay-kumar-slapping-rajpal-yadav-1024x575.jpg',
];
/** Where each face sits horizontally so tall/narrow canvases stay well-framed. */
export const FACE: Record<string, string> = {
  [LEAD]: '52%',
  [SECOND]: '50%',
  [CAT]: '65%',
  [DOG]: '50%',
  [ANGRY]: '50%',
  'creator-drake.jpg': '50%',
  'aura-farming-kid.webp': '50%',
  'akshay-kumar-slapping-rajpal-yadav-1024x575.jpg': '50%',
};

export const pictureUrl = (name: string) => `./images/${name}`;
export const PICTURES = [LEAD, SECOND, ...CAST].map(pictureUrl);
