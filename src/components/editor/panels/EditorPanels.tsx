import { useEffect, useRef } from 'react';
import { Type, Copy, PenLine, Sparkles, LayoutGrid, ScanFace, Wand2, Download, Palette, Plus } from 'lucide-react';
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
import TextStrip from './TextStrip';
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
import { makeStickerTemplate } from '../stickerMaker';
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
import { DRAW_TOOLS, isDrawingOn } from './drawTools';
import { useSmoothHeight } from './useSmoothHeight';
import { useWideScreen } from '../../ui/useWideScreen';
import { EDITOR_MODES } from '../editorModes';
import type { EditorMode } from '../editorModes';
import './panels.css';
// After every sheet's own styles: the sheets in the video editor's grey, black and orange.
import './sheetLook.css';
// Last: the side panel on a desktop.
import './desktopPanel.css';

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
  { id: 'ai', label: 'AI', Icon: Wand2, title: 'AI meme ideas' },
  // The AI Meme maker's New: its page again (the same meme and idea).
  { id: 'new', label: 'New', Icon: Plus, title: 'Start again', variant: 'secondary' },
  // The Face Swap, Stickers and AI Meme makers': Move to editor takes the meme into the full editor.
  { id: 'pro', label: 'Move to editor', Icon: Palette, title: 'Keep editing in the full editor', variant: 'secondary' },
  { id: 'export', label: 'Export', Icon: Download, title: 'Save or share it', variant: 'primary' },
];

// Media's Stickers and Emoji in the Templates sheet's look and height (Sticker Studio's, in the
// editor's orange: templatesSheet.css); the video editor's library keeps its own.
const EDITOR_LIBRARY_LOOK = 'sst-templates ie-tpl-orange';
const EditorStickersSheet = (props: { actions: EditorActions; onClose: () => void }) => <StickersSheet {...props} look={EDITOR_LIBRARY_LOOK} />;
const EditorEmojiSheet = (props: { actions: EditorActions; onClose: () => void }) => <EmojiSheet {...props} look={EDITOR_LIBRARY_LOOK} />;

// The AI Meme maker's caption card and caption style sheets are drawn by its dock (AiStrip), which keeps the captions.
const DRAWN_BY_DOCK = () => null;
const SHEETS = { aiCaptionCard: DRAWN_BY_DOCK, aiCaptionStyle: DRAWN_BY_DOCK, text: TextSheet, media: MediaSheet, draw: DrawSheet, canvasColor: CanvasColorSheet, watermark: WatermarkSheet, bands: BandsSheet, memeStyle: MemeStyleSheet, aiCaption: AiCaptionSheet, filters: FiltersSheet, background: BackgroundSheet, layers: LayersSheet, export: ExportSheet, library: LibrarySheet, mediaLink: LinkSheet,
  templates: TemplatesSheet, memes: MemePickerSheet, stickers: EditorStickersSheet, emoji: EditorEmojiSheet, bubble: BubbleSheet, diecut: DieCutSheet, stickerStyle: StickerStyleSheet, socialCard: SocialCardSheet,
  card: CardFormSheet, cardLook: CardLookSheet, aiGallery: AiMemeGallerySheet, faceSwap: FaceSwapStudio, stickerGallery: StickerGallerySheet, crop: CropSheet, stickerCrop: StickerCropSheet };
// Sheets for browsing a big library, shown full height (the meme needn't stay in view).
const FULL_SHEETS = new Set<string>(['templates', 'memes', 'stickers', 'emoji', 'aiGallery', 'faceSwap', 'stickerGallery', 'crop']);
// Sheets laid over the canvas from the bottom, as tall as they need, on a dim that closes them.
const OVER_SHEETS = new Set<string>(['export']);

