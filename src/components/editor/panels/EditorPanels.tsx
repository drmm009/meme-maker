import { Fragment, useEffect, useRef } from 'react';
import { Type, Copy, PenLine, Sparkles, LayoutGrid, ScanFace, Palette } from 'lucide-react';
import { SocialCardIcon } from './editorIcons';
import { ToolDock, ToolStrip } from '../../ui';
import type { DockItem } from '../../ui';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { useSelection } from './selection';
import type { EditorActions } from './selection';
import TextSheet from './TextSheet';
import CanvasColorSheet from './CanvasColorSheet';
import WatermarkSheet from './WatermarkSheet';
import BandsSheet from './BandsSheet';
import MemeStyleSheet from './MemeStyleSheet';
import AiCaptionSheet from './AiCaptionSheet';
import CanvasStrip from './CanvasStrip';
import MediaSheet from './MediaSheet';
import DrawSheet from './DrawSheet';
import FiltersSheet from './FiltersSheet';
import AiFiltersStrip from './AiFiltersStrip';
import MediaStrip from './MediaStrip';
import TextRow from '../tools/TextRow';
import MemeWords from '../tools/MemeWords';
import { DrawArt } from '../tools/toolArt';
import StartTemplates from '../tools/StartTemplates';
import { useEmptyCanvas } from '../tools/blankMeme';
import FaceSwapSheet from './FaceSwapSheet';
import LayersSheet from './LayersSheet';
import ExportSheet from '../export/ExportSheet';
import LibrarySheet from '../library/LibrarySheet';
import LinkSheet from './LinkSheet';
import TemplatesSheet, { MemePickerSheet } from './TemplatesSheet';
import FaceSwapStrip from './FaceSwapStrip';
import CardFormSheet, { CardLookSheet } from './CardFormSheet';
import CardStrip from './CardStrip';
import AiMemeStudio, { AiMemeGallerySheet } from './AiMemeStudio';
import AiStrip from './AiStrip';
import StickerStrip, { StickerStyleSheet } from './StickerStrip';
import FaceSwapStudio from './FaceSwapStudio';
import StickerStudio, { StickerGallerySheet } from './StickerStudio';
import { opensOnPrompt } from '../aiMeme';
import StickersSheet from './StickersSheet';
import EmojiSheet from './EmojiSheet';
import BubbleSheet from './BubbleSheet';
import BackgroundSheet from './BackgroundSheet';
import DieCutSheet from './DieCutSheet';
import SocialCardSheet from './SocialCardSheet';
import CropSheet from './CropSheet';
import StickerCropSheet from './StickerCropSheet';
import LayerToolbar from './LayerToolbar';
import { DRAW_TOOLS, isDrawingOn, type DrawToolId } from './drawTools';
import { useSmoothHeight } from './useSmoothHeight';
import { EDITOR_MODES } from '../editorModes';
import type { DockTab } from '../editorModes';
import './panels.css';
// After every sheet's own styles: the sheets in the video editor's grey, black and orange.
import './sheetLook.css';
// Last: the makers' sheets on a desktop (the full editor and Social Card have their own layout there, editor/desktop).
import './desktopMakers.css';

// Text sits in the middle; the open section is the wide gradient pill. A focused maker's dock has
// only its mode's tabs (editorModes.ts), in its order.
const DOCK: DockItem[] = [
  { id: 'draw', label: 'Draw', Icon: PenLine, title: 'Draw on the meme' },
  { id: 'media', label: 'Media', Icon: Copy, title: 'Photos, videos, stickers and emoji' },
  { id: 'text', label: 'Text', Icon: Type, title: 'Text' },
  { id: 'fx', label: 'AI', Icon: Sparkles, title: 'AI tools and photo filters' },
  { id: 'canvas', label: 'Canvas', Icon: LayoutGrid, title: 'Canvas colour, bands and watermark' },
  { id: 'swap', label: 'Face Swap', Icon: ScanFace, title: 'Your face and the meme' },
  { id: 'card', label: 'Card', Icon: SocialCardIcon, title: 'The social card' },
  // The Face Swap maker's: Move to editor takes the meme into the full editor.
  { id: 'pro', label: 'Move to editor', Icon: Palette, title: 'Keep editing in the full editor', variant: 'secondary' },
];

