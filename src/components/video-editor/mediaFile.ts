import { STAGE_WIDTH } from '../../model/videoProject';
import { unrecorded, useEditorStore } from '../../store/useVideoEditorStore';
import { isAnimatedGif } from '../../utils/gif';
import { lengthOf } from '../../utils/mediaLength';
import { pictureArea } from '../../utils/videoPanels';
import { addSound, addVideo } from './addToTimeline';
import { canvasIsEmpty, fitCanvasToVideo } from './videoCanvas';
import { sayNote } from './videoNote';

export type MediaType = 'image' | 'video' | 'audio';

// One frame from ~1s in, used as the clip's filmstrip on the timeline.
export const generateThumbnail = (url: string): Promise<string | null> => new Promise((resolve) => {
  let done = false;
  const finish = (val: string | null) => { if (!done) { done = true; resolve(val); } };
  const video = document.createElement('video');
  video.src = url;
  video.crossOrigin = 'anonymous';
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  setTimeout(() => finish(null), 2000);
  const capture = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 90;
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
      finish(canvas.toDataURL('image/jpeg', 0.5));
    } catch {
      finish(null);
    }
  };
  video.onseeked = capture;
  video.onerror = () => finish(null);
  video.onloadeddata = () => {
    if (video.duration > 1) video.currentTime = 1;
    else capture();
  };
});

// A photo on the timeline; false if it can't be opened. A GIF that moves goes on as a moving sticker, as large as a
// photo would be.
async function addPhoto(file: File, url: string): Promise<boolean> {
  const img = new Image();
  img.src = url;
  try {
    await img.decode?.();
  } catch {
    return false;
  }
  const { addItem, videoHeader, videoFooter, canvasAspectRatio } = useEditorStore.getState();
  if (file.type === 'image/gif' && isAnimatedGif(new Uint8Array(await file.arrayBuffer()))) {
    const area = pictureArea(videoHeader, videoFooter, STAGE_WIDTH, STAGE_WIDTH / canvasAspectRatio);
    const scale = Math.min(area.width / img.naturalWidth, area.height / img.naturalHeight);
    const [width, height] = [img.naturalWidth * scale, img.naturalHeight * scale];
    addItem({ type: 'sticker', isGif: true, url, name: file.name, x: area.x + (area.width - width) / 2, y: area.y + (area.height - height) / 2, width, height, isPositioned: true });
  } else addItem({ type: 'image', url, name: file.name });
  return true;
}

// A file from the phone (or a video link) on the timeline; false if this browser can't open it.
// `fitCanvas`: a video going onto an empty canvas sets the canvas to its shape first.
export const addMediaFile = async (file: File, type: MediaType, { fitCanvas = false } = {}): Promise<boolean> => {
  const url = URL.createObjectURL(file);
  const opened = type === 'image' ? await addPhoto(file, url) : await new Promise<boolean>((resolve) => {
    const media = document.createElement(type);
    media.onloadedmetadata = async () => {
      media.onloadedmetadata = null;
      const durationMs = await lengthOf(media);
      const more = { url, durationMs, name: file.name, mimeType: file.type || undefined };
      if (type === 'audio') {
        addSound({ type, ...more }, 'Sound');
        resolve(true);
        return;
      }
      const { videoWidth: width, videoHeight: height } = media as HTMLVideoElement;
      // Only its sound can be played: a video in a format this browser doesn't know.
      if (!width || !height) { resolve(false); return; }
      if (fitCanvas && canvasIsEmpty()) fitCanvasToVideo(width, height);
      const clip = addVideo({ type: 'video', ...more, width, height });
      resolve(true);
      const thumbnailUrl = clip && await generateThumbnail(url);
      if (thumbnailUrl) unrecorded(() => useEditorStore.getState().updateItem(clip.id, { thumbnailUrl }));
    };
    media.onerror = () => resolve(false);
    media.src = url;
  });
  if (!opened) URL.revokeObjectURL(url);
  return opened;
};

const UNOPENED: Record<MediaType, string> = {
  image: 'That photo can’t be opened here. Try a JPG or PNG.',
  video: 'That video can’t be played here. Try an MP4.',
  audio: 'That sound can’t be played here. Try an MP3.',
};

// Files picked or dropped, onto the timeline one after another in their order, saying which couldn't be opened.
export async function addPicked(files: Iterable<File> | null, only?: MediaType): Promise<void> {
  const unopened: string[] = [];
  for (const file of [...(files ?? [])]) {
    const type = only ?? (['image', 'video', 'audio'] as const).find((t) => file.type.startsWith(`${t}/`));
    if (!type) unopened.push('Only videos, photos and sounds can go in a video.');
    else if (!(await addMediaFile(file, type, { fitCanvas: true }))) unopened.push(UNOPENED[type]);
  }
  if (unopened.length) sayNote(unopened.length > 1 ? `${unopened.length} of the files couldn’t be opened here.` : unopened[0], 'error');
}
