// A video project as a silent GIF: every frame drawn by the preview's own scene (sceneRenderer), as for an MP4
// (webCodecsExport), and written as it comes (gifEncoder), with nothing to download and in any browser.
import { createSceneRenderer } from '../components/video-editor/preview/sceneRenderer';
import { ExportCancelledError } from './exportProgress';
import { GIF_FPS } from './gif';
import { createGifEncoder } from './gifEncoder';
import type { EncodeOptions } from './webCodecsExport';

// Drawn this many times larger than the GIF, then made small, so edges come out smooth.
const LARGER = 2;

export async function encodeProjectGif({ width, height, durationMs, onLoaded, onFrame, isCancelled, ...scene }: EncodeOptions): Promise<Uint8Array> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('This browser cannot draw the GIF');
  ctx.imageSmoothingQuality = 'high';
  const renderer = await createSceneRenderer({ ...scene, width: width * LARGER, height: height * LARGER });
  const total = Math.max(1, Math.round((durationMs / 1000) * GIF_FPS));
  let drawn = 0;
  let written = 0;
  const step = () => {
    if (isCancelled?.()) throw new ExportCancelledError();
    onFrame?.(drawn + written, total * 2);
  };
  try {
    onLoaded?.();
    const gif = createGifEncoder(width, height, (n) => {
      written = n;
      step();
    });
    for (let i = 0; i < total; i++) {
      await renderer.renderAt((i * 1000) / GIF_FPS);
      ctx.drawImage(renderer.canvas, 0, 0, width, height);
      drawn = i + 1;
      step();
      await gif.add(ctx.getImageData(0, 0, width, height).data, 1000 / GIF_FPS);
    }
    return await gif.finish();
  } finally {
    renderer.destroy();
  }
}
