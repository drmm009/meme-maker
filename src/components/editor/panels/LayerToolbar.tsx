import { Trash2, FileText, SlidersHorizontal, Copy, Scissors, ScanFace, Ellipsis, Layers, Palette, PenLine, Shrink, Expand, MoveHorizontal } from 'lucide-react';
import { BackgroundIcon, BubbleIcon, FiltersIcon } from './editorIcons';
import { FloatingToolbar } from '../../ui';
import type { ToolbarItem } from '../../ui';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { useSelection } from './selection';
import type { EditorActions } from './selection';
import { primeKeyboard } from './textWriterKeyboard';
import { FACE_SWAP } from '../../../utils/features';

// The selected layer's quick tools, a pill sitting just above the dock in place of the tab's tool
// strip (EditorPanels). A caption's has Edit (the writing mode, TextWriter, where every text tool is),
// Bubble for a speech bubble, then Layers and Delete (tapping the empty canvas or a dock tab deselects
// it). Pills scroll sideways if tools don't fit. A sheet opened here keeps the pill above
// it, its button lit; tapping that button again closes the sheet. In a grid layout a photo's pill has,
// before More, one Fit / Fill / Stretch switch: it names how the photo sits in its panel now (Fit: the
// whole picture inside it; Fill: the panel covered exactly, the picture cropped; Stretch: the whole
// picture pulled to the panel's shape; the last two lit) and a tap moves on to the next.

type OpenSheet = (sheet: string, focus?: string | null, fromPill?: boolean) => void;

