import { Group, Line } from 'react-konva';
import { accent } from './accent';
import type { Size } from './textGestures';

export interface Guides { vertical: number | null; horizontal: number | null }

/** The canvas's middle lines, while what is dragged has caught on one of them. */
export default function CentreGuides({ guides, canvas }: { guides: Guides | null; canvas?: Size }) {
  if (!guides || !canvas) return null;
  const line = (points: number[]) => <Line points={points} stroke={accent()} strokeWidth={1.5} strokeScaleEnabled={false} dash={[6, 4]} />;
  return (
    <Group listening={false}>
      {guides.vertical !== null && line([guides.vertical, 0, guides.vertical, canvas.height])}
      {guides.horizontal !== null && line([0, guides.horizontal, canvas.width, guides.horizontal])}
    </Group>
  );
}
