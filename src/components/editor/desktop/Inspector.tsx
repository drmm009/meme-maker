import { useEffect, useLayoutEffect, useRef } from 'react';
import type { FocusEvent } from 'react';
import {
  AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical,
  BringToFront, Copy, Lock, LockOpen, RotateCw, ScanFace, SendToBack, Trash2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Row, SegmentedControl, Sheet } from '../../ui';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { useSelection } from '../panels/selection';
import type { EditorActions, LayerKind } from '../panels/selection';
import type { EditorMode } from '../editorModes';
import { redrawCanvas } from '../hooks/useCustomFonts';
import { useUnlock } from '../hooks/useUnlock';
import { isVideoUrl } from '../memeEditorUtils';
import BackgroundSheet from '../panels/BackgroundSheet';
import BandsSheet from '../panels/BandsSheet';
import BubbleSheet from '../panels/BubbleSheet';
import CanvasColorSheet from '../panels/CanvasColorSheet';
import CardFormSheet, { CardLookSheet } from '../panels/CardFormSheet';
import DieCutSheet from '../panels/DieCutSheet';
import DrawSheet from '../panels/DrawSheet';
import FaceSwapSheet from '../panels/FaceSwapSheet';
import FiltersSheet from '../panels/FiltersSheet';
import LayersSheet from '../panels/LayersSheet';
import MediaSheet from '../panels/MediaSheet';
import TextControls from '../panels/TextControls';
import type { TextCaption, TextSection } from '../panels/TextControls';
import WatermarkSheet from '../panels/WatermarkSheet';
import { AiCaptionPicksSheet, AiCaptionStyleSheet } from '../panels/AiCaptionSheets';
import { useAiCaptions } from '../panels/useAiCaptions';
import { StickerStyleSheet } from '../panels/StickerStrip';
import { AI_CAPTION_PREFIX } from '../aiMeme';
import DeskSection from './DeskSection';
import { FACE_SWAP } from '../../../utils/features';
import type { MemeImageLayer } from '../../../model/memeDocument';

// The inspector's sections have nothing to close.
const noop = () => {};

const TITLES: Record<LayerKind, string> = { caption: 'Text', card: 'Social card', sticker: 'Sticker', image: 'Photo', shape: 'Shape' };

const MODE_TITLES: Partial<Record<EditorMode, string>> = { social: 'Social card', sticker: 'Sticker', ai: 'AI meme', faceswap: 'Face swap' };

const ALIGN: { mode: string; label: string; Icon: LucideIcon }[] = [
  { mode: 'left', label: 'Align left', Icon: AlignStartVertical },
  { mode: 'hcenter', label: 'Centre across', Icon: AlignCenterVertical },
  { mode: 'right', label: 'Align right', Icon: AlignEndVertical },
  { mode: 'top', label: 'Align top', Icon: AlignStartHorizontal },
  { mode: 'vcenter', label: 'Centre up and down', Icon: AlignCenterHorizontal },
  { mode: 'bottom', label: 'Align bottom', Icon: AlignEndHorizontal },
];

function IconButton({ label, title = label, Icon, onClick, danger }: { label: string; title?: string; Icon: LucideIcon; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" className={`de-icon-btn de-icon-btn--small${danger ? ' de-icon-btn--danger' : ''}`} aria-label={label} title={title} onClick={onClick}>
      <Icon size={16} strokeWidth={2} />
    </button>
  );
}

// Where the layer sits: lined up with the meme, and in front of or behind the rest.
function ArrangeRow({ id, kind, actions }: { id: string; kind: LayerKind; actions: EditorActions }) {
  return (
    <div className="de-arrange" role="toolbar" aria-label="Arrange">
      {kind !== 'shape' && (
        <>
          {ALIGN.map((a) => <IconButton key={a.mode} label={a.label} Icon={a.Icon} onClick={() => actions.handleAlignLayers([id], a.mode)} />)}
          <span className="de-arrange-rule" aria-hidden="true" />
        </>
      )}
      <IconButton label="Bring to front" Icon={BringToFront} onClick={() => actions.moveLayer(id, 'front')} />
      <IconButton label="Send to back" Icon={SendToBack} onClick={() => actions.moveLayer(id, 'back')} />
    </div>
  );
}

