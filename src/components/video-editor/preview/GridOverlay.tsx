import React from 'react';
import { Rect, Line } from 'react-konva';
import { useEditorStore } from '../../../store/useVideoEditorStore';
import { gridLines } from '../../../utils/gridLines';
import { pictureArea } from '../../../utils/videoPanels';

// The multi-panel layout's divider lines (the export draws the same ones). A custom grid outlines
// each of its panels instead.
interface GridOverlayProps { layoutId: string | null; width: number; height: number }

const GridOverlay = ({ layoutId, width, height }: GridOverlayProps) => {
  const layoutSlots = useEditorStore((state) => state.layoutSlots);
  const videoHeader = useEditorStore((state) => state.videoHeader);
  const videoFooter = useEditorStore((state) => state.videoFooter);

  if (!layoutId || layoutId === '1-panel') return null;

  if (layoutId === 'custom-grid') {
    return (
      <React.Fragment>
        {layoutSlots.map((slot, i) => (
          <Rect key={i} x={slot.x} y={slot.y} width={slot.width} height={slot.height} stroke="#000000" strokeWidth={4} listening={false} />
        ))}
      </React.Fragment>
    );
  }

  const area = pictureArea(videoHeader, videoFooter, width, height);
  return (
    <React.Fragment>
      {gridLines(layoutId, area.width, area.height).map(([x1, y1, x2, y2], i) => (
        <Line key={i} points={[x1, y1 + area.y, x2, y2 + area.y]} stroke="#000000" strokeWidth={4} listening={false} />
      ))}
    </React.Fragment>
  );
};

export default GridOverlay;
