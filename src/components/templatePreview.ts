// What the template preview sheet (TemplatePreviewSheet.tsx) says about a template: its category and
// source, whether the makers can work on it, and the similar templates shown under it.
import { TEMPLATE_TAGS } from './editor/panels/mediaPickers';

export interface PreviewTemplate {
  id: string | number;
  name?: string;
  type?: string;
  category?: string;
  tags?: string[];
  imageUrl?: string;
  previewUrl?: string;
  thumbnailUrl?: string;
  fallbackUrl?: string;
  videoUrl?: string;
  trendingScore?: number;
  editorMode?: string;
  [key: string]: unknown;
}

// How many similar templates the row shows.
export const SIMILAR_COUNT = 8;
export const isVideo = (t: PreviewTemplate) => t.type === 'video';
const isSocial = (t: PreviewTemplate) => t.category === 'social' || Boolean(t.tags?.includes('social'));

// A photo meme the makers can work on: not a video, a social card, one of our formats or a maker's own.
export const isPhotoTemplate = (t: PreviewTemplate) =>
  !isVideo(t) && !isSocial(t) && t.category !== 'formats' && !t.editorMode && Boolean(t.imageUrl);

export function categoryName(t: PreviewTemplate): string {
  if (isVideo(t)) return 'Video';
  if (isSocial(t)) return 'Social Cards';
  return TEMPLATE_TAGS.find((tag) => tag.id === t.category && tag.id !== 'all' && tag.id !== 'favorites')?.label || 'Meme';
}

// Where an online template comes from, by its id (memeTemplateSources.ts); '' for our own.
export function sourceName(t: PreviewTemplate): string {
  const id = String(t.id);
  if (id.startsWith('imgflip-')) return 'Imgflip';
  if (id.startsWith('memegen-')) return 'memegen.link';
  return '';
}

// The template's category-mates, the most trending first, itself left out.
export function similarTemplates(template: PreviewTemplate, templates: readonly PreviewTemplate[], count = SIMILAR_COUNT) {
  const video = isVideo(template);
  const social = isSocial(template);
  return templates
    .filter((t) => t.id !== template.id && isVideo(t) === video && (social ? isSocial(t) : !isSocial(t) && t.category === template.category))
    .sort((a, b) => (b.trendingScore || 0) - (a.trendingScore || 0))
    .slice(0, count);
}

export const pictureOf = (t: PreviewTemplate) => (isVideo(t) ? t.thumbnailUrl : t.previewUrl || t.imageUrl || t.thumbnailUrl);
