import { Suspense, lazy } from 'react';
import { createPortal } from 'react-dom';
import VideoTrimmer from '../VideoTrimmer';
// The face swap studio loads when first opened.
const FaceMorphModal = lazy(() => import('../FaceMorphModal'));
import PhotoCropSheet from './crop/PhotoCropSheet';
import { useMemeEditorStore } from './store/useMemeEditorStore';
import { useEditorUiStore } from './store/useEditorUiStore';
import type { useFaceMorph } from './hooks/useFaceMorph';
import type { usePhotoActions } from './hooks/usePhotoActions';
import type { useLayerActions } from './hooks/useLayerActions';

// What the editor hands over from its hooks (useFaceMorph, usePhotoActions, useLayerActions).
type FaceMorph = ReturnType<typeof useFaceMorph>;
type PhotoActions = ReturnType<typeof usePhotoActions>;
interface EditorModalsProps extends Pick<FaceMorph,
  'extractedMemeFace' | 'faceTarget' | 'handleApplyFaceMorph' | 'morphTargetLayerId' | 'morphTargetUrl' | 'originalTemplateImgRef'
  | 'sampledFaceLighting' | 'setIsPinpointingFace' | 'setMorphTargetLayerId' | 'setMorphTargetUrl' | 'setShowFaceMorphModal' | 'showFaceMorphModal'>,
  Pick<PhotoActions, 'handleApplyMainPhotoCrop' | 'handleRestoreMainPhoto' | 'handleApplyLayerCrop' | 'handleRestoreLayerPhoto'> {
  commitAddImageLayer: ReturnType<typeof useLayerActions>['commitAddImageLayer'];
  stickerMode?: boolean;
}

export default function EditorModals({
  extractedMemeFace,
  faceTarget,
  handleApplyFaceMorph,
  morphTargetLayerId,
  morphTargetUrl,
  originalTemplateImgRef,
  sampledFaceLighting,
  setIsPinpointingFace,
  setMorphTargetLayerId,
  setMorphTargetUrl,
  setShowFaceMorphModal,
  showFaceMorphModal,
  commitAddImageLayer,
  handleApplyMainPhotoCrop,
  handleRestoreMainPhoto,
  handleApplyLayerCrop,
  handleRestoreLayerPhoto,
  stickerMode = false,
}: EditorModalsProps) {
  const pendingVideoLayer = useEditorUiStore((s) => s.pendingVideoLayer);
  const setPendingVideoLayer = useEditorUiStore((s) => s.setPendingVideoLayer);
  const imageLayers = useMemeEditorStore((s) => s.imageLayers);
  const activeTemplate = useMemeEditorStore((s) => s.activeTemplate);
  const stickers = useMemeEditorStore((s) => s.stickers);
  const showPhotoCrop = useEditorUiStore((s) => s.showPhotoCrop);
  const setShowPhotoCrop = useEditorUiStore((s) => s.setShowPhotoCrop);
  const mainPhoto = activeTemplate?.rawImageUrl || activeTemplate?.imageUrl;
  const cropLayerId = useEditorUiStore((s) => s.cropLayerId);
  const setCropLayerId = useEditorUiStore((s) => s.setCropLayerId);
  const cropLayer = cropLayerId ? imageLayers.find((l) => l.id === cropLayerId) : null;

  return (
    <>
      {showPhotoCrop && mainPhoto && (
        <PhotoCropSheet
          tone={stickerMode ? 'sticker' : undefined}
          url={mainPhoto}
          uncroppedUrl={activeTemplate?.uncroppedUrl}
          onApply={(url) => { handleApplyMainPhotoCrop(url); setShowPhotoCrop(false); }}
          onRestore={(url) => { handleRestoreMainPhoto(url); setShowPhotoCrop(false); }}
          onClose={() => setShowPhotoCrop(false)}
        />
      )}

      {/* A photo layer's More > Crop: the same cropper, for that layer's picture. */}
      {cropLayer && (
        <PhotoCropSheet
          tone={stickerMode ? 'sticker' : undefined}
          url={cropLayer.url}
          uncroppedUrl={cropLayer.uncroppedUrl}
          onApply={(url) => { handleApplyLayerCrop(cropLayer.id, url); setCropLayerId(null); }}
          onRestore={(url) => { handleRestoreLayerPhoto(cropLayer.id, url); setCropLayerId(null); }}
          onClose={() => setCropLayerId(null)}
        />
      )}

      {/* Face Morph & Swap Studio Modal */}
      {showFaceMorphModal && (
        <Suspense fallback={null}>
        <FaceMorphModal
          isOpen={showFaceMorphModal}
          onClose={() => {
            setShowFaceMorphModal(false);
            setMorphTargetLayerId(null);
            setMorphTargetUrl(null);
          }}
          onApplyFaceMorph={handleApplyFaceMorph}
          onOpenPinpoint={() => setIsPinpointingFace(true)}
          initialLighting={sampledFaceLighting}
          memeFacePatch={extractedMemeFace}
          memeTemplateUrl={
            morphTargetUrl ||
            (morphTargetLayerId
              ? (imageLayers.find((l) => l.id === morphTargetLayerId)?.url || stickers.find((s) => s.id === morphTargetLayerId)?.url)
              : (originalTemplateImgRef.current || activeTemplate?.originalUrl || activeTemplate?.imageUrl))
          }
          faceTarget={morphTargetLayerId ? null : faceTarget}
          targetLabel={morphTargetLayerId ? "Selected Image Layer" : null}
        />
        </Suspense>
      )}

      {/* Video trimmer: a portal so it escapes the canvas stacking context */}
      {pendingVideoLayer && createPortal(
        <VideoTrimmer
          videoUrl={pendingVideoLayer}
          trimStart={0}
          trimEnd={null}
          onApply={(start, end) => {
            commitAddImageLayer(pendingVideoLayer, start, end);
            setPendingVideoLayer(null);
          }}
          onClose={() => setPendingVideoLayer(null)}
        />,
        document.body
      )}
    </>
  );
}
