import { ToolStrip } from '../../ui';
import type { StripItem } from '../../ui';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { AddTextArt, BarsArt, CanvasColourArt, FiltersArt } from '../tools/toolArt';
import { useMemePicture } from '../tools/memePicture';
import type { EditorActions } from './selection';

// The Face Swap maker's strip, above its dock (Swap face, then Swap again, Move to editor and Export, in
// EditorPanels; the swap itself is on its page, FaceSwapStudio): Text adds a caption, Effects opens
// the photo filters, Bars opens the header and footer bands' sheet (as on the Canvas strip), Canvas opens
// the canvas colour.
export default function FaceSwapStrip({ actions }: { actions: EditorActions }) {
  const sheet = useEditorUiStore((s) => s.sheet);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const closeSheet = useEditorUiStore((s) => s.closeSheet);
  const canvasBgColor = useMemeEditorStore((s) => s.canvasBgColor);
  const headerOn = useMemeEditorStore((s) => Boolean(s.canvasHeader?.enabled));
  const footerOn = useMemeEditorStore((s) => Boolean(s.canvasFooter?.enabled));

  const picture = useMemePicture();
  const colour = canvasBgColor === 'transparent' ? 'repeating-conic-gradient(#888 0 25%, #ddd 0 50%) 0 0 / 8px 8px' : canvasBgColor || '#ffffff';
  const items: StripItem[] = [
    { id: 'text', label: 'Text', title: 'Add a caption', icon: <AddTextArt /> },
    { id: 'effects', label: 'Effects', title: 'Photo effects and filters', icon: <FiltersArt picture={picture} />, active: sheet === 'filters' },
    { id: 'bands', label: 'Bars', title: 'Header and footer: bars above and below the meme', icon: <BarsArt picture={picture} />, active: sheet === 'bands' },
    { id: 'canvas', label: 'Canvas', title: 'Canvas colour', icon: <CanvasColourArt colour={colour} />, active: sheet === 'canvasColor' },
  ];

  // The sheet each button opens; tapping it again closes it.
  const SHEET: Record<string, string> = { effects: 'filters', bands: 'bands', canvas: 'canvasColor' };
  const onSelect = (id: string) => {
    if (id === 'text') {
      actions.handleAddCaption();
      return;
    }
    if (sheet === SHEET[id]) {
      closeSheet();
      return;
    }
    if (id === 'bands' && !headerOn && !footerOn) actions.handleToggleCanvasHeader();
    openSheet(SHEET[id]);
  };

  return <ToolStrip ariaLabel="Face swap tools" layout="stacked" items={items} onSelect={onSelect} />;
}
