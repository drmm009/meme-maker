import { useRef, useState } from 'react';
import { blobToDataURL, dataURLToBlob } from '../../../utils/galleryStore';
import { useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import { useEditorUiStoreApi } from '../store/useEditorUiStore';
import { showNote } from '../note';
import { isVideoUrl } from '../memeEditorUtils';
import type { MemeImageLayer, MemeSticker } from '../../../model/memeDocument';
import type { CutOutStage } from '../../../utils/photoCutout';

// (A layer with no picture fails at the fetch, and says so.)
const removeImageBackground = async (
  url: string | undefined,
  { trim = false, onStatus }: { trim?: boolean; onStatus?: (stage: CutOutStage) => void } = {},
) => {
  onStatus?.('loading-model');
  let blob: Blob;
  if (typeof url === 'string' && url.startsWith('data:')) {
    blob = dataURLToBlob(url);
  } else {
    const res = await fetch(url as string);
    blob = await res.blob();
  }
  // The cut-out (utils/photoCutout, MediaPipe) loads on first use.
  const { cutOutPhoto } = await import('../../../utils/photoCutout');
  return blobToDataURL(await cutOutPhoto(blob, { trim, onStatus }));
};

// Magic Eraser: toggles background removal on the selected image layer or
// sticker, or on the template image when nothing is selected. Results are
// applied by layer id to the latest state, since removal takes seconds.
export function useBackgroundRemoval() {
  const store = useMemeEditorStoreApi();
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [isBlurringBg, setIsBlurringBg] = useState(false);
  const [bgStage, setBgStage] = useState<CutOutStage | null>(null);
  const cuttingSubject = useRef(false);
  const ui = useEditorUiStoreApi();

  // A picture with no person, pet or object in it says so; anything else is most often the cut-out, which loads the first
  // time, not getting through.
  const reportFailure = (err: unknown) => {
    const e = err as { name?: string; message?: string } | null;
    console.error('Failed to cut out the subject:', err);
    showNote(ui, (e?.name === 'NoSubjectError' && e.message) || "Couldn't cut out the subject. Check your connection and try again.", true);
  };
  // A clip has no one picture to cut a subject out of.
  const isClip = (layer: MemeImageLayer | undefined) => {
    if (!isVideoUrl(layer?.url)) return false;
    showNote(ui, 'Background works on photos, not on clips.', true);
    return true;
  };

  const run = async (work: () => Promise<void>) => {
    try {
      setIsRemovingBg(true);
      await work();
    } catch (err) {
      reportFailure(err);
    } finally {
      setIsRemovingBg(false);
      setBgStage(null);
    }
  };

  // With `trim` a photo layer's cut-out is just the subject (the Stickers maker's); otherwise it is the
  // photo's size, so the subject stays where it was.
  const handleRemoveBackground = async ({ trim = false } = {}) => {
    const { activeLayerId, imageLayers, stickers, activeTemplate } = store.getState();
    const imageLayer = imageLayers.find((l) => l.id === activeLayerId);
    const sticker = stickers.find((s) => s.id === activeLayerId);
    if (isClip(imageLayer)) return;

    if (imageLayer) {
      const updateLayer = (patch: Partial<MemeImageLayer>) => {
        const s = store.getState();
        s.setImageLayers(s.imageLayers.map((l) => (l.id === imageLayer.id ? { ...l, ...patch } : l)));
        s.pushHistory();
      };
      if (imageLayer.originalUrl) {
        updateLayer({ url: imageLayer.originalUrl, originalUrl: null });
        return;
      }
      await run(async () => {
        const newUrl = await removeImageBackground(imageLayer.url, { trim, onStatus: setBgStage });
        updateLayer({ url: newUrl, originalUrl: imageLayer.url });
      });
    } else if (sticker) {
      const updateSticker = (patch: Partial<MemeSticker>) => {
        const s = store.getState();
        s.setStickers(s.stickers.map((st) => (st.id === sticker.id ? { ...st, ...patch } : st)));
        s.pushHistoryDebounced();
      };
      if (sticker.originalUrl) {
        updateSticker({ src: sticker.originalUrl, url: sticker.originalUrl, originalUrl: null });
        return;
      }
      await run(async () => {
        const oldUrl = sticker.url || sticker.src;
        const newUrl = await removeImageBackground(oldUrl, { onStatus: setBgStage });
        updateSticker({ src: newUrl, url: newUrl, originalUrl: oldUrl });
      });
    } else if (activeTemplate && (activeTemplate.rawImageUrl || activeTemplate.imageUrl)) {
      const { setActiveTemplate } = store.getState();
      const original = activeTemplate.originalUrl;
      if (original) {
        setActiveTemplate((t) => ({ ...t, rawImageUrl: original, imageUrl: original, originalUrl: null }));
        store.getState().pushHistory();
        return;
      }
      await run(async () => {
        const oldUrl = activeTemplate.rawImageUrl || activeTemplate.imageUrl;
        const newUrl = await removeImageBackground(oldUrl, { onStatus: setBgStage });
        setActiveTemplate((t) => ({ ...t, rawImageUrl: newUrl, imageUrl: newUrl, originalUrl: oldUrl }));
        store.getState().pushHistory();
      });
    }
  };

  // Background blur (0..30) on the photo: the first time, the photo's subject is cut out (the same
  // model as Cut out) and kept with the filters, so it is drawn sharp over the blurred photo.
  const handleApplyBackgroundBlur = async () => {
    const { activeLayerId, imageLayers, activeTemplate, imageFilters, setImageFilters, pushHistory } = store.getState();
    const imageLayer = (imageLayers || []).find((l) => l.id === activeLayerId);
    if (isClip(imageLayer)) return;

    if (imageLayer) {
      const base = imageLayer.originalUrl || imageLayer.url;
      if (!base) return;

      const updateLayer = (patch: Partial<MemeImageLayer>) => {
        const s = store.getState();
        s.setImageLayers(s.imageLayers.map((l) => (l.id === imageLayer.id ? { ...l, ...patch } : l)));
        s.pushHistory();
      };

      if (imageLayer.subjectOf === base && imageLayer.subjectUrl) {
        updateLayer({ bgBlur: 30 });
        return;
      }

      if (cuttingSubject.current) return;
      cuttingSubject.current = true;
      try {
        setIsBlurringBg(true);
        const subjectUrl = await removeImageBackground(base, { onStatus: setBgStage });
        updateLayer({ subjectUrl, subjectOf: base, bgBlur: 30 });
      } catch (err) {
        reportFailure(err);
      } finally {
        setIsBlurringBg(false);
        setBgStage(null);
        cuttingSubject.current = false;
      }
      return;
    }

    const base = activeTemplate?.rawImageUrl || activeTemplate?.imageUrl;
    if (!base) return;

    if (imageFilters?.subjectOf === base && imageFilters?.subjectUrl) {
      setImageFilters((prev) => ({ ...prev, bgBlur: 30 }));
      pushHistory();
      return;
    }

    if (cuttingSubject.current) return;
    cuttingSubject.current = true;
    try {
      setIsBlurringBg(true);
      const subjectUrl = await removeImageBackground(base, { onStatus: setBgStage });
      const s = store.getState();
      s.setImageFilters((prev) => ({ ...prev, subjectUrl, subjectOf: base, bgBlur: 30 }));
      s.pushHistory();
    } catch (err) {
      reportFailure(err);
    } finally {
      setIsBlurringBg(false);
      setBgStage(null);
      cuttingSubject.current = false;
    }
  };

  const setPortraitBlur = async (amount: number) => {
    const { activeLayerId, imageLayers, activeTemplate, imageFilters, setImageFilters, pushHistoryDebounced } = store.getState();
    const imageLayer = (imageLayers || []).find((l) => l.id === activeLayerId);

    if (imageLayer) {
      const base = imageLayer.originalUrl || imageLayer.url;
      if (!base) return;

      const updateLayer = (patch: Partial<MemeImageLayer>, debounce = false) => {
        const s = store.getState();
        s.setImageLayers(s.imageLayers.map((l) => (l.id === imageLayer.id ? { ...l, ...patch } : l)));
        if (debounce) s.pushHistoryDebounced();
        else s.pushHistory();
      };

      updateLayer({ bgBlur: amount }, true);
      if (amount <= 0 || imageLayer.subjectOf === base) {
        return;
      }
      if (cuttingSubject.current) return;
      cuttingSubject.current = true;
      try {
        setIsBlurringBg(true);
        const subjectUrl = await removeImageBackground(base, { onStatus: setBgStage });
        updateLayer({ subjectUrl, subjectOf: base, bgBlur: amount });
      } catch (err) {
        reportFailure(err);
      } finally {
        setIsBlurringBg(false);
        setBgStage(null);
        cuttingSubject.current = false;
      }
      return;
    }

    const base = activeTemplate?.rawImageUrl || activeTemplate?.imageUrl;
    if (!base) return;
    setImageFilters((prev) => ({ ...prev, bgBlur: amount }));
    if (amount <= 0 || imageFilters?.subjectOf === base) {
      pushHistoryDebounced();
      return;
    }
    if (cuttingSubject.current) return;
    cuttingSubject.current = true;
    try {
      setIsBlurringBg(true);
      const subjectUrl = await removeImageBackground(base, { onStatus: setBgStage });
      const s = store.getState();
      s.setImageFilters((prev) => ({ ...prev, subjectUrl, subjectOf: base, bgBlur: amount }));
      s.pushHistory();
    } catch (err) {
      reportFailure(err);
    } finally {
      setIsBlurringBg(false);
      setBgStage(null);
      cuttingSubject.current = false;
    }
  };

  return { isRemovingBg, isBlurringBg, bgStage, handleRemoveBackground, handleApplyBackgroundBlur, setPortraitBlur };
}
