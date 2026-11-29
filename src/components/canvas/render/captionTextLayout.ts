import type { MemeCaption } from '../../../model/memeDocument';
import { getCurveSagitta, wrapTextLines } from '../draw/text';
import { applyCaptionFont, captionLineHeight, fittedFontSize, spacedText } from '../draw/captionFont';

// A drawn line of a caption, and where its characters came from in the text it was wrapped from
// (draw/text wrapTextLines).
export interface WrappedLine {
  text: string;
  start: number;
  end: number;
  map: number[];
}

// How a caption's text sits, about the caption's centre (before its turn): the font, the lines and
// the box round them. paintCaption draws from it.
export interface CaptionTextLayout {
  fontSize: number;
  align: 'left' | 'center' | 'right';
  // The text as drawn (spacedText: hair spaces for letter spacing where the canvas has none).
  display: string;
  lines: WrappedLine[];
  maxLineWidth: number;
  isBubble: boolean;
  hasBg: boolean;
  padX: number;
  padY: number;
  boxWidth: number;
  boxHeight: number;
  lineHeight: number;
  totalHeight: number;
  // The middle of the first line, and the x every line is aligned on.
  startY: number;
  textAnchorX: number;
}

type CaptionLike = Partial<MemeCaption> & { text?: string };

// Lays out the caption's text on a canvas `canvasWidth` wide, leaving its font set on ctx (with
// middle baseline and its alignment), ready to draw.
export function captionTextLayout(ctx: CanvasRenderingContext2D, cap: CaptionLike, canvasWidth: number): CaptionTextLayout {
  const fontCap = { ...cap, fontFamily: cap.fontFamily || 'Impact, sans-serif', text: cap.text || '' } as MemeCaption;
  const maxWidth = (cap.width || 0.9) * canvasWidth;
  const fontSize = fittedFontSize(ctx, fontCap, maxWidth);
  applyCaptionFont(ctx, fontCap, fontSize);
  const align = (cap.align || 'center') as CaptionTextLayout['align'];
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';

  const display = spacedText(ctx, cap.text || '', cap, fontSize);
  const lines = wrapTextLines(ctx, display, maxWidth) as WrappedLine[];
  let maxLineWidth = 0;
  for (const line of lines) maxLineWidth = Math.max(maxLineWidth, ctx.measureText(line.text).width);

  // A meme text background (white, black or a colour) or a speech bubble.
  const isBubble = !!cap.bubbleStyle;
  const hasBg = (Boolean(cap.bgColor) && cap.bgColor !== 'transparent' && cap.bgColor !== 'none') || isBubble;
  // The box is sized to the text.
  const padX = isBubble ? Math.max(24, fontSize * 0.5) : (hasBg && cap.bgStyle !== 'banner' ? Math.max(16, fontSize * 0.35) : Math.max(16, fontSize * 0.25));
  const padY = isBubble ? Math.max(18, fontSize * 0.4) : (hasBg && cap.bgStyle !== 'banner' ? Math.max(10, fontSize * 0.2) : Math.max(10, fontSize * 0.16));
  let boxWidth = (cap.hasCustomWidth && cap.width)
    ? Math.max(maxLineWidth + padX * 2, cap.width * canvasWidth)
    : (maxLineWidth + padX * 2);
  boxWidth = Math.min(canvasWidth - 16, boxWidth);
  const lineHeight = captionLineHeight(cap, fontSize);
  const totalHeight = lines.length * lineHeight;
  let boxHeight = totalHeight + padY * 2;
  if (cap.curve && Math.abs(cap.curve) > 0) boxHeight += Math.round(getCurveSagitta(maxLineWidth, cap.curve));
  const startY = -((lines.length - 1) * lineHeight) / 2;
  const textAnchorX = align === 'left' ? (-boxWidth / 2 + padX) : (align === 'right' ? (boxWidth / 2 - padX) : 0);

  return { fontSize, align, display, lines, maxLineWidth, isBubble, hasBg, padX, padY, boxWidth, boxHeight, lineHeight, totalHeight, startY, textAnchorX };
}
