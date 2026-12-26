import { createContext, useContext } from 'react';
import { createStore, useStore, type StoreApi } from 'zustand';
import { temporal, type TemporalState } from 'zundo';
import { isSocialCardCaption } from '../memeEditorUtils';
import { panelRects, type PanelLayout } from '../../canvas/layout/panels';
import { canvasAspectOf } from '../../canvas/layout/canvasSize';
import { cloneSnapshot, sameSnapshot } from './cloneSnapshot';
import type { MemeCaption, MemeImageLayer, MemeSticker } from '../../../model/memeDocument';
import type { TemplateCaption } from '../../../data/templates';
import type { FilterValues } from '../../../data/photoFilters';
import type { PhotoEffects } from '../../canvas/draw/photoEffects';
import type { Band } from '../../canvas/layout/canvasLayout';
import type { Demotivational, Drawing, SlotTransform } from '../../canvas/render/sceneTypes';
import type { MemeStyleState } from '../memeStyles';
import type { EditorMode } from '../editorModes';
import type { FaceSwapInputs } from '../faceSwap';
import type { FaceLandmark } from '../../../utils/faceLandmarkerService';
import type { Triangle } from '../../../utils/faceMorphEngine';

// Document state for one MemeEditor session: what the meme *is*.
// UI state (open menus, modals, tabs) stays in components.
//
// Undo/redo keeps the editor's explicit checkpoints: zundo's automatic
// per-set tracking is paused, and pushHistory() records a step. zundo holds
// the past/future stacks and applies undo/redo.

export const HISTORY_LIMIT = 30;
export const HISTORY_DEBOUNCE_MS = 800;

// Fields restored by undo/redo. Everything else in the store is left alone.
export const HISTORY_FIELDS: readonly (keyof MemeDocument)[] = [
  'captions',
  'stickers',
  'imageLayers',
  'drawings',
  'canvasHeader',
  'canvasFooter',
  'demotivational',
  // The meme style picked (editor/memeStyles): its frame round the picture and the frame colour.
  'memeStyle',
  'canvasFlipX',
  'activeTemplate',
  'templateFaceMorph',
  // The canvas and its panels: their pictures and framing, the background, the size and filters.
  'slotImages',
  'slotTransforms',
  'canvasBgColor',
  'canvasBgGradient',
  'aspectRatio',
  'imageFilters',
];

// An empty panel's picture: one white pixel (a panel with it counts as empty).
export const WHITE_PIXEL_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

// The photo's filters (FiltersSheet), effects, and its portrait (background blur) cut-out.
export interface ImageFilters extends FilterValues, PhotoEffects {
  preset: string;
  filterString: string;
  // What the filters reach: 'all' | 'background'.
  filterScope: string;
  bgBlur?: number;
  // The picture the subject was cut from, and the cut-out.
  subjectOf?: string | null;
  subjectUrl?: string | null;
}

export const DEFAULT_IMAGE_FILTERS: ImageFilters = {
  preset: 'original',
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0,
  sepia: 0,
  invert: 0,
  hueRotate: 0,
  blur: 0,
  filterString: 'none',
  filterScope: 'all'
};

// A layer as a template gives it: the editor adds its id when missing.
type Seed<T extends { id: string }> = Omit<T, 'id'> & { id?: string };

// What a face swap left on the meme: the swapped-in face and how it was blended (useFaceMorph), or,
// for a swap on a layer, which layer and its picture before.
export interface FaceMorphState {
  isLayerSwap?: boolean;
  layerId?: string | null;
  cleanOriginalUrl?: string | null;
  photoUrl?: string | null;
  originalFaceUrl?: string | null;
  faceName?: string;
  faceTarget?: { x: number; y: number; radius?: number };
  landmarksA?: FaceLandmark[] | null;
  landmarksB?: FaceLandmark[] | null;
  triangles?: Triangle[] | null;
  morphProgress?: number;
  warmth?: number;
  brightness?: number;
  contrast?: number;
  flipX?: boolean;
  // Swapped whole by the AI face swap, so there is no morph to redo.
  isNeuralSwap?: boolean;
}

