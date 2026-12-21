// Auto captions: transcribe the heard clips on the device and turn the words into captions.
import { chunkWords, isSpeechWord } from './captionChunks';
import { clipSpeechAudio, speechClips, toTimelineMs } from './clipAudio';
import { transcribe } from './transcriber';

import type { Clip } from '../model/videoProject';
import type { TimedText } from './captionChunks';

export interface CaptionProgress {
  phase: 'download' | 'listen';
  // 0..1, while the model downloads or a clip is heard.
  progress?: number;
  // The clip being heard (from 0), of how many.
  clip: number;
  clips: number;
}

// Resolves to the captions on the timeline, and how many clips were heard.
export async function generateCaptions(items: readonly Clip[], onProgress: (p: CaptionProgress) => void = () => {}): Promise<{ captions: TimedText[]; clips: number }> {
  const clips = speechClips(items);
  const words: TimedText[] = [];
  for (const [i, clip] of clips.entries()) {
    onProgress({ phase: 'listen', clip: i, clips: clips.length });
    const audio = await clipSpeechAudio(clip);
    const { words: heard } = await transcribe(audio, (p) => onProgress({
      phase: p.phase === 'download' ? 'download' : 'listen', progress: p.progress, clip: i, clips: clips.length,
    }));
    for (const w of heard) {
      if (!isSpeechWord(w.text)) continue;
      const startMs = toTimelineMs(clip, w.start);
      const endMs = Math.min(clip.endMs, toTimelineMs(clip, typeof w.end === 'number' && Number.isFinite(w.end) ? w.end : w.start + 0.3));
      if (startMs < clip.endMs) words.push({ text: w.text, startMs, endMs: Math.max(endMs, startMs + 1) });
    }
  }
  words.sort((a, b) => a.startMs - b.startMs);
  return { captions: chunkWords(words), clips: clips.length };
}
