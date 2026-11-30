// The frame round a video's picture that a meme style gives it (Canvas > Meme style, utils/
// videoMemeStyles), as the image editor's (editor/memeStyles' memeFrame and canvas/render/
// imageArea's Poster): Caption's margins with the picture's corners rounded, Polaroid's square
// margins, and the Poster's black frame with a thin white line round the picture and room below it
// for the title. It is painted with the header and footer bars (utils/videoBands' layer: over the
// clips and photos, under the stickers and text), so the clips stay edge to edge underneath and the
// frame covers their edges. The preview (CanvasPreview), the WebCodecs export (sceneRenderer) and
// the FFmpeg export (bandsImage) all paint it with paintVideoFrame.
import type { VideoBand } from './videoBands';

export type VideoFrameId = 'caption' | 'polaroid' | 'poster';

export interface VideoFrame {
  id: VideoFrameId;
  color: string;
}

// Where the picture shows through, on a canvas `width` x `height` (`unit`: canvas pixels per stage
// unit, for the bars' heights).
export interface FrameHole {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
}

export function frameHole(
  frame: VideoFrame | null | undefined,
  header: VideoBand | null | undefined,
  footer: VideoBand | null | undefined,
  width: number,
  height: number,
  unit = 1,
): FrameHole | null {
  if (!frame) return null;
  if (frame.id === 'poster') {
    const side = Math.round(width * 0.08);
    const top = Math.round(height * 0.08);
    const bottom = Math.round(height * 0.28);
    return { x: side, y: top, width: width - side * 2, height: height - top - bottom, radius: 0 };
  }
  const pad = Math.round(width * (frame.id === 'caption' ? 0.035 : 0.05));
  const radius = frame.id === 'caption' ? Math.round(width * 0.035) : 0;
  // The bars' heights as videoBands' bandRects gives them (never more than half the canvas).
  const barH = (band: VideoBand | null | undefined) => (band?.enabled ? Math.min(height / 2, Math.max(0, band.height) * unit) : 0);
  const topH = barH(header);
  const bottomH = barH(footer);
  return { x: pad, y: topH + pad, width: width - pad * 2, height: Math.max(0, height - topH - bottomH - pad * 2), radius };
}

// The frame's colour everywhere but the hole (the Poster's black, with its white line).
export function paintVideoFrame(ctx: CanvasRenderingContext2D, frame: VideoFrame, hole: FrameHole, width: number, height: number, unit = 1): void {
  ctx.save();
  ctx.fillStyle = frame.id === 'poster' ? '#000000' : frame.color;
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  if (hole.radius > 0 && typeof ctx.roundRect === 'function') ctx.roundRect(hole.x, hole.y, hole.width, hole.height, hole.radius);
  else ctx.rect(hole.x, hole.y, hole.width, hole.height);
  ctx.fill('evenodd');
  if (frame.id === 'poster') {
    const gap = 5 * unit;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2 * unit;
    ctx.strokeRect(hole.x - gap, hole.y - gap, hole.width + gap * 2, hole.height + gap * 2);
  }
  ctx.restore();
}

// How the picture fits the frame: the part of the stage between the header and footer bars, scaled
// to cover the frame's hole and centred on it (as the image editor's picture covers its frame).
// Applied to the clips and photos under the bars: a Konva group's transform in the preview and the
// WebCodecs export, each clip's own place and size in the FFmpeg export (fitUnderFrame). Null with
// no frame.
export interface FrameFit {
  x: number;
  y: number;
  scale: number;
}

export function frameFit(
  frame: VideoFrame | null | undefined,
  header: VideoBand | null | undefined,
  footer: VideoBand | null | undefined,
  width: number,
  height: number,
): FrameFit | null {
  const hole = frameHole(frame, header, footer, width, height);
  if (!hole) return null;
  const barH = (band: VideoBand | null | undefined) => (band?.enabled ? Math.min(height / 2, Math.max(0, band.height)) : 0);
  const top = barH(header);
  const areaH = Math.max(1, height - top - barH(footer));
  const scale = Math.max(hole.width / width, hole.height / areaH);
  return {
    x: hole.x + (hole.width - width * scale) / 2,
    y: hole.y + (hole.height - areaH * scale) / 2 - top * scale,
    scale,
  };
}

// A clip placed as the group transform would place it (stage units), for the FFmpeg export.
export function fitUnderFrame<T extends { x?: number; y?: number; width?: number; height?: number }>(item: T, fit: FrameFit | null): T {
  if (!fit) return item;
  return {
    ...item,
    x: fit.x + (item.x ?? 0) * fit.scale,
    y: fit.y + (item.y ?? 0) * fit.scale,
    width: (item.width ?? 0) * fit.scale,
    height: (item.height ?? 0) * fit.scale,
  };
}
