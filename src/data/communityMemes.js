// Social's sample community feed: made-up creators and their memes, made with the app's own meme
// pictures (public/images). Each creator here has three or four posts, so their profile sheet has a
// grid to show. Newest first.

const CREATOR = {
  cyberdoge: { name: 'CyberDoge', handle: 'cyberdoge_ai', avatar: '🐶', photo: './images/avatars/cyberdoge_ai.svg', badge: 'PRO' },
  pixelqueen: { name: 'PixelQueen', handle: 'pixelqueen', avatar: '👑', photo: './images/avatars/pixelqueen.svg', badge: 'TOP CREATOR' },
  coffee: { name: 'CoffeeOverflow', handle: 'coffee_dev', avatar: '☕', photo: './images/avatars/coffee_dev.svg', badge: null },
  vibe: { name: 'VibeCheck', handle: 'vibe_master', avatar: '🔥', photo: './images/avatars/vibe_master.svg', badge: 'STAFF PICK' },
  neon: { name: 'NeonPhantom', handle: 'neon_meme', avatar: '⚡', photo: './images/avatars/neon_meme.svg', badge: null },
  owl: { name: 'MidnightSnacker', handle: 'night_owl', avatar: '🦉', photo: './images/avatars/night_owl.svg', badge: 'PRO' },
};

// Each creator's glow in Social's creators row: their profile picture's own colour (a lighter blue for
// MidnightSnacker, whose navy would vanish on the dark page).
export const CREATOR_GLOW = {
  pixelqueen: '#8b5cf6',
  vibe_master: '#ef4444',
  night_owl: '#3b82f6',
  coffee_dev: '#f59e0b',
  cyberdoge_ai: '#2bb3a7',
  neon_meme: '#84cc16',
};

// A post made with one of the app's pictures; `focus` is where the square crop centres on a wide one.
const post = (id, creator, title, timestamp, image, likes, remixes, category, tags, captions, focus) => ({
  id,
  creator,
  title,
  timestamp,
  imageUrl: `./images/${image}`,
  fallbackUrl: `./images/${image}`,
  likes,
  remixes,
  category,
  tags,
  captions,
  ...(focus ? { focus } : {}),
});

