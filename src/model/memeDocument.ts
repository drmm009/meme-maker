// The image editor's document: the layers over the meme image and how they're placed.
// x is a fraction (0..1) of the canvas width and y a fraction of the image area's height (the area
// below any header band); both mark the layer's centre. Box sizes and handles are in canvas pixels.

import type { LayerLook } from '../components/canvas/draw/layerLook';
import type { FilterValues } from '../data/photoFilters';
import type { PhotoEffects } from '../components/canvas/draw/photoEffects';

interface MemeLayerBase {
  id: string;
  x: number;
  y: number;
  // Degrees, clockwise, about the layer's centre.
  rotation?: number;
  zIndex?: number;
  hidden?: boolean;
  locked?: boolean;
  flipX?: boolean;
  flipY?: boolean;
  // 0..1
  opacity?: number;
  // Layers sharing a groupId move together.
  groupId?: string | null;
  layerName?: string;
}

// What the social card and news chyron painters read off their caption (draw/socialCards,
// draw/chyron), each with a default when missing. All optional, so saved data needs no migration.
// 'white' is how older cards say light.
export type CardTheme = 'dark' | 'light' | 'white';
export type TweetTheme = CardTheme | 'dim';
export type TweetTrend = 'viral' | 'tech' | 'meme' | 'casual';
export interface TweetMetrics { replies?: string; retweets?: string; likes?: string; views?: string }

export interface TweetCardFields {
  tweetName?: string;
  tweetHandle?: string;
  tweetTime?: string;
  tweetTheme?: TweetTheme;
  tweetVerified?: boolean;
  // The line above the tweet ("Trending in World"); null hides it.
  tweetTopic?: string | null;
  tweetTrendRank?: TweetTrend;
  // A trend's numbers as text ("💬 14.2K  🔁 62.8K …"), or each one.
  tweetMetrics?: string | TweetMetrics;
  // The trend preset the numbers came from (TWEET_TREND_PRESETS' key), as new cards are saved.
  tweetMetricsId?: string;
}

export interface InstagramCardFields {
  igUsername?: string;
  igTime?: string;
  igSubtitle?: string;
  igFollowText?: string;
  igTheme?: CardTheme;
  igVerified?: boolean;
  igHasStoryRing?: boolean;
  igLiked?: boolean;
  igShowFollow?: boolean;
  igShowTranslation?: boolean;
  igLikesText?: string;
  igLikesCount?: string;
  igCommentsCount?: string;
  igRepostsCount?: string;
  igSharesCount?: string;
  igTopCommentUser?: string;
  igTopCommentText?: string;
  // The post's photo on older cards (igPostImage since).
  postImage?: string | null;
}

export interface WhatsAppCardFields {
  waContactName?: string;
  waStatus?: string;
  waDatePill?: string;
  waAvatarBg?: string;
  waTheme?: CardTheme;
  waShowHeader?: boolean;
  waShowFooter?: boolean;
  waShowDate?: boolean;
  waShowDoodles?: boolean;
  // The ticks setting ('blue', 'grey', 'single'); also the one message's ticks on older cards.
  waTicks?: string;
  // A one-message chat on older cards (waMessages since).
  waDirection?: WhatsAppMessage['direction'];
  waTime?: string;
}

export interface NewsChyronFields {
  newsChannel?: string;
  newsTicker?: string;
  // The chyron's fixed sizes are image-editor pixels; this scales them where it's drawn at
  // another scale (the video editor's text). 1 when missing.
  chyronScale?: number;
}

