// The memes the hero banner makes (HeroMeme.tsx). Their order goes with the headlines, which take turns too
// (HeroHeadline.tsx): the slap comes with "Cook memes that slap". They are finished memes
// of the Remix row's (data/remixMemes.ts), written out here beside where each one's caption goes; a test keeps
// the words the same.

export interface HeroMemeInfo {
  src: string;
  caption: string;
  /** Where the crop centres on the picture (object-position): the face, clear of the words. */
  focus: string;
  /** The text box, in % of the part of the picture that shows: from the left, from the top, and across;
      and its letters' height in % of that part's width. */
  box: { left: number; top: number; width: number; letters: number };
  /** On a tablet or a small desktop the crop is tall and the face fills it, so the words go right across its
      top or its foot, with letters this high (% of its width). */
  tall: { at: 'top' | 'foot'; letters: number };
}

export const HERO_MEMES: HeroMemeInfo[] = [
  {
    src: './images/animals/judging-cat.webp',
    caption: 'Me looking at your screen in light mode',
    focus: '80% 60%',
    box: { left: 5.5, top: 8, width: 47, letters: 7.1 },
    tall: { at: 'foot', letters: 8.4 },
  },
  {
    src: './images/creator-batman-slap.jpg',
    caption: '“But it works on my machine”',
    focus: '62% 74%',
    box: { left: 5.5, top: 5, width: 89, letters: 6.6 },
    tall: { at: 'top', letters: 8.4 },
  },
  {
    src: './images/creator-drake.jpg',
    caption: 'Me at 4 AM after “just one episode”',
    focus: '66% 40%',
    box: { left: 5.5, top: 8, width: 44, letters: 7.1 },
    tall: { at: 'foot', letters: 8.4 },
  },
  {
    src: './images/Akshay-Kumar-funny-crying-1024x664.webp',
    caption: 'When the build finally passes and you don’t know why',
    focus: '82% 60%',
    box: { left: 5.5, top: 6, width: 45, letters: 6.3 },
    tall: { at: 'foot', letters: 6.4 },
  },
];