export default function LayerToolbar({ actions }: { actions: EditorActions }) {
  const { id, kind, caption, sticker, image, drawing } = useSelection();
  const mode: string = useEditorUiStore((s: { mode: string }) => s.mode);
  const sheet: string | null = useEditorUiStore((s: { sheet: string | null }) => s.sheet);
  const sheetFocus: string | null = useEditorUiStore((s: { sheetFocus: string | null }) => s.sheetFocus);
  const openSheet: OpenSheet = useEditorUiStore((s: { openSheet: OpenSheet }) => s.openSheet);
  const closeSheet = useEditorUiStore((s: { closeSheet: () => void }) => s.closeSheet);
  const pickDrawTool = useEditorUiStore((s: { pickDrawTool: (tool: string) => void }) => s.pickDrawTool);
  const openWriter = useEditorUiStore((s: { openWriter: (id: string) => void }) => s.openWriter);

  if (!id || !kind) return null;

  // A button that opens a sheet: lit while that sheet is open, and closes it when tapped again.
  const opens = (target: string, focus: string | null = null) => {
    const on = sheet === target && (sheetFocus || null) === focus;
    return { active: on, onClick: () => (on ? closeSheet() : openSheet(target, focus, true)) };
  };

  // Every layer's own actions: icons only, after a divider.
  const layers: ToolbarItem = { id: 'layers', label: 'Layers', title: 'All layers: order, hide, lock', Icon: Layers, iconOnly: true, ...opens('layers') };
  const del: ToolbarItem = { id: 'delete', label: 'Delete', Icon: Trash2, danger: true, iconOnly: true, onClick: () => actions.handleDeleteLayer(id) };
  const dup: ToolbarItem = { id: 'duplicate', label: 'Copy', title: 'Duplicate', Icon: Copy, iconOnly: true, onClick: () => actions.handleDuplicateLayer(id) };
  let items: ToolbarItem[] = [];
  if (kind === 'caption' && caption) {
    // A text's pill, as every layer's: Edit (the writing mode, TextWriter, holding every text tool),
    // Bubble (the bubble styles: picking one turns plain text into a bubble), then Layers and Delete.
    items = [
      { id: 'edit', label: 'Edit', title: 'Edit the words, font, colour and effects', Icon: PenLine, onClick: () => { primeKeyboard(); openWriter(caption.id); } },
      { id: 'bubble', label: 'Bubble', title: caption.bubbleStyle ? 'Bubble style' : 'Make it a speech bubble', Icon: BubbleIcon, ...opens('bubble') },
      layers,
      del,
    ];
  } else if (kind === 'card' && caption) {
    items = [
      { id: 'details', label: 'Details', title: 'Names, words and time', Icon: FileText, ...opens('card') },
      { id: 'look', label: 'Look', title: 'Theme and badges', Icon: Palette, ...opens('cardLook') },
      dup,
      layers,
      del,
    ];
  } else if (kind === 'sticker' && sticker) {
    items = [
      { id: 'edit', label: 'Edit', title: 'Edit sticker', Icon: SlidersHorizontal, ...opens('media', 'edit') },
      {
        id: 'diecut',
        label: 'Die-cut',
        title: sticker.dieCut ? 'Die-cut border (on)' : 'Add die-cut border',
        Icon: Scissors,
        active: sheet === 'diecut',
        onClick: () => {
          if (sheet === 'diecut') {
            closeSheet();
          } else {
            // Just looking doesn't add a border: the sheet's switch, a colour or a width does.
            openSheet('diecut', null, true);
          }
        },
      },
      dup,
      layers,
      del,
    ];
  } else if (kind === 'image' && image) {
    // A grid layout: one switch through Fit, Fill and Stretch for the photo's panel. Filled, the photo
    // has the panel as its box (boxWidth) and a crop; stretched, the box and no crop.
    const sizing = !image.boxWidth ? 'fit' : image.crop ? 'fill' : 'stretch';
    const NEXT = { fit: 'fill', fill: 'stretch', stretch: 'fit' } as const;
    const SIZING = {
      fit: { label: 'Fit', Icon: Shrink, title: 'Fitting inside its panel. Tap to fill the panel' },
      fill: { label: 'Fill', Icon: Expand, title: 'Filling its panel (cropped). Tap to stretch it to the panel' },
      stretch: { label: 'Stretch', Icon: MoveHorizontal, title: 'Stretched to its panel. Tap to fit it inside' },
    } as const;
    const panelTools: ToolbarItem[] = actions.isNativeLayout ? [
      {
        id: 'sizing',
        label: SIZING[sizing].label,
        title: SIZING[sizing].title,
        Icon: SIZING[sizing].Icon,
        active: sizing !== 'fit',
        onClick: () => actions.handleFitImageToPanel(NEXT[sizing]),
      },
    ] : [];
    items = [
      ...(FACE_SWAP ? [{ id: 'faceswap', label: 'Face Swap', title: 'Face swap with AI', Icon: ScanFace, onClick: () => actions.handleStartMorphFace(image) }] : []),
      { id: 'background', label: 'Background', title: 'Background blur and background removal', Icon: BackgroundIcon, ...opens('background') },
      { id: 'filters', label: 'Filters', Icon: FiltersIcon, ...opens('filters') },
      ...panelTools,
      { id: 'more', label: 'More', title: 'More: mirror, crop, replace, look', Icon: Ellipsis, iconOnly: true, ...opens('media') },
      layers,
      del,
    ];
  } else if (kind === 'shape' && drawing) {
    // Style opens the Draw sheet on this shape's tool; its settings then change this shape.
    items = [
      { id: 'style', label: 'Style', title: drawing.type === 'censor' ? 'Censor style and strength' : 'Shape, colour and width', Icon: Palette, onClick: () => pickDrawTool(drawing.type) },
      dup,
      // Layers: where it sits among the text, stickers and photos (in front of them, or behind).
      layers,
      del,
    ];
  }
  // The Stickers maker keeps one sticker simple: no copies, no layer list.
  if (mode === 'sticker') items = items.filter((item) => item.id !== 'duplicate' && item.id !== 'layers');

  return (
    <div className="ie-layer-dock">
      <FloatingToolbar ariaLabel="Layer tools" className="ie-layer-toolbar" items={items} />
    </div>
  );
}
