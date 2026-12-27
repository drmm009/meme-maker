// Making the GIF in the browser: the clip's frames one after another (clipFrames), the caption drawn on each as a
// meme caption (white Impact, black edge), each written into the GIF (utils/gifEncoder).
import { GIF_FPS } from '../../utils/gif';
import { createGifEncoder } from '../../utils/gifEncoder';
import { framesFromFile, framesFromPlayer } from './clipFrames';
import type { ClipFrames } from './clipFrames';
import { frameTimes, wrapCaption } from './gifPlan';
import type { CaptionPlace, Loop, Trim } from './gifPlan';

// The caption's look, shared with the page's preview (gifMaker.css): its size a tenth of the GIF's
// width, its edge 12% of that, lines at most 92% of the width.
export const CAPTION_FONT = "Impact, Anton, 'Arial Black', sans-serif";
const CAPTION_SIZE = 0.1;
const CAPTION_EDGE = 0.12;
const CAPTION_WIDTH = 0.92;

export interface Caption {
  text: string;
  place: CaptionPlace;
}

function drawCaption(ctx: CanvasRenderingContext2D, caption: Caption, w: number, h: number) {
  if (!caption.text.trim()) return;
  const size = Math.round(w * CAPTION_SIZE);
  ctx.font = `${size}px ${CAPTION_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * CAPTION_EDGE * 2;
  ctx.strokeStyle = '#000';
  ctx.fillStyle = '#fff';
  const lines = wrapCaption(caption.text, w * CAPTION_WIDTH, (s) => ctx.measureText(s).width);
  const lineH = size * 1.1;
  const margin = h * 0.04;
  const top = caption.place === 'top' ? margin : h - margin - lines.length * lineH;
  lines.forEach((line, i) => {
    ctx.strokeText(line, w / 2, top + i * lineH);
    ctx.fillText(line, w / 2, top + i * lineH);
  });
}

function canvasOf(w: number, h: number, willReadFrequently = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently });
  if (!ctx) throw new Error('This browser cannot draw the GIF');
  return { canvas, ctx };
}

export interface GifJob { file: Blob; trim: Trim; speed: number; loop: Loop; w: number; h: number; caption: Caption }

export interface GifOptions {
  /** Hears 0 to 1 as it is made. */
  onProgress?: (done: number) => void;
  /** Stops it. */
  signal?: AbortSignal;
}

// A bounce's way back is read this many frames at a time, forwards (as a video is read), and written the other way round.
const BACK = 15;

async function write(frames: ClipFrames, job: GifJob, { onProgress, signal }: GifOptions): Promise<Blob> {
  const { w, h } = job;
  const { ctx } = canvasOf(w, h, true);
  const caption = canvasOf(w, h);
  drawCaption(caption.ctx, job.caption, w, h);
  const moments = frameTimes(job.trim, job.speed);
  const total = moments.length * (job.loop === 'bounce' ? 2 : 1);
  let read = 0;
  let written = 0;
  const tell = () => {
    signal?.throwIfAborted();
    onProgress?.((read + written) / (2 * total));
  };
  const gif = createGifEncoder(w, h, (n) => {
    written = n;
    tell();
  });
  async function* pictures(at: number[]) {
    for await (const draw of frames.at(at)) {
      draw(ctx, w, h);
      ctx.drawImage(caption.canvas, 0, 0);
      read += 1;
      tell();
      yield ctx.getImageData(0, 0, w, h).data;
    }
  }
  const ms = 1000 / GIF_FPS;
  for await (const picture of pictures(moments)) await gif.add(picture, ms);
  if (job.loop === 'bounce') {
    for (let end = moments.length; end > 0; end -= BACK) {
      const back: Uint8ClampedArray[] = [];
      for await (const picture of pictures(moments.slice(Math.max(0, end - BACK), end))) back.push(picture);
      for (const picture of back.reverse()) await gif.add(picture, ms);
    }
  }
  return new Blob([await gif.finish()], { type: 'image/gif' });
}

/** The GIF, made. Rejects with an AbortError when `signal` stops it. */
export async function makeGif(job: GifJob, options: GifOptions = {}): Promise<Blob> {
  const { signal } = options;
  const fromFile = await framesFromFile(job.file);
  if (fromFile) {
    try {
      return await write(fromFile, job, options);
    } catch (e) {
      if (signal?.aborted) throw e;
      console.warn('[gif] The file could not be read to the end; playing it instead.', e);
    } finally {
      fromFile.close();
    }
  }
  signal?.throwIfAborted();
  const played = await framesFromPlayer(job.file);
  try {
    return await write(played, job, options);
  } finally {
    played.close();
  }
}
