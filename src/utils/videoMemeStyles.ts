// Meme styles in the video editor (Canvas > Meme style, video-editor/VideoMemeStylePanel.tsx): the
// image editor's (components/editor/memeStyles.ts), with the video's header and footer bars
// (utils/videoBands), its frame round the picture (utils/videoFrame: Caption's rounded margins,
// Polaroid's, the Poster's) and a text clip (Breaking news's is the image editor's news bar). The
// text clip a style lays out is marked with the style's id (`memeStyle`); its colour (Caption,
// Polaroid, Black bars) is the bars' and the frame's. Sizes are stage units on the 800-wide stage; a
// text's x, y is its box's top-left.
import { isColorDark } from './captionLayout';
import type { VideoBand } from './videoBands';
import { frameHole } from './videoFrame';
import type { VideoFrame } from './videoFrame';
import type { Clip, TextClip } from '../model/videoProject';

export type VideoMemeStyleId = 'caption' | 'polaroid' | 'classic' | 'bars' | 'news' | 'subtitle' | 'poster';
export const VIDEO_MEME_STYLES: VideoMemeStyleId[] = ['caption', 'polaroid', 'classic', 'bars', 'news', 'subtitle', 'poster'];

export const STAGE_W = 800;
export const STYLE_TEXT = 'Write your caption here';
// Room above and below a bar's caption, and the bars' limits.
const BAR_PAD = 26;
const BAR_MIN = 80;
const BAR_MAX = 300;

const APPLE_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const IMPACT_FONT = 'Impact, sans-serif';

type Box = { width: number; height: number };
// A text's look and place: what a style sets on its text clip.
export type TextLook = Partial<Omit<TextClip, 'id' | 'type'>>;

// The text clip a style lays out: the one a style made, else a video's only text, else its top
// line (a text in the top quarter of the stage); -1 for none (a style then adds one). Auto
// captions are left alone.
export function videoStyleTextIndex(items: Clip[], stageH: number): number {
  const own = items.findIndex((i) => i.type === 'text' && i.memeStyle);
  if (own >= 0) return own;
  const texts = items.flatMap((c, i) => (c.type === 'text' && !c.autoCaption ? [{ c, i }] : []));
  if (texts.length === 1) return texts[0].i;
  const top = texts.filter(({ c }) => (c.y ?? stageH) <= stageH * 0.25).sort((a, b) => (a.c.y ?? 0) - (b.c.y ?? 0))[0];
  return top ? top.i : -1;
}

// What a style sets on its text, everything else of a look cleared.
const CLEARED = { bgColor: undefined, bgStyle: undefined, bubbleStyle: undefined, effect: undefined, curve: 0, gradient: null, shadowSize: undefined, shadowColor: undefined, strokeWidth: undefined, italic: false, underline: false, letterSpacing: undefined, lineHeight: undefined, isBreakingNews: undefined, newsChannel: undefined, newsTicker: undefined };
const ink = (color: string) => (isColorDark(color) ? '#ffffff' : '#111111');

export function videoStyleLook(id: VideoMemeStyleId, color: string): TextLook {
  switch (id) {
    case 'caption':
      return { ...CLEARED, fontFamily: APPLE_FONT, bold: false, fontSize: 42, color: ink(color), stroke: 'transparent', align: 'left', width: 740 };
    case 'polaroid':
      return { ...CLEARED, fontFamily: APPLE_FONT, bold: false, fontSize: 38, color: ink(color), stroke: 'transparent', align: 'center', width: 720 };
    case 'bars':
      return { ...CLEARED, fontFamily: IMPACT_FONT, bold: true, fontSize: 52, color: ink(color), stroke: 'transparent', align: 'center', width: 740 };
    case 'subtitle':
      return { ...CLEARED, fontFamily: APPLE_FONT, bold: true, fontSize: 34, color: '#ffffff', stroke: '#000000', strokeWidth: 4, align: 'center', width: 700 };
    case 'news':
      return { ...CLEARED, isBreakingNews: true, newsChannel: 'MEME NEWS 24', newsTicker: 'DEVELOPING STORY: MORE AT ELEVEN', fontFamily: IMPACT_FONT, bold: true, fontSize: 26, color: '#facc15', stroke: 'transparent', align: 'left', width: 752 };
    case 'poster':
      return { ...CLEARED, fontFamily: 'Times New Roman, serif', bold: false, fontSize: 40, color: '#ffffff', stroke: 'transparent', align: 'center', width: 640 };
    case 'classic':
    default:
      return { ...CLEARED, fontFamily: IMPACT_FONT, bold: true, fontSize: 60, color: '#ffffff', stroke: '#000000', align: 'center', width: 760 };
  }
}

