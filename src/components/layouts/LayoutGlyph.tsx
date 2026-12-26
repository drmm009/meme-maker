// A layout's outline on its tile (Choose Canvas Layout): where its bars, words and photos are, in the shape picked,
// small enough that only the structure is left. One ink in three strengths, the tile's own (CustomLayoutBuilder.css).
import type { CSSProperties, ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { panelRects } from '../canvas/layout/panels';
import { panelsOf } from './layoutList';
import type { GridSize } from './layoutList';

const Line = ({ y, w, thin }: { y: number; w: number; thin?: boolean }) => <span className={`clg-line${thin ? ' is-thin' : ''}`} style={{ top: `${y}%`, width: `${w}%` }} />;
const Bar = ({ at }: { at: 'top' | 'bottom' }) => <span className={`clg-bar is-${at}`} />;

export default function LayoutGlyph({ id, size }: { id: string; size: GridSize }) {
  const layout = panelsOf(id, size);
  const panels = layout && panelRects(layout).map((r, i) => (
    <span key={i} className="clg-panel" style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.width * 100}%`, height: `${r.height * 100}%` } as CSSProperties} />
  ));
  const parts: Record<string, ReactNode> = {
    blank: <Plus className="clg-plus" strokeWidth={3} />,
    'top-bar': <Bar at="top" />,
    'bottom-bar': <Bar at="bottom" />,
    'two-bars': <><Bar at="top" /><Bar at="bottom" /></>,
    classic: <><Line y={17} w={66} /><Line y={83} w={50} /></>,
    subtitle: <Line y={83} w={52} thin />,
    poster: <><span className="clg-pic" /><Line y={83} w={42} /></>,
    news: <span className="clg-news" />,
    'two-photos': <>{panels}<Line y={39} w={44} /><Line y={89} w={44} /></>,
    'then-now': <>{panels}<span className="clg-turn"><i /></span></>,
    'side-by-side': <><span className="clg-part">{panels}</span><Bar at="bottom" /></>,
    'four-photos': <><span className="clg-part is-low">{panels}</span><Bar at="top" /></>,
  };
  return <span className={`clg clg--${id}`} aria-hidden="true">{parts[id] ?? panels}</span>;
}
