import { useEditorStore } from '../../../store/useVideoEditorStore';
import type { Clip } from '../../../model/videoProject';

const MIN_PART_MS = 100;

// Whether the selected clip can be cut at the playhead (each part long enough to keep).
export const canSplitAt = (items: Clip[], id: string | null, playhead: number): boolean => {
  const item = items.find((i) => i.id === id);
  return Boolean(item) && playhead > item!.startMs + MIN_PART_MS && playhead < item!.endMs - MIN_PART_MS;
};

export const splitAtPlayhead = (): void => {
  const { items, activeItemId, playhead, splitItem } = useEditorStore.getState() as { items: Clip[]; activeItemId: string | null; playhead: number; splitItem: (id: string, at: number) => void };
  if (activeItemId && canSplitAt(items, activeItemId, playhead)) splitItem(activeItemId, playhead);
};