// A text's words, typed here instead of in the phone's writing mode: what opens that mode (Add text, a second
// click on the text) puts the cursor here with the words selected. Left empty, the text goes.
function Words({ caption, actions }: { caption: TextCaption; actions: EditorActions }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const writingId = useEditorUiStore((s) => s.writingId);
  const closeWriter = useEditorUiStore((s) => s.closeWriter);
  const updateCaptionText = useMemeEditorStore((s) => s.updateCaptionText);
  const words = caption.text || '';

  useEffect(() => {
    if (writingId !== caption.id) return;
    ref.current?.focus();
    ref.current?.select();
    closeWriter();
  }, [writingId, caption.id, closeWriter]);

  // The field is as tall as its words.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [words]);

  const onBlur = (e: FocusEvent) => {
    const stays = (e.relatedTarget as HTMLElement | null)?.closest('.de-inspector');
    if (!words.trim() && !stays) actions.handleDeleteLayer(caption.id);
  };
  return (
    <textarea
      ref={ref}
      className="de-words"
      aria-label="Words"
      placeholder="Type your text"
      rows={2}
      value={words}
      onChange={(e) => updateCaptionText(caption.id, e.target.value)}
      onBlur={onBlur}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        // Escape leaves the words; the next one deselects the text.
        e.stopPropagation();
        e.currentTarget.blur();
      }}
    />
  );
}

const TEXT_GROUPS: { id: string; title: string; sections: TextSection[]; shut?: boolean }[] = [
  { id: 'text-font', title: 'Font', sections: ['font', 'format', 'size'] },
  { id: 'text-color', title: 'Color', sections: ['color', 'outline', 'shadow', 'box'] },
  { id: 'text-effects', title: 'Effects and spacing', sections: ['effects', 'spacing'] },
  { id: 'text-styles', title: 'Saved styles', sections: ['styles'], shut: true },
];

function TextInspector({ caption, actions }: { caption: TextCaption; actions: EditorActions }) {
  const patchLayer = useMemeEditorStore((s) => s.patchLayer);
  const updateCaptionText = useMemeEditorStore((s) => s.updateCaptionText);
  const customFonts = useEditorUiStore((s) => s.customFonts);
  const setCustomFonts = useEditorUiStore((s) => s.setCustomFonts);
  return (
    <>
      {TEXT_GROUPS.map((g) => (
        <DeskSection key={g.id} id={g.id} shut={g.shut}>
          <Sheet title={g.title} onClose={noop} className={`de-${g.id} ie-tool-sheet`}>
            <TextControls
              caption={caption}
              part={null}
              only={g.sections}
              colorTab="color"
              set={(patch) => actions.updateActiveCaptionProps(patch)}
              live={(patch) => patchLayer('captions', caption.id, patch)}
              onText={(text) => updateCaptionText(caption.id, text)}
              customFonts={customFonts}
              onCustomFonts={(fonts) => {
                setCustomFonts(fonts);
                redrawCanvas();
              }}
            />
          </Sheet>
        </DeskSection>
      ))}
      <DeskSection id="bubble" shut><BubbleSheet actions={actions} onClose={noop} /></DeskSection>
    </>
  );
}

// A photo in a grid layout: how it sits in its panel (the phone's Fit / Fill / Stretch button).
type Sizing = 'fit' | 'fill' | 'stretch';
const SIZINGS: { value: Sizing; label: string; title: string }[] = [
  { value: 'fit', label: 'Fit', title: 'The whole photo, inside its panel' },
  { value: 'fill', label: 'Fill', title: 'The panel covered, the photo cropped' },
  { value: 'stretch', label: 'Stretch', title: 'The whole photo, pulled to the panel’s shape' },
];