// What the editor opens: one of the app's templates (data/templates), a database or Imgflip one, a
// multi-panel layout, a maker's start, or a saved project. All it reads is optional.
export interface EditorTemplate {
  id?: string;
  name?: string;
  category?: string;
  imageUrl?: string;
  rawImageUrl?: string;
  // The main photo before its first crop, to go back to (usePhotoActions).
  uncroppedUrl?: string | null;
  // The picture before a face swap changed it (null once kept).
  originalUrl?: string | null;
  // A picked photo or video's own address and kind (a media start rather than a catalogue template).
  url?: string;
  type?: string;
  mediaType?: string;
  width?: number;
  height?: number;
  aspectRatio?: string;
  defaultCaptions?: TemplateCaption[];
  captions?: TemplateCaption[];
  defaultStickers?: Seed<MemeSticker>[];
  stickers?: Seed<MemeSticker>[];
  imageLayers?: Seed<MemeImageLayer>[];
  isNativeLayout?: boolean;
  layoutDef?: PanelLayout | null;
  // Each panel's picture; 'TEXT_PANEL' or none for a panel of text.
  slotImages?: (string | null)[];
  slotTransforms?: (SlotTransform | null)[];
  canvasBgColor?: string;
  canvasFlipX?: boolean;
  canvasHeader?: Band;
  canvasFooter?: Band;
  demotivational?: Demotivational;
  memeStyle?: MemeStyleState | null;
  isSocialTemplate?: boolean;
  // A focused maker to open (editorModes), and what it starts with.
  editorMode?: EditorMode | string;
  // A Face Swap result's face and picture, to swap again (editor/faceSwap).
  faceSwap?: FaceSwapInputs;
  aiPrompt?: string;
  aiCategory?: string;
  aiIdeas?: string[];
  aiGo?: boolean;
  // The AI Meme page is done with: a caption was picked.
  aiPicked?: boolean;
  [key: string]: unknown;
}

// What the meme is: everything an undo step or a draft keeps, and the selection.
export interface MemeDocument {
  captions: MemeCaption[];
  stickers: MemeSticker[];
  imageLayers: MemeImageLayer[];
  drawings: Drawing[];
  activeLayerId: string | null;
  slotImages: string[];
  slotTransforms: (SlotTransform | null)[];
  activeTemplate: EditorTemplate | null | undefined;
  aspectRatio: string;
  canvasBgColor: string;
  // A two-colour diagonal background instead of canvasBgColor, or null.
  canvasBgGradient: [string, string] | null;
  canvasFlipX: boolean;
  canvasHeader: Band;
  canvasFooter: Band;
  demotivational: Demotivational;
  memeStyle: MemeStyleState | null;
  templateFaceMorph: FaceMorphState | null;
  imageFilters: ImageFilters;
}

// A useState-style setter: a value, or an update from the one before.
export type FieldSetter<T> = (valueOrUpdater: T | ((prev: T) => T)) => void;

// The layer lists patchLayer reaches (a shape or censor region is a drawing).
export type LayerKey = 'captions' | 'stickers' | 'imageLayers' | 'drawings';
type AnyLayer = MemeCaption | MemeSticker | MemeImageLayer;
type AnyItem = AnyLayer | Drawing;

export interface MemeEditorActions {
  setCaptions: FieldSetter<MemeCaption[]>;
  setStickers: FieldSetter<MemeSticker[]>;
  setImageLayers: FieldSetter<MemeImageLayer[]>;
  setDrawings: FieldSetter<Drawing[]>;
  setActiveLayerId: FieldSetter<string | null>;
  setSlotImages: FieldSetter<string[]>;
  setSlotTransforms: FieldSetter<(SlotTransform | null)[]>;
  setActiveTemplate: FieldSetter<EditorTemplate | null | undefined>;
  setAspectRatio: FieldSetter<string>;
  setCanvasBgColor: FieldSetter<string>;
  setCanvasBgGradient: FieldSetter<[string, string] | null>;
  setCanvasFlipX: FieldSetter<boolean>;
  setCanvasHeader: FieldSetter<Band>;
  setCanvasFooter: FieldSetter<Band>;
  setDemotivational: FieldSetter<Demotivational>;
  setMemeStyle: FieldSetter<MemeStyleState | null>;
  setTemplateFaceMorph: FieldSetter<FaceMorphState | null>;
  setImageFilters: FieldSetter<ImageFilters>;
  patchLayer: <K extends LayerKey>(key: K, id: string, patch: Partial<MemeDocument[K][number]>) => void;
  placeLayers: (positions: { id: string; x: number; y: number }[], history?: 'now' | 'later') => void;
  patchLayers: (ids: string[], patch: Partial<AnyLayer>) => void;
  updateCaptionText: (id: string, text: string | Partial<MemeCaption>) => void;
  nudgeLayer: (id: string, dx: number, dy: number) => void;
  pushHistory: () => void;
  pushHistoryDebounced: () => void;
  undo: () => void;
  redo: () => void;
  cancelPendingHistory: () => void;
}

