import type { ChangeEvent, RefObject, SyntheticEvent } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import CanvasEditor from '../CanvasEditor';
import FacePinpointOverlay from '../FacePinpointOverlay';
import ImageStartPrompt from './ImageStartPrompt';
import ImagePanelPrompts from './ImagePanelPrompts';
import { useMemeEditorStore } from './store/useMemeEditorStore';
import { useEditorUiStore } from './store/useEditorUiStore';
import type { CanvasEditorProps } from '../CanvasEditor';
import type { EditorCanvas } from '../canvas/render/sceneTypes';
import type { useFaceMorph } from './hooks/useFaceMorph';

// Sheets that edit the selected layer, so they follow the selection.
const LAYER_SHEETS: readonly string[] = ['text', 'media'];

// The canvas area: the meme canvas with its overlays (paste toast, background-removal spinner,
// face pinpointing). Tapping the empty space around the canvas deselects.
// A press on the canvas's surroundings: this wrapper or its viewport themselves, not
// the canvas, its handles or a button laid over it.
const isAroundCanvas = (e: SyntheticEvent) => e.target === e.currentTarget || Boolean((e.target as Element | null)?.hasAttribute?.('data-canvas-room'));

interface CanvasStageProps extends Pick<CanvasEditorProps, 'imageFit' | 'isNativeLayout' | 'layoutDef' | 'onAddDrawing' | 'onDeleteLayer' | 'onDuplicateLayer' | 'onUpdateSlotTransform'> {
  canvasRef: RefObject<EditorCanvas | null>;
  isDrawingMode: boolean;
  isRemovingBg?: boolean;
  isBlurringBg?: boolean;
  faceMorph: ReturnType<typeof useFaceMorph>;
  onDropMedia?: (dataTransfer: DataTransfer | null | undefined) => void;
  onAddPhoto?: (e: ChangeEvent<HTMLInputElement>) => void;
}