// Media's Stickers and Emoji in the Templates sheet's look and height (Sticker Studio's, in the
// editor's orange: templatesSheet.css); the video editor's library keeps its own.
const EDITOR_LIBRARY_LOOK = 'sst-templates ie-tpl-orange';
const EditorStickersSheet = (props: { actions: EditorActions; onClose: () => void }) => <StickersSheet {...props} look={EDITOR_LIBRARY_LOOK} />;
const EditorEmojiSheet = (props: { actions: EditorActions; onClose: () => void }) => <EmojiSheet {...props} look={EDITOR_LIBRARY_LOOK} />;

// On a canvas with nothing on it yet, a template picked is what the meme starts from: it opens in its own shape, with
// its own words to change. On any other it is added as a photo.
function EditorTemplatesSheet({ actions, onClose }: { actions: EditorActions; onClose: () => void }) {
  const empty = useEmptyCanvas();
  return <TemplatesSheet actions={actions} onClose={onClose} pictures={!empty} onPick={empty ? (t) => actions.handleChangeMeme(t) : undefined} />;
}

const SHEETS = { text: TextSheet, media: MediaSheet, draw: DrawSheet, canvasColor: CanvasColorSheet, watermark: WatermarkSheet, bands: BandsSheet, memeStyle: MemeStyleSheet, aiCaption: AiCaptionSheet, filters: FiltersSheet, background: BackgroundSheet, layers: LayersSheet, export: ExportSheet, library: LibrarySheet, mediaLink: LinkSheet,
  templates: EditorTemplatesSheet, memes: MemePickerSheet, stickers: EditorStickersSheet, emoji: EditorEmojiSheet, bubble: BubbleSheet, diecut: DieCutSheet, stickerStyle: StickerStyleSheet, socialCard: SocialCardSheet,
  card: CardFormSheet, cardLook: CardLookSheet, aiGallery: AiMemeGallerySheet, stickerGallery: StickerGallerySheet, crop: CropSheet, stickerCrop: StickerCropSheet };
// Sheets for browsing a big library, shown full height (the meme needn't stay in view).
const FULL_SHEETS = new Set<string>(['templates', 'memes', 'stickers', 'emoji', 'aiGallery', 'stickerGallery', 'crop']);
// Sheets laid over the canvas from the bottom, as tall as they need, on a dim that closes them.
const OVER_SHEETS = new Set<string>(['export']);

