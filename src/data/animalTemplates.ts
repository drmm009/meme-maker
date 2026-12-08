// Animal reaction photos: 20 CC0 photos from StockSnap (https://stocksnap.io/license), kept on our own
// storage (public/images/animals/) with two starting captions each, placed clear of the animal's face.
// The AI writes one line per caption, in order; what each is for is in the AI Worker's notes
// (cloudflare/ai-worker/src/templates.ts), matched by the template's name: rename one, rename both.
//
// Captions are placed as in memeFormats.ts: x and y are the centre as fractions of the picture, width a
// fraction of its width, fontSize in the picture's own pixels.
import type { FormatCaption } from './memeFormats';

export type AnimalTemplate = {
  id: string;
  name: string;
  category: 'animals';
  tag: 'new';
  tags: string[];
  imageUrl: string;
  fallbackUrl: string;
  width: number;
  height: number;
  trendingScore: number;
  source: 'cc0';
  license: string;
  // The photographer and the photo's own page (CC0 asks for neither; kept as our record).
  attribution: string;
  sourceUrl: string;
  defaultCaptions: FormatCaption[];
};

// Where a caption goes: its centre, its width and how many lines it may take.
type Place = [x: number, y: number, width: number, maxLines: number];

// Over and under the animal; one line each where the face leaves little room.
const TOP: Place = [0.5, 0.11, 0.94, 2];
const BOTTOM: Place = [0.5, 0.89, 0.94, 2];
const TOP_LINE: Place = [0.5, 0.075, 0.94, 1];
const BOTTOM_LINE: Place = [0.5, 0.925, 0.94, 1];
// One above the other beside an animal that keeps to one side.
const beside = (x: number, width: number): [Place, Place] => [[x, 0.25, width, 4], [x, 0.72, width, 4]];

const caption = (text: string, [x, y, width, maxLines]: Place, fontSize: number): FormatCaption => ({
  text,
  x,
  y,
  width,
  fontSize,
  hasCustomWidth: true,
  color: '#ffffff',
  stroke: '#000000',
  align: 'center',
  fontFamily: 'Impact, "Arial Black", sans-serif',
  autoFit: true,
  maxLines,
});

const animal = (
  id: string,
  name: string,
  tags: string[],
  [width, height]: [number, number],
  trendingScore: number,
  [photographer, page]: [string, string],
  texts: [string, string],
  places: [Place, Place]
): AnimalTemplate => ({
  id: `animal-${id}`,
  name,
  category: 'animals',
  tag: 'new',
  tags: ['animals', ...tags],
  imageUrl: `./images/animals/${id}.webp`,
  fallbackUrl: `./images/animals/${id}.webp`,
  width,
  height,
  trendingScore,
  source: 'cc0',
  license: 'CC0 1.0',
  attribution: `${photographer} / StockSnap`,
  sourceUrl: `https://stocksnap.io/photo/${page}`,
  defaultCaptions: [0, 1].map((i) => caption(texts[i], places[i], height > width ? 92 : 58)),
});

