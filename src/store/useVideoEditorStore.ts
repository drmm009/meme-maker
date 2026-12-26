import { create, type StateCreator, type StoreApi } from 'zustand';
import { temporal, type TemporalState } from 'zundo';
import type { Clip, ClipEffect, ClipFields, ImageClip, LayoutSlot, Media, Placed, TextClip, VideoClip, WatermarkSettings } from '../model/videoProject';
import { isEndCard, keepEndCardLast } from '../utils/brandCard';
import { HISTORY_BURST_MS, historyBurst } from '../utils/historyBurst';
import { MAX_TIMELINE_MS, duplicateGroup, shiftGroup, togglePick } from '../utils/clipGroup';
import { moveLayer as moveLayerInItems } from '../utils/layerOrder';
import { DEFAULT_VIDEO_BAND, bandRects, type VideoBand } from '../utils/videoBands';
import { endAt, heldUntil, withCopies, without, type Retimed } from '../utils/retime';
import type { VideoFrame } from '../utils/videoFrame';
import { soundStartMs, videoEndMs } from '../utils/videoLength';
import { firstEmptySlot, inSlot, itemCentre, pictureArea, textInSlot } from '../utils/videoPanels';


// An "Item" represents a single piece of media on the timeline (Video, Image, Text)
// A "Track" is a horizontal row on the timeline that holds Items.

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

// A clip being added: addItem gives it an id and, unless they're given, its times (durationMs
// long; 3 s when that's missing too).
export type NewClip = DistributiveOmit<Clip, 'id' | 'startMs' | 'endMs'> & { startMs?: number; endMs?: number; durationMs?: number };

// A change to a clip (updateItem): any clip's fields.
export type ClipPatch = ClipFields;

// Where a clip sits on the canvas (sounds aren't on it).
const placeOf = (i: Clip | NewClip): Placed => (i.type === 'audio' ? {} : i);

// Where each picked clip was when a group drag began.
type GroupStart = Record<string, { startMs: number; endMs: number }>;
type BandUpdate = VideoBand | ((band: VideoBand) => VideoBand);
// A reverse or boomerang render: its file and how long it runs.
export interface RenderedClip { url: string; durationMs: number }

