// The video editor's project: the clips on its timeline and how a project is saved.
// Positions and sizes are in the preview's 800-wide stage units; times are timeline milliseconds
// unless a field says otherwise.
import { RETIRED_SOUNDS, SOUND_EFFECTS } from '../data/soundEffects';
import { resolveFilter } from '../utils/clipFilters';
import type { VideoBand } from '../utils/videoBands';
import type { VideoFrame } from '../utils/videoFrame';

// The stage's width in those units; its height is STAGE_WIDTH / the canvas aspect ratio.
export const STAGE_WIDTH = 800;

export type ClipType = 'video' | 'image' | 'sticker' | 'text' | 'audio';
export type TextAnimation = 'pop' | 'shake' | 'typewriter';
export type TransitionType = 'fade' | 'zoom' | 'slide';
export type ClipEffect = 'reverse' | 'boomerang' | 'faceswap';
export type TextAlign = 'left' | 'center' | 'right';

// A colour filter: a preset plus brightness, contrast and saturation in -100..100.
export interface ClipFilter {
  preset?: string | null;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  // An effect over the filtered picture (utils/clipFx: glitch, pixel, vhs, y2k, thermal, pop,
  // mirror); version 4.
  fx?: string | null;
}

// Green screen: the key colour ('auto' until the preview samples it) and its tolerances (0..1).
export interface ChromaKey {
  color: string;
  similarity: number;
  blend: number;
}

// A transition into the clip from the one before it on the main sequence.
export interface Transition {
  type: TransitionType | null;
  durationMs?: number;
}

interface ClipBase {
  id: string;
  type: ClipType;
  name?: string;
  startMs: number;
  endMs: number;
  hidden?: boolean;
  // Explicit draw order (bring forward / send back); otherwise by type, then order added.
  z?: number;
}

