import type { MakerPick } from '../makers/MakerPicks';
import ClipThumb from './ClipThumb';
import type { VideoClip } from './useVideoClips';

export const clipLength = (c: VideoClip) => `${Math.max(1, Math.round(c.durationMs / 1000))}s`;

/** The best clips as the makers' pages show them, to start from (makers/MakerPicks). */
export const clipPicks = (clips: VideoClip[] | null, count = 6): MakerPick[] =>
  (clips ?? []).slice(0, count).map((c) => ({ id: c.id, name: c.name, picture: <ClipThumb clip={c} eager />, tag: clipLength(c) }));
