import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
// For the modules that load this one on demand (clipAudio), so @ffmpeg/util comes in with it.
export { fetchFile };
import { generateGridImage } from './gridHelper';
import { BANDS, bandsImage, bandsOn, underBands, withBands } from './videoBands';
import { fitUnderFrame, frameFit } from './videoFrame';
import { GIF_MAX_SIDE, isGifUrl } from './gif';
import { ExportCancelledError, etaSeconds, overallPercent, parseFfmpegTime } from './exportProgress';
import { downloadBlob } from './shareFile';
import { drawOrder } from './layerOrder';
import { captionFrames, concatList, splitCaptionTrack } from './captionTrack';
import { REST_FRAME } from './textAnimation';
import { clipOpacity } from '../model/videoProject';
import { audioExtension, createExportGraph, outputSize, textStills, visualSize } from './exportGraph';
import { voiceSpans } from './ducking';
import { drawTextClip, loadTextFonts } from './textBitmap';
import { hasStickerLook, stickerLookFile } from './stickerLook';
import { hasPhotoPicture, isPhotoFramed, photoLookFile } from './photoLook';
import { NEEDS_FRAME_RENDERER, needsFrameRenderer } from './personSegmenter';
import type { AudioClip, Clip, ImageClip, LayoutSlot, StickerClip, TextClip, VideoClip } from '../model/videoProject';
import type { ExportPhase } from './exportProgress';
import type { VideoBand } from './videoBands';
import type { VideoFrame } from './videoFrame';
import type { TextFrame } from './textAnimation';

// onProgress(percent 0..100, { phase, etaSec }).
export type ExportProgressHandler = (percent: number, info: { phase: ExportPhase; etaSec: number | null }) => void;

export interface ExportOptions {
  format?: 'mp4' | 'gif';
  resolution?: number;
  backgroundColor?: string;
  // false: the caller shares or saves the file itself.
  download?: boolean;
  layoutSlots?: LayoutSlot[];
  videoHeader?: VideoBand | null;
  videoFooter?: VideoBand | null;
  videoFrame?: VideoFrame | null;
  encoder?: 'auto' | 'ffmpeg';
}

export interface ExportResult { blob: Blob; fileName: string }

type VisualClip = VideoClip | ImageClip | StickerClip;
const isVisual = (item: Clip): item is VisualClip => item.type === 'video' || item.type === 'image' || item.type === 'sticker';

let ffmpeg: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;
let cancelRequested = false;

// FFmpeg's chatter (version banner, stream info, a progress line per frame) used to go to console.error
// on every export. The last lines are kept for failures instead.
const RECENT_LOG_LINES = 60;
const recentLog: string[] = [];
export const recentFfmpegLog = () => recentLog.slice();

// Stop the running export: FFmpeg's worker is terminated (the next export loads a fresh one).
export const cancelExport = () => {
  cancelRequested = true;
  if (ffmpeg) {
    try { ffmpeg.terminate(); } catch { /* already gone */ }
    ffmpeg = null;
    loadPromise = null;
  }
};

// FFmpeg's engine died ("Aborted()") or a command went silent: that FFmpeg is discarded, and the
// next job loads a fresh one.
export class FFmpegCrashedError extends Error {
  constructor(reason: string) {
    super(`FFmpeg ${reason}`);
    this.name = 'FFmpegCrashedError';
  }
}

// A running command that prints nothing for this long is taken to be stuck (a render prints
// progress several times a second).
const IDLE_LIMIT_MS = 60000;
// Nor does one that goes on printing the same moment of the video: it waits for something that never comes, and FFmpeg's
// memory grows until the page dies. (Before the first moment it may be busy with a GIF's colours.)
const STUCK_LIMIT_MS = 30000;

const discardFFmpeg = (ff: FFmpeg) => {
  if (ffmpeg === ff) {
    ffmpeg = null;
    loadPromise = null;
  }
  try { ff.terminate(); } catch { /* already gone */ }
};

// FFmpeg's core also prints "Aborted()" as each command exits normally, and that command then
// returns at once; a real crash prints it and never returns. So it counts as a crash only when the
// command hasn't returned this long after.
const ABORT_GRACE_MS = 1500;

