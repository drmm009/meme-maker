// Our finished memes, to remix: our own captions on the app's meme pictures (public/images). Home has a row of
// them, Explore a row and a category (Remix), and both pages' searches find them. They show in this order: the
// first ten fill the rows, so they are jokes anyone gets, each on a different picture.

export interface RemixMeme {
  id: string;
  title: string;
  imageUrl: string;
  // For the searches, which also look through the title and the captions.
  tags: string[];
  // `y` is how far down the meme each caption is, 0 to 1.
  captions: { text: string; y: number }[];
  // Where the square crop centres on a picture that isn't square (CSS object-position), when the middle would
  // miss the subject.
  focus?: string;
}

export const REMIX_MEMES: RemixMeme[] = [
  {
    id: 'post-18',
    title: 'Gym day one energy',
    imageUrl: './images/aura-farming-kid.webp',
    tags: ['life', 'gym', 'aura', 'lifestyle'],
    captions: [
      { text: 'Walking into the gym on day 1 like it’s day 300', y: 0.85 },
    ],
  },
  {
    id: 'post-14',
    title: 'One more bar, please',
    imageUrl: './images/James-Doakes-Staring-1024x890.webp',
    tags: ['life', 'wifi', 'home', 'relatable'],
    captions: [
      { text: 'Me staring at the WiFi icon until it gives me one more bar', y: 0.85 },
    ],
  },
  {
    id: 'post-15',
    title: 'My cat when I hug the dog',
    imageUrl: './images/sunny-deol-hugging-juhi-chawla-angry-shahrukh-khan-1024x1024.jpg',
    tags: ['desi', 'pets', 'cat', 'jealous'],
    captions: [
      { text: 'Me hugging the dog', y: 0.12 },
      { text: 'The cat', y: 0.6 },
    ],
  },
  {
    id: 'post-13',
    title: 'Snooze button, round six',
    imageUrl: './images/Magnus-Carlsen-table-slam-1024x419.webp',
    tags: ['life', 'sleep', 'mornings', 'relatable'],
    focus: '78% 50%',
    captions: [
      { text: 'Me hitting snooze for the 6th time like it owes me money', y: 0.8 },
    ],
  },
  {
    id: 'post-21',
    title: '“Arriving in 2 minutes”',
    imageUrl: './images/arjun-kapoor-angry-1024x1018.webp',
    tags: ['desi', 'food', 'delivery', 'relatable'],
    captions: [
      { text: 'When the delivery app says “2 minutes away” for 20 minutes', y: 0.85 },
    ],
  },
  {
    id: 'post-22',
    title: 'Spotted my ex at the mall',
    imageUrl: './images/akshay-kumar-disguised-reaction-1024x955.jpg',
    tags: ['desi', 'friends', 'mall', 'relatable'],
    captions: [
      { text: 'Me walking past my ex at the mall like we never met', y: 0.85 },
    ],
  },
  {
    id: 'post-11',
    title: 'Waking myself up at 2 AM',
    imageUrl: './images/akshay-kumar-slapping-rajpal-yadav-1024x575.jpg',
    tags: ['desi', 'sleep', 'scrolling'],
    captions: [
      { text: 'Me slapping myself awake after “one more reel” at 2 AM', y: 0.84 },
    ],
  },
  {
    id: 'post-20',
    title: 'Shawarma at 1 AM',
    imageUrl: './images/Akshay-Kumar-Dance-at-Baraat-1024x428.webp',
    tags: ['desi', 'food', 'midnight'],
    captions: [
      { text: 'Me when the shawarma place is still open at 1 AM', y: 0.8 },
    ],
  },
  {
    id: 'post-17',
    title: 'The group chat, a year later',
    imageUrl: './images/Lekin-ye-sala-kar-kya-raha-hai-yaha-1024x576.webp',
    tags: ['desi', 'friends', 'groupchat'],
    captions: [
      { text: 'Me opening the group chat I muted a year ago', y: 0.84 },
    ],
  },
  {
    id: 'post-12',
    title: 'Dark mode or nothing',
    imageUrl: './images/animals/judging-cat.webp',
    tags: ['work', 'coding', 'darkmode', 'setup'],
    captions: [
      { text: 'Me looking at your screen in light mode', y: 0.12 },
    ],
  },
  {
    id: 'post-16',
    title: '“Just a quick call”',
    imageUrl: './images/arjun-kapoor-angry-1024x1018.webp',
    tags: ['work', 'meetings', 'office'],
    captions: [
      { text: 'When someone says “just a quick call” at 5:58 PM', y: 0.85 },
    ],
  },
  {
    id: 'post-19',
    title: 'My sleep schedule',
    imageUrl: './images/creator-drake.jpg',
    tags: ['life', 'sleep', 'netflix', 'relatable'],
    captions: [
      { text: 'Me at 4 AM after “just one episode”', y: 0.85 },
    ],
  },
  {
    id: 'post-5',
    title: 'Aura farming in meetings',
    imageUrl: './images/aura-farming-kid.webp',
    tags: ['work', 'aura', 'humor'],
    captions: [
      { text: 'Saying “let’s take this offline” to sound senior', y: 0.85 },
    ],
  },
  {
    id: 'post-6',
    title: 'Fixed the WiFi, made an entrance',
    imageUrl: './images/Akshay-Kumar-Dance-at-Baraat-1024x428.webp',
    tags: ['desi', 'wifi', 'relatable'],
    captions: [
      { text: 'Entering the living room after fixing the router', y: 0.8 },
    ],
  },
  {
    id: 'post-9',
    title: 'Autocorrect in the CEO email',
    imageUrl: './images/Magnus-Carlsen-table-slam-1024x419.webp',
    tags: ['work', 'email', 'office'],
    focus: '78% 50%',
    captions: [
      { text: 'Autocorrect changing “meeting” to “meting” in the CEO email', y: 0.8 },
    ],
  },
  {
    id: 'post-7',
    title: 'Code review, explained',
    imageUrl: './images/creator-batman-slap.jpg',
    tags: ['work', 'coding', 'review', 'developer'],
    captions: [
      { text: '“But it works on my machine”', y: 0.88 },
    ],
  },
  {
    id: 'post-2',
    title: 'The AI is funnier than me',
    imageUrl: './images/akshay-kumar-disguised-reaction-1024x955.jpg',
    tags: ['work', 'ai', 'humor', 'creative'],
    captions: [
      { text: 'Me watching the AI generate 4 viral memes in 2 seconds', y: 0.85 },
    ],
  },
  {
    id: 'post-8',
    title: 'The build passed, finally',
    imageUrl: './images/Akshay-Kumar-funny-crying-1024x664.webp',
    tags: ['work', 'coding', 'relief', 'relatable'],
    captions: [
      { text: 'When the build finally passes and you don’t know why', y: 0.85 },
    ],
  },
  {
    id: 'post-4',
    title: 'My wallet loves free tools',
    imageUrl: './images/animals/happiest-dog.webp',
    tags: ['life', 'budget', 'tools', 'lifestyle'],
    captions: [
      { text: 'Financial advice', y: 0.1 },
      { text: 'Free forever means I will use it 1,000 times a day', y: 0.86 },
    ],
  },
  {
    id: 'post-10',
    title: 'PR comments rolling in',
    imageUrl: './images/James-Doakes-Staring-1024x890.webp',
    tags: ['work', 'coding', 'review', 'stare'],
    captions: [
      { text: 'Me watching 37 comments land on my 3-line PR', y: 0.85 },
    ],
  },
  {
    id: 'post-1',
    title: 'Writing unit tests at 3 AM',
    imageUrl: './images/drake-smile.jpg',
    tags: ['work', 'coding', 'sleep', 'developer'],
    captions: [
      { text: 'Testing code before deploying to production', y: 0.13 },
      { text: 'Pushing straight to main and letting users find bugs', y: 0.86 },
    ],
  },
  {
    id: 'post-3',
    title: 'How to center a div',
    imageUrl: './images/animals/shocked-cat.webp',
    tags: ['work', 'css', 'frontend', 'relatable'],
    captions: [
      { text: 'When the div centers on the first try', y: 0.86 },
    ],
  },
];

/** The same memes as cards for the pages' rows, walls and searches (pages/TemplateShelf.tsx draws their words on
    them): filed under Remix, and found by their words as well as their tags. */
export const REMIX_CARDS = REMIX_MEMES.map((meme) => ({
  id: `remix-${meme.id}`,
  name: meme.title,
  category: 'remix',
  imageUrl: meme.imageUrl,
  tags: [...meme.tags, ...meme.captions.map((c) => c.text)],
  remix: meme,
}));

/** What a finished meme opens in the editor as: its picture, whole, with its words in the look its card gives them
    (white capitals with a black edge), as big as two lines allow. */
export const remixTemplate = (meme: RemixMeme) => ({
  id: `remix-${meme.id}-${Date.now()}`,
  name: `Remix: ${meme.title}`,
  category: 'custom',
  imageUrl: meme.imageUrl,
  defaultCaptions: meme.captions.map(({ text, y }) => ({
    text: text.toUpperCase(), x: 0.5, y, width: 0.9, fontSize: 60, autoFit: true, maxLines: 2,
    fontFamily: 'Anton, Impact, sans-serif', bold: false, color: '#ffffff', stroke: '#000000', align: 'center',
  })),
});