function PhotoInspector({ image, actions }: { image: MemeImageLayer; actions: EditorActions }) {
  const sizing: Sizing = !image.boxWidth ? 'fit' : image.crop ? 'fill' : 'stretch';
  // (A clip has no one picture to swap a face in or cut a subject out of.)
  const clip = isVideoUrl(image.url);
  return (
    <>
      <DeskSection id="media"><MediaSheet actions={actions} onClose={noop} /></DeskSection>
      <div className="de-block de-photo-more">
        {actions.isNativeLayout && (
          <Row label="In panel">
            <SegmentedControl ariaLabel="In its panel" variant="fill" value={sizing} options={SIZINGS} onChange={(v) => actions.handleFitImageToPanel(v)} />
          </Row>
        )}
        {FACE_SWAP && !clip && (
          <button type="button" className="de-wide-btn" onClick={() => actions.handleStartMorphFace(image)}>
            <ScanFace size={17} strokeWidth={2.1} aria-hidden="true" />Swap the face
          </button>
        )}
      </div>
      {!clip && <DeskSection id="background"><BackgroundSheet actions={actions} onClose={noop} /></DeskSection>}
      <DeskSection id="filters"><FiltersSheet actions={actions} onClose={noop} /></DeskSection>
    </>
  );
}

function CardSections({ actions }: { actions: EditorActions }) {
  return (
    <>
      <DeskSection id="card"><CardFormSheet actions={actions} onClose={noop} /></DeskSection>
      <DeskSection id="card-look"><CardLookSheet actions={actions} onClose={noop} /></DeskSection>
    </>
  );
}

// The Stickers maker's photo: its outline, then its looks.
function StickerSections({ actions, selected }: { actions: EditorActions; selected: boolean }) {
  return (
    <>
      <DeskSection id="sticker-style"><StickerStyleSheet actions={actions} onClose={noop} /></DeskSection>
      <DeskSection id="diecut"><DieCutSheet actions={actions} onClose={noop} /></DeskSection>
      {selected && <DeskSection id="media"><MediaSheet actions={actions} onClose={noop} /></DeskSection>}
      {selected && <DeskSection id="filters" shut><FiltersSheet actions={actions} onClose={noop} /></DeskSection>}
    </>
  );
}

// With nothing selected: the meme itself. The Social Card maker leads with its card.
function MemeInspector({ actions }: { actions: EditorActions }) {
  const mode = useEditorUiStore((s) => s.mode);
  const hasPhoto: boolean = useMemeEditorStore((s) =>
    Boolean(s.activeTemplate && !s.activeTemplate.canvasOnly && (s.activeTemplate.rawImageUrl || s.activeTemplate.imageUrl)));
  return (
    <>
      {mode === 'social' && <CardSections actions={actions} />}
      <DeskSection id="canvas"><CanvasColorSheet actions={actions} onClose={noop} /></DeskSection>
      {hasPhoto && <DeskSection id="filters"><FiltersSheet actions={actions} onClose={noop} /></DeskSection>}
      {hasPhoto && <DeskSection id="photo-background" shut><BackgroundSheet actions={actions} onClose={noop} /></DeskSection>}
      <DeskSection id="bands" shut><BandsSheet actions={actions} onClose={noop} /></DeskSection>
      <DeskSection id="watermark" shut><WatermarkSheet actions={actions} onClose={noop} /></DeskSection>
    </>
  );
}

