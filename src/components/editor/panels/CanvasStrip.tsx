import { CENSOR_TOOL } from './drawTools';
import { ToolStrip } from '../../ui';
import type { StripItem } from '../../ui';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { BarsArt, CanvasColourArt, CensorArt, MemeStyleArt, WatermarkArt } from '../tools/toolArt';
import { useMemePicture } from '../tools/memePicture';
import type { EditorActions } from './selection';

// The Canvas tab's strip: Meme Style (ready-made layouts of the caption and picture: MemeStyleSheet),
// Canvas Style (background colour, mirror, crop) and Watermark open their sheets; Bars opens the header and footer
// bands' sheet (switching the header on if neither band is); Censor picks the censor draw tool, dragging out regions
// while this tab shows (its settings in the draw sheet). Each is shown on the meme's own picture.
export default function CanvasStrip({ actions }: { actions: EditorActions }) {
  const canvasBgColor = useMemeEditorStore((s) => s.canvasBgColor);
  const gradient = useMemeEditorStore((s) => s.canvasBgGradient);
  const headerOn = useMemeEditorStore((s) => Boolean(s.canvasHeader?.enabled));
  const footerOn = useMemeEditorStore((s) => Boolean(s.canvasFooter?.enabled));
  const sheet = useEditorUiStore((s) => s.sheet);
  const watermarkOn = useEditorUiStore((s) => Boolean(s.watermark?.enabled));
  const updateWatermark = useEditorUiStore((s) => s.updateWatermark);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const closeSheet = useEditorUiStore((s) => s.closeSheet);
  const drawTool = useEditorUiStore((s) => s.drawTool);
  const pickDrawTool = useEditorUiStore((s) => s.pickDrawTool);
  const censoring = drawTool === 'censor';
  const picture = useMemePicture();
  const colour = gradient ? `linear-gradient(135deg, ${gradient.join(', ')})` : canvasBgColor === 'transparent' ? 'repeating-conic-gradient(#888 0 25%, #ddd 0 50%) 0 0 / 8px 8px' : canvasBgColor || '#ffffff';

  const items: StripItem[] = [
    { id: 'memeStyle', label: 'Meme Style', title: 'Caption, Polaroid, Classic, bars and more', icon: <MemeStyleArt picture={picture} />, active: sheet === 'memeStyle' },
    { id: 'style', label: 'Canvas Style', title: 'Background colour, mirror and crop', icon: <CanvasColourArt colour={colour} />, active: sheet === 'canvasColor' },
    { id: 'bands', label: 'Bars', title: 'Header and footer: bars above and below the meme', icon: <BarsArt picture={picture} />, active: sheet === 'bands' },
    { ...CENSOR_TOOL, icon: <CensorArt />, active: censoring && sheet === 'draw' },
    { id: 'watermark', label: 'Watermark', title: 'Watermark Settings', icon: <WatermarkArt picture={picture} />, active: sheet === 'watermark' },
  ];

  const onSelect = (id: string) => {
    if (id === 'memeStyle') {
      if (sheet === 'memeStyle') closeSheet();
      else openSheet('memeStyle');
    } else if (id === 'style') {
      if (sheet === 'canvasColor') closeSheet();
      else openSheet('canvasColor');
    } else if (id === 'watermark') {
      if (sheet === 'watermark') closeSheet();
      else {
        if (!watermarkOn) updateWatermark('enabled', true);
        openSheet('watermark');
      }
    } else if (id === 'censor') {
      pickDrawTool('censor');
    } else if (id === 'bands') {
      if (sheet === 'bands') closeSheet();
      else {
        if (!headerOn && !footerOn) actions.handleToggleCanvasHeader();
        openSheet('bands');
      }
    }
  };

  return <ToolStrip ariaLabel="Canvas tools" layout="stacked" items={items} live={censoring && sheet !== 'draw' ? 'censor' : null} onSelect={onSelect} />;
}