// ff.exec with crash and hang detection. Once FFmpeg's engine aborts, every later command would
// wait forever; instead this FFmpeg is terminated (which ends the waiting command) and the
// command throws FFmpegCrashedError. Cancelling still ends a command with its usual error.
export const runFFmpeg = async (ff: FFmpeg, args: string[]): Promise<number> => {
  let lastActivity = Date.now();
  let reached = { sec: 0, at: Date.now() };
  let failure: string | null = null;
  let abortTimer: ReturnType<typeof setTimeout> | undefined;
  const fail = (reason: string) => {
    if (failure) return;
    failure = reason;
    discardFFmpeg(ff);
  };
  const onLog = ({ message }: { message: string }) => {
    lastActivity = Date.now();
    const sec = parseFfmpegTime(message || '');
    if (sec !== null && sec !== reached.sec) reached = { sec, at: lastActivity };
    if (/Aborted\(\)/.test(message || '') && !abortTimer) abortTimer = setTimeout(() => fail('crashed'), ABORT_GRACE_MS);
  };
  ff.on('log', onLog);
  const watchdog = setInterval(() => {
    if (Date.now() - lastActivity > IDLE_LIMIT_MS || (reached.sec > 0 && Date.now() - reached.at > STUCK_LIMIT_MS)) fail('stopped responding');
  }, 5000);
  try {
    const code = await ff.exec(args);
    if (failure) throw new FFmpegCrashedError(failure);
    return code;
  } catch (e) {
    if (failure) throw new FFmpegCrashedError(failure);
    throw e;
  } finally {
    clearInterval(watchdog);
    clearTimeout(abortTimer);
    try { ff.off('log', onLog); } catch { /* terminated */ }
  }
};

export const loadFFmpeg = async (): Promise<FFmpeg> => {
  if (ffmpeg && ffmpeg.loaded) return ffmpeg;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const ff = new FFmpeg();
      ff.on('log', ({ message }) => {
        // Kept quietly; printed only when a job fails (see recentFfmpegLog).
        recentLog.push(message);
        if (recentLog.length > RECENT_LOG_LINES) recentLog.shift();
      });

      const baseUrl = import.meta.env.BASE_URL || './';
      const cleanBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
      const coreHref = new URL(`${cleanBase}ffmpeg/ffmpeg-core.js`, window.location.href).href;
      const wasmHref = new URL(`${cleanBase}ffmpeg/ffmpeg-core.wasm`, window.location.href).href;

      try {
        const coreURL = await toBlobURL(coreHref, 'text/javascript');
        const wasmURL = await toBlobURL(wasmHref, 'application/wasm');
        await ff.load({ coreURL, wasmURL });
      } catch (localErr) {
        console.warn('[FFmpeg] Local load failed, falling back to CDN for mobile...', localErr);
        const cdnCore = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js';
        const cdnWasm = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.wasm';
        const coreURL = await toBlobURL(cdnCore, 'text/javascript');
        const wasmURL = await toBlobURL(cdnWasm, 'application/wasm');
        await ff.load({ coreURL, wasmURL });
      }

      ffmpeg = ff;
      return ff;
    } catch (error) {
      loadPromise = null;
      throw error;
    }
  })();

  return loadPromise;
};

// What sound a file has: FFmpeg says so about each file it opens.
const probeSound = async (ff: FFmpeg, fileName: string): Promise<{ hasAudio: boolean; mono: boolean }> => {
  let mono = false;
  const onLog = ({ message }: { message: string }) => { if (/Stream #.*Audio:.*\bmono\b/.test(message || '')) mono = true; };
  ff.on('log', onLog);
  try {
    const hasAudio = await runFFmpeg(ff, ['-i', fileName, '-map', '0:a', '-c', 'copy', '-f', 'null', '-']) === 0;
    return { hasAudio, mono };
  } catch (e) {
    if (e instanceof FFmpegCrashedError) throw e;
    return { hasAudio: false, mono };
  } finally {
    try { ff.off('log', onLog); } catch { /* terminated */ }
  }
};

// The clips' files, each fetched, written into FFmpeg and asked about its sound once, however many clips play it (the
// pieces of a split video, one sound used five times): FFmpeg keeps them all in memory. `file` gives null for one that
// can't be fetched.
type ClipFile = { name: string; hasAudio: boolean; mono: boolean };
const clipFiles = (ff: FFmpeg, write: (name: string, data: Uint8Array) => Promise<void>) => {
  const known = new Map<string, Promise<ClipFile | null>>();
  return (url: string, name: string, { withSound }: { withSound: boolean }): Promise<ClipFile | null> => {
    const open = async (): Promise<ClipFile | null> => {
      let data: Uint8Array;
      try {
        data = await fetchFile(url);
      } catch (err) {
        console.warn(`[export] Could not fetch ${url}:`, err);
        return null;
      }
      if (!data || data.byteLength === 0) return null;
      await write(name, data);
      return { name, ...(withSound ? await probeSound(ff, name) : { hasAudio: false, mono: false }) };
    };
    const key = `${withSound} ${url}`;
    if (!known.has(key)) known.set(key, open());
    return known.get(key) as Promise<ClipFile | null>;
  };
};

// FFmpeg WASM can't decode SVG, so SVG stickers are drawn to a w x h PNG first (null on failure).
const rasterizeSvg = (url: string, w: number, h: number) => new Promise<Uint8Array | null>((resolve) => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(null);
      return;
    }
    ctx.drawImage(img, 0, 0, w, h);
    canvas.toBlob(blob => {
      if (blob) {
        blob.arrayBuffer().then(buf => resolve(new Uint8Array(buf))).catch(() => resolve(null));
      } else {
        resolve(null);
      }
    }, 'image/png');
  };
  img.onerror = () => resolve(null);
  img.src = url;
});

