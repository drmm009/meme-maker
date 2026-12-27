import { useEditorStore } from '../../store/useVideoEditorStore';
import { STAGE_WIDTH } from '../../model/videoProject';
import { inSlot, itemCentre, pictureArea } from '../../utils/videoPanels';

const isMedia = (i: { type: string }) => i.type === 'video' || i.type === 'image' || i.type === 'sticker';

/** Whether the video is still empty: no clip, photo or sticker, no text on the picture, and no grid. */
export function useBlankVideo(): boolean {
  return useEditorStore((s) => {
    const stageH = STAGE_WIDTH / (s.canvasAspectRatio || 16 / 9);
    if (s.layoutId && s.layoutId !== '1-panel' && (s.layoutSlots || []).length > 1) return false;
    if (s.items.some(isMedia)) return false;
    const picture = pictureArea(s.videoHeader, s.videoFooter, STAGE_WIDTH, stageH);
    return !s.items.some((i) => i.type === 'text' && inSlot(picture, itemCentre(i)));
  });
}