export const ANIMAL_TEMPLATES: AnimalTemplate[] = [
  animal('judging-cat', 'Judging Cat', ['cat', 'judging', 'stare', 'reaction'], [960, 640], 93,
    ['Krystian Tambur', 'animals-feline-C1ICMH6UDK'],
    ['Me: just one episode', 'My cat at 3 AM'], beside(0.25, 0.44)),

  animal('laughing-lion', 'Laughing Lion', ['lion', 'laughing', 'funny', 'reaction'], [960, 636], 92,
    ['Lemuel Butler', 'lion-mane-93A786E5ED'],
    ['"I\'ll reach in 5 minutes"', 'Still in the shower'], [[0.24, 0.22, 0.44, 3], BOTTOM_LINE]),

  animal('shocked-cat', 'Shocked Cat', ['cat', 'shocked', 'surprised', 'reaction'], [960, 640], 92,
    ['Caleb Woods', 'cat-kitten-534P87FLH7'],
    ['Opened the bank app', 'It\'s only the 5th'], [TOP_LINE, BOTTOM]),

  animal('gossip-cows', 'Gossip Cows', ['cow', 'gossip', 'friends', 'talking'], [960, 640], 91,
    ['Ian Livesey', 'cow-cattle-917QR2SEKV'],
    ['Don\'t tell anyone, but…', 'Everyone knows'], [[0.25, 0.17, 0.46, 2], [0.74, 0.1, 0.48, 1]]),

  animal('done-dog', 'Done With Today Dog', ['dog', 'tired', 'monday', 'work'], [960, 636], 91,
    ['Dominik QN', 'dog-pet-29D0358C71'],
    ['It\'s been a long week', 'It\'s Monday, 11 AM'], [TOP_LINE, BOTTOM_LINE]),

  animal('angry-owl', 'Angry Owl', ['owl', 'angry', 'stare', 'reaction'], [960, 638], 90,
    ['World Wildlife', 'owl-eyes-MBDJJMPNJP'],
    ['Mummy', 'when the tiffin comes back full'], beside(0.21, 0.38)),

  animal('who-me-squirrel', 'Who, Me? Squirrel', ['squirrel', 'innocent', 'guilty', 'reaction'], [960, 707], 90,
    ['Macro Mama', 'squirrel-nature-XT2APRFPRO'],
    ['Who finished the Maggi?', 'Who, me?'], beside(0.27, 0.48)),

  animal('peeking-kitten', 'Peeking Kitten', ['cat', 'kitten', 'hiding', 'scared'], [960, 590], 90,
    ['Ghost Presenter', 'kitten-animal-H7SQ64KL6T'],
    ['Checking if the relatives', 'have finally left'], [[0.5, 0.13, 0.94, 1], BOTTOM]),

  animal('blanket-pug', 'Blanket Pug', ['dog', 'pug', 'winter', 'cold', 'lazy'], [960, 640], 89,
    ['Matthew Henry', 'pug-dog-RM97YA77HX'],
    ['Temperature drops to 20°C', 'Me in Mumbai'], [TOP_LINE, [0.5, 0.86, 0.94, 2]]),

  animal('happiest-dog', 'Happiest Dog', ['dog', 'happy', 'excited', 'smile'], [960, 641], 89,
    ['Stefan Stefancik', 'animals-dogs-7ADNOICE9D'],
    ['The boss says', '"No meeting today"'], [TOP_LINE, BOTTOM]),

  animal('study-night-dog', 'Study Night Dog', ['dog', 'study', 'exam', 'sleepy', 'glasses'], [960, 640], 89,
    ['Lisa Fotios', 'dog-sleeping-3JEC5JEU7O'],
    ['I\'ll study all night', '9:15 PM'], [TOP_LINE, BOTTOM_LINE]),

  animal('suspicious-monkey', 'Suspicious Monkey', ['monkey', 'suspicious', 'doubt', 'reaction'], [960, 636], 88,
    ['Quentin Dr', 'monkey-animal-6X0PULZQ5K'],
    ['"No hidden charges"', 'Convenience fee: Rs 49'], [TOP_LINE, BOTTOM]),

  animal('snooty-camel', 'Snooty Camel', ['camel', 'attitude', 'proud', 'ignore'], [960, 639], 88,
    ['Skitter Photo', 'camel-animal-CAA1740E8A'],
    ['Me walking past the gym', 'after going once'], [TOP_LINE, [0.19, 0.8, 0.36, 3]]),

  animal('unimpressed-gorilla', 'Unimpressed Gorilla', ['gorilla', 'unimpressed', 'serious', 'reaction'], [960, 636], 88,
    ['Kelly Sikkema', 'gorilla-monkey-69H124AYVR'],
    ['Scored 95 out of 100', 'Papa: who got the other 5?'], [TOP_LINE, BOTTOM]),

  animal('five-more-minutes-cat', 'Five More Minutes Cat', ['cat', 'sleep', 'morning', 'alarm'], [960, 640], 88,
    ['Travel Photographer', 'sleeping-cat-CYUELCXZ74'],
    ['Alarm 1 of 12', 'Five more minutes'], [TOP_LINE, BOTTOM_LINE]),

  animal('sorry-puppy', 'Sorry Puppy', ['dog', 'puppy', 'sorry', 'guilty', 'cute'], [960, 643], 87,
    ['Jairo Alzate', 'dog-puppy-19KEJ58BB9'],
    ['Sorry for the late reply', 'It\'s been 3 months'], [TOP_LINE, BOTTOM_LINE]),

  animal('not-talking-cat', 'Not Talking to You Cat', ['cat', 'ignore', 'angry', 'relationship'], [960, 640], 87,
    ['Travel Photographer', 'sleeping-cat-6O4177DSNC'],
    ['"I\'m not angry"', 'Replies: "k"'], beside(0.2, 0.36)),

  animal('excuse-me-goat', 'Excuse Me Goat', ['goat', 'confused', 'what', 'reaction'], [960, 640], 87,
    ['World Wildlife', 'animal-goat-YJB10NXEEG'],
    ['Rs 300 for a cold coffee?', 'Excuse me?'], [[0.5, 0.14, 0.94, 2], [0.79, 0.7, 0.38, 3]]),

  animal('sad-pug', 'Sad Pug', ['dog', 'pug', 'sad', 'lonely'], [960, 640], 86,
    ['Matthew Henry', 'pug-dog-L2NNMJ5M5Z'],
    ['The delivery boy called', 'Wrong address'], beside(0.8, 0.36)),

  animal('half-asleep-owl', 'Half-Asleep Owl', ['owl', 'sleepy', 'tired', 'meeting'], [900, 1200], 86,
    ['Bob Richards', 'owl-bird-8WXCR6CGRK'],
    ['Camera on, mic off', 'Brain also off'], [TOP, BOTTOM]),
];