export interface VideoStyleResult {
  // The text: changes to an existing clip (`id`), or a new one to add.
  update: { id: string; patch: TextLook } | null;
  add: (TextLook & { type: 'text' }) | null;
  videoHeader: VideoBand;
  videoFooter: VideoBand;
  videoFrame: VideoFrame | null;
}

// The frame a style puts round the picture, in its colour (the Poster's is always black).
export const styleFrame = (id: VideoMemeStyleId, color: string): VideoFrame | null =>
  id === 'caption' || id === 'polaroid' ? { id, color } : id === 'poster' ? { id: 'poster', color: '#000000' } : null;

// The project after laying it out in style `id` (`color`: the bars' colour, for Caption, Polaroid
// and Black bars). `measure` sizes the text's box (textBitmap in the app).
export function applyVideoMemeStyle(
  doc: { items: Clip[]; videoHeader: VideoBand; videoFooter: VideoBand; canvasAspectRatio?: number },
  id: VideoMemeStyleId,
  color: string,
  measure: (text: TextLook & { type: 'text' }) => Box | null,
): VideoStyleResult {
  const stageH = STAGE_W / (doc.canvasAspectRatio || 16 / 9);
  const at = videoStyleTextIndex(doc.items, stageH);
  const old = at >= 0 ? doc.items[at] as TextClip : null;
  const look: TextLook = { ...videoStyleLook(id, color), memeStyle: id };
  const text = String(old?.text ?? STYLE_TEXT);
  const box = measure({ ...(old || {}), type: 'text', text, ...look }) || { width: Number(look.width) || 600, height: Number(look.fontSize) * 1.3 };
  const barH = Math.round(Math.min(BAR_MAX, Math.max(BAR_MIN, box.height + BAR_PAD * 2)));

  const header: VideoBand = { ...doc.videoHeader, enabled: id === 'caption' || id === 'bars', bgColor: id === 'caption' || id === 'bars' ? color : doc.videoHeader.bgColor };
  const footer: VideoBand = { ...doc.videoFooter, enabled: id === 'polaroid' || id === 'bars', bgColor: id === 'polaroid' || id === 'bars' ? color : doc.videoFooter.bgColor };
  if (header.enabled) header.height = barH;
  if (footer.enabled) footer.height = barH;

  const videoFrame = styleFrame(id, color);
  const centreX = Math.round((STAGE_W - box.width) / 2);
  const inBar = (top: number) => Math.round(top + (barH - box.height) / 2);
  // The Poster's title in the middle of the room under the picture.
  const posterHole = id === 'poster' ? frameHole(videoFrame, header, footer, STAGE_W, stageH) : null;
  const underPicture = posterHole ? posterHole.y + posterHole.height : 0;
  const place = id === 'caption' ? { x: 30, y: inBar(0) }
    : id === 'bars' ? { x: centreX, y: inBar(0) }
    : id === 'polaroid' ? { x: centreX, y: inBar(stageH - barH) }
    : id === 'subtitle' ? { x: centreX, y: Math.round(stageH - box.height - 40) }
    : id === 'news' ? { x: centreX, y: Math.round(stageH - box.height - 28) }
    : id === 'poster' ? { x: centreX, y: Math.round(underPicture + (stageH - underPicture - box.height) / 2) }
    : { x: centreX, y: 24 };

  const patch: TextLook = { ...look, ...place };
  return {
    update: old ? { id: old.id, patch } : null,
    add: old ? null : { type: 'text' as const, text: STYLE_TEXT, name: 'Text Block', ...patch },
    videoHeader: header,
    videoFooter: footer,
    videoFrame,
  };
}