// The bottom of the editor: the dock with the open tab's tool strip above it, or, when one of that
// tab's sheets is open, the strip above the sheet (so its tools stay one tap away). While a layer is
// selected (and not drawing), its tools pill (LayerToolbar) takes the strip's place above the dock,
// and above the sheets it opens, and no dock tab is lit.
export default function EditorPanels({ actions, onBack }: { actions: EditorActions; onBack?: () => void }) {
  // (Any sheet id can be opened; one with no sheet here shows nothing.)
  const sheet = useEditorUiStore((s) => s.sheet) as keyof typeof SHEETS | 'faceSwap' | null;
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const closeSheet = useEditorUiStore((s) => s.closeSheet);
  const openFullEditor = useEditorUiStore((s) => s.openFullEditor);
  const dockTab = useEditorUiStore((s) => s.dockTab);
  const drawTool = useEditorUiStore((s) => s.drawTool);
  const brushColor = useEditorUiStore((s) => s.brushColor);
  const sheetFromPill = useEditorUiStore((s) => s.sheetFromPill);
  const showDockTab = useEditorUiStore((s) => s.showDockTab);
  const pickDrawTool = useEditorUiStore((s) => s.pickDrawTool);
  const mode = useEditorUiStore((s) => s.mode);
  const busy = Boolean(actions.isRemovingBg);
  const photos = useMemeEditorStore((s) => s.imageLayers);
  const generated = photos.length > 0 && photos.every((l) => Boolean(l.originalUrl));
  // The Stickers maker shows its page (StickerStudio) until the sticker is made, unless its Templates
  // are open over it.
  const stickerPage = mode === 'sticker' && (!generated || busy);
  // The AI Meme maker shows its page (AiMemeStudio) until Generate makes the meme, unless its Templates
  // are open over it.
  const activeTemplate = useMemeEditorStore((s) => s.activeTemplate);
  const aiPage = mode === 'ai' && opensOnPrompt(activeTemplate);
  // The Face Swap maker's dock: Swap face (its page); once a swap is the meme, Swap again and Move to editor.
  const swapped = useMemeEditorStore((s) => Boolean(s.activeTemplate?.faceSwap));
  const swapDock: Partial<DockItem> = swapped
    ? { label: 'Swap again', title: 'Change the face or the picture', variant: 'secondary' }
    : { label: 'Swap face', title: 'Pick your face and a picture', variant: 'primary' };
  // The makers with action buttons for a dock (ui.css DockItem variant). The Stickers and AI Meme
  // makers aren't: their tools are the image editor's own floating dock (StickerStrip, AiStrip).
  const actionDock = mode === 'faceswap';
  const modeDock = mode === 'faceswap' && !swapped ? EDITOR_MODES[mode].dock.slice(0, 1) : EDITOR_MODES[mode].dock;
  const dock = modeDock.map((id) => DOCK.find((d) => d.id === id)).filter((d): d is DockItem => Boolean(d))
    .map((d) => (d.id === 'swap' && mode === 'faceswap' ? { ...d, ...swapDock } : d));
  const setActiveLayerId = useMemeEditorStore((s) => s.setActiveLayerId);
  const faceMorph = useMemeEditorStore((s) => s.templateFaceMorph);
  const { kind } = useSelection();
  const empty = useEmptyCanvas();
  // One element in every branch below, so its height can glide between them.
  const panelRef = useRef<HTMLDivElement>(null);
  const full = Boolean(sheet && (FULL_SHEETS.has(sheet) || sheet === 'faceSwap'));
  const over = Boolean(sheet && OVER_SHEETS.has(sheet));
  useSmoothHeight(panelRef, full || over);
  // A sheet opened from the pill belongs to its layer: once that layer is gone (deleted, or
  // deselected) the sheet closes, back to the dock, rather than staying with nothing under it. Not Layers, which is all of
  // them.
  const orphaned = sheetFromPill && !kind && sheet !== 'layers';
  useEffect(() => {
    if (orphaned) closeSheet();
  }, [orphaned, closeSheet]);

  if (stickerPage && sheet !== 'stickerGallery') {
    return (
      <div ref={panelRef} className="ie-panels ie-panels--sheet ie-panels--full">
        <StickerStudio actions={actions} onBack={onBack} />
      </div>
    );
  }

  if (aiPage && sheet !== 'aiGallery') {
    return (
      <div ref={panelRef} className="ie-panels ie-panels--sheet ie-panels--full">
        <AiMemeStudio actions={actions} onBack={onBack} />
      </div>
    );
  }

  if (faceMorph && !kind) {
    return (
      <div ref={panelRef} className="ie-panels ie-panels--sheet" data-sheet-ghosts="">
        <FaceSwapSheet morphProgress={faceMorph.morphProgress} actions={actions} />
      </div>
    );
  }

  const strip = dockTab === 'draw'
    ? <ToolStrip ariaLabel="Draw tools" layout="stacked" items={DRAW_TOOLS.map((t) => ({ ...t, icon: <DrawArt tool={t.id} color={brushColor} /> }))} active={sheet === 'draw' ? drawTool : null} live={sheet === 'draw' ? null : drawTool} onSelect={(id) => pickDrawTool(id as DrawToolId)} />
    : dockTab === 'media' ? <MediaStrip actions={actions} />
    : dockTab === 'text' ? <TextRow actions={actions} social />
    : dockTab === 'fx' ? <AiFiltersStrip actions={actions} />
    : dockTab === 'canvas' ? <CanvasStrip actions={actions} />
    : dockTab === 'swap' ? <FaceSwapStrip actions={actions} />
    : dockTab === 'card' ? <CardStrip />
    : dockTab === 'ai' ? <AiStrip actions={actions} />
    : dockTab === 'sticker' ? <StickerStrip actions={actions} /> : null;

  // A selected layer's pill replaces the strip, the Draw strip too unless a draw tool is live (taps
  // then draw rather than select). In the Stickers maker a photo keeps the Sticker strip: its few
  // buttons are the whole job there.
  const layerTools = Boolean(kind) && !isDrawingOn(dockTab, drawTool) && !faceMorph && !(mode === 'sticker' && kind === 'image');
  // In the Stickers and AI Meme makers the layer's tools take the place of the row over their dock.
  const layerPill = dockTab === 'sticker'
    ? <StickerStrip actions={actions} tools={<LayerToolbar actions={actions} />} />
    : dockTab === 'ai' ? <AiStrip actions={actions} tools={<LayerToolbar actions={actions} />} />
    : <LayerToolbar actions={actions} />;
  // The Stickers and AI Meme makers' editing screens have their tools as the dock (StickerStrip,
  // AiStrip) and Export in their header (MemeEditor), so no second dock under them.
  const ownDock = mode === 'sticker' || mode === 'ai';
  const tabs = (
    <ToolDock
      ariaLabel="Editor tools"
      items={dock}
      active={layerTools || actionDock ? null : dockTab}
      onSelect={(id) => {
        if (id === 'pro') {
          openFullEditor();
          return;
        }
        if (id === 'swap' && mode === 'faceswap') {
          openSheet('faceSwap');
          return;
        }
        // Every tab deselects the layer and shows its strip; a strip always shows, so tapping the lit
        // tab again keeps it (and stops drawing). With a layer selected no tab is lit.
        setActiveLayerId(null);
        showDockTab(id as DockTab);
      }}
    />
  );
  const SheetComponent = sheet && sheet !== 'faceSwap' && !orphaned ? SHEETS[sheet] : null;
  if (sheet === 'faceSwap') {
    return (
      <div ref={panelRef} className="ie-panels ie-panels--sheet ie-panels--full">
        <FaceSwapStudio actions={actions} onClose={closeSheet} onBack={onBack} />
      </div>
    );
  }
  if (SheetComponent && full) {
    // A browsing sheet takes the editor's whole height, over the meme, with its own close button.
    return (
      <div ref={panelRef} className="ie-panels ie-panels--sheet ie-panels--full">
        <SheetComponent actions={actions} onClose={closeSheet} />
      </div>
    );
  }
  if (SheetComponent && over) {
    return (
      <div ref={panelRef} className="ie-panels ie-panels--sheet ie-panels--over">
        <SheetComponent actions={actions} onClose={closeSheet} />
        {/* After the sheet, so it's still there when the closing sheet's copy takes a fading copy of it. */}
        <div className="ie-panels-dim" aria-hidden="true" data-sheet-dim="" onClick={closeSheet} />
      </div>
    );
  }
  if (SheetComponent) {
    return (
      <div ref={panelRef} className={`ie-panels ie-panels--sheet${actionDock ? ' ie-panels--actions' : ''}`} data-sheet-ghosts="">
        <Fragment key="tools">{layerTools && sheetFromPill ? layerPill : strip}</Fragment>
        <SheetComponent actions={actions} onClose={closeSheet} />
      </div>
    );
  }

  // In the full editor, the words on the meme over the Text tab's tools and a selected text's; on a canvas with
  // nothing on it, not even a layout's captions, templates to start from. (The tools have a key, here and over a sheet
  // above, so with these over them they are still the same row: where it was scrolled to, and the keyboard's place.)
  const words = mode === 'full' && (layerTools ? kind === 'caption' : dockTab === 'text');
  return (
    <div ref={panelRef} className={`ie-panels${actionDock ? ' ie-panels--maker' : ''}${actionDock ? ' ie-panels--actions' : ''}`} data-sheet-ghosts="">
      {words && <MemeWords />}
      {empty && !layerTools && <StartTemplates actions={actions} />}
      <Fragment key="tools">{layerTools ? layerPill : strip}</Fragment>
      {!ownDock && tabs}
    </div>
  );
}