export interface MemeCaption extends MemeLayerBase, TweetCardFields, InstagramCardFields, WhatsAppCardFields, NewsChyronFields {
  text: string;
  fontSize?: number;
  fontFamily?: string;
  color?: string;
  stroke?: string;
  strokeWidth?: number;
  align?: 'left' | 'center' | 'right';
  // Wrap width as a fraction of the canvas width; with hasCustomWidth the box is at least that wide.
  width?: number;
  hasCustomWidth?: boolean;
  bgColor?: string;
  bgStyle?: 'box' | 'banner';
  bubbleStyle?: string;
  curve?: number;
  effect?: string;
  // Captions are bold unless bold is false.
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  // Extra space between letters, as a fraction of the font size (may be negative).
  letterSpacing?: number;
  // Distance between lines, as a multiple of the font size (1.2 when unset).
  lineHeight?: number;
  // A drop shadow: blur in canvas pixels (0 = none), and its colour.
  shadowSize?: number;
  shadowColor?: string;
  // Shrink to fit: the text gets smaller (never larger than fontSize) to stay within maxLines lines.
  autoFit?: boolean;
  maxLines?: number;
  // A left-to-right two-colour fill instead of `color`.
  gradient?: [string, string] | null;
  blur?: number;
  // Header/footer captions sit in their band until dragged out (hasCustomPos; y then spans the whole canvas).
  isHeaderCaption?: boolean;
  isFooterCaption?: boolean;
  hasCustomPos?: boolean;
  // Social cards and the news chyron draw with their own painters (draw/socialCards, draw/chyron).
  isTweetCard?: boolean;
  isInstagramCard?: boolean;
  isWhatsAppCard?: boolean;
  isBreakingNews?: boolean;
  // Pictures on social cards (draw/socialCards/cardImage): a tweet's attached photo, the
  // Instagram post's photo (a URL; its size since photos could be picked, older cards keep the
  // fixed shape) and photo messages in a WhatsApp chat. All optional and ignored by older code
  // (a chat's photo message there shows as its caption), so saved data needs no migration.
  tweetImage?: CardImage | null;
  igPostImage?: string | null;
  igPostImageSize?: ImageSize | null;
  waMessages?: WhatsAppMessage[];
  // A label a collage layout starts with in a panel ("HOW IT STARTED"): it doesn't count as the
  // panel's content, so the panel keeps its start card until a photo goes in (ImagePanelPrompts).
  // Optional and ignored by older code, so saved data needs no migration.
  isPanelLabel?: boolean;
  // The caption a meme style lays out (editor/memeStyles); optional, so no migration either.
  styleCaption?: boolean;
  // A Demotivational poster template's title and subtitle (data/templates).
  isDemotivationalTitle?: boolean;
  isDemotivationalSubtitle?: boolean;
}

export interface ImageSize {
  width: number;
  height: number;
}

// A picture on a social card, with its size in pixels so the card's height is known before the
// picture has loaded. `url` is a data: URL (from the device) or any image URL.
export interface CardImage extends ImageSize {
  url: string;
}

// One message in a WhatsApp chat card. With an image it's a photo message and `text` its caption.
export interface WhatsAppMessage {
  id: string;
  text: string;
  direction: 'sent' | 'received';
  time?: string;
  ticks?: string;
  image?: CardImage | null;
}

// Blend mode and shadow (stickers and photos), corners and border (photos): canvas/draw/layerLook.
export interface MemeSticker extends MemeLayerBase, LayerLook {
  // Size multiplier of the 52px base sticker.
  scale?: number;
  emoji?: string;
  url?: string;
  imageUrl?: string;
  name?: string;
  dieCut?: boolean;
  dieCutColor?: string;
  dieCutWidth?: number;
  // The picture before a face swap or Cut out changed it, and the picture under its other name
  // (Cut out writes both; url is the one drawn).
  originalUrl?: string | null;
  src?: string;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MemeImageLayer extends MemeLayerBase, LayerLook {
  url: string;
  originalUrl?: string | null;
  scale?: number;
  // Drawn size in canvas pixels (otherwise the image fitted into 320px, times scale).
  width?: number;
  height?: number;
  boxWidth?: number;
  boxHeight?: number;
  // Fractions of the source image shown in crop mode (null once a panel's Fit drops it).
  crop?: CropRect | null;
  // The picture before the cropper first cut it, to go back to.
  uncroppedUrl?: string | null;
  fitMode?: 'fit' | 'stretch' | 'crop';
  isFaceMorph?: boolean;
  faceName?: string;
  // A photo filter on the layer (FiltersSheet): its id, its CSS filter, or its values and effects.
  filterId?: string;
  filter?: string;
  filters?: Partial<FilterValues> & PhotoEffects;
  // A sticker's white (or coloured) outline round a cut-out photo (the Stickers maker).
  dieCut?: boolean;
  dieCutColor?: string;
  dieCutWidth?: number;
  bgBlur?: number;
  subjectUrl?: string;
  subjectOf?: string;
  // Side handles keep the proportions instead of stretching.
  keepShape?: boolean;
  // A video clip's part to play, in seconds (the trimmer's).
  trimStart?: number;
  trimEnd?: number;
}

// A loaded image's size, as hit testing needs it.
export interface LoadedImage {
  width: number;
  height: number;
}