export type MemeEditorState = MemeDocument & MemeEditorActions;
type HistoryFields = Partial<MemeDocument>;
export type MemeEditorStore = StoreApi<MemeEditorState> & { temporal: StoreApi<TemporalState<HistoryFields>> };

const pickHistoryFields = (state: MemeDocument): HistoryFields =>
  Object.fromEntries(HISTORY_FIELDS.map((key) => [key, state[key]]));

function buildInitialCaptions(template: EditorTemplate | null | undefined): MemeCaption[] {
  const baseZ = (template?.imageLayers || []).length + (template?.defaultStickers || template?.stickers || []).length;
  let initialCaps: MemeCaption[] = [];
  const rawCaps = template?.defaultCaptions || template?.captions;

  if (rawCaps) {
    initialCaps = rawCaps.map((c, idx): MemeCaption => ({
      fontSize: 50, color: '#ffffff', stroke: '#000000', align: 'center', fontFamily: 'Impact, sans-serif',
      rotation: 0,
      ...c, id: c.id || `cap-${idx}-${Date.now()}`,
      zIndex: baseZ + idx
    }));
  } else if (template?.isNativeLayout && template?.layoutDef) {
    const rects = panelRects(template.layoutDef);

    (template.slotImages || []).forEach((img, idx) => {
      if (!img || img === 'TEXT_PANEL') {
        const r = rects[idx] || { x: 0, y: 0, width: 1, height: 1 };
        const cx = r.x + r.width / 2;
        const cy = r.y + r.height / 2;
        initialCaps.push({
          text: 'ADD TEXT', x: cx, y: cy, fontSize: 45, color: '#000000', stroke: 'transparent', align: 'center', fontFamily: 'Impact, sans-serif',
          rotation: 0, width: r.width * 0.9, id: `cap-slot-${idx}-${Date.now()}`,
          zIndex: baseZ + initialCaps.length
        });
      }
    });
  } else {
    // As wide as their words, wrapping near the picture's sides (hooks/newLayerPosition's TEXT_WRAP).
    initialCaps = [
      { text: 'TOP TEXT', x: 0.5, y: 0.15, fontSize: 50, color: '#ffffff', stroke: '#000000', align: 'center', fontFamily: 'Impact, sans-serif',
        rotation: 0, width: 0.9, id: `cap-top-${Date.now()}`, zIndex: baseZ },
      { text: 'BOTTOM TEXT', x: 0.5, y: 0.85, fontSize: 50, color: '#ffffff', stroke: '#000000', align: 'center', fontFamily: 'Impact, sans-serif',
        rotation: 0, width: 0.9, id: `cap-bot-${Date.now()}`, zIndex: baseZ + 1 }
    ];
  }
  return initialCaps;
}

function buildInitialActiveLayerId(template: EditorTemplate | null | undefined): string | null {
  const socialCap = template?.defaultCaptions?.find((c) => isSocialCardCaption(c));
  if (socialCap) {
    return socialCap.id || null;
  }
  if (template?.defaultCaptions?.length === 1 && isSocialCardCaption(template.defaultCaptions[0])) {
    return template.defaultCaptions[0].id || 'social-card-1';
  }
  return null;
}