// A text clip as a transparent full-frame PNG (w x h) at `ratio` output pixels per stage unit, at
// an animation frame: its picture from the caption painter, placed and animated as in the preview
// (textBitmap). Empty on failure.
const renderTextToPNG = async (item: Partial<TextClip>, w: number, h: number, ratio: number, frame: Readonly<TextFrame> = REST_FRAME): Promise<Uint8Array> => {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    drawTextClip(canvas.getContext('2d')!, item, ratio, frame, clipOpacity(item));
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    return blob ? new Uint8Array(await blob.arrayBuffer()) : new Uint8Array(0);
  } catch (err) {
    console.error('[renderTextToPNG]', err);
    return new Uint8Array(0);
  }
};

// The whole render in FFmpeg: fetches each clip into FFmpeg's file system and hands it to the
// command builder (exportGraph), then runs FFmpeg. Used for GIFs, and for MP4s when the browser
// can't encode them itself.
const exportWithFFmpeg = async (
  items: Clip[] = [],
  durationMs = 7000,
  canvasAspectRatio = 16 / 9,
  canvasDimensions: { width: number; height: number } = { width: 800, height: 600 },
  layoutId: string | null = null,
  onProgress: ExportProgressHandler = () => {},
  { format = 'mp4', backgroundColor = '#ffffff', download = true, resolution = 720, videoHeader = null, videoFooter = null, videoFrame = null }: ExportOptions = {},
): Promise<ExportResult> => {
  const isGifOut = format === 'gif';
  try {
    cancelRequested = false;
    // onProgress(percent 0..100, { phase: 'preparing' | 'rendering', etaSec })
    let phaseStart = performance.now();
    const report = (phase: ExportPhase, fraction: number) => onProgress(overallPercent(phase, fraction), { phase, etaSec: etaSeconds(performance.now() - phaseStart, fraction) });
    const checkCancel = () => { if (cancelRequested) throw new ExportCancelledError(); };
    report('preparing', 0);
    const ff = await loadFFmpeg();
    checkCancel();

    const safeDurationMs = (typeof durationMs === 'number' && !isNaN(durationMs) && durationMs > 0) ? durationMs : 7000;
    const { width: canvasW, height: canvasH } = outputSize(canvasAspectRatio, resolution);
    const canvasWidthRef = (canvasDimensions && typeof canvasDimensions.width === 'number' && canvasDimensions.width > 0) ? canvasDimensions.width : 800;
    const konvaRatio = canvasW / canvasWidthRef;

    const graph = createExportGraph({ width: canvasW, height: canvasH, durationMs: safeDurationMs, backgroundColor, gifOut: isGifOut });
    const filesToDelete: string[] = [];
    const writeFile = async (name: string, data: Uint8Array) => {
      await ff.writeFile(name, data);
      filesToDelete.push(name);
    };
    const fileOf = clipFiles(ff, writeFile);

    // With a meme style's frame, the clips and photos under the bars are placed fitted to it (as the
    // preview's group, utils/videoFrame).
    const fit = frameFit(videoFrame, videoHeader, videoFooter, canvasWidthRef, canvasWidthRef / (canvasAspectRatio || 16 / 9));
    const visualItems = items
      .filter((item): item is VisualClip => !item.hidden && isVisual(item))
      .map((item) => (fit && underBands(item) ? fitUnderFrame(item, fit) : item));
    // Auto captions share one image-sequence input (see captionTrack); other text is one input each.
    const { track: captionTrack, rest: textItems } = splitCaptionTrack(items.filter((item): item is TextClip => !item.hidden && item.type === 'text'));
    const audioItems = items.filter((item): item is AudioClip => !item.hidden && item.type === 'audio');

    // Preparing progress: one step per clip as its input is fetched or drawn.
    const prepTotal = Math.max(1, items.filter((i) => !i.hidden && i.type !== 'audio').length + (isGifOut ? 0 : audioItems.length));
    let prepDone = 0;
    const prepStep = () => {
      checkCancel();
      report('preparing', prepDone / prepTotal);
      prepDone++;
    };

    // One photo, video or sticker. Clips that fail to load are left out.
    const addVisual = async (item: VisualClip) => {
      if (!item.url) return;
      const isVideo = item.type === 'video';
      // Animated GIF stickers are timed like video (they start playing at the clip's start).
      const isGif = !isVideo && ((item.type === 'sticker' && item.isGif) || isGifUrl(item.url));
      if (isVideo) {
        const file = await fileOf(item.url, `input_${graph.nextIndex}.mp4`, { withSound: !item.muted && !isGifOut });
        if (file) graph.addVisual(item, { fileName: file.name, kind: 'video', hasAudio: file.hasAudio, mono: file.mono, ratio: konvaRatio, items });
        return;
      }

      let fileData: Uint8Array | null | undefined;
      // A framed photo's box grows to hold its frame (photoLookFile).
      let placed: VisualClip = item;
      try {
        if (item.type === 'image' && (hasPhotoPicture(item) || isPhotoFramed(item))) {
          // Its filter, background blur and frame, drawn as in the preview.
          const look = await photoLookFile(item);
          fileData = look?.data;
          // The patch only moves and sizes the box (and drops a crop it baked in).
          if (look) placed = { ...item, ...look.patch } as ImageClip;
        } else if (hasStickerLook(item)) {
          // Its die-cut border and shadow, drawn as in the preview.
          const look = await stickerLookFile(item.url, item);
          fileData = look?.data;
          if (look) placed = { ...item, ...look.patch } as StickerClip;
        } else if (item.url.startsWith('data:image/svg') || item.url.toLowerCase().endsWith('.svg')) {
          const { w, h } = visualSize(item, konvaRatio);
          fileData = await rasterizeSvg(item.url, w, h);
        } else {
          fileData = await fetchFile(item.url);
        }
      } catch (err) {
        console.warn(`[FFmpeg Export] Could not fetch visual item from ${item.url}:`, err);
        return;
      }
      if (!fileData || fileData.byteLength === 0) return;

      const n = graph.nextIndex;
      const fileName = isGif ? `input_${n}.gif` : `input_${n}.png`;
      await writeFile(fileName, fileData);
      graph.addVisual(placed, { fileName, kind: isGif ? 'gif' : 'still', ratio: konvaRatio, items });
    };

    // Text goes in as full-canvas PNGs for exact fonts, stroke and rotation; animated text is a run
    // of stills (pop, typewriter) or one still moved by overlay expressions (shake).
    await loadTextFonts([...textItems, ...captionTrack]);
    const addText = async (item: TextClip) => {
      for (const still of textStills(item, safeDurationMs, konvaRatio)) {
        const fileName = `text_${graph.nextIndex}.png`;
        const pngData = await renderTextToPNG(item, canvasW, canvasH, konvaRatio, still.frame);
        if (!pngData || pngData.byteLength === 0) continue;
        await writeFile(fileName, pngData);
        graph.addStill(fileName, still.position, still.enable);
      }
    };

    // The header and footer bars as one full-canvas still.
    const addBands = async () => {
      const url = bandsImage(videoHeader, videoFooter, canvasW, canvasH, konvaRatio, videoFrame);
      if (!url) return;
      const fileName = `bands_${graph.nextIndex}.png`;
      await writeFile(fileName, new Uint8Array(await (await fetch(url)).arrayBuffer()));
      graph.addStill(fileName);
    };

    // Everything visible, bottom to top in the same order as the preview (the bars over the clips
    // and photos, under stickers and text).
    for (const item of withBands(drawOrder([...visualItems, ...textItems]), bandsOn(videoHeader, videoFooter, videoFrame))) {
      if (item === BANDS) {
        await addBands();
        continue;
      }
      prepStep();
      if (item.type === 'text') await addText(item);
      else await addVisual(item);
    }

    // Auto captions on top: every frame as a full-canvas PNG, played back as one concat input.
    if (captionTrack.length > 0) {
      const frames = captionFrames(captionTrack);
      const files: string[] = [];
      for (const [i, f] of frames.entries()) {
        if (i === 0 || frames[i - 1].item !== f.item) prepStep();
        const fileName = `cap_${i}.png`;
        await writeFile(fileName, await renderTextToPNG(f.item, canvasW, canvasH, konvaRatio, f.frame));
        files.push(fileName);
      }
      const blank = 'cap_blank.png';
      await writeFile(blank, await renderTextToPNG({ text: ' ', stroke: 'transparent', color: 'transparent' }, canvasW, canvasH, konvaRatio));
      await writeFile('captions.txt', new TextEncoder().encode(concatList(frames, files, blank, safeDurationMs)));
      graph.addCaptionTrack('captions.txt');
    }

    // The multi-panel layout's divider lines, over everything.
    const gridDataUrl = layoutId ? generateGridImage(layoutId, canvasW, canvasH) : null;
    if (gridDataUrl) {
      try {
        const res = await fetch(gridDataUrl);
        const fileData = new Uint8Array(await res.arrayBuffer());
        if (fileData.byteLength > 0) {
          const fileName = `grid_${graph.nextIndex}.png`;
          await writeFile(fileName, fileData);
          graph.addStill(fileName);
        }
      } catch (err) {
        console.warn('[FFmpeg Export] Grid layout generation skipped:', err);
      }
    }

    // Standalone sounds (effects, music, voiceovers). GIFs are silent.
    for (const item of audioItems) {
      if (!isGifOut) prepStep();
      if (!item.url || isGifOut) continue;
      // Recordings and uploads are blob: URLs with no extension; their stored type names the file.
      const file = await fileOf(item.url, `audio_${graph.nextIndex}.${audioExtension(item)}`, { withSound: true });
      if (file?.hasAudio) graph.addAudio(item, file.name, { duckUnder: voiceSpans(items), mono: file.mono });
    }

    const { command, outputFileName, durationSec } = graph.finish({ resolution });

    if (import.meta.env?.DEV) console.log("[FFmpeg Command]", command.join(' '));
    checkCancel();
    phaseStart = performance.now();
    report('rendering', 0);
    const onLog = ({ message }: { message: string }) => {
      const t = parseFfmpegTime(message);
      if (t !== null) report('rendering', t / durationSec);
    };
    ff.on('log', onLog);
    let retCode: number;
    try {
      retCode = await runFFmpeg(ff, command);
    } catch (e) {
      if (cancelRequested) throw new ExportCancelledError();
      throw e;
    } finally {
      try { ff.off('log', onLog); } catch { /* terminated */ }
    }
    if (retCode !== 0) {
      throw new Error(`FFmpeg command failed with code ${retCode}. Check browser console for logs.`);
    }

    report('rendering', 1);

    // Read and clean up
    const data = await ff.readFile(outputFileName);
    const blob = new Blob([(data as Uint8Array<ArrayBuffer>).buffer], { type: isGifOut ? 'image/gif' : 'video/mp4' });
    const fileName = exportFileName(isGifOut ? 'gif' : 'mp4');

    try {
      if (download) downloadBlob(blob, fileName);
    } finally {
      for (const f of filesToDelete) {
         try { await ff.deleteFile(f); } catch { /* already gone */ }
      }
      try { await ff.deleteFile(outputFileName); } catch { /* already gone */ }
    }

    // The caller can share or save the file itself (pass download: false).
    return { blob, fileName };
  } catch (error) {
    if (cancelRequested || error instanceof ExportCancelledError) throw new ExportCancelledError();
    console.error('[FFmpeg Export] failed:', error, `\nLast FFmpeg output:\n${recentLog.slice(-20).join('\n')}`);
    if (error instanceof Error) {
      throw error;
    } else {
      throw new Error(typeof error === 'string' ? error : JSON.stringify(error), { cause: error });
    }
  }
};

