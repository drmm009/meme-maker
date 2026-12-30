// The video editor's Header & footer (Canvas → Header & footer), as the image editor's BandsSheet:
// the Header and Footer switches in one row, then while either is on one colour and one height for
// both. The bars (utils/videoBands) sit over the clips and photos and under stickers and text.
import { Row, Slider, Switch, SwatchRow } from '../ui';
import { useEditorStore } from '../../store/useVideoEditorStore';
import { STAGE_WIDTH } from '../../model/videoProject';
import { BAND_SWATCHES, MAX_BAND_HEIGHT, MIN_BAND_HEIGHT } from '../../utils/videoBands';
import type { VideoBand } from '../../utils/videoBands';
import { setVideoBands } from './videoCanvas';
import '../editor/panels/panels.css';


export default function VideoBandsPanel() {
  const header = useEditorStore((s) => s.videoHeader);
  const footer = useEditorStore((s) => s.videoFooter);
  const layoutSlots = useEditorStore((s) => s.layoutSlots);
  const aspect = useEditorStore((s) => s.canvasAspectRatio || 16 / 9);
  const anyOn = header.enabled || footer.enabled;
  const stageH = STAGE_WIDTH / aspect;
  // On a grid canvas, cap bar height so the panels between the bars always stay usable.
  const maxHeight = layoutSlots.length > 1
    ? Math.max(MIN_BAND_HEIGHT, Math.min(MAX_BAND_HEIGHT, Math.floor(stageH * 0.3)))
    : MAX_BAND_HEIGHT;
  // On a short canvas with a grid, default newly enabled bars gently so the grid stays roomy.
  const startHeight = (h: number) => (layoutSlots.length > 1 ? Math.min(h, Math.max(MIN_BAND_HEIGHT, Math.floor(stageH * 0.2))) : h);
  // The colour and height shown: the header's, or the footer's while only it is on.
  const shown = header.enabled || !footer.enabled ? header : footer;
  const toggleHeader = (on: boolean) => {
    const nextH = on ? { ...header, enabled: true, height: startHeight(header.height) } : { ...header, enabled: false };
    setVideoBands(nextH, footer);
  };
  const toggleFooter = (on: boolean) => {
    const nextF = on ? { ...footer, enabled: true, height: startHeight(footer.height) } : { ...footer, enabled: false };
    setVideoBands(header, nextF);
  };
  const both = (patch: Partial<VideoBand>) => {
    setVideoBands({ ...header, ...patch }, { ...footer, ...patch });
  };

  return (
    <div className="ie-panels--sheet vt-ie-look">
      <div className="ie-bands-sheet ie-tool-sheet">
        <div className="ie-bands-switches">
          <div className="ie-bands-switch">
            <span className="ui-row-label">Header</span>
            <Switch label="Header" checked={header.enabled} onChange={toggleHeader} />
          </div>
          <div className="ie-bands-switch">
            <span className="ui-row-label">Footer</span>
            <Switch label="Footer" checked={footer.enabled} onChange={toggleFooter} />
          </div>
        </div>
        {!anyOn && <p className="ie-empty">Switch one on for a bar above or below the video to write in.</p>}
        {anyOn && (
          <>
            <Row label="Color">
              <SwatchRow ariaLabel="Bar colour" colors={BAND_SWATCHES} value={shown.bgColor} onChange={(bgColor: string) => both({ bgColor })} />
            </Row>
            <Row label="Height">
              <Slider
                label="Bar height"
                min={MIN_BAND_HEIGHT}
                max={maxHeight}
                step={5}
                value={Math.min(shown.height, maxHeight)}
                onChange={(height: number) => both({ height })}
                format={(v: number) => `${Math.round(v)}`}
              />
            </Row>
          </>
        )}
      </div>
    </div>
  );
}