// The bottom of the editor: the dock with the open tab's tool strip above it, or, when one of that
// tab's sheets is open, the strip above the sheet (so its tools stay one tap away). While a layer is
// selected (and not drawing), its tools pill (LayerToolbar) takes the strip's place above the dock,
// and above the sheets it opens, and no dock tab is lit.
export default function EditorPanels({ actions, onBack }: { actions: EditorActions; onBack?: () => void }) {
  const sheet: keyof typeof SHEETS | null = useEditorUiStore((s: { sheet: keyof typeof SHEETS | null }) => s.sheet);
  const openSheet = useEditorUiStore((s: { openSheet: (sheet: string) => void }) => s.openSheet);
  const closeSheet = useEditorUiStore((s: { closeSheet: () => void }) => s.closeSheet);
  const openFullEditor = useEditorUiStore((s: { openFullEditor: () => void }) => s.openFullEditor);
  const dockTab: string | null = useEditorUiStore((s: { dockTab: string | null }) => s.dockTab);
  const drawTool: string | null = useEditorUiStore((s: { drawTool: string | null }) => s.drawTool);
  const sheetFromPill: boolean = useEditorUiStore((s: { sheetFromPill: boolean }) => s.sheetFromPill);
  const showDockTab = useEditorUiStore((s: { showDockTab: (tab: string) => void }) => s.showDockTab);
  const pickDrawTool = useEditorUiStore((s: { pickDrawTool: (tool: string) => void }) => s.pickDrawTool);
  const mode: EditorMode = useEditorUiStore((s: { mode: EditorMode }) => s.mode);
  const busy = Boolean(actions.isRemovingBg);
  const photos: { originalUrl?: string | null }[] = useMemeEditorStore((s: { imageLayers: { originalUrl?: string | null }[] }) => s.imageLayers);
  const generated = photos.length > 0 && photos.every((l) => Boolean(l.originalUrl));
  // The Stickers maker shows its page (StickerStudio) until the sticker is made, unless its Gallery
  // is open over it; then its dock is Move to editor and Export.
  const stickerPage = mode === 'sticker' && (!generated || busy);
  // The AI Meme maker shows its page (AiMemeStudio) until Generate makes the meme, unless its Gallery
  // is open over it; then its dock is New, Move to editor and Export.
  const activeTemplate = useMemeEditorStore((s: { activeTemplate: { editorMode?: string; aiPicked?: boolean } | null }) => s.activeTemplate);
  const aiPage = mode === 'ai' && opensOnPrompt(activeTemplate);
  // The Face Swap maker's dock: Swap face (its page); once a swap is the meme, Swap again, Move to editor
  // and Export.
  const swapped = useMemeEditorStore((s: { activeTemplate: { faceSwap?: unknown } | null }) => Boolean(s.activeTemplate?.faceSwap));
  const swapDock: Partial<DockItem> = swapped
    ? { label: 'Swap again', title: 'Change the face or the picture', variant: 'secondary' }
    : { label: 'Swap face', title: 'Pick your face and a picture', variant: 'primary' };
  // The makers with action buttons for a dock (ui.css DockItem variant). The Stickers and AI Meme
  // makers aren't: their tools are the image editor's own floating dock (StickerStrip, AiStrip).
  const actionDock = mode === 'faceswap';
  const modeDock = mode === 'faceswap' && !swapped ? EDITOR_MODES[mode].dock.slice(0, 1) : EDITOR_MODES[mode].dock;
  const dock = modeDock.map((id) => DOCK.find((d) => d.id === id)).filter((d): d is DockItem => Boolean(d))
    .map((d) => (d.id === 'swap' && mode === 'faceswap' ? { ...d, ...swapDock } : d));
  const setActiveLayerId = useMemeEditorStore((s: { setActiveLayerId: (id: string | null) => void }) => s.setActiveLayerId);
  const faceMorph = useMemeEditorStore((s: { templateFaceMorph: { morphProgress?: number } | null }) => s.templateFaceMorph);
  const { kind } = useSelection();
  // On a desktop the panel is at the side (desktopPanel.css), with room for the tabs over an open sheet.
  const tabsOverSheet = useWideScreen() && (mode === 'full' || mode === 'social');
  // One element in every branch below, so its height can glide between them.
  const panelRef = useRef<HTMLDivElement>(null);
  const full = Boolean(sheet && FULL_SHEETS.has(sheet));
  const over = Boolean(sheet && OVER_SHEETS.has(sheet));
  useSmoothHeight(panelRef, full || over);
  // A sheet opened from the pill belongs to its layer: once that layer is gone (deleted, or
  // deselected) the sheet closes, back to the dock, rather than staying with nothing under it.
  const orphaned = sheetFromPill && !kind;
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
    ? <ToolStrip ariaLabel="Draw tools" layout="stacked" items={DRAW_TOOLS} active={sheet === 'draw' ? drawTool : null} live={sheet === 'draw' ? null : drawTool} onSelect={pickDrawTool} />
    : dockTab === 'media' ? <MediaStrip actions={actions} />
    : dockTab === 'text' ? <TextStrip actions={actions} />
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
  // In the Stickers maker the layer's tools take the tools' dock's place.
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
        if (id === 'new') {
          actions.handleChangeMeme(makeStickerTemplate());
          return;
        }
        if (id === 'pro') {
          openFullEditor();
          return;
        }
        if (id === 'swap' && mode === 'faceswap') {
          openSheet('faceSwap');
          return;
        }
        if (id === 'export') {
          if (sheet === 'export') closeSheet();
          else openSheet('export');
          return;
        }
        // Every tab deselects the layer and shows its strip; a strip always shows, so tapping the lit
        // tab again keeps it (and stops drawing). With a layer selected no tab is lit.
        setActiveLayerId(null);
        showDockTab(id);
      }}
    />
  );
  const SheetComponent = sheet && !orphaned ? SHEETS[sheet] : null;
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
        {layerTools && sheetFromPill ? layerPill : strip}
        <SheetComponent actions={actions} onClose={closeSheet} />
        {/* After the strip, which stays first in every branch so it isn't remounted (the AI strip keeps
            its captions); desktopPanel.css shows the tabs on top. */}
        {tabsOverSheet && tabs}
      </div>
    );
  }

  return (
    <div ref={panelRef} className={`ie-panels${actionDock ? ' ie-panels--maker' : ''}${actionDock ? ' ie-panels--actions' : ''}`} data-sheet-ghosts="">
      {layerTools ? layerPill : strip}
      {!ownDock && tabs}
    </div>
  );
}
