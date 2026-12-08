// The Ideas page's memes: our own captions on the app's meme pictures (public/images), to remix. Each
// has a topic (the page's switch) and tags for its search. `templateId` opens that template in the
// editor; `focus` is where the square crop centres on a wide picture, `captionLook` how its captions
// are drawn when not the usual way.
export const MEME_IDEAS = [
  {
    id: 'post-1',
    title: 'Writing unit tests at 3 AM',
    imageUrl: './images/drake-smile.jpg',
    templateId: '181913649',
    topic: 'work',
    tags: ['coding', 'sleep', 'developer'],
    captions: [
      { text: 'Testing code before deploying to production', y: 0.2 },
      { text: 'Pushing straight to main and letting users find bugs', y: 0.75 },
    ],
  },
  {
    id: 'post-20',
    title: 'Shawarma at 1 AM',
    imageUrl: './images/Akshay-Kumar-Dance-at-Baraat-1024x428.webp',
    topic: 'desi',
    tags: ['food', 'midnight', 'desi'],
    captions: [
      { text: 'Me when the shawarma place is still open at 1 AM', y: 0.85 },
    ],
  },
  {
    id: 'post-2',
    title: 'When the AI writes better jokes than you',
    imageUrl: './images/akshay-kumar-disguised-reaction-1024x955.jpg',
    templateId: 'akshay-disguised',
    topic: 'work',
    tags: ['ai', 'humor', 'creative'],
    captions: [
      { text: 'Me watching the AI generate 4 viral memes in 2 seconds', y: 0.85 },
    ],
  },
  {
    id: 'post-3',
    title: 'Modern CSS centered div expectation vs reality',
    imageUrl: './images/vs-comparison.svg',
    templateId: 'vs-comparison-split',
    topic: 'work',
    tags: ['css', 'frontend', 'relatable'],
    captions: [
      { text: 'display: grid; place-items: center;', y: 0.3 },
      { text: 'margin-left: -9999px; float: left; !important', y: 0.8 },
    ],
  },
  {
    id: 'post-4',
    title: 'My wallet every time a new meme tech tool drops',
    imageUrl: './images/demotivational-poster.svg',
    templateId: 'demotivational-poster',
    topic: 'life',
    tags: ['budget', 'tools', 'lifestyle'],
    captionLook: 'poster',
    captions: [
      { text: 'FINANCIAL ADVICE', y: 0.81 },
      { text: 'Free forever means I will use it 1,000 times a day.', y: 0.88 },
    ],
  },
  {
    id: 'post-5',
    title: 'Aura farming in every meeting',
    imageUrl: './images/aura-farming-kid.webp',
    templateId: 'aura-kid',
    topic: 'work',
    tags: ['work', 'aura', 'humor'],
    captions: [
      { text: 'Saying "lets take this offline" to sound senior', y: 0.85 },
    ],
  },
  {
    id: 'post-6',
    title: 'Baraat entrance when WiFi connects on first try',
    imageUrl: './images/Akshay-Kumar-Dance-at-Baraat-1024x428.webp',
    templateId: 'akshay-dance',
    topic: 'desi',
    tags: ['desi', 'wifi', 'relatable'],
    captions: [
      { text: 'Entering the living room after fixing the router', y: 0.8 },
    ],
  },
  {
    id: 'post-7',
    title: 'Code review, explained',
    imageUrl: './images/creator-batman-slap.jpg',
    topic: 'work',
    tags: ['coding', 'review', 'developer'],
    captions: [
      { text: '“But it works on my machine”', y: 0.88 },
    ],
  },
  {
    id: 'post-8',
    title: 'The build passed on the 47th try',
    imageUrl: './images/Akshay-Kumar-funny-crying-1024x664.webp',
    topic: 'work',
    tags: ['coding', 'relief', 'relatable'],
    captions: [
      { text: 'When the build finally passes and you don’t know why', y: 0.85 },
    ],
  },
  {
    id: 'post-9',
    title: 'Autocorrect in the CEO email',
    imageUrl: './images/Magnus-Carlsen-table-slam-1024x419.webp',
    topic: 'work',
    tags: ['work', 'email', 'office'],
    focus: '78% 50%',
    captions: [
      { text: 'Autocorrect changing “meeting” to “meting” in the CEO email', y: 0.85 },
    ],
  },
  {
    id: 'post-10',
    title: 'Watching the PR comments come in',
    imageUrl: './images/James-Doakes-Staring-1024x890.webp',
    topic: 'work',
    tags: ['coding', 'review', 'stare'],
    captions: [
      { text: 'Me watching 37 comments land on my 3-line PR', y: 0.85 },
    ],
  },
  {
    id: 'post-11',
    title: 'Waking myself up at 2 AM',
    imageUrl: './images/akshay-kumar-slapping-rajpal-yadav-1024x575.jpg',
    topic: 'desi',
    tags: ['sleep', 'scrolling', 'desi'],
    captions: [
      { text: 'Me slapping myself awake after “one more reel” at 2 AM', y: 0.86 },
    ],
  },
  {
    id: 'post-12',
    title: 'Dark mode or nothing',
    imageUrl: './images/animals/judging-cat.webp',
    topic: 'work',
    tags: ['coding', 'darkmode', 'setup'],
    captions: [
      { text: 'Me looking at your screen in light mode', y: 0.12 },
    ],
  },
  {
    id: 'post-21',
    title: '“Arriving in 2 minutes”',
    imageUrl: './images/arjun-kapoor-angry-1024x1018.webp',
    topic: 'desi',
    tags: ['food', 'delivery', 'relatable'],
    captions: [
      { text: 'When the delivery app says “2 minutes away” for 20 minutes', y: 0.85 },
    ],
  },
  {
    id: 'post-13',
    title: 'Snooze button, round six',
    imageUrl: './images/Magnus-Carlsen-table-slam-1024x419.webp',
    topic: 'life',
    tags: ['sleep', 'mornings', 'relatable'],
    focus: '78% 50%',
    captions: [
      { text: 'Me hitting snooze for the 6th time like it owes me money', y: 0.85 },
    ],
  },
  {
    id: 'post-14',
    title: 'One more bar, please',
    imageUrl: './images/James-Doakes-Staring-1024x890.webp',
    topic: 'life',
    tags: ['wifi', 'home', 'relatable'],
    captions: [
      { text: 'Me staring at the WiFi icon until it gives me one more bar', y: 0.85 },
    ],
  },
  {
    id: 'post-15',
    title: 'My cat when I hug the dog',
    imageUrl: './images/sunny-deol-hugging-juhi-chawla-angry-shahrukh-khan-1024x1024.jpg',
    topic: 'desi',
    tags: ['pets', 'cat', 'jealous'],
    captions: [
      { text: 'Me hugging the dog', y: 0.12 },
      { text: 'The cat', y: 0.6 },
    ],
  },
  {
    id: 'post-16',
    title: '“Just a quick call”',
    imageUrl: './images/arjun-kapoor-angry-1024x1018.webp',
    topic: 'work',
    tags: ['work', 'meetings', 'office'],
    captions: [
      { text: 'When someone says “just a quick call” at 5:58 PM', y: 0.85 },
    ],
  },
  {
    id: 'post-17',
    title: 'Checking the group chat after a year',
    imageUrl: './images/Lekin-ye-sala-kar-kya-raha-hai-yaha-1024x576.webp',
    topic: 'desi',
    tags: ['friends', 'groupchat', 'desi'],
    captions: [
      { text: 'Me opening the group chat I muted a year ago', y: 0.85 },
    ],
  },
  {
    id: 'post-18',
    title: 'Gym day one energy',
    imageUrl: './images/aura-farming-kid.webp',
    topic: 'life',
    tags: ['gym', 'aura', 'lifestyle'],
    captions: [
      { text: 'Walking into the gym on day 1 like it’s day 300', y: 0.85 },
    ],
  },
  {
    id: 'post-22',
    title: 'Spotted my ex at the mall',
    imageUrl: './images/akshay-kumar-disguised-reaction-1024x955.jpg',
    topic: 'desi',
    tags: ['friends', 'mall', 'relatable'],
    captions: [
      { text: 'Me walking past my ex at the mall like we never met', y: 0.85 },
    ],
  },
  {
    id: 'post-19',
    title: 'My sleep schedule',
    imageUrl: './images/creator-drake.jpg',
    topic: 'life',
    tags: ['sleep', 'netflix', 'relatable'],
    captions: [
      { text: 'Me at 4 AM after “just one episode”', y: 0.85 },
    ],
  },
];