// The part of a picture's frame a clip shows, as fractions (0..1) of the frame.
export interface ClipCrop {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Anything drawn on the canvas. x/y are the top-left corner; rotation (degrees, clockwise) turns
// the clip about that corner, as Konva does.
export interface Placed {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
  // 0 (see-through) to 1 (solid); missing means solid.
  opacity?: number;
  // Photos, videos and stickers: the part of the frame shown (width/height are its size on the
  // canvas); missing or null is the whole frame.
  crop?: ClipCrop | null;
  // Photos, videos and stickers: mirrored left-right / upside down, within the clip's own box.
  flipX?: boolean;
  flipY?: boolean;
  // Set once the clip has been placed at its natural size.
  isPositioned?: boolean;
  // The panel of a multi-panel layout the clip belongs to.
  slotIndex?: number;
  // A new sticker's panel to start in (centred there once its size is known; then cleared).
  startSlot?: number;
}

// A clip's opacity, 0..1 (1 when unset or not a number).
export const clipOpacity = (item: { opacity?: number }): number =>
  typeof item.opacity === 'number' && Number.isFinite(item.opacity) ? Math.min(1, Math.max(0, item.opacity)) : 1;

// Anything played from a file.
export interface Media {
  url: string;
  mimeType?: string;
  thumbnailUrl?: string | null;
  // Where the clip starts in its source, in source ms.
  trimStartMs?: number;
  sourceDurationMs?: number;
  playbackRate?: number;
  muted?: boolean;
  // 0..1
  volume?: number;
  fadeInMs?: number;
  fadeOutMs?: number;
}

export interface VideoClip extends ClipBase, Placed, Media {
  type: 'video';
  filter?: ClipFilter | null;
  chromaKey?: ChromaKey | null;
  // Background removal: only the people are kept (utils/personSegmenter); softness 0..1 of their edge.
  bgRemoval?: { softness: number } | null;
  transitionIn?: Transition | null;
  // Zoom-punch moments, in source ms.
  punches?: number[];
  effect?: ClipEffect | null;
  // The clip as it was before reverse, boomerang or face swap.
  original?: (Pick<Media, 'url' | 'trimStartMs' | 'sourceDurationMs' | 'thumbnailUrl'> & { endMs: number }) | null;
}

export interface ImageClip extends ClipBase, Placed {
  type: 'image';
  url: string;
  // The look is the image editor's photo's, drawn by its painting (utils/photoLook): its filter
  // (the image editor's filter values, and the preset they came from), background blur over the
  // subject cut from `subjectOf`, rounded corners (0..1), a border and a drop shadow (sizes in stage
  // units).
  filters?: Record<string, number> | null;
  filterId?: string | null;
  bgBlur?: number;
  subjectUrl?: string | null;
  subjectOf?: string | null;
  cornerRadius?: number;
  borderWidth?: number;
  borderColor?: string;
  shadowSize?: number;
  shadowColor?: string;
  // The picture before Face swap (url is then the swapped one).
  faceSwapOf?: string | null;
  // A freeze frame sitting in the main sequence (it can take transitions).
  isFreeze?: boolean;
  transitionIn?: Transition | null;
  // The picture before Cut out (url is then its subject on a see-through background).
  originalUrl?: string | null;
  motion?: PhotoMotion | null;
  // An end card made in the editor (kept so it can be redrawn and stays last).
  endCard?: EndCardSettings | null;
}

export interface EndCardSettings {
  title: string;
  subtitle: string;
  color: string;
}

export type WatermarkCorner = 'tl' | 'tr' | 'bl' | 'br';

export type WatermarkLogo = 'instagram' | 'facebook' | 'x' | 'custom';

// A handle shown small in a corner for the whole video, with an optional logo beside it. Every
// field after `corner` came in version 4; left out, it takes its default.
export interface WatermarkSettings {
  text: string;
  corner: WatermarkCorner;
  // Off keeps the settings for when it's switched on again (default on).
  enabled?: boolean;
  // The text's and a built-in logo's colour (default white).
  color?: string;
  // 12 to 48, the image editor's watermark sizes; 24 is the standard size.
  size?: number;
  // 0.1 to 1 (default 0.75).
  opacity?: number;
  logo?: WatermarkLogo | null;
  // An uploaded logo, as a data URL (a built-in logo is drawn from `logo` and `color`).
  logoUrl?: string | null;
}

export interface StickerClip extends ClipBase, Placed {
  type: 'sticker';
  url: string;
  isGif?: boolean;
  // The picture before Cut out.
  originalUrl?: string | null;
  // As the image editor's stickers (utils/stickerLook): a die-cut border and a drop shadow, sizes
  // in stage units.
  dieCut?: boolean;
  dieCutColor?: string;
  dieCutWidth?: number;
  shadowSize?: number;
  shadowColor?: string;
}

// A photo's slow movement while on screen.
export type PhotoMotion = 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right';

// Version 1's text shadows (now shadowSize and shadowColor, or the glow effect).
type OldTextShadow = 'soft' | 'hard' | 'glow';

export interface TextClip extends ClipBase, Placed {
  type: 'text';
  text?: string;
  // The look is the image editor's caption's (MemeCaption), drawn by its painter (utils/textBitmap),
  // with sizes in stage units. x and y are the box's top-left; width is the wrap width.
  fontSize?: number;
  fontFamily?: string;
  color?: string;
  // Outline colour ('transparent' or unset: none) and width (unset: the painter's, by font size).
  stroke?: string;
  strokeWidth?: number;
  // 'none', 'white', 'black' or a colour.
  bgColor?: string;
  bgStyle?: 'box' | 'banner';
  bubbleStyle?: string;
  align?: TextAlign;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  effect?: string;
  curve?: number;
  // Shares of the font size (letters) and a multiple of it (lines).
  letterSpacing?: number;
  lineHeight?: number;
  shadowSize?: number;
  shadowColor?: string;
  gradient?: [string, string] | null;
  animation?: TextAnimation | null;
  // Made by auto captions (they share one timeline row and export as one track), with the style
  // picked (utils/captionChunks) and the words as heard.
  autoCaption?: boolean;
  captionStyle?: string;
  captionText?: string;
  // The meme style that laid it out (utils/videoMemeStyles); optional, so no migration.
  memeStyle?: string;
  // Breaking news's bar (the image editor's chyron, canvas/draw/chyron): the text is its headline.
  // Version 6.
  isBreakingNews?: boolean;
  newsChannel?: string;
  newsTicker?: string;
}

export interface AudioClip extends ClipBase, Media {
  type: 'audio';
  isVoiceover?: boolean;
  // Lower under voice: quieter while a voiceover or a video's sound plays.
  duck?: boolean;
  icon?: string;
}

export type Clip = VideoClip | ImageClip | StickerClip | TextClip | AudioClip;

// Every kind of clip's fields, all optional: for a change to a clip, or code that reads a field
// whatever the clip is (a text's effect is a look; a video's, reverse, boomerang or face swap).
export type ClipFields = Partial<Omit<VideoClip, 'type' | 'effect'>> & Partial<Omit<ImageClip, 'type'>>
  & Partial<Omit<StickerClip, 'type'>> & Partial<Omit<TextClip, 'type' | 'effect'>> & Partial<Omit<AudioClip, 'type'>>
  & { effect?: ClipEffect | string | null };

export interface LayoutSlot {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface VideoProject {
  items: Clip[];
  duration?: number;
  canvasAspectRatio?: number;
  backgroundColor?: string;
  layoutId?: string | null;
  layoutSlots?: LayoutSlot[];
  gridOverlayUrl?: string | null;
  watermark?: WatermarkSettings | null;
  // The header and footer bars (utils/videoBands); version 5. Missing means off.
  videoHeader?: VideoBand;
  videoFooter?: VideoBand;
  // A meme style's frame round the picture (utils/videoFrame); version 6. Missing means none.
  videoFrame?: VideoFrame | null;
}

// Saved projects carry this. Bump it when the saved shape changes, and teach
// migrateVideoProject to upgrade the previous version.
export const VIDEO_PROJECT_VERSION = 7;

const CLIP_TYPES = new Set<ClipType>(['video', 'image', 'sticker', 'text', 'audio']);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

// A usable clip: a known type, an id, a time range, and a file unless it's text.
export const isClip = (v: unknown): v is Clip => isRecord(v)
  && typeof v.id === 'string'
  && CLIP_TYPES.has(v.type as ClipType)
  && isNum(v.startMs)
  && isNum(v.endMs)
  && (v.type === 'text' || typeof v.url === 'string');

// A saved project upgraded to the current version, keeping only usable clips. Null if it isn't a
// project, or was saved by a newer version of the app (which this one can't read safely).
// Projects saved before versioning count as version 0.
export function migrateVideoProject(raw: unknown, version = 0): VideoProject | null {
  if (!isRecord(raw) || !Array.isArray(raw.items) || version > VIDEO_PROJECT_VERSION) return null;
  // 0 -> 1: no change in shape; versioning starts here, and clips that can't be used are dropped.
  const project = { ...raw } as unknown as VideoProject;
  const items = (raw.items as unknown[]).filter(isClip);
  // 1 -> 2: text takes the image editor's caption look (see upgradeText).
  const v2 = version < 2 ? items.map((c) => (c.type === 'text' ? upgradeText(c) : c)) : items;
  // 2 -> 3: photos take the image editor's filters (see upgradePhotoFilter).
  // 3 -> 4: the watermark gains a look (colour, size, opacity, logo, on/off), each optional with
  // its old value as the default, so a version 3 watermark needs nothing; a video's filter may
  // carry an effect (`fx`), none before.
  // 4 -> 5: the header and footer bars (`videoHeader`, `videoFooter`), optional and off when missing,
  // so a version 4 project needs nothing.
  // 5 -> 6: a meme style's frame (`videoFrame`) and a text's news bar (`isBreakingNews`,
  // `newsChannel`, `newsTicker`), optional and none when missing, so a version 5 project needs
  // nothing.
  const v3 = version < 3 ? v2.map((c) => (c.type === 'image' ? upgradePhotoFilter(c) : c)) : v2;
  // 6 -> 7: sounds the app no longer has give way to ones it does (see replaceRetiredSound).
  return { ...project, items: version < 7 ? v3.map(replaceRetiredSound) : v3 };
}

// A clip of a sound that was taken out of the app (data/soundEffects) as the sound in its place,
// played from its start. Left alone, its missing file would fail the whole export.
export function replaceRetiredSound(clip: Clip): Clip {
  const file = clip.type === 'audio' ? /^\.?\/?sounds\/([^/?#]+)$/.exec(clip.url)?.[1] : undefined;
  const id = file && (RETIRED_SOUNDS as Record<string, string>)[file];
  const sound = id ? SOUND_EFFECTS.find((s) => s.id === id) : undefined;
  if (!sound) return clip;
  return { ...clip, url: sound.url, name: sound.name, icon: sound.icon, trimStartMs: 0, sourceDurationMs: sound.durationMs } as Clip;
}

// A version 2 photo's colour filter (a video filter preset and sliders) as the image editor's filter
// values, the same amounts.
export function upgradePhotoFilter(clip: ImageClip): ImageClip {
  const { filter, ...rest } = clip as ImageClip & { filter?: ClipFilter | null };
  const v = resolveFilter(filter);
  if (!v) return rest;
  const filters = {
    brightness: Math.round(v.brightness * 100),
    contrast: Math.round(v.contrast * 100),
    saturation: Math.round(v.saturate * 100),
    grayscale: 0,
    sepia: Math.round(v.sepia * 100),
    invert: 0,
    hueRotate: Math.round(v.hue),
    blur: 0,
  };
  return { ...rest, filters, filterId: 'original' };
}

// A version 1 text clip in version 2's terms, looking as close to before as the caption painter
// draws it: the outline (a share of the font size, or its 1/25 default) in stage units, black
// unless on a box; the shadow presets as a shadow size and colour, glow as the glow effect.
export function upgradeText(clip: TextClip): TextClip {
  const { outline, shadow, ...rest } = clip as TextClip & { outline?: number; shadow?: OldTextShadow | null };
  const fontSize = rest.fontSize || 32;
  const boxed = Boolean(rest.bgColor) && rest.bgColor !== 'none' && rest.bgColor !== 'transparent';
  const next: TextClip = {
    ...rest,
    stroke: rest.stroke || (boxed ? 'transparent' : '#000000'),
    strokeWidth: isNum(outline) ? Math.max(0, outline) * fontSize : rest.strokeWidth || Math.max(2, fontSize / 25),
  };
  if (shadow === 'soft') Object.assign(next, { shadowSize: Math.round(fontSize * 0.16), shadowColor: 'rgba(0, 0, 0, 0.8)' });
  if (shadow === 'hard') Object.assign(next, { shadowSize: Math.round(fontSize * 0.08), shadowColor: '#000000' });
  if (shadow === 'glow') next.effect = 'glow';
  return next;
}
