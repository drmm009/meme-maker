import { cleanTemplateName } from '../memeEditorUtils';
import { isPlaceholder } from '../sampleText';
import { useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import { useEditorUiStoreApi } from '../store/useEditorUiStore';
import { renderExport, wantsTransparency } from '../export/exportImage';
import { renderMotion } from '../export/motionExport';
import { recordTemplateEvent } from '../../../services/backend/catalog';
import { showNote } from '../note';
import type { RefObject } from 'react';
import type { EditorTemplate } from '../store/useMemeEditorStore';
import type { EditorCanvas } from '../../canvas/render/sceneTypes';
import type { PanelLayout } from '../../canvas/layout/panels';
import type { ExportFormat, ExportPrefs } from '../export/exportImage';
import type { MotionCanvas, MotionFormat } from '../export/motionExport';
import type { SavableMeme } from '../../../model/galleryRecord';

// A meme handed to My Studio: its parts, picture and name. The app answers false when it couldn't be stored.
export type GallerySave = SavableMeme & { id: string; name: string; imageUrl: string; createdAt: string };

export interface ExportInput {
  canvasRef: RefObject<EditorCanvas | null>;
  template: EditorTemplate | null | undefined;
  onSaveToGallery: (meme: GallerySave) => Promise<boolean | void> | boolean | void;
  imageFit?: string;
  isNativeLayout?: boolean;
  layoutDef?: PanelLayout | null;
}

// Loaded the first time there is something to celebrate.
export const triggerConfetti = () => {
  import('canvas-confetti').then(({ default: confetti }) => {
    confetti({
      particleCount: 60,
      spread: 70,
      origin: { y: 0.6 },
      disableForReducedMotion: true
    });
  }).catch(() => {
    // No confetti: nothing else depends on it.
  });
};

// The meme as a full-size PNG data URL, without selection handles.
const renderCleanImage = (canvas: EditorCanvas) => (
  canvas.exportCleanImage ? canvas.exportCleanImage('image/png') : canvas.toDataURL('image/png')
);

// What the Export sheet does: render the meme as a file (format, quality, size), name it, and save
// it to the gallery (always a full-size PNG, with its layers for re-editing).
export function useExport({ canvasRef, template, onSaveToGallery, imageFit, isNativeLayout, layoutDef }: ExportInput) {
  const store = useMemeEditorStoreApi();
  const uiStore = useEditorUiStoreApi();

  // A default name for the meme: the template's, else the first real caption.
  const memeName = () => {
    const { captions } = store.getState();
    const cleaned = cleanTemplateName(template?.name);
    return cleaned || captions.find((c) => c.text && !isPlaceholder(c))?.text || 'My Meme';
  };

  const canvasSize = () => ({ w: canvasRef.current?.width || 0, h: canvasRef.current?.height || 0 });

  // The meme as a Blob in the chosen format and size (see export/exportImage).
  const exportBlob = (prefs: ExportPrefs & { format: ExportFormat }) => {
    const canvas = canvasRef.current;
    if (!canvas) return Promise.reject(new Error('No canvas'));
    return renderExport(canvas.exportCleanCanvas ? canvas.exportCleanCanvas({ transparent: wantsTransparency(prefs) }) : canvas, prefs);
  };

  // How long each moving layer (GIF, video) loops, or null when nothing on the meme moves.
  const motionLoops = () => canvasRef.current?.animation?.loopsMs || null;

  // The meme as an animated GIF or MP4 (see export/motionExport).
  const exportMotion = (prefs: ExportPrefs & { format: MotionFormat }, onProgress?: (done: number) => void, isCancelled?: () => boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return Promise.reject(new Error('No canvas'));
    // (The painted canvas always has its clean copy: render/renderScene.)
    return renderMotion(canvas as MotionCanvas, { format: prefs.format, width: prefs.width, onProgress, isCancelled });
  };

  // Saves to My Studio, celebrating only once it is stored; when it can't be (storage full or
  // blocked), a red note over the canvas says so.
  const saveToGallery = async (customName?: unknown) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { captions, stickers, imageLayers, aspectRatio, slotImages, slotTransforms } = store.getState();
    const finalName = (typeof customName === 'string' && customName.trim()) ? customName.trim() : memeName();
    let imageUrl: string;
    try {
      imageUrl = renderCleanImage(canvas);
    } catch (err) {
      console.error('Failed to render meme for My Studio:', err);
      showNote(uiStore, "Couldn't save to My Studio. This picture may be blocked by the browser. Download it instead.", true);
      return;
    }
    const saved = await onSaveToGallery({
      // The Sticker maker's saves go under Stickers in My Studio; everything else is a meme.
      kind: uiStore.getState().mode === 'sticker' ? 'sticker' : 'meme',
      id: `meme-${Date.now()}`,
      name: finalName,
      imageUrl,
      rawImageUrl: template?.rawImageUrl || template?.imageUrl,
      captions: JSON.parse(JSON.stringify(captions)),
      stickers: JSON.parse(JSON.stringify(stickers)),
      imageLayers: JSON.parse(JSON.stringify(imageLayers)),
      aspectRatio, imageFit, isNativeLayout, layoutDef, slotImages, slotTransforms,
      createdAt: new Date().toISOString()
    });
    if (saved === false) {
      showNote(uiStore, "Couldn't save to My Studio. Your device may be out of space. Download it instead.", true);
      return;
    }
    recordTemplateEvent(template?.id, 'save');
    triggerConfetti();
  };

  return { memeName, canvasSize, exportBlob, exportMotion, motionLoops, saveToGallery };
}
