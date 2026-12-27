import type { RemixMeme } from '../data/remixMemes';

// A template as the app passes it round: picked on Home or Explore, from its preview, a maker's link,
// My Studio or a builder, on its way to an editor. The catalogue's fields that pages show are typed;
// each editor reads the rest it knows (EditorTemplate, VideoEditorTemplate).
export type AppTemplate = {
  id: string;
  name?: string;
  type?: string;
  category?: string;
  tag?: string;
  tags?: string[];
  imageUrl?: string;
  rawImageUrl?: string;
  previewUrl?: string;
  thumbnailUrl?: string;
  fallbackUrl?: string;
  videoUrl?: string;
  durationMs?: number;
  width?: number;
  height?: number;
  trendingScore?: number;
  editorMode?: string;
  defaultCaptions?: readonly unknown[];
  // One of our finished memes on a page (its card), not a template: a tap remixes it.
  remix?: RemixMeme;
  [key: string]: unknown;
};
