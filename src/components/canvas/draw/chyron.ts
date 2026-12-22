// Its fixed sizes are image-editor canvas pixels; `cap.chyronScale` multiplies them where the caption
// is drawn at another scale (the video editor's text, utils/textBitmap). 1 when missing.
import type { MemeCaption } from '../../../model/memeDocument';

type ChyronCaption = Pick<MemeCaption, 'text' | 'fontSize' | 'color' | 'newsChannel' | 'newsTicker' | 'chyronScale'>;

const unitOf = (cap: Pick<ChyronCaption, 'chyronScale'>) => cap.chyronScale || 1;

export const getBreakingNewsHeight = (cap: Pick<ChyronCaption, 'chyronScale' | 'fontSize'>): number => {
  const u = unitOf(cap);
  const topH = 26 * u;
  const midH = Math.max(52 * u, (cap.fontSize || 26) * 1.5);
  const botH = 22 * u;
  return topH + midH + botH;
};

export const drawBreakingNewsChyron = (ctx: CanvasRenderingContext2D, barW: number, cap: ChyronCaption): void => {
  ctx.save();
  const headline = cap.text || 'BREAKING NEWS HEADLINE';
  const channel = cap.newsChannel || 'MEME NEWS 24';
  const ticker = cap.newsTicker || 'DEVELOPING STORY: MORE DETAILS TO FOLLOW';

  const u = unitOf(cap);
  const topH = 26 * u;
  const midH = Math.max(52 * u, (cap.fontSize || 26) * 1.5);
  const botH = 22 * u;
  const totalH = topH + midH + botH;
  const tagW = 130 * u;

  const startX = - barW / 2;
  const startY = - totalH / 2;

  // 1. Top strap: Red LIVE tag + Slate channel banner
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(startX, startY, tagW, topH);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${13 * u}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('● BREAKING', startX + tagW / 2, startY + topH / 2);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(startX + tagW, startY, barW - tagW, topH);
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold ${12 * u}px Arial, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText(channel.toUpperCase(), startX + barW - 14 * u, startY + topH / 2);

  // 2. Middle banner: Headline on navy black
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(startX, startY + topH, barW, midH);
  ctx.fillStyle = '#facc15'; // Yellow accent bar
  ctx.fillRect(startX, startY + topH, 6 * u, midH);

  ctx.fillStyle = cap.color || '#facc15';
  ctx.font = `900 ${cap.fontSize || 26}px "Arial Black", Impact, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(headline.toUpperCase(), startX + 16 * u, startY + topH + midH / 2, barW - 32 * u);

  // 3. Bottom ticker
  ctx.fillStyle = '#eab308';
  ctx.fillRect(startX, startY + topH + midH, barW, botH);
  ctx.fillStyle = '#000000';
  ctx.font = `bold ${12 * u}px Arial, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`LIVE  ▶  ${ticker.toUpperCase()}`, startX + 14 * u, startY + topH + midH + botH / 2, barW - 28 * u);

  ctx.restore();
};
