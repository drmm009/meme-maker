import type { VideoClip } from './useVideoClips';
import { addVideo } from './addToTimeline';
import { canvasIsEmpty, fitCanvasToVideo } from './videoCanvas';

/** A meme clip from the library onto the timeline; on an empty canvas, the canvas takes its shape. */
export function addClip(clip: VideoClip) {
  if (canvasIsEmpty()) fitCanvasToVideo(clip.width, clip.height);
  addVideo({ type: 'video', url: clip.videoUrl, thumbnailUrl: clip.thumbnailUrl, name: clip.name, durationMs: clip.durationMs, width: clip.width, height: clip.height });
}
