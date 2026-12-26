// What the scene painters share: the media they draw from, the editor canvas they report to, and
// the drawings in the document.
import type { DragDrawing } from '../draw/shapes';
import type { Stroke } from '../interaction/freehand';
import type { PillSpot } from '../interaction/layerBoxes';
import type { CanvasAnimation } from '../media/useAnimatedLayers';

// A picture loaded for the canvas: an <img>, or a canvas (a moving layer's current frame, a
// cut-out). Tests stand in plain objects with a size.
export type CachedPicture = HTMLImageElement | HTMLCanvasElement;

// What the editor keeps loaded, by key: a picture at its address, `true` at `<address>#loading`
// while one loads, and a photo layer's portrait memo at its own key. `pictureAt` reads the first.
export type MediaCache = Record<string, unknown>;

export const pictureAt = (cache: MediaCache | null | undefined, key: string | null | undefined): CachedPicture | undefined =>
  (key && cache ? (cache[key] as CachedPicture | undefined) : undefined);

// Addresses being loaded for stickers and photo layers, so a redraw meanwhile doesn't load them again.
export type LoadingFlags = Record<string, boolean>;

export interface Ref<T> {
  current: T;
}

// Draws the scene again (a picture finished loading): the base picture, or none.
export type Redraw = (baseImg: CachedPicture | null) => void;

// A layer's box in canvas pixels: its centre, size and (for the selected one) turn in degrees.
export interface LayerBox {
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
}

// Draws the selected layer's handles on the screen canvas, after the scene.
export type HandleDrawer = (uiCtx: CanvasRenderingContext2D) => void;

// A drawing in the document: a freehand stroke, or a shape or censor region.
export type Drawing = Stroke | DragDrawing;

// What the editor hangs on its canvas element: layer boxes for the floating toolbar and Arrange,
// and the helpers the face tools and exports call.
export interface EditorCanvasApi {
  activeLayerBox?: LayerBox | null;
  activeLayerBoxKey?: string;
  layerBoxes?: Record<string, LayerBox>;
  imageArea?: LayerBox;
  sampleFaceLighting?: (normX: number, normY: number, normRadius?: number) => unknown;
  extractFacePatch?: (normX: number, normY: number, normRadius?: number, outputSize?: number) => { canvas: HTMLCanvasElement; dataUrl: string };
  getBaseImageElement?: () => CachedPicture | null;
  bakeLayerIntoBase?: (layerId: string) => string | null;
  exportCleanCanvas?: (o?: { transparent?: boolean }) => HTMLCanvasElement;
  exportCleanImage?: (format?: string, quality?: number) => string;
  // A press beside the canvas in reach of a handle at its edge takes hold of it (interaction/useCanvasInteraction). Whether
  // one was.
  grabHandle?: (at: { clientX: number; clientY: number }) => boolean;
  // Its moving layers' loop lengths (media/useAnimatedLayers), while any move.
  animation?: CanvasAnimation;
}
export type EditorCanvas = HTMLCanvasElement & EditorCanvasApi;

// The editor's watermark (Watermark sheet): text, a logo, or both, in a corner.
export interface Watermark {
  enabled?: boolean;
  text?: string;
  imageUrl?: string | null;
  // A social network's logo picked for it (WatermarkSheet), recoloured with the text; null for an upload.
  logoType?: string | null;
  opacity?: number;
  size?: number;
  color?: string;
  position?: string;
}

// What paintLayers hands each layer painter: where to draw, what is loaded, and where to report
// the layer's box and (for the selected one) its handles.
export interface LayerPaintOptions {
  activeLayerId?: string | null;
  baseImgRef?: Ref<CachedPicture | null> | null;
  canvas: { width: number; height: number };
  dragTarget?: DragRef;
  imageCacheRef: Ref<MediaCache>;
  isDrawingMode?: boolean;
  loadingMediaRef?: Ref<LoadingFlags> | null;
  renderCanvas: Redraw;
  reportActiveBox?: ((box: LayerBox) => void) | null;
  reportBox?: ((id: string, box: LayerBox) => void) | null;
  setActiveHandleDrawer: (drawer: HandleDrawer) => void;
  targetCtx: CanvasRenderingContext2D;
}

// How a picture sits in its panel of a multi-panel layout: moved by fractions of the panel, and
// scaled past fitting.
export interface SlotTransform {
  offsetX: number;
  offsetY: number;
  scale?: number;
}

// The demotivational poster style: a black frame round the picture, a title and subtitle under it.
export interface Demotivational {
  enabled?: boolean;
  title?: string;
  subtitle?: string;
}

export type ImageFit = 'cover' | 'contain' | 'stretch';

// What is being dragged (interaction/useCanvasInteraction's DragTarget), as the painters read it:
// the layer's id, the handle or body grabbed, and where the layer's action pill was then.
export interface Dragged { id?: string; type: string; pill?: PillSpot }
export type DragRef = Ref<Dragged | null>;

// Snap guides while dragging: fractions of the canvas, or null for none.
export interface SnapLines {
  horizontal: number | null;
  vertical: number | null;
}

declare global {
  interface Window {
    // Paints the editor canvas again (a font or card picture finished loading).
    __memeCanvasForceRender?: () => void;
  }
}
