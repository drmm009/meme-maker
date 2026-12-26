import { useEditorStore } from '../../store/useVideoEditorStore';
import { withWatermark } from '../../utils/brandCard';
import { videoEndMs } from '../../utils/videoLength';

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** The video at a moment, as its file has it (no handles on it): `longSide` pixels along its longer side. */
export async function drawFrame(ms: number, longSide: number): Promise<HTMLCanvasElement> {
  const s = useEditorStore.getState();
  const aspect = s.canvasAspectRatio || 16 / 9;
  const width = even(aspect < 1 ? longSide * aspect : longSide);
  const height = even(aspect < 1 ? longSide : longSide / aspect);
  const { createSceneRenderer } = await import('./preview/sceneRenderer');
  const scene = await createSceneRenderer({
    items: withWatermark(s.items, s.watermark, videoEndMs(s.items), aspect),
    width, height, aspect, onlyAt: ms, backgroundColor: s.backgroundColor, layoutId: s.layoutId, layoutSlots: s.layoutSlots,
    videoHeader: s.videoHeader, videoFooter: s.videoFooter, videoFrame: s.videoFrame,
  });
  try {
    await scene.renderAt(ms);
    const frame = document.createElement('canvas');
    frame.width = width;
    frame.height = height;
    frame.getContext('2d')?.drawImage(scene.canvas, 0, 0);
    return frame;
  } finally {
    scene.destroy();
  }
}

const pngOf = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) => {
  canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png');
});

/** What the video shows now, on the clipboard. Rejects where the browser can't put a picture there. */
export async function copyFrame(): Promise<void> {
  // The picture is handed over while it is still being drawn: Safari only takes one right after the tap.
  const picture = drawFrame(useEditorStore.getState().playhead, 1280).then(pngOf);
  picture.catch(() => {});
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture })]);
}

/** A small picture of what the video shows now, for its card in My Studio ('' when it can't be drawn). */
export async function frameThumbnail(): Promise<string> {
  try {
    return (await drawFrame(useEditorStore.getState().playhead, 320)).toDataURL('image/jpeg', 0.75);
  } catch (e) {
    console.warn('[video] no picture for its card', e);
    return '';
  }
}
