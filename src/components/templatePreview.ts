// What the template preview sheet (TemplatePreviewSheet.tsx) says about a template: its category and
// source, whether the makers can work on it, and the similar templates shown under it.
import { TEMPLATE_TAGS } from '../data/templateTags';
import { durationClock } from '../utils/timeLabels';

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
  width?: number;
  height?: number;
  [key: string]: unknown;
}

// How many similar templates the sheet shows: three rows of three.
export const SIMILAR_COUNT = 9;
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

// The facts the sheet shows in tiles under the name, only those the template really has: its
// category, how many captions it starts with (a video: how long its clip is) and where it comes from.
export interface TemplateFact {
  label: string;
  value: string;
}

export function templateFacts(t: PreviewTemplate): TemplateFact[] {
  const facts: TemplateFact[] = [{ label: 'Category', value: categoryName(t) }];
  if (isVideo(t)) {
    if (typeof t.durationMs === 'number' && Number.isFinite(t.durationMs) && t.durationMs > 0) {
      facts.push({ label: 'Length', value: durationClock(t.durationMs) });
    }
  } else {
    const captions = Array.isArray(t.defaultCaptions) ? t.defaultCaptions.length : typeof t.boxCount === 'number' ? t.boxCount : 0;
    if (captions > 0) facts.push({ label: 'Captions', value: String(captions) });
  }
  const source = sourceName(t) || (t.source === 'own' ? 'MemeLime' : t.source === 'cc0' ? 'Free photo' : '');
  if (source) facts.push({ label: 'From', value: source });
  return facts;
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

// The shape of the picture's place at the top of the sheet, width over height: the picture's own, so it
// fills the sheet's width, but no taller than leaves the name in view under it and no shorter than makes
// a picture of it (the rest is filled in round it). 4:3 where the size isn't known.
export function pictureShape({ width, height, previewUrl }: PreviewTemplate): number {
  if (previewUrl) return 1;
  if (!width || !height) return 4 / 3;
  return Math.min(1.7, Math.max(0.95, width / height));
}
