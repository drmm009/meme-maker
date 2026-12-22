// A template as the app passes it round: picked on Home or Explore, from its preview, a maker's link,
// an idea's Remix, My Studio or a builder, on its way to an editor. The catalogue's fields that pages
// show are typed; each editor reads the rest it knows (EditorTemplate, VideoEditorTemplate).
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
  [key: string]: unknown;
};
