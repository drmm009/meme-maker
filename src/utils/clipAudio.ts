// Audio for speech recognition: the heard part of each clip, as 16 kHz mono samples.
// What these read of a timeline clip (model/videoProject's Clip, or a part of one).
export interface HeardClip {
  type: string;
  startMs: number;
  endMs: number;
  url?: string;
  hidden?: boolean;
  muted?: boolean;
  volume?: number;
  isVoiceover?: boolean;
  isFreeze?: boolean;
  trimStartMs?: number;
  playbackRate?: number;
}

// A clip whose sound is heard: a video, or a voiceover.
export type SpeechClip = HeardClip & { url: string };

export const SPEECH_RATE = 16000;

// Clips whose speech becomes captions: videos and voiceovers that are heard.
export const speechClips = <T extends HeardClip>(items: readonly T[]): (T & SpeechClip)[] => items
  .filter((i): i is T & SpeechClip => !i.hidden && !i.muted && (i.volume ?? 1) > 0 && Boolean(i.url) && !i.isFreeze
    && (i.type === 'video' || (i.type === 'audio' && Boolean(i.isVoiceover))))
  .sort((a, b) => a.startMs - b.startMs);

// The section of the source footage a clip plays, in source seconds.
export const sourceWindow = (item: SpeechClip): { from: number; to: number } => {
  const rate = item.playbackRate || 1;
  const from = (item.trimStartMs || 0) / 1000;
  return { from, to: from + ((item.endMs - item.startMs) * rate) / 1000 };
};

// Seconds into the extracted window -> timeline ms.
export const toTimelineMs = (item: SpeechClip, sec: number): number => item.startMs + (sec * 1000) / (item.playbackRate || 1);

// Mono mix of a decoded buffer's samples between from and to (seconds), resampled to 16 kHz.
const resample = async (buffer: AudioBuffer, from: number, to: number): Promise<Float32Array> => {
  const start = Math.max(0, from);
  const end = Math.min(buffer.duration, to);
  const length = Math.max(1, Math.ceil((end - start) * SPEECH_RATE));
  const ctx = new OfflineAudioContext(1, length, SPEECH_RATE);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(ctx.destination);
  src.start(0, start, end - start);
  const rendered = await ctx.startRendering();
  return rendered.getChannelData(0);
};

const decodeWithWebAudio = async (url: string): Promise<AudioBuffer> => {
  const data = await (await fetch(url)).arrayBuffer();
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  try {
    return await ctx.decodeAudioData(data);
  } finally {
    ctx.close?.();
  }
};

// Some containers (WebM on Safari, for one) do not decode in Web Audio; FFmpeg reads them instead.
const extractWithFFmpeg = async (item: SpeechClip, from: number, to: number): Promise<Float32Array> => {
  const { loadFFmpeg, runFFmpeg } = await import('./ffmpegExport');
  const { fetchFile } = await import('@ffmpeg/util');
  const ff = await loadFFmpeg();
  const input = `speech_in_${Date.now()}`;
  const output = `${input}.pcm`;
  await ff.writeFile(input, await fetchFile(item.url));
  try {
    await runFFmpeg(ff, ['-ss', from.toFixed(3), '-t', (to - from).toFixed(3), '-i', input, '-vn', '-ac', '1', '-ar', String(SPEECH_RATE), '-f', 'f32le', output]);
    const bytes = await ff.readFile(output) as Uint8Array;
    return new Float32Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 4)).slice();
  } finally {
    await ff.deleteFile(input).catch(() => {});
    await ff.deleteFile(output).catch(() => {});
  }
};

export const clipSpeechAudio = async (item: SpeechClip): Promise<Float32Array> => {
  const { from, to } = sourceWindow(item);
  try {
    const buffer = await decodeWithWebAudio(item.url);
    return await resample(buffer, from, to);
  } catch {
    return extractWithFFmpeg(item, from, to);
  }
};