export default function CanvasStage({
  canvasRef, imageFit, isNativeLayout, layoutDef, isDrawingMode, isRemovingBg, isBlurringBg,
  onAddDrawing, onDeleteLayer, onDuplicateLayer, onUpdateSlotTransform, faceMorph, onDropMedia, onAddPhoto
}: CanvasStageProps) {
  const captions = useMemeEditorStore((s) => s.captions);
  const stickers = useMemeEditorStore((s) => s.stickers);
  const imageLayers = useMemeEditorStore((s) => s.imageLayers);
  const drawings = useMemeEditorStore((s) => s.drawings);
  const activeLayerId = useMemeEditorStore((s) => s.activeLayerId);
  const setActiveLayerId = useMemeEditorStore((s) => s.setActiveLayerId);
  const activeTemplate = useMemeEditorStore((s) => s.activeTemplate);
  const templateFaceMorph = useMemeEditorStore((s) => s.templateFaceMorph);
  const patchLayer = useMemeEditorStore((s) => s.patchLayer);
  const placeLayers = useMemeEditorStore((s) => s.placeLayers);
  const pasteToast = useEditorUiStore((s) => s.pasteToast);
  const sheet = useEditorUiStore((s) => s.sheet);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const closeSheet = useEditorUiStore((s) => s.closeSheet);
  const sheetFromPill = useEditorUiStore((s) => s.sheetFromPill);
  const mode = useEditorUiStore((s) => s.mode);

  const {
    isHoldingCanvasCompare, isPinpointingFace, setIsPinpointingFace, faceTarget, setFaceTarget,
    handleConfirmPinpoint, originalTemplateImgRef
  } = faceMorph;

  // Tapping around the canvas (the room it sits in, not the canvas or anything on it) closes the open
  // sheet, or else deselects. MemeEditor does the same for the workspace around this wrapper.
  const handleWrapperPointerDown = (e: SyntheticEvent) => {
    if (!isAroundCanvas(e)) return;
    if (sheet) closeSheet();
    else if (activeLayerId) setActiveLayerId(null);
  };

  // Selecting on the canvas: with a layer's sheet open, the sheet follows the selection (picking a
  // sticker while editing text switches to the Media sheet); one opened from the layer tools pill
  // closes, leaving the new layer's pill. Other sheets (AI & Filters, brushes, background,
  // watermark) work whatever is selected, so they stay.
  const handleSelectLayer = (id: string | null) => {
    setActiveLayerId(id || null);
    // Bubble styles are for the caption they opened on.
    if (sheet === 'bubble') closeSheet();
    if (!id || !sheet || !LAYER_SHEETS.includes(sheet)) return;
    // A shape or censor region has no layer sheet: its quick tools are in the pill.
    if (sheetFromPill || (drawings || []).some((d) => d.id === id)) {
      closeSheet();
      return;
    }
    const target = captions.some((c) => c.id === id) ? 'text'
      : stickers.some((s) => s.id === id) || imageLayers.some((l) => l.id === id) ? 'media' : sheet;
    if (target !== sheet) openSheet(target);
  };

  return (
    <div
      data-canvas-room=""
      // A sticker's see-through canvas sits on a checkerboard.
      className={`canvas-wrapper${mode === 'sticker' ? ' canvas-wrapper--sticker' : ''}`}
      onPointerDown={handleWrapperPointerDown}
      // A picture, video or link dropped on the canvas area is added to the meme.
      onDragOver={(e) => {
        if (onDropMedia && [...(e.dataTransfer?.types || [])].some((t) => t === 'Files' || t === 'text/uri-list' || t === 'text/plain')) e.preventDefault();
      }}
      onDrop={(e) => {
        if (!onDropMedia) return;
        e.preventDefault();
        onDropMedia(e.dataTransfer);
      }}
    >
      <div className="canvas-viewport" data-canvas-room="">
        <AnimatePresence>
          {pasteToast && (
            <motion.div
              initial={{ opacity: 0, y: -16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              role="status"
              style={{
                position: 'absolute',
                top: '14px',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 9999,
                maxWidth: 'calc(100% - 32px)',
                background: pasteToast.error ? 'rgba(220, 38, 38, 0.95)' : 'rgba(16, 185, 129, 0.95)',
                color: '#ffffff',
                padding: '8px 18px',
                borderRadius: '24px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '0.85rem',
                fontWeight: 700,
                pointerEvents: 'none'
              }}
            >
              {!pasteToast.error && <Check size={16} />} {pasteToast.text || 'Image pasted from clipboard!'}
            </motion.div>
          )}
        </AnimatePresence>

        <CanvasEditor
          ref={canvasRef}
          imageUrl={isHoldingCanvasCompare ? (templateFaceMorph?.cleanOriginalUrl || activeTemplate?.originalUrl) : (activeTemplate?.rawImageUrl || activeTemplate?.imageUrl)}
          imageFit={imageFit}
          isNativeLayout={isNativeLayout}
          layoutDef={layoutDef}
          onUpdateSlotTransform={onUpdateSlotTransform}
          onDeleteLayer={onDeleteLayer}
          onDuplicateLayer={onDuplicateLayer}
          onSelectLayer={handleSelectLayer}
          onUpdateCaptionBounds={(id, props) => patchLayer('captions', id, props)}
          onUpdateStickerBounds={(id, props) => patchLayer('stickers', id, props)}
          onUpdateImageLayerBounds={(id, props) => patchLayer('imageLayers', id, props)}
          onUpdateDrawing={(id, props) => patchLayer('drawings', id, props)}
          onMoveLayers={placeLayers}
          onAddDrawing={onAddDrawing}
          isDrawingMode={isDrawingMode}
        >
          {/* Laid on the image area, clear of the header and footer bands: a blank canvas's start
              card, or a multi-panel layout's card in each empty panel. */}
          <div className="ie-image-area">
            {onAddPhoto && !isDrawingMode && <ImageStartPrompt onPhoto={onAddPhoto} />}
            {isNativeLayout && <ImagePanelPrompts layoutDef={layoutDef ?? null} isDrawingMode={isDrawingMode} onPhoto={onAddPhoto} />}
          </div>
        </CanvasEditor>

        {(isRemovingBg || isBlurringBg) && (
          <div
            className="canvas-loading-overlay"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(10, 12, 18, 0.75)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              color: '#ffffff',
              zIndex: 50,
              borderRadius: '12px',
              padding: '20px',
              textAlign: 'center'
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                background: 'rgba(255, 90, 54, 0.12)',
                border: '1.5px solid rgba(255, 90, 54, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '12px',
                boxShadow: '0 0 20px rgba(255, 90, 54, 0.25)'
              }}
            >
              <RefreshCw
                className="spin"
                style={{
                  width: 24,
                  height: 24,
                  color: 'var(--ui-accent, #ff5a36)'
                }}
              />
            </div>
            <span style={{ fontSize: '15px', fontWeight: 700, letterSpacing: '-0.01em', color: '#ffffff' }}>
              {isBlurringBg ? 'Blurring the background…' : mode === 'sticker' ? 'Cutting out your sticker…' : 'Removing Background...'}
            </span>
            <span style={{ fontSize: '12.5px', color: 'rgba(255, 255, 255, 0.65)', marginTop: '4px' }}>
              {isBlurringBg ? 'Finding the subject first' : 'This may take a moment'}
            </span>
          </div>
        )}

        <FacePinpointOverlay
          isOpen={isPinpointingFace}
          faceTarget={faceTarget}
          onUpdateTarget={setFaceTarget}
          onConfirm={handleConfirmPinpoint}
          onCancel={() => setIsPinpointingFace(false)}
          canvasRef={canvasRef}
          templateImageUrl={originalTemplateImgRef.current || activeTemplate?.originalUrl || activeTemplate?.imageUrl}
        />
      </div>
    </div>
  );
}
