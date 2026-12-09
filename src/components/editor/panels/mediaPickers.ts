import { STICKERS } from '../../../data/stickers';
import { GRAPHIC_STICKERS } from '../../../data/memeStickers';

// What the Media pickers (Templates, Stickers, Emoji) show for a search or a category. Shared by the
// image editor's docked sheets and the video editor's pop-up pickers.

export interface EmojiItem { id: string; name?: string; emoji: string; category: string }
export interface GraphicSticker { id: string; name: string; url: string; category: string }
export interface PickerTemplate {
  id: string;
  name?: string;
  imageUrl?: string;
  /** A livelier picture for its card than the template's own (the social cards' sample posts). */
  previewUrl?: string;
  category?: string;
  tags?: string[];
  type?: string;
  mediaType?: string;
  trendingScore?: number;
}

// The hand-picked meme emoji, in their list order (the Emoji sheet's Popular shelf).
export const POPULAR_EMOJIS = STICKERS as EmojiItem[];

// The Templates sheet's categories: Explore's (data/exploreCategories.js), each template in the one
// it's filed under (data/templateCategories.ts).
export const TEMPLATE_TAGS = [
  { id: 'all', label: 'All' },
  { id: 'social', label: 'Social Cards' },
  { id: 'formats', label: 'Meme Formats' },
  { id: 'reaction', label: 'Reactions' },
  { id: 'comparison', label: 'Comparison & VS' },
  { id: 'work', label: 'Work & Office' },
  { id: 'relatable', label: 'Relationships' },
  { id: 'animals', label: 'Animals' },
  { id: 'desi', label: 'Bollywood' },
  { id: 'classic', label: 'Classics' },
  { id: 'favorites', label: 'Favorites' },
];

const has = (text: string | undefined, q: string) => Boolean(text && text.toLowerCase().includes(q));

// A search looks through every category; without one, the picked category shows.
export function filterEmojis(query: string, category: string): EmojiItem[] {
  const q = query.trim().toLowerCase();
  return (STICKERS as EmojiItem[]).filter((s) => (q ? has(s.id, q) || has(s.name, q) || s.emoji.includes(q) : s.category === category));
}

export function filterStickers(query: string, category: string): GraphicSticker[] {
  const q = query.trim().toLowerCase();
  return (GRAPHIC_STICKERS as unknown as GraphicSticker[]).filter((s) => (q ? has(s.name, q) || has(s.category, q) || has(s.id, q) : s.category === category));
}

// Pictures only (no video templates), most popular first.
export function filterTemplates(list: PickerTemplate[], query: string, tag: string, favorites: string[]): PickerTemplate[] {
  const q = query.trim().toLowerCase();
  const inTag = (t: PickerTemplate) => {
    if (tag === 'social') return t.category === 'social' || t.category === 'social media' || Boolean(t.tags?.includes('social'));
    if (tag === 'favorites') return favorites.includes(t.id);
    if (tag === 'all') return true;
    return t.category === tag;
  };
  return list
    .filter((t) => t.type !== 'video' && t.mediaType !== 'video')
    .filter((t) => !q || has(t.name, q) || has(t.category, q) || Boolean(t.tags?.some((tag) => tag.toLowerCase().includes(q))))
    .filter(inTag)
    .sort((a, b) => (b.trendingScore || 0) - (a.trendingScore || 0));
}
