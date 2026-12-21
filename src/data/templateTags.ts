// The Templates sheet's categories: Explore's (data/exploreCategories.js), each template in the one
// it's filed under (data/templateCategories.ts). Its own module, without the sticker and emoji lists
// the pickers carry (editor/panels/mediaPickers.ts), so Home's template preview can name a category
// without loading them.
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
] as const;
