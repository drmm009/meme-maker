import { useEffect, useState, type ChangeEvent, type PointerEvent, type RefObject, type SyntheticEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import CanvasEditor from '../CanvasEditor';
import FacePinpointOverlay from '../FacePinpointOverlay';
import ImageStartPrompt from './ImageStartPrompt';
import ImagePanelPrompts from './ImagePanelPrompts';
import { useMemeEditorStore } from './store/useMemeEditorStore';
import { useEditorUiStore } from './store/useEditorUiStore';
import type { CanvasEditorProps } from '../CanvasEditor';
import type { EditorCanvas } from '../canvas/render/sceneTypes';
import type { useFaceMorph } from './hooks/useFaceMorph';
import type { CutOutStage } from '../../utils/photoCutout';

const STAGE_COPY: Record<CutOutStage, { title: string; detail: string }> = {
  'loading-model': { title: 'Loading AI model…', detail: 'First time only — cached after' },
  'finding-subject': { title: 'Finding the subject…', detail: 'Detecting people, pets & objects' },
  'refining-edges': { title: 'Refining edges…', detail: 'Polishing hair & fine details' },
  'cutting-out': { title: 'Cutting out subject…', detail: 'Almost done' },
};

// Sheets that edit the selected layer, so they follow the selection.
const LAYER_SHEETS: readonly string[] = ['text', 'media'];

// The canvas area: the meme canvas with its overlays (background-removal spinner, face pinpointing).
// Tapping the empty space around the canvas deselects.
// A press on the canvas's surroundings: this wrapper or its viewport themselves, not
// the canvas, its handles or a button laid over it.
const isAroundCanvas = (e: SyntheticEvent) => e.target === e.currentTarget || Boolean((e.target as Element | null)?.hasAttribute?.('data-canvas-room'));

interface CanvasStageProps extends Pick<CanvasEditorProps, 'imageFit' | 'isNativeLayout' | 'layoutDef' | 'onAddDrawing' | 'onDeleteLayer' | 'onDuplicateLayer' | 'onUpdateSlotTransform'> {
  canvasRef: RefObject<EditorCanvas | null>;
  isDrawingMode: boolean;
  isRemovingBg?: boolean;
  isBlurringBg?: boolean;
  bgStage?: CutOutStage | null;
  faceMorph: ReturnType<typeof useFaceMorph>;
  onDropMedia?: (dataTransfer: DataTransfer | null | undefined) => void;
  onAddPhoto?: (e: ChangeEvent<HTMLInputElement>) => void;
}

export default function CanvasStage({
  canvasRef, imageFit, isNativeLayout, layoutDef, isDrawingMode, isRemovingBg, isBlurringBg, bgStage,
  onAddDrawing, onDeleteLayer, onDuplicateLayer, onUpdateSlotTransform, faceMorph, onDropMedia, onAddPhoto
}: CanvasStageProps) {
  const isBusyBg = Boolean(isRemovingBg || isBlurringBg);
  const [elapsedSec, setElapsedSec] = useState(0);
  useEffect(() => {
    if (!isBusyBg) {
      setElapsedSec(0);
      return undefined;
    }
    const started = Date.now();
    const id = window.setInterval(() => setElapsedSec(Math.floor((Date.now() - started) / 1000)), 500);
    return () => window.clearInterval(id);
  }, [isBusyBg]);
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
  // sheet, or else deselects; just off the canvas, on a handle at its edge, it takes hold of that. MemeEditor does the same
  // for the workspace around this wrapper.
  const handleWrapperPointerDown = (e: PointerEvent) => {
    if (!isAroundCanvas(e) || canvasRef.current?.grabHandle?.(e)) return;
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

        {isBusyBg && (() => {
          const stage = bgStage ? STAGE_COPY[bgStage] : null;
          const title = stage?.title ?? (isBlurringBg ? 'Blurring the background…' : mode === 'sticker' ? 'Cutting out your sticker…' : 'Removing background…');
          const detail = stage?.detail ?? (isBlurringBg ? 'Finding the subject first' : 'Working on your photo…');
          return (
            <div
              className="canvas-loading-overlay"
              role="status"
              aria-live="polite"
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
                background: 'rgba(10, 12, 18, 0.78)',
                WebkitBackdropFilter: 'blur(8px)',
                backdropFilter: 'blur(8px)',
                color: '#ffffff',
                zIndex: 50,
                borderRadius: '12px',
                padding: '20px',
                textAlign: 'center',
              }}
            >
              <div
                className="cutout-pulse"
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: '50%',
                  background: 'color-mix(in srgb, var(--ui-accent, #ff5a36) 14%, transparent)',
                  border: '1.5px solid color-mix(in srgb, var(--ui-accent, #ff5a36) 40%, transparent)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '12px',
                  boxShadow: '0 0 20px color-mix(in srgb, var(--ui-accent, #ff5a36) 25%, transparent)',
                }}
              >
                <RefreshCw
                  className="spin"
                  style={{
                    width: 24,
                    height: 24,
                    color: 'var(--ui-accent, #ff5a36)',
                  }}
                />
              </div>
              <span style={{ fontSize: 'var(--fs-base, 15px)', fontWeight: 700, letterSpacing: '-0.01em', color: '#ffffff' }}>
                {title}
              </span>
              <span style={{ fontSize: 'var(--fs-sm, 13px)', color: 'rgba(255, 255, 255, 0.72)', marginTop: '4px' }}>
                {detail}{elapsedSec >= 2 ? ` · ${elapsedSec}s` : ''}
              </span>
              <div className="cutout-bar" aria-hidden="true" />
            </div>
          );
        })()}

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