export function buildInitialDocument(template: EditorTemplate | null | undefined): MemeDocument {
  const imageLayers = (template?.imageLayers || []).map((img, idx): MemeImageLayer => ({
    ...img,
    id: img.id || `img-${idx}-${Date.now()}`,
    zIndex: idx
  }));

  const stickerBaseZ = (template?.imageLayers || []).length;
  const stickers = (template?.defaultStickers || template?.stickers || []).map((s, idx): MemeSticker => ({
    ...s,
    id: s.id || `stk-${idx}-${Date.now()}`,
    zIndex: stickerBaseZ + idx
  }));

  return {
    imageLayers,
    stickers,
    captions: buildInitialCaptions(template),
    drawings: [],
    activeLayerId: buildInitialActiveLayerId(template),
    slotImages: (template?.slotImages || []).map((img) => (!img || img === 'TEXT_PANEL') ? WHITE_PIXEL_URL : img),
    slotTransforms: template?.slotTransforms || [],
    activeTemplate: template,
    aspectRatio: canvasAspectOf(template?.aspectRatio),
    canvasBgColor: template?.canvasBgColor || '#ffffff',
    // A two-colour diagonal background instead of canvasBgColor, or null.
    canvasBgGradient: null,
    canvasFlipX: template?.canvasFlipX || false,
    // The header and footer bands start black (their own colour, not the canvas's), as the video
    // editor's bars; the Header & footer sheet changes it.
    canvasHeader: template?.canvasHeader || {
      enabled: false,
      bgColor: '#000000',
      ownColor: true,
      height: 140
    },
    canvasFooter: template?.canvasFooter || {
      enabled: false,
      bgColor: '#000000',
      ownColor: true,
      height: 140
    },
    demotivational: template?.demotivational || {
      enabled: false,
      title: 'PROCRASTINATION',
      subtitle: 'Hard work pays off in the future, laziness pays off now.'
    },
    // A meme style ({ id, color }: editor/memeStyles), or null.
    memeStyle: template?.memeStyle || null,
    templateFaceMorph: null,
    imageFilters: { ...DEFAULT_IMAGE_FILTERS },
  };
}

type SetState = StoreApi<MemeEditorState>['setState'];

// useState-style setter: accepts a value or an updater function.
const fieldSetter = <K extends keyof MemeDocument>(set: SetState, key: K): FieldSetter<MemeDocument[K]> => (valueOrUpdater) =>
  set((state) => ({
    [key]: typeof valueOrUpdater === 'function'
      ? (valueOrUpdater as (prev: MemeDocument[K]) => MemeDocument[K])(state[key])
      : valueOrUpdater
  }) as Partial<MemeEditorState>);