// The right of the desktop editor: the selected layer's settings, all in one place and always there (no sheets to
// open), or with nothing selected the meme's own; under them every layer.
export default function Inspector({ actions }: { actions: EditorActions }) {
  const { id, kind, caption, sticker, image, drawing } = useSelection();
  const faceMorph = useMemeEditorStore((s) => s.templateFaceMorph);
  const mode = useEditorUiStore((s) => s.mode);
  const isSticker = mode === 'sticker';
  const title = kind === 'shape' && drawing?.type === 'censor' ? 'Censor' : isVideoUrl(image?.url) ? 'Clip' : kind && !(isSticker && kind === 'image') ? TITLES[kind] : MODE_TITLES[mode] ?? 'Canvas';
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const unlock = useUnlock();
  const locked = Boolean((caption || sticker || image || drawing)?.locked);
  // Held here, over the sections that come and go, so the captions written last.
  const ai = useAiCaptions(actions);
  const aiCard = mode === 'ai' && (!kind || Boolean(caption?.id?.startsWith(AI_CAPTION_PREFIX)));

  // A new sticker opens with its photo picked, so all its settings are there.
  const setActiveLayerId = useMemeEditorStore((s) => s.setActiveLayerId);
  const photoId: string | undefined = useMemeEditorStore((s) => s.imageLayers[0]?.id);
  const firstPhoto = useRef(isSticker ? photoId : undefined);
  useEffect(() => {
    if (firstPhoto.current) setActiveLayerId(firstPhoto.current);
  }, [setActiveLayerId]);

  return (
    <aside className="de-inspector ie-panels--sheet" aria-label={`${title} settings`}>
      <header className="de-inspector-head">
        <h2 className="de-panel-title">{title}</h2>
        {id && kind && !locked && (
          <div className="de-inspector-actions">
            {kind !== 'shape' && <IconButton label="Rotate 90°" Icon={RotateCw} onClick={() => actions.handleRotateLayer()} />}
            <IconButton label="Duplicate" title="Duplicate (Ctrl+D)" Icon={Copy} onClick={() => actions.handleDuplicateLayer(id)} />
            <IconButton label="Delete" title="Delete (Del)" Icon={Trash2} danger onClick={() => actions.handleDeleteLayer(id)} />
          </div>
        )}
      </header>
      {/* A locked layer (the list below) has the one thing to do first. */}
      {id && locked && (
        <div className="de-locked">
          <span className="de-locked-icon" aria-hidden="true"><Lock size={17} strokeWidth={2.2} /></span>
          <p>This layer is locked, so it can’t be moved or changed.</p>
          <button type="button" className="de-wide-btn" onClick={() => unlock(id)}><LockOpen size={16} strokeWidth={2.2} aria-hidden="true" />Unlock</button>
        </div>
      )}
      {/* Another kind of layer starts at the top of its settings. */}
      <div className="de-inspector-body" key={kind || 'canvas'} hidden={locked}>
        {aiCard && <DeskSection id="ai-caption-card" fixed><AiCaptionPicksSheet ai={ai} onClose={noop} /></DeskSection>}
        {mode === 'ai' && !kind && <DeskSection id="ai-caption-style"><AiCaptionStyleSheet ai={ai} onClose={noop} /></DeskSection>}
        {mode === 'faceswap' && !kind && (
          <div className="de-block">
            <button type="button" className="de-wide-btn" onClick={() => openSheet('faceSwap')}>
              <ScanFace size={17} strokeWidth={2.1} aria-hidden="true" />Swap again
            </button>
          </div>
        )}
        {id && kind === 'caption' && caption && <div className="de-words-wrap"><Words key={id} caption={caption} actions={actions} /></div>}
        {id && kind && <ArrangeRow id={id} kind={kind} actions={actions} />}
        {kind === 'caption' && caption && <TextInspector caption={caption} actions={actions} />}
        {kind === 'card' && <CardSections actions={actions} />}
        {kind === 'sticker' && sticker && (
          <>
            <DeskSection id="media"><MediaSheet actions={actions} onClose={noop} /></DeskSection>
            <DeskSection id="diecut"><DieCutSheet actions={actions} onClose={noop} /></DeskSection>
          </>
        )}
        {kind === 'image' && image && (isSticker ? <StickerSections actions={actions} selected /> : <PhotoInspector image={image} actions={actions} />)}
        {kind === 'shape' && drawing && <DeskSection id="shape" fixed><DrawSheet actions={actions} onClose={noop} forTool={drawing.type} /></DeskSection>}
        {!kind && (faceMorph
          ? <DeskSection id="face-swap" fixed><FaceSwapSheet morphProgress={faceMorph.morphProgress} actions={actions} /></DeskSection>
          : isSticker ? <StickerSections actions={actions} selected={false} /> : <MemeInspector actions={actions} />)}
      </div>
      <div className="de-layers">
        <DeskSection id="layers"><LayersSheet actions={actions} onClose={noop} /></DeskSection>
      </div>
    </aside>
  );
}
