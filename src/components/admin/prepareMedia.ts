// Gets a picked picture or clip ready for the catalog, in the browser (AdminPage.tsx): a picture is
// made at most 1080 px wide as WebP (JPEG where the browser can't write WebP) with a 360 px
// thumbnail; a clip is kept as it is, its size and length read, and a frame from half a second in
// made its thumbnail. A clip the browser can't play is refused, since the app couldn't play it either.
import { MAX_VIDEO_BYTES, fileKind } from './adminPlan';
import type { AdminKind } from './adminPlan';

export interface PreparedMedia {
  kind: AdminKind;
  media: Blob;
  mediaExt: string;
  thumb: Blob;
  thumbExt: string;
  width: number;
  height: number;
  durationMs?: number;
}

const extOf = (blob: Blob): string => (blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg');

function encode(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((webp) => {
      if (webp && webp.type === 'image/webp') return resolve(webp);
      canvas.toBlob((jpeg) => (jpeg ? resolve(jpeg) : reject(new Error("Couldn't make the picture."))), 'image/jpeg', 0.86);
    }, 'image/webp', 0.84);
  });
}

// `source` drawn at most `maxWidth` wide.
function drawn(source: CanvasImageSource, width: number, height: number, maxWidth: number): HTMLCanvasElement {
  const scale = Math.min(1, maxWidth / width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error("This browser can't draw pictures.");
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This picture can't be opened. Try a JPEG or PNG.")); };
    img.src = url;
  });
}

const once = (el: HTMLElement, ok: string, ms: number): Promise<void> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('The video took too long to open.')), ms);
    el.addEventListener(ok, () => { clearTimeout(timer); resolve(); }, { once: true });
    el.addEventListener('error', () => { clearTimeout(timer); reject(new Error("This video can't be played in a browser. Try an MP4.")); }, { once: true });
  });

async function preparePicture(file: File): Promise<PreparedMedia> {
  const img = await loadImage(file);
  const width = img.naturalWidth;
  const height = img.naturalHeight;
  if (!width || !height) throw new Error("This picture can't be opened. Try a JPEG or PNG.");
  const full = drawn(img, width, height, 1080);
  const media = await encode(full);
  const thumb = await encode(drawn(img, width, height, 360));
  return { kind: 'image', media, mediaExt: extOf(media), thumb, thumbExt: extOf(thumb), width: full.width, height: full.height };
}

async function prepareClip(file: File, ext: string): Promise<PreparedMedia> {
  if (file.size > MAX_VIDEO_BYTES) throw new Error(`This video is ${Math.round(file.size / 1024 / 1024)} MB: at most 95 MB.`);
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const ready = once(video, 'loadedmetadata', 20000);
    video.src = url;
    await ready;
    const { videoWidth: width, videoHeight: height } = video;
    const durationMs = Math.round(video.duration * 1000);
    if (!width || !height || !Number.isFinite(durationMs) || durationMs <= 0) throw new Error("This video can't be played in a browser. Try an MP4.");
    const seeked = once(video, 'seeked', 20000);
    video.currentTime = Math.min(0.5, video.duration / 2);
    await seeked;
    const thumb = await encode(drawn(video, width, height, 360));
    return { kind: 'video', media: file, mediaExt: ext, thumb, thumbExt: extOf(thumb), width, height, durationMs };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function prepareMedia(file: File): Promise<PreparedMedia> {
  const kind = fileKind(file);
  if (!kind) throw new Error('Pick a picture, or a video (MP4, WebM or MOV).');
  return kind.kind === 'image' ? preparePicture(file) : prepareClip(file, kind.ext || 'mp4');
}