// `initialDocument` (a restored draft) replaces the template's starting document.
export function createMemeEditorStore(
  template: EditorTemplate | null | undefined,
  initialDocument: Partial<MemeDocument> | null = null
): MemeEditorStore {
  let committed: HistoryFields | null = null;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  const cancelPendingHistory = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = null;
  };

  const store: MemeEditorStore = createStore<MemeEditorState>()(
    temporal<MemeEditorState, [], [], HistoryFields>(
      (set, get) => {
        const syncCommitted = () => {
          committed = cloneSnapshot(pickHistoryFields(get()));
        };

        return {
          ...buildInitialDocument(template),
          ...initialDocument,

          setCaptions: fieldSetter(set, 'captions'),
          setStickers: fieldSetter(set, 'stickers'),
          setImageLayers: fieldSetter(set, 'imageLayers'),
          setDrawings: fieldSetter(set, 'drawings'),
          setActiveLayerId: fieldSetter(set, 'activeLayerId'),
          setSlotImages: fieldSetter(set, 'slotImages'),
          setSlotTransforms: fieldSetter(set, 'slotTransforms'),
          setActiveTemplate: fieldSetter(set, 'activeTemplate'),
          setAspectRatio: fieldSetter(set, 'aspectRatio'),
          setCanvasBgColor: fieldSetter(set, 'canvasBgColor'),
          setCanvasBgGradient: fieldSetter(set, 'canvasBgGradient'),
          setCanvasFlipX: fieldSetter(set, 'canvasFlipX'),
          setCanvasHeader: fieldSetter(set, 'canvasHeader'),
          setCanvasFooter: fieldSetter(set, 'canvasFooter'),
          setDemotivational: fieldSetter(set, 'demotivational'),
          setMemeStyle: fieldSetter(set, 'memeStyle'),
          setTemplateFaceMorph: fieldSetter(set, 'templateFaceMorph'),
          setImageFilters: fieldSetter(set, 'imageFilters'),

          // Merge props into one caption / sticker / image layer (canvas drags, resizes, rotations).
          // key: 'captions' | 'stickers' | 'imageLayers'
          patchLayer: (key, id, patch) => {
            set((state) => ({ [key]: (state[key] as AnyItem[]).map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)) }) as Partial<MemeEditorState>);
            get().pushHistoryDebounced();
          },

          // Put several layers (any kind) at { id, x, y } at once: a group being dragged, layers lined up.
          // `history`: 'now' records an undo step straight away, 'later' once edits stop.
          placeLayers: (positions, history = 'later') => {
            const at = new Map(positions.map((p) => [p.id, p]));
            const place = <T extends AnyLayer>(list: T[]): T[] => list.map((l) => {
              const p = at.get(l.id);
              return p ? { ...l, x: p.x, y: p.y } : l;
            });
            set((state) => ({ captions: place(state.captions), stickers: place(state.stickers), imageLayers: place(state.imageLayers || []) }));
            if (history === 'now') get().pushHistory();
            else get().pushHistoryDebounced();
          },

          // Give layers (any kind) the same props, e.g. a groupId, as one undo step.
          patchLayers: (ids, patch) => {
            const set_ = new Set(ids);
            const apply = <T extends AnyLayer>(list: T[]): T[] => list.map((l) => (set_.has(l.id) ? { ...l, ...patch } as T : l));
            set((state) => ({ captions: apply(state.captions), stickers: apply(state.stickers), imageLayers: apply(state.imageLayers || []) }));
            get().pushHistory();
          },

          // Inline text edit on the canvas: a string, or an object of caption props.
          updateCaptionText: (id, text) => {
            set((state) => ({
              captions: state.captions.map((c) => {
                if (c.id !== id) return c;
                if (typeof text === 'object') return { ...c, ...text };
                return c.isBreakingNews ? { ...c, text, newsHeadline: text } : { ...c, text };
              }),
            }));
            get().pushHistoryDebounced();
          },

          // Move a caption, sticker or image layer by (dx, dy), e.g. from arrow keys. Not a locked one.
          nudgeLayer: (id, dx, dy) => {
            for (const key of ['captions', 'stickers', 'imageLayers'] as const) {
              const layers: AnyLayer[] = get()[key];
              if (layers.some((layer) => layer.id === id && !layer.locked)) {
                set({ [key]: layers.map((layer) => (layer.id === id ? { ...layer, x: layer.x + dx, y: layer.y + dy } : layer)) } as Partial<MemeEditorState>);
                get().pushHistoryDebounced();
                return;
              }
            }
          },

          // Record the current document as an undo step, if anything changed since the last one (a style picked twice
          // changes nothing, and undoing nothing looks broken).
          pushHistory: () => {
            cancelPendingHistory();
            if (sameSnapshot(committed, pickHistoryFields(get()))) return;
            const { pastStates } = store.temporal.getState();
            store.temporal.setState({
              pastStates: [...pastStates, committed ?? {}].slice(-HISTORY_LIMIT),
              futureStates: []
            });
            syncCommitted();
          },

          // Same, once edits stop for a moment (used while typing).
          pushHistoryDebounced: () => {
            cancelPendingHistory();
            debounceTimer = setTimeout(() => get().pushHistory(), HISTORY_DEBOUNCE_MS);
          },

          // A change still waiting to be recorded (a drag or typing a moment ago) is a step of its own: without it, undo
          // would take back that change and the one before, both at once.
          undo: () => {
            if (debounceTimer) get().pushHistory();
            store.temporal.getState().undo();
            syncCommitted();
          },

          redo: () => {
            if (debounceTimer) get().pushHistory();
            store.temporal.getState().redo();
            syncCommitted();
          },

          cancelPendingHistory,
        };
      },
      { partialize: pickHistoryFields }
    )
  );

  store.temporal.getState().pause();
  committed = cloneSnapshot(pickHistoryFields(store.getState()));
  return store;
}

export const MemeEditorStoreContext = createContext<MemeEditorStore | null>(null);

function useStoreFromContext(): MemeEditorStore {
  const store = useContext(MemeEditorStoreContext);
  if (!store) throw new Error('useMemeEditorStore must be used inside MemeEditorStoreContext');
  return store;
}

// The store itself, for reading fresh state inside async handlers (store.getState()).
export function useMemeEditorStoreApi(): MemeEditorStore {
  return useStoreFromContext();
}

export function useMemeEditorStore<T>(selector: (state: MemeEditorState) => T): T {
  return useStore(useStoreFromContext(), selector);
}

export function useMemeEditorHistory<T>(selector: (state: TemporalState<HistoryFields>) => T): T {
  return useStore(useStoreFromContext().temporal, selector);
}