const safeDuration = (ms: unknown): number => ((typeof ms === 'number' && !isNaN(ms) && ms > 0) ? ms : 7000);

// An exported file's name, from when it was made: meme-2026-11-06-143205.mp4.
export const exportFileName = (ext: string, date = new Date()): string => {
  const two = (n: number) => String(n).padStart(2, '0');
  const day = `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  return `meme-${day}-${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}.${ext}`;
};

// The finished file, saved straight away unless the caller shares or saves it itself.
const deliver = (data: Uint8Array, download: boolean, gif = false): ExportResult => {
  const blob = new Blob([data as Uint8Array<ArrayBuffer>], { type: gif ? 'image/gif' : 'video/mp4' });
  const fileName = exportFileName(gif ? 'gif' : 'mp4');
  if (download) downloadBlob(blob, fileName);
  return { blob, fileName };
};

// Mixes the clips' sound onto an encoded, silent picture with FFmpeg (the picture is copied, not
// re-encoded). onProgress gets 0..1 through the mix.
const mixSound = async (picture: Uint8Array, sounds: (VideoClip | AudioClip)[], { width, height, durationMs, onProgress, checkCancel }: {
  width: number;
  height: number;
  durationMs: number;
  onProgress: (fraction: number) => void;
  checkCancel: () => void;
}): Promise<Uint8Array> => {
  const ff = await loadFFmpeg();
  checkCancel();
  const graph = createExportGraph({ width, height, durationMs, encodedVideo: 'picture.mp4' });
  const files: string[] = [];
  const write = async (name: string, data: Uint8Array) => {
    await ff.writeFile(name, data);
    files.push(name);
  };
  try {
    await write('picture.mp4', picture);
    const fileOf = clipFiles(ff, write);
    for (const item of sounds) {
      checkCancel();
      // Recordings and uploads are blob: URLs with no extension; their stored type names the file.
      const name = item.type === 'video' ? `input_${graph.nextIndex}.mp4` : `audio_${graph.nextIndex}.${audioExtension(item)}`;
      const file = await fileOf(item.url, name, { withSound: true });
      if (!file?.hasAudio) continue;
      if (item.type === 'video') graph.addVideoSoundtrack(item, file.name, file.mono);
      else graph.addAudio(item, file.name, { duckUnder: voiceSpans(sounds), mono: file.mono });
    }
    const { command, outputFileName, durationSec } = graph.finish();
    if (import.meta.env?.DEV) console.log('[FFmpeg mix]', command.join(' '));
    const onLog = ({ message }: { message: string }) => {
      const t = parseFfmpegTime(message);
      if (t !== null) onProgress(t / durationSec);
    };
    ff.on('log', onLog);
    let retCode: number;
    try {
      retCode = await runFFmpeg(ff, command);
    } catch (e) {
      if (cancelRequested) throw new ExportCancelledError();
      throw e;
    } finally {
      try { ff.off('log', onLog); } catch { /* terminated */ }
    }
    if (retCode !== 0) throw new Error(`FFmpeg sound mix failed with code ${retCode}`);
    files.push(outputFileName);
    return (await ff.readFile(outputFileName)) as Uint8Array;
  } finally {
    for (const f of files) {
      try { await ff.deleteFile(f); } catch { /* already gone */ }
    }
  }
};

// A GIF's size: GIF_MAX_SIDE on its longer side.
const gifSize = (aspect: number): { width: number; height: number } => {
  const { width, height } = outputSize(aspect, 720);
  const k = GIF_MAX_SIDE / Math.max(width, height);
  return { width: Math.round((width * k) / 2) * 2, height: Math.round((height * k) / 2) * 2 };
};

// An MP4 drawn frame by frame with the preview's own renderer and encoded by the browser
// (webCodecsExport), with the sound mixed in by FFmpeg (skipped, with FFmpeg never loaded, when
// the project is silent). A GIF drawn the same way and written as it is drawn (projectGif).
const exportFrameByFrame = async (
  items: Clip[],
  durationMs: number,
  canvasAspectRatio: number,
  layoutId: string | null,
  onProgress: ExportProgressHandler,
  { format = 'mp4', backgroundColor = '#ffffff', download = true, resolution = 720, layoutSlots = [], videoHeader = null, videoFooter = null, videoFrame = null }: ExportOptions = {},
): Promise<ExportResult> => {
  const gif = format === 'gif';
  cancelRequested = false;
  let phaseStart = performance.now();
  const report = (phase: ExportPhase, fraction: number) => onProgress(overallPercent(phase, fraction), { phase, etaSec: etaSeconds(performance.now() - phaseStart, fraction) });
  const checkCancel = () => { if (cancelRequested) throw new ExportCancelledError(); };
  report('preparing', 0);

  const safeDurationMs = safeDuration(durationMs);
  const aspect = (typeof canvasAspectRatio === 'number' && canvasAspectRatio > 0) ? canvasAspectRatio : 16 / 9;
  const { width, height } = gif ? gifSize(aspect) : outputSize(aspect, resolution);
  const sounds = gif ? [] : items.filter((i): i is VideoClip | AudioClip => (i.type === 'video' || i.type === 'audio') && !i.hidden && !i.muted && Boolean(i.url));
  // With sound to mix, drawing the picture is most of the work and the mix the last 10%.
  const pictureShare = sounds.length ? 0.9 : 1;

  const encode = gif ? (await import('./projectGif')).encodeProjectGif : (await import('./webCodecsExport')).encodeProjectVideo;
  const picture = await encode({
    items, width, height, aspect, durationMs: safeDurationMs, backgroundColor, layoutId, layoutSlots, videoHeader, videoFooter, videoFrame,
    onLoaded: () => {
      report('preparing', 1);
      phaseStart = performance.now();
    },
    onFrame: (done, total) => report('rendering', (done / total) * pictureShare),
    isCancelled: () => cancelRequested,
  });
  checkCancel();
  const after = (f: number) => report('rendering', pictureShare + (1 - pictureShare) * Math.min(1, f));
  const file = sounds.length ? await mixSound(picture, sounds, { width, height, durationMs: safeDurationMs, checkCancel, onProgress: after }) : picture;
  report('rendering', 1);
  return deliver(file, download, gif);
};

// Renders the project to an MP4 (or, with format 'gif', a silent GIF) and returns { blob, fileName }.
// Both are drawn frame by frame with the preview's own renderer, the MP4 where the browser can encode
// one (WebCodecs); otherwise, or if that fails part-way, FFmpeg renders the whole thing. A project with
// background removal is drawn frame by frame only (FFmpeg can't do it), so it fails with a message
// rather than lose it. Options: { format, resolution,
// backgroundColor, download, layoutSlots, encoder: 'auto' | 'ffmpeg' }.
export const exportVideoFFmpeg = async (
  items: Clip[] = [],
  durationMs = 7000,
  canvasAspectRatio = 16 / 9,
  canvasDimensions: { width: number; height: number } = { width: 800, height: 600 },
  layoutId: string | null = null,
  onProgress: ExportProgressHandler = () => {},
  options: ExportOptions = {},
): Promise<ExportResult> => {
  const { format = 'mp4', resolution = 720, encoder = 'auto' } = options;
  const frameOnly = items.some(needsFrameRenderer);
  if (frameOnly && encoder === 'ffmpeg') throw new Error(NEEDS_FRAME_RENDERER);
  if (encoder !== 'ffmpeg') {
    const { width, height } = outputSize(canvasAspectRatio, resolution);
    if (format === 'gif' || await (await import('./webCodecsExport')).canEncodeMp4(width, height)) {
      try {
        return await exportFrameByFrame(items, durationMs, canvasAspectRatio, layoutId, onProgress, options);
      } catch (error) {
        if (cancelRequested || error instanceof ExportCancelledError) throw new ExportCancelledError();
        if (frameOnly) throw error;
        console.warn('[export] Frame-by-frame export failed; rendering with FFmpeg instead.', error);
      }
    }
    if (frameOnly) throw new Error(NEEDS_FRAME_RENDERER);
  }
  try {
    return await exportWithFFmpeg(items, durationMs, canvasAspectRatio, canvasDimensions, layoutId, onProgress, options);
  } catch (error) {
    // A crashed FFmpeg has been replaced by now: one more try on a fresh one.
    if (!(error instanceof FFmpegCrashedError) || cancelRequested) throw error;
    console.warn('[export] FFmpeg crashed; trying once more with a fresh FFmpeg.', error);
    return exportWithFFmpeg(items, durationMs, canvasAspectRatio, canvasDimensions, layoutId, onProgress, options);
  }
};
