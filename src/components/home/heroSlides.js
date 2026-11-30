import { LayoutGrid, Upload, Sparkles, Video, Smile, Wand2, Share2, Scissors } from 'lucide-react';

/* --- Home's carousel slides: a dark banner with the slide's colour glowing behind one of MemeLime's
   characters (`art`, public/images/hero: cut out of the owner's own character art), standing at the
   right on a blob of that colour, with yellow doodles round it (`crown` adds a crown; a wide character gets
   more of the banner's width, `artWidth`). On the left a
   badge, the heading (a white first line, then `titleWords`: words in their own colours), a tagline
   and the slide's buttons. `title` names the main button (its label and what screen readers hear). --- */
export const STUDIO_HERO_SLIDES = [
  {
    id: 'explore',
    action: 'explore',
    title: 'Explore Templates',
    badgeText: '🔥 TRENDING EVERY DAY',
    titleMain: 'Explore',
    titleWords: [['Templates', 'violet']],
    tagline: 'Trending memes, ready to use.',
    accent: '#8b5cf6',
    art: './images/hero/hero-explore.webp',
    artWidth: '60%',
    icon: LayoutGrid,
    primaryVariant: 'pill-sunset'
  },
  {
    id: 'customlayout',
    action: 'custom',
    title: 'Start Creating ✨',
    badgeText: '🚀 100% FREE APP',
    titleMain: 'Edit Like',
    titleWords: [['a ', 'white'], ['Pro', 'lime']],
    tagline: 'Crop, add text, stickers & more.',
    accent: '#22c55e',
    art: './images/hero/hero-edit.webp',
    artWidth: '56%',
    crown: true,
    icon: Sparkles,
    primaryVariant: 'pill-sunset studio-pill-long'
  },
  {
    id: 'videotrim',
    action: 'video',
    title: 'Create Viral Video',
    badgeText: '🎬 TIMELINE & AUDIO',
    titleMain: 'Edit Videos',
    titleWords: [['Too', 'pink']],
    tagline: 'Create hilarious memes with video.',
    accent: '#ec4899',
    art: './images/hero/hero-video.webp',
    artWidth: '54%',
    icon: Video,
    primaryVariant: 'pill-cyan',
    secondaryLabel: 'Upload',
    secondaryIcon: Upload,
    secondaryVariant: 'studio-pill-dark',
    secondaryAction: 'upload'
  },
  {
    id: 'aipunchlines',
    action: 'ai',
    title: 'AI Punchlines',
    badgeText: '⚡ 100% FREE AI TOOLS',
    titleMain: 'Powerful',
    titleWords: [['AI Tools', 'violet']],
    tagline: 'Remove backgrounds, write captions & more.',
    accent: '#7c3aed',
    art: './images/hero/hero-ai.webp',
    icon: Wand2,
    primaryVariant: 'studio-pill-ai'
  },
  {
    id: 'stickers',
    action: 'stickers',
    title: 'Generate Stickers',
    badgeText: '✂️ 100% FREE CUTOUT',
    titleMain: 'Add Fun',
    titleWords: [['Stickers', 'yellow']],
    tagline: 'Make it more expressive.',
    accent: '#eab308',
    art: './images/hero/hero-stickers.webp',
    icon: Scissors,
    primaryVariant: 'pill-mint',
    secondaryLabel: 'Upload',
    secondaryIcon: Upload,
    secondaryVariant: 'studio-pill-dark',
    secondaryAction: 'upload'
  },
  {
    id: 'socialcards',
    action: 'social',
    title: 'Social Cards',
    badgeText: '💬 SOCIAL CARDS',
    titleMain: 'Share &',
    titleWords: [['Go Viral', 'green']],
    tagline: 'Make post and chat cards to share with the world.',
    accent: '#16a34a',
    art: './images/hero/hero-share.webp',
    icon: Share2,
    primaryVariant: 'pill-fuchsia'
  },
  {
    id: 'faceswap',
    action: 'faceswap',
    title: 'Face Swap',
    badgeText: '🎭 100% FREE FACE SWAP',
    titleMain: 'Swap Your Face',
    titleWords: [['Into ', 'white'], ['Any ', 'amber'], ['Meme', 'pink']],
    tagline: 'Swap your face into viral memes instantly without hassle.',
    accent: '#9333ea',
    art: './images/hero/hero-faceswap.webp',
    crown: true,
    icon: Smile,
    primaryVariant: 'pill-amber',
    secondaryLabel: 'Upload',
    secondaryIcon: Upload,
    secondaryVariant: 'studio-pill-dark',
    secondaryAction: 'upload'
  }
];
