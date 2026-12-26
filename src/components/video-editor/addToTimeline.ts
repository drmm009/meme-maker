import { useEditorStore, type NewClip } from '../../store/useVideoEditorStore';
import type { Clip } from '../../model/videoProject';
import { MAX_TIMELINE_MS } from '../../utils/clipGroup';
import { formatClock } from './timeline/timelineMath';
import { sayNote } from './videoNote';

type New<T extends Clip['type']> = Extract<NewClip, { type: T }>;

const LONGEST = `A video can be up to ${formatClock(MAX_TIMELINE_MS)} long.`;

// The clip on the timeline, or null when it had no room for it.
function add(item: NewClip): Clip | null {
  const before = new Set(useEditorStore.getState().items.map((i) => i.id));
  useEditorStore.getState().addItem(item);
  return useEditorStore.getState().items.find((i) => !before.has(i.id)) ?? null;
}

/** A video after the ones there, saying so when it doesn't fit, or not all of it. */
export function addVideo(item: New<'video'>): Clip | null {
  const clip = add(item);
  if (!clip) sayNote(`There’s no room left. ${LONGEST}`, 'error');
  else if (clip.endMs - clip.startMs < (item.durationMs ?? 0) - 1) sayNote(`The end of it is cut off. ${LONGEST}`, 'hint');
  return clip;
}

/** A sound at the playhead, saying where: with the timeline shut nothing else shows it. */
export function addSound(item: New<'audio'>, called = item.name): Clip | null {
  const clip = add(item);
  if (clip) sayNote(`${called || 'Sound'} added at ${formatClock(clip.startMs)}`);
  return clip;
}
