import { isColorDark } from '../../utils/captionLayout';

// A tweet, Instagram post or WhatsApp chat card.
export const isSocialCardCaption = (c: { isTweetCard?: boolean; isInstagramCard?: boolean; isWhatsAppCard?: boolean } | null | undefined): boolean => Boolean(c && (c.isTweetCard || c.isInstagramCard || c.isWhatsAppCard));

// The outline that stands out against a text colour: black around light text, white around dark.
export const getContrastStroke = (color: string | null | undefined): string => (isColorDark(color) ? '#ffffff' : '#000000');

export const isVideoUrl = (url: unknown): boolean => {
  if (!url || typeof url !== 'string') return false;
  if (url.includes('#type=video')) return true;
  if (url.includes('#type=image')) return false;
  if (url.startsWith('data:video/')) return true;
  if (url.startsWith('data:image/')) return false;
  return /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(url);
};

export const cleanTemplateName = (rawName: string | null | undefined): string => {
  if (!rawName) return '';
  return rawName
    .replace(/\b\d+x\d+\b/gi, '')
    .replace(/\bGrid\b/gi, '')
    .replace(/\bCustom\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
};