export const COMMUNITY_MEMES = [
  {
    id: 'post-1',
    creator: {
      name: 'CyberDoge',
      handle: 'cyberdoge_ai',
      avatar: '🐶',
      photo: './images/avatars/cyberdoge_ai.svg',
      badge: 'PRO'
    },
    title: 'Writing unit tests at 3 AM',
    timestamp: '18m ago',
    imageUrl: './images/drake-smile.jpg',
    fallbackUrl: './images/drake-smile.jpg',
    templateId: '181913649',
    likes: 342,
    remixes: 87,
    category: 'trending',
    tags: ['coding', 'sleep', 'developer'],
    captions: [
      { text: 'Testing code before deploying to production', y: 0.2 },
      { text: 'Pushing straight to main and letting users find bugs', y: 0.75 }
    ]
  },
  {
    id: 'post-2',
    creator: {
      name: 'PixelQueen',
      handle: 'pixelqueen',
      avatar: '👑',
      photo: './images/avatars/pixelqueen.svg',
      badge: 'TOP CREATOR'
    },
    title: 'When the AI writes better jokes than you',
    timestamp: '1h ago',
    imageUrl: './images/akshay-kumar-disguised-reaction-1024x955.jpg',
    fallbackUrl: './images/akshay-kumar-disguised-reaction-1024x955.jpg',
    templateId: 'akshay-disguised',
    likes: 890,
    remixes: 145,
    category: 'hot',
    tags: ['ai', 'humor', 'creative'],
    captions: [
      { text: 'Me watching the AI generate 4 viral memes in 2 seconds', y: 0.85 }
    ]
  },
  {
    id: 'post-3',
    creator: {
      name: 'CoffeeOverflow',
      handle: 'coffee_dev',
      avatar: '☕',
      photo: './images/avatars/coffee_dev.svg',
      badge: null
    },
    title: 'Modern CSS centered div expectation vs reality',
    timestamp: '3h ago',
    imageUrl: './images/vs-comparison.svg',
    fallbackUrl: './images/vs-comparison.svg',
    templateId: 'vs-comparison-split',
    likes: 512,
    remixes: 94,
    category: 'trending',
    tags: ['css', 'frontend', 'relatable'],
    captions: [
      { text: 'display: grid; place-items: center;', y: 0.3 },
      { text: 'margin-left: -9999px; float: left; !important', y: 0.8 }
    ]
  },
  {
    id: 'post-4',
    creator: {
      name: 'VibeCheck',
      handle: 'vibe_master',
      avatar: '🔥',
      photo: './images/avatars/vibe_master.svg',
      badge: 'STAFF PICK'
    },
    title: 'My wallet every time a new meme tech tool drops',
    timestamp: '5h ago',
    imageUrl: './images/demotivational-poster.svg',
    fallbackUrl: './images/demotivational-poster.svg',
    templateId: 'demotivational-poster',
    likes: 1240,
    remixes: 312,
    category: 'hall-of-fame',
    tags: ['budget', 'tools', 'lifestyle'],
    // Drawn in the poster's own style (serif on black) over its printed title and line.
    captionLook: 'poster',
    captions: [
      { text: 'FINANCIAL ADVICE', y: 0.81 },
      { text: 'Free forever means I will use it 1,000 times a day.', y: 0.88 }
    ]
  },
  {
    id: 'post-5',
    creator: {
      name: 'NeonPhantom',
      handle: 'neon_meme',
      avatar: '⚡',
      photo: './images/avatars/neon_meme.svg',
      badge: null
    },
    title: 'Aura farming in every meeting',
    timestamp: '7h ago',
    imageUrl: './images/aura-farming-kid.webp',
    fallbackUrl: './images/aura-farming-kid.webp',
    templateId: 'aura-kid',
    likes: 678,
    remixes: 128,
    category: 'hot',
    tags: ['work', 'aura', 'humor'],
    captions: [
      { text: 'Saying "lets take this offline" to sound senior', y: 0.85 }
    ]
  },
  {
    id: 'post-6',
    creator: {
      name: 'MidnightSnacker',
      handle: 'night_owl',
      avatar: '🦉',
      photo: './images/avatars/night_owl.svg',
      badge: 'PRO'
    },
    title: 'Baraat entrance when WiFi connects on first try',
    timestamp: '12h ago',
    imageUrl: './images/Akshay-Kumar-Dance-at-Baraat-1024x428.webp',
    fallbackUrl: './images/Akshay-Kumar-Dance-at-Baraat-1024x428.webp',
    templateId: 'akshay-dance',
    likes: 1530,
    remixes: 420,
    category: 'hall-of-fame',
    tags: ['desi', 'wifi', 'relatable'],
    captions: [
      { text: 'Entering the living room after fixing the router', y: 0.8 }
    ]
  },
  post('post-7', CREATOR.cyberdoge, 'Code review, explained', '14h ago', 'creator-batman-slap.jpg', 958, 201, 'trending',
    ['coding', 'review', 'developer'], [
      { text: '“But it works on my machine”', y: 0.88 },
    ]),
  post('post-8', CREATOR.pixelqueen, 'The build passed on the 47th try', '16h ago', 'Akshay-Kumar-funny-crying-1024x664.webp', 1120, 263, 'hot',
    ['coding', 'relief', 'relatable'], [
      { text: 'When the build finally passes and you don’t know why', y: 0.85 },
    ]),
  post('post-9', CREATOR.coffee, 'Autocorrect in the CEO email', 'Yesterday', 'Magnus-Carlsen-table-slam-1024x419.webp', 744, 158, 'trending',
    ['work', 'email', 'office'], [
      { text: 'Autocorrect changing “meeting” to “meting” in the CEO email', y: 0.85 },
    ], '78% 50%'),
  post('post-10', CREATOR.neon, 'Watching the PR comments come in', 'Yesterday', 'James-Doakes-Staring-1024x890.webp', 433, 76, 'hot',
    ['coding', 'review', 'stare'], [
      { text: 'Me watching 37 comments land on my 3-line PR', y: 0.85 },
    ]),
  post('post-11', CREATOR.owl, 'Waking myself up at 2 AM', 'Yesterday', 'akshay-kumar-slapping-rajpal-yadav-1024x575.jpg', 612, 119, 'hall-of-fame',
    ['sleep', 'scrolling', 'desi'], [
      { text: 'Me slapping myself awake after “one more reel” at 2 AM', y: 0.86 },
    ]),
  post('post-12', CREATOR.cyberdoge, 'Dark mode or nothing', '2d ago', 'drake-pointing.jpg', 389, 64, 'trending',
    ['coding', 'darkmode', 'setup'], [
      { text: 'Me telling everyone to switch to dark mode', y: 0.12 },
    ]),
  post('post-13', CREATOR.pixelqueen, 'Snooze button, round six', '2d ago', 'Magnus-Carlsen-table-slam-1024x419.webp', 826, 187, 'hall-of-fame',
    ['sleep', 'mornings', 'relatable'], [
      { text: 'Me hitting snooze for the 6th time like it owes me money', y: 0.85 },
    ], '78% 50%'),
  post('post-14', CREATOR.vibe, 'One more bar, please', '3d ago', 'James-Doakes-Staring-1024x890.webp', 1342, 355, 'hot',
    ['wifi', 'home', 'relatable'], [
      { text: 'Me staring at the WiFi icon until it gives me one more bar', y: 0.85 },
    ]),
  post('post-15', CREATOR.pixelqueen, 'My cat when I hug the dog', '3d ago', 'sunny-deol-hugging-juhi-chawla-angry-shahrukh-khan-1024x1024.jpg', 1689, 402, 'hall-of-fame',
    ['pets', 'cat', 'jealous'], [
      { text: 'Me hugging the dog', y: 0.12 },
      { text: 'The cat', y: 0.6 },
    ]),
  post('post-16', CREATOR.coffee, '“Just a quick call”', '4d ago', 'arjun-kapoor-angry-1024x1018.webp', 571, 98, 'hot',
    ['work', 'meetings', 'office'], [
      { text: 'When someone says “just a quick call” at 5:58 PM', y: 0.85 },
    ]),
  post('post-17', CREATOR.neon, 'Checking the group chat after a year', '5d ago', 'Lekin-ye-sala-kar-kya-raha-hai-yaha-1024x576.webp', 497, 83, 'trending',
    ['friends', 'groupchat', 'desi'], [
      { text: 'Me opening the group chat I muted a year ago', y: 0.85 },
    ]),
  post('post-18', CREATOR.vibe, 'Gym day one energy', '1w ago', 'aura-farming-kid.webp', 918, 176, 'hall-of-fame',
    ['gym', 'aura', 'lifestyle'], [
      { text: 'Walking into the gym on day 1 like it’s day 300', y: 0.85 },
    ]),
  post('post-19', CREATOR.owl, 'My sleep schedule', '1w ago', 'creator-drake.jpg', 704, 141, 'trending',
    ['sleep', 'netflix', 'relatable'], [
      { text: 'Me at 4 AM after “just one episode”', y: 0.85 },
    ]),
];
