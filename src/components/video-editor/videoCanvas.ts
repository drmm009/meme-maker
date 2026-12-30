import { useEditorStore } from '../../store/useVideoEditorStore';
import { bandsOn } from '../../utils/videoBands';
import type { VideoBand } from '../../utils/videoBands';
import { inSlot, itemCentre, pictureArea } from '../../utils/videoPanels';
import { STAGE_WIDTH } from '../../model/videoProject';
import { reflowPanels } from './preview/previewMath';

// The canvas taking a video's own shape: a video template, or the first video from a link or the
// phone, fills the canvas instead of sitting in the 4:3 default with bars around it.

// Common shapes a video is "really" in (a 1280x720 file is 16:9); anything else keeps its own.
const COMMON = [1, 4 / 3, 3 / 4, 9 / 16, 16 / 9, 4 / 5];
const MIN_ASPECT = 0.5;
const MAX_ASPECT = 2.4;

// The canvas shape for a video of this size (width / height), or null if its size is unknown.
export const canvasAspectFor = (width?: number, height?: number): number | null => {
  if (!width || !height || !Number.isFinite(width / height)) return null;
  const aspect = Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, width / height));
  return COMMON.find((c) => Math.abs(c - aspect) / c < 0.015) ?? aspect;
};

interface StoreLike {
  items: { type: string; width?: number; height?: number }[];
  layoutSlots?: unknown[];
  videoHeader?: VideoBand;
  videoFooter?: VideoBand;
  // The shape was picked, on Choose Canvas Layout or in the size menu: the first clip doesn't change it.
  canvasShapePicked?: boolean;
}
const store = () => useEditorStore.getState() as unknown as StoreLike;

// The canvas in another shape, what is on it kept in its place.
function changeCanvasShape(newRatio: number) {
  const s = useEditorStore.getState();
  const oldRatio = s.canvasAspectRatio;
  // No grid: what's in the picture (between any bars) moves with it, clips and photos keeping their
  // Fit, Fill or Stretch; text in a bar moves with the bar (setCanvasAspectRatio).
  // Which is which is decided before anything moves.
  const reflowArea = !s.layoutSlots?.length && oldRatio && oldRatio !== newRatio;
  const oldH = 800 / oldRatio;
  const from = pictureArea(s.videoHeader, s.videoFooter, 800, oldH);
  const inPicture = new Set(s.items.filter((i) => inSlot(from, itemCentre(i))).map((i) => i.id));
  s.setCanvasAspectRatio(newRatio);
  if (reflowArea) {
    const newH = 800 / newRatio;
    const to = pictureArea(s.videoHeader, s.videoFooter, 800, newH);
    const items = useEditorStore.getState().items.map((i) => (inPicture.has(i.id) ? reflowPanels([i], [from], [to], oldH, newH, { wholeArea: true })[0] : i));
    useEditorStore.setState({ items });
  }
  if (s.layoutSlots?.length) {
    const oldH = STAGE_WIDTH / oldRatio;
    const newH = STAGE_WIDTH / newRatio;
    const oldArea = pictureArea(s.videoHeader, s.videoFooter, STAGE_WIDTH, oldH);
    const newArea = pictureArea(s.videoHeader, s.videoFooter, STAGE_WIDTH, newH);
    const slots = s.layoutSlots.map((slot) => ({
      ...slot,
      y: newArea.y + ((slot.y - oldArea.y) / Math.max(1, oldArea.height)) * newArea.height,
      height: (slot.height / Math.max(1, oldArea.height)) * newArea.height,
    }));
    // What's in the panels moves with them (clips and photos keep their Fit, Fill or Stretch).
    const items = reflowPanels(useEditorStore.getState().items, s.layoutSlots, slots, oldH, newH);
    useEditorStore.setState({ items });
    s.setLayoutSlots(slots);
  }
}

// Updates header/footer bands and keeps any active grid layout cleanly between them.
export function setVideoBands(nextHeader: VideoBand, nextFooter: VideoBand) {
  const s = useEditorStore.getState();
  const stageH = STAGE_WIDTH / (s.canvasAspectRatio || 16 / 9);
  const oldArea = pictureArea(s.videoHeader, s.videoFooter, STAGE_WIDTH, stageH);
  const newArea = pictureArea(nextHeader, nextFooter, STAGE_WIDTH, stageH);
  s.setVideoHeader(nextHeader);
  s.setVideoFooter(nextFooter);
  if (s.layoutSlots.length > 1 && (Math.abs(newArea.y - oldArea.y) > 0.1 || Math.abs(newArea.height - oldArea.height) > 0.1)) {
    const slots = s.layoutSlots.map((slot) => ({
      ...slot,
      y: newArea.y + ((slot.y - oldArea.y) / Math.max(1, oldArea.height)) * newArea.height,
      height: (slot.height / Math.max(1, oldArea.height)) * newArea.height,
    }));
    const items = reflowPanels(useEditorStore.getState().items, s.layoutSlots, slots, stageH, stageH);
    useEditorStore.setState({ items });
    s.setLayoutSlots(slots);
  }
}

// A shape picked in the size menu: it stays when the first clip comes in.
export function pickCanvasShape(ratio: number) {
  useEditorStore.setState({ canvasShapePicked: true });
  changeCanvasShape(ratio);
}

// Sets the canvas to the video's shape, unless the canvas is split into layout panels, has header
// or footer bars (a caption layout keeps the shape it was made in), or its shape was picked.
export function fitCanvasToVideo(width?: number, height?: number) {
  const aspect = canvasAspectFor(width, height);
  const s = store();
  if (aspect && !s.canvasShapePicked && !s.layoutSlots?.length && !bandsOn(s.videoHeader, s.videoFooter)) changeCanvasShape(aspect);
}

// True while nothing is on the canvas yet that a new canvas shape would move (a video or photo).
export const canvasIsEmpty = () => !store().items.some((i) => i.type === 'video' || i.type === 'image');

// The first video's own shape, for the canvas size menu's Original choice (null without one).
export const originalAspect = (items: StoreLike['items']): number | null => {
  const first = items.find((i) => i.type === 'video' && i.width && i.height);
  return first ? canvasAspectFor(first.width, first.height) : null;
};

// A short name for a shape, like 4:5 or 2.35:1.
export const aspectLabel = (aspect: number): string => {
  for (let h = 1; h <= 20; h++) {
    const w = aspect * h;
    if (Math.abs(w - Math.round(w)) < 0.02 && Math.round(w) <= 40) return `${Math.round(w)}:${h}`;
  }
  return aspect >= 1 ? `${aspect.toFixed(2)}:1` : `1:${(1 / aspect).toFixed(2)}`;
};