export interface VideoEditorState {
  playhead: number;
  isPlaying: boolean;
  isExporting: boolean;
  exportProgress: number;
  duration: number;
  canvasAspectRatio: number;
  canvasShapePicked: boolean;
  backgroundColor: string;
  busy: string | null;
  gridOverlayUrl: string | null;
  items: Clip[];
  activeItemId: string | null;
  selectedIds: string[];
  draggingTime: number | null;
  layoutSlots: LayoutSlot[];
  layoutId: string | null;
  targetSlot: number | null;
  videoHeader: VideoBand;
  videoFooter: VideoBand;
  videoFrame: VideoFrame | null;
  watermark: WatermarkSettings | null;
  setTargetSlot: (index: number | null) => void;
  setLayoutId: (id: string | null) => void;
  setLayoutSlots: (slots: LayoutSlot[] | null | undefined) => void;
  setVideoHeader: (band: BandUpdate) => void;
  setVideoFooter: (band: BandUpdate) => void;
  setVideoFrame: (frame: VideoFrame | null) => void;
  setDraggingTime: (time: number | null) => void;
  setIsExporting: (exporting: boolean) => void;
  setExportProgress: (progress: number) => void;
  setCanvasAspectRatio: (ratio: number) => void;
  setBackgroundColor: (color: string) => void;
  setWatermark: (watermark: WatermarkSettings | null) => void;
  placeEndCard: (clip: Omit<ImageClip, 'id'> & Partial<Pick<ImageClip, 'id'>>) => void;
  setBusy: (label: string | null) => void;
  setPlayhead: (time: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setDuration: (duration: number) => void;
  setActiveItem: (id: string | null) => void;
  togglePicked: (id: string) => void;
  clearPicked: () => void;
  removeItems: (ids: string[]) => void;
  duplicateItems: (ids: string[]) => void;
  shiftItems: (from: GroupStart, deltaMs: number) => void;
  retime: (change: (items: Clip[]) => Retimed, from?: Clip[]) => void;
  setGridOverlayUrl: (url: string | null) => void;
  addItem: (item: NewClip) => void;
  removeItem: (id: string) => void;
  updateItem: (id: string, updates: ClipPatch) => void;
  splitItem: (id: string, atMs: number) => void;
  insertFreeze: (id: string, atMs: number, imageUrl: string, freezeMs?: number) => void;
  applyClipEffect: (id: string, effect: ClipEffect | null, rendered?: RenderedClip) => void;
  setAutoCaptions: (captions: Omit<TextClip, 'id'>[]) => void;
  restyleAutoCaptions: (patch: (caption: TextClip) => Partial<TextClip>) => void;
  removeAutoCaptions: () => void;
  moveLayer: (id: string, dir: 1 | -1) => void;
  duplicateItem: (id: string) => void;
  deleteItem: (id: string) => void;
  clearItems: () => void;
}

// What undo and redo restore.
export type VideoHistoryFields = Pick<VideoEditorState, 'items' | 'duration' | 'layoutId' | 'layoutSlots' | 'canvasAspectRatio'
  | 'backgroundColor' | 'watermark' | 'videoHeader' | 'videoFooter' | 'videoFrame' | 'gridOverlayUrl'>;

const MIN_SPLIT_MS = 100;
export const FREEZE_MS = 1500;

// Where a freeze frame goes for a playhead inside a clip: there, or the clip's start or end when
// the playhead is too close to an edge to split.
export const freezeCutMs = (item: { startMs: number; endMs: number }, atMs: number): number => {
  if (atMs <= item.startMs + MIN_SPLIT_MS) return item.startMs;
  if (atMs >= item.endMs - MIN_SPLIT_MS) return item.endMs;
  return atMs;
};

// The clip as it was before reverse/boomerang (its own fields when it has no effect).
export type EffectSource = Pick<VideoClip, 'url' | 'endMs'> & Partial<Pick<VideoClip, 'original' | 'trimStartMs' | 'sourceDurationMs' | 'thumbnailUrl'>>;
export const clipEffectBase = (item: EffectSource): NonNullable<VideoClip['original']> => item.original || {
  url: item.url, trimStartMs: item.trimStartMs || 0, endMs: item.endMs,
  sourceDurationMs: item.sourceDurationMs, thumbnailUrl: item.thumbnailUrl
};

// Time in the source footage shown at timeline time atMs.
export const sourceTimeMs = (item: Pick<Media, 'trimStartMs' | 'playbackRate'> & { startMs: number }, atMs: number): number => (item.trimStartMs || 0) + (atMs - item.startMs) * (item.playbackRate || 1);
const newItemId = () => `item-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

const calculateDuration = (items: Clip[] | null | undefined): number => {
  if (!items || items.length === 0) return 7000;
  const validEnds = items.map(i => i.endMs).filter(t => typeof t === 'number' && !isNaN(t) && t > 0);
  if (validEnds.length === 0) return 7000;
  const maxEnd = Math.max(...validEnds);
  const rawDuration = Math.max(7000, maxEnd + 3000);
  return Math.min(MAX_TIMELINE_MS, rawDuration);
};

const HISTORY_LIMIT = 50;
const historyOf = (state: VideoEditorState): VideoHistoryFields => ({
  items: state.items,
  duration: state.duration,
  layoutId: state.layoutId,
  layoutSlots: state.layoutSlots,
  canvasAspectRatio: state.canvasAspectRatio,
  backgroundColor: state.backgroundColor,
  watermark: state.watermark,
  videoHeader: state.videoHeader,
  videoFooter: state.videoFooter,
  videoFrame: state.videoFrame,
  gridOverlayUrl: state.gridOverlayUrl,
});
const sameHistory = (past: VideoHistoryFields, now: VideoHistoryFields) => (Object.keys(past) as (keyof VideoHistoryFields)[]).every((key) => past[key] === now[key]);

/** A change the editor makes by itself (a new clip placed once its size is known): part of the step before it, not one of
    its own. */
export function unrecorded(change: () => void): void {
  const { isTracking, pause, resume } = useEditorStore.temporal.getState();
  pause();
  try {
    change();
  } finally {
    if (isTracking) resume();
  }
}

/** A drag as one undo step, however long it takes and wherever it stops on the way: call it as the drag begins, and what
    it returns when it's over. */
export function oneStep(): () => void {
  const { temporal: history } = useEditorStore;
  const past = historyOf(useEditorStore.getState());
  history.getState().pause();
  return () => {
    history.getState().resume();
    if (sameHistory(past, historyOf(useEditorStore.getState()))) return;
    history.setState(({ pastStates }) => ({ pastStates: [...pastStates, past].slice(-HISTORY_LIMIT), futureStates: [] }));
  };
}

// A reversed (or boomerang) clip holds where it ended before, to go back to: that far from its start, wherever it goes.
function keepOriginals(prev: Clip[], next: Clip[]): Clip[] {
  if (!next.some((i) => i.type === 'video' && i.original)) return next;
  const before = new Map(prev.map((i) => [i.id, i]));
  return next.map((i) => {
    const was = before.get(i.id);
    if (i.type !== 'video' || !i.original || was?.type !== 'video' || was.original !== i.original || was.startMs === i.startMs) return i;
    return { ...i, original: { ...i.original, endMs: i.original.endMs + i.startMs - was.startMs } };
  });
}

// The clips with the times `retimed` gives them (and without the ones it leaves out); whatever else changed in them
// since the drag began stays.
const withTimes = (retimed: Clip[], now: Clip[]): Clip[] => {
  const byId = new Map(now.map((i) => [i.id, i]));
  return retimed.map((r) => {
    const item = byId.get(r.id);
    const trim = (i: ClipFields) => i.trimStartMs;
    if (!item || (item.startMs === r.startMs && item.endMs === r.endMs && trim(item) === trim(r))) return item ?? r;
    return { ...item, startMs: r.startMs, endMs: r.endMs, ...(trim(r) === undefined ? {} : { trimStartMs: trim(r) }) } as Clip;
  });
};

// Every change to the clips keeps the end card last (see keepEndCardLast).
type Creator = StateCreator<VideoEditorState, [['temporal', unknown]], []>;
type Update = Partial<VideoEditorState> | ((state: VideoEditorState) => Partial<VideoEditorState>);
const keepingEndCardLast = (creator: Creator): Creator => (set, get, api) => creator(((partial: Update, replace?: false) => set((state) => {
  const next = typeof partial === 'function' ? partial(state) : partial;
  if (!next?.items || next.items === state.items) return next;
  const items = keepEndCardLast(state.items, keepOriginals(state.items, next.items));
  return items === next.items ? next : { ...next, items, duration: calculateDuration(items) };
}, replace)) as typeof set, get, api);

// Text, stickers and photos spanning the whole video before a video was added (start to end) are
// made to span it after. Before the first video, "the whole video" is how long they all run.
const isOverlay = (i: Clip) => i.type !== 'video' && i.type !== 'audio' && !isEndCard(i);
const videoEnd = (items: Clip[]) => Math.max(0, ...items.filter(i => i.type === 'video').map(i => i.endMs).filter(Number.isFinite));
function followVideoLength(before: Clip[], after: Clip[]): Clip[] {
  const hadVideo = before.some(i => i.type === 'video');
  const prevEnd = hadVideo ? videoEnd(before) : Math.max(0, ...before.filter(isOverlay).map(i => i.endMs).filter(Number.isFinite));
  const nextEnd = videoEnd(after);
  if (!prevEnd || !nextEnd || nextEnd === prevEnd || (hadVideo && nextEnd < prevEnd)) return after;
  return after.map(i => (before.includes(i) && isOverlay(i) && (i.startMs || 0) === 0 && Math.abs(i.endMs - prevEnd) < 50 ? { ...i, endMs: nextEnd } : i));
}

export type VideoEditorStore = StoreApi<VideoEditorState> & { temporal: StoreApi<TemporalState<VideoHistoryFields>> };

/** The canvas's colour until one is picked. */
export const DEFAULT_BACKGROUND = '#ffffff';

export const useEditorStore = create<VideoEditorState>()(temporal<VideoEditorState, [], [], VideoHistoryFields>(keepingEndCardLast((set, get) => ({
  playhead: 0, // Current time in milliseconds
  isPlaying: false,
  isExporting: false,
  exportProgress: 0,
  duration: 7000, // Total project duration (7 seconds default)
  
  canvasAspectRatio: 4/3, // Default to 4:3 (Classic)
  // True when the shape was picked, on Choose Canvas Layout or in the size menu, so the first clip doesn't reshape it
  // (videoCanvas' fitCanvasToVideo). Not saved: an opened draft or saved video keeps its shape anyway.
  canvasShapePicked: false,
  backgroundColor: DEFAULT_BACKGROUND, // Canvas colour behind everything (shows around letterboxed media)
  busy: null, // Label of a long-running clip job (e.g. 'Reversing clip…'), or null
  gridOverlayUrl: null, // Transparent layout lines from Step 2
  
  items: [], // { id, type, startMs, endMs, source, x, y, scale, rotation }
  
  activeItemId: null,
  // Clips picked together on the timeline (several at once); empty when not picking.
  selectedIds: [],
  draggingTime: null, // Time to preview while dragging
  layoutSlots: [], // Geometric data for grid panels [{x,y,width,height}]
  layoutId: null, // Stores the active layout type (e.g. '2-vert')
  // The panel a grid panel's start card picked (VideoStartArea): the next photo or video added goes
  // there. Not saved, and cleared once used or when the layout changes.
  targetSlot: null,
  setTargetSlot: (index) => set({ targetSlot: index }),
  // The header and footer bars (utils/videoBands), off until switched on.
  videoHeader: DEFAULT_VIDEO_BAND,
  videoFooter: DEFAULT_VIDEO_BAND,

  // Actions
  setLayoutId: (id) => set({ layoutId: id }),
  setLayoutSlots: (slots) => set({ layoutSlots: slots || [], targetSlot: null }),
  // A value, or a function of the bar as it is.
  setVideoHeader: (band) => set((state) => ({ videoHeader: typeof band === 'function' ? band(state.videoHeader) : band })),
  setVideoFooter: (band) => set((state) => ({ videoFooter: typeof band === 'function' ? band(state.videoFooter) : band })),
  // A meme style's frame round the picture (utils/videoFrame), or null.
  videoFrame: null,
  setVideoFrame: (frame) => set({ videoFrame: frame }),
  setDraggingTime: (time) => set({ draggingTime: time }),
  setIsExporting: (exporting) => set({ isExporting: exporting }),
  setExportProgress: (progress) => set({ exportProgress: progress }),
  // A new canvas shape moves the footer bar to the new bottom; text in it moves with it.
  setCanvasAspectRatio: (ratio) => set((state) => {
    const oldH = 800 / (state.canvasAspectRatio || 4 / 3);
    const newH = 800 / ratio;
    const [oldBar] = bandRects(null, state.videoFooter, 800, oldH);
    const [newBar] = bandRects(null, state.videoFooter, 800, newH);
    if (!oldBar || !newBar || oldBar.y === newBar.y) return { canvasAspectRatio: ratio };
    const dy = newBar.y - oldBar.y;
    const items = state.items.map((i) => (i.type === 'text' && inSlot(oldBar, itemCentre(i)) ? { ...i, y: (i.y ?? 0) + dy } : i));
    return { canvasAspectRatio: ratio, items };
  }),
  setBackgroundColor: (color) => set({ backgroundColor: color }),
  // A handle in a corner for the whole video ({ text, corner }), or null.
  watermark: null,
  setWatermark: (watermark) => set({ watermark }),
  // Adds the end card after everything else, or redraws the one there (and moves it to the end).
  placeEndCard: (clip) => set((state) => {
    const current = state.items.find((i): i is ImageClip => i.type === 'image' && Boolean(i.endCard));
    const items: Clip[] = current
      ? state.items.map((i) => (i === current ? { ...i, ...clip } as ImageClip : i))
      : [...state.items, { ...clip, id: newItemId(), rotation: 0, playbackRate: 1 } as ImageClip];
    return { items, duration: calculateDuration(items) };
  }),
  setBusy: (label) => set({ busy: label }),
  // Never past the end of the video: what's there isn't in it.
  setPlayhead: (time) => set((state) => ({ playhead: Math.max(0, Math.min(time, videoEndMs(state.items) || state.duration)) })),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setDuration: (duration) => set({ duration: Math.min(MAX_TIMELINE_MS, duration) }),
  
  setActiveItem: (id) => set({ activeItemId: id, selectedIds: [] }),
  // Adds or removes a clip from the picked set (the selected clip comes along on the first tap).
  togglePicked: (id) => set((state) => ({ selectedIds: togglePick(state.selectedIds, id, state.activeItemId), activeItemId: null })),
  clearPicked: () => set({ selectedIds: [] }),
  // What played after a video taken away closes up behind it (utils/retime).
  removeItems: (ids) => set((state) => {
    const { items, at } = without(state.items, ids);
    return { items, selectedIds: [], activeItemId: state.activeItemId && ids.includes(state.activeItemId) ? null : state.activeItemId, duration: calculateDuration(items), playhead: at(state.playhead) };
  }),
  // The copies go right after what's picked: the rest moves along when there are videos among it.
  duplicateItems: (ids) => set((state) => {
    const moved = withCopies(state.items, ids, newItemId, MAX_TIMELINE_MS);
    if (moved) return moved.copies.length ? { items: moved.items, selectedIds: moved.copies.map((i) => i.id), duration: calculateDuration(moved.items), playhead: moved.at(state.playhead) } : {};
    const { items, ids: copies } = duplicateGroup(state.items, ids, newItemId);
    return { items, selectedIds: copies, duration: calculateDuration(items) };
  }),
  // Moves picked clips together: `from` holds where each was when the drag began.
  shiftItems: (from, deltaMs) => set((state) => {
    const items = shiftGroup(state.items, from, deltaMs);
    return { items, duration: calculateDuration(items) };
  }),
  // Changes the clips' times together (utils/retime), the playhead keeping to the moment it was on. Along a drag each
  // change starts over from the clips as they were when it began (`from`), and the playhead stays put.
  retime: (change, from) => set((state) => {
    const { items: retimed, at } = change(from ?? state.items);
    const items = from ? withTimes(retimed, state.items) : retimed;
    if (items === state.items) return {};
    return { items, duration: calculateDuration(items), ...(from ? {} : { playhead: at(state.playhead) }) };
  }),
  setGridOverlayUrl: (url) => set({ gridOverlayUrl: url }),
  
  addItem: (item) => set((state) => {
    // A panel picked on its start card, else the first empty one (nothing given to it, nothing
    // with its middle there: utils/videoPanels).
    const at = placeOf(item);
    let slotIndex = at.slotIndex;
    const targeted = slotIndex === undefined && (item.type === 'image' || item.type === 'video')
      && state.targetSlot !== null && Number.isInteger(state.targetSlot) && state.targetSlot < state.layoutSlots.length;
    if (targeted) slotIndex = state.targetSlot ?? undefined;
    const emptySlot = firstEmptySlot(state.items, state.layoutSlots);
    if (slotIndex === undefined && (item.type === 'image' || item.type === 'video') && state.layoutSlots.length > 0) {
      if (state.layoutSlots.length === 1) {
        if (!state.items.some(i => placeOf(i).slotIndex === 0)) slotIndex = 0;
      } else if (emptySlot !== undefined) {
        slotIndex = emptySlot;
      } else {
        // No panel is empty: the first one without a clip or photo of its own.
        const free = state.layoutSlots.findIndex((_, i) => !state.items.some(it => placeOf(it).slotIndex === i));
        if (free !== -1) slotIndex = free;
      }
    }
    // In a grid, new text sits centred in the first empty panel (its font made smaller to fit), and
    // a new sticker starts there. Otherwise new text sits in the middle of the picture, between any
    // header and footer bars, each next one a little lower.
    let place: { x?: number; y?: number; fontSize?: number; startSlot?: number } = {};
    const emptyPanel = at.x === undefined && emptySlot !== undefined ? state.layoutSlots[emptySlot] : null;
    if (emptyPanel && item.type === 'text') place = textInSlot(item, emptyPanel);
    if (emptyPanel && item.type === 'sticker' && !item.isPositioned) place = { startSlot: emptySlot };
    if (!emptyPanel && item.type === 'text' && at.x === undefined) {
      const area = pictureArea(state.videoHeader, state.videoFooter, 800, 800 / (state.canvasAspectRatio || 16 / 9));
      const texts = state.items.filter(i => i.type === 'text').length;
      const step = (texts % 4) * 40;
      place = textInSlot(item, { ...area, y: area.y + step, height: Math.max(40, area.height - step) });
    }

    // Videos join the end of the main sequence (in a multi-panel layout they play side by side
    // from the playhead instead); sounds go at the playhead, or where they're still heard. An explicit startMs wins.
    let startMs = item.type === 'audio' ? soundStartMs(state.items, state.playhead, item.durationMs || 3000) : state.playhead;
    if (Number.isFinite(item.startMs) && (item.type === 'video' || item.type === 'audio')) {
      startMs = item.startMs as number;
    } else if (item.type === 'video' && slotIndex === undefined) {
      const sequenceEnds = state.items.filter(i => i.type === 'video' && i.slotIndex === undefined).map(i => i.endMs).filter(t => Number.isFinite(t));
      startMs = sequenceEnds.length > 0 ? Math.max(...sequenceEnds) : 0;
    }
    // No room left: a video can be so long.
    if (item.type === 'video' && startMs > MAX_TIMELINE_MS - MIN_SPLIT_MS) return {};
    let endMs = startMs + (item.durationMs || 3000);

    if (item.type !== 'video' && item.type !== 'audio') {
      const videos = state.items.filter(i => i.type === 'video');
      const validVideoEnds = videos.map(v => v.endMs).filter(t => typeof t === 'number' && !isNaN(t) && t > 0);
      const maxVideoEnd = validVideoEnds.length > 0 ? Math.max(...validVideoEnds) : 0;
      startMs = 0; // Cover whole timeline by default
      if (maxVideoEnd > 0) {
        endMs = maxVideoEnd;
      } else {
        // Not over the end card: new text and stickers cover the video, not its closing card.
        const validEnds = state.items.filter(i => !isEndCard(i)).map(i => i.endMs).filter(t => typeof t === 'number' && !isNaN(t) && t > 0);
        const maxEnd = validEnds.length > 0 ? Math.max(...validEnds) : 7000;
        endMs = maxEnd > 0 ? maxEnd : 7000;
      }
    }
    
    endMs = Math.min(MAX_TIMELINE_MS, Number.isFinite(endMs) ? endMs : 7000);

    const visualItems = state.items.filter(i => i.type === 'text' || i.type === 'sticker' || i.type === 'image');
    const offset = (visualItems.length % 6) * 35;
    const defaultX = at.x !== undefined ? at.x : (place.x ?? (50 + offset));
    const defaultY = at.y !== undefined ? at.y : (place.y ?? (50 + offset));

    const media = item.type === 'video' || item.type === 'audio';
    let newItems: Clip[] = [...state.items, {
      ...item,
      id: newItemId(),
      startMs: startMs,
      endMs: endMs,
      x: defaultX, y: defaultY, scale: 1, rotation: 0,
      slotIndex,
      ...(place.startSlot !== undefined ? { startSlot: place.startSlot } : {}),
      ...(place.fontSize ? { fontSize: place.fontSize } : {}),
      playbackRate: 1,
      muted: false,
      thumbnailUrl: ('thumbnailUrl' in item && item.thumbnailUrl) || null,
      // Length of the source media, so trims can stop at its real start and end.
      sourceDurationMs: (media ? item.sourceDurationMs : undefined) ?? (media ? item.durationMs : undefined)
    } as Clip];

    // A new video sets how long the video runs: text, stickers and photos that ran the whole of it
    // so far (from the start to its end, or to the 7 s placeholder before the first video) follow
    // the new length, so a caption layout's captions last as long as its clip.
    if (item.type === 'video') newItems = followVideoLength(state.items, newItems);
    // A sound that ends just after the video is heard out over its last picture.
    if (item.type === 'audio') newItems = heldUntil(newItems, videoEndMs(state.items), endMs);

    return {
      targetSlot: null,
      duration: calculateDuration(newItems),
      items: newItems
    };
  }),

  removeItem: (id) => set((state) => {
    const { items, at } = without(state.items, [id]);
    return {
      items,
      activeItemId: state.activeItemId === id ? null : state.activeItemId,
      duration: calculateDuration(items),
      playhead: at(state.playhead)
    };
  }),
  
  updateItem: (id, updates) => set((state) => {
    const newItems = state.items.map(item => item.id === id ? { ...item, ...updates } as Clip : item);
    return {
      items: newItems,
      duration: calculateDuration(newItems)
    };
  }),

  // Cut a clip in two at atMs; the right half continues the same footage and becomes selected.
  splitItem: (id, atMs) => set((state) => {
    const index = state.items.findIndex(i => i.id === id);
    const item = state.items[index];
    if (!item || atMs <= item.startMs + MIN_SPLIT_MS || atMs >= item.endMs - MIN_SPLIT_MS) return {};
    const isMedia = item.type === 'video' || item.type === 'audio';
    const right: Clip = {
      ...item,
      id: newItemId(),
      startMs: atMs,
      ...(isMedia ? { trimStartMs: (item.trimStartMs || 0) + (atMs - item.startMs) * (item.playbackRate || 1), fadeInMs: 0 } : {})
    };
    const left: Clip = { ...item, endMs: atMs, ...(isMedia ? { fadeOutMs: 0 } : {}) };
    const items = [...state.items];
    items.splice(index, 1, left, right);
    return { items, activeItemId: right.id };
  }),

  // Freeze frame: hold a still of the clip at atMs for freezeMs. The clip splits at the cut (near an
  // edge the still goes before or after it instead), clips after the cut move later, and clips
  // spanning the cut (a caption over the whole video, say) stretch to cover the hold.
  insertFreeze: (id, atMs, imageUrl, freezeMs = FREEZE_MS) => set((state) => {
    const video = state.items.find((i): i is VideoClip => i.id === id && i.type === 'video');
    if (!video || atMs < video.startMs || atMs > video.endMs) return {};
    const cut = freezeCutMs(video, atMs);
    const rate = video.playbackRate || 1;
    const still = {
      id: newItemId(), type: 'image', url: imageUrl, name: 'Freeze frame', isFreeze: true,
      startMs: cut, endMs: cut + freezeMs,
      x: video.x, y: video.y, width: video.width, height: video.height,
      scaleX: video.scaleX, scaleY: video.scaleY, rotation: video.rotation || 0,
      isPositioned: true, slotIndex: video.slotIndex, scale: 1, playbackRate: 1, muted: false
    } as ImageClip;
    const shift = <T extends Clip>(item: T): T => ({ ...item, startMs: item.startMs + freezeMs, endMs: item.endMs + freezeMs });
    const items: Clip[] = [];
    for (const item of state.items) {
      if (item.id === id) {
        if (cut === item.startMs) items.push(still, shift(item));
        else if (cut === item.endMs) items.push(item, still);
        else {
          const clip = item as VideoClip;
          items.push(
            { ...clip, endMs: cut, fadeOutMs: 0 },
            still,
            { ...shift(clip), id: newItemId(), startMs: cut + freezeMs, trimStartMs: (clip.trimStartMs || 0) + (cut - clip.startMs) * rate, fadeInMs: 0 }
          );
        }
      } else if (item.startMs >= cut) items.push(shift(item));
      else if (item.endMs > cut) items.push({ ...item, endMs: item.endMs + freezeMs });
      else items.push(item);
    }
    return { items, activeItemId: still.id, duration: calculateDuration(items) };
  }),

  // Reverse or boomerang a video clip with a pre-rendered file ({ url, durationMs } of the visible
  // section), keeping the original so the effect can be switched off or swapped. effect null restores it.
  applyClipEffect: (id, effect, rendered) => set((state) => {
    const item = state.items.find((i): i is VideoClip => i.id === id && i.type === 'video');
    if (!item) return {};
    const base = clipEffectBase(item);
    const patch: Partial<VideoClip> & { endMs: number } = !effect || !rendered
      ? { ...base, effect: null, original: null }
      : {
          url: rendered.url,
          effect,
          original: base,
          punches: [], // they were placed on the original footage
          trimStartMs: 0,
          sourceDurationMs: rendered.durationMs,
          // The render can be shorter than asked (long clips are capped), so size the clip from it.
          endMs: item.startMs + rendered.durationMs / (item.playbackRate || 1)
        };
    const { items, at } = endAt(state.items, id, patch.endMs, patch);
    return { items, duration: calculateDuration(items), playhead: at(state.playhead) };
  }),

  // Auto captions: replace any earlier ones with `captions` (text items with their own times),
  // in one undo step.
  setAutoCaptions: (captions) => set((state) => {
    const kept = state.items.filter(i => !(i.type === 'text' && i.autoCaption));
    const added = captions.map((c): TextClip => ({ scale: 1, rotation: 0, ...c, id: newItemId() }));
    const items = [...kept, ...added];
    return { items, activeItemId: kept.some(i => i.id === state.activeItemId) ? state.activeItemId : null, duration: calculateDuration(items) };
  }),

  // Restyle every auto caption (patch is a function of the caption, e.g. new style props).
  restyleAutoCaptions: (patch) => set((state) => ({
    items: state.items.map(i => (i.type === 'text' && i.autoCaption ? { ...i, ...patch(i) } : i)),
  })),

  removeAutoCaptions: () => set((state) => {
    const items = state.items.filter(i => !(i.type === 'text' && i.autoCaption));
    return { items, activeItemId: items.some(i => i.id === state.activeItemId) ? state.activeItemId : null, duration: calculateDuration(items) };
  }),

  // Bring forward (dir 1) or send back (dir -1) past the nearest item on screen with it.
  moveLayer: (id, dir) => set((state) => {
    const items = moveLayerInItems(state.items, id, dir);
    return items === state.items ? {} : { items };
  }),

  // Copy a clip with all its settings: media goes right after the original (a video's making room for itself), overlays are nudged.
  duplicateItem: (id) => set((state) => {
    const item = state.items.find(i => i.id === id);
    if (!item) return {};
    const moved = withCopies(state.items, [id], newItemId, MAX_TIMELINE_MS);
    if (moved) return moved.copies.length ? { items: moved.items, activeItemId: moved.copies[0].id, duration: calculateDuration(moved.items), playhead: moved.at(state.playhead) } : {};
    const isMedia = item.type === 'video' || item.type === 'audio';
    const len = item.endMs - item.startMs;
    const copy: Clip = isMedia
      ? { ...item, id: newItemId(), startMs: item.endMs, endMs: Math.min(MAX_TIMELINE_MS, item.endMs + len) }
      : { ...item, id: newItemId(), x: (item.x || 0) + 20, y: (item.y || 0) + 20 };
    const items = [...state.items, copy];
    return { items, activeItemId: copy.id, duration: calculateDuration(items) };
  }),

  deleteItem: (id) => get().removeItem(id),

  clearItems: () => set({
    items: [],
    activeItemId: null,
    selectedIds: [],
    playhead: 0,
    duration: 7000,
    isPlaying: false
  }),
})), {
  partialize: historyOf,
  // Steps share the clips that didn't change, so many cost little.
  limit: HISTORY_LIMIT,
  // Only a change to what undo restores is a step. The playhead moves many times a second while the video plays: without
  // this each play or scrub left a step that undid nothing, and pushed a real one out.
  equality: sameHistory,
  handleSet: (handleSet) => historyBurst(handleSet, HISTORY_BURST_MS),
}));
