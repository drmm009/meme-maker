// A layout as a finished meme, as big as the canvas it is drawn on (Choose Canvas Layout's stage): the bars, words, news
// bar, poster frame and panels where and as large as the editor puts them, with punchy meme captions and real photos
// from public/images (pictures.ts). A blank one is a clean studio empty canvas with a soft dot-grid, dashed frame, and
// centered prompt; a video's photos show a frosted duration pill (matching Home/Explore cards). Sizes are shares of
// the canvas (layoutArt.css). Decorative: hidden from screen readers.
import type { CSSProperties, ReactNode } from 'react';
import { Play, Plus } from 'lucide-react';
import { panelRects } from '../canvas/layout/panels';
import type { PanelRect } from '../canvas/layout/panels';
import { panelsOf } from './layoutList';
import type { GridSize } from './layoutList';
import { ANGRY, CAST, CAT, DOG, FACE, LEAD, SECOND, pictureUrl } from './pictures';
import './layoutArt.css';

const Photo = ({ src }: { src: string }) => (
  <img className="cla-photo" src={pictureUrl(src)} style={{ '--face': FACE[src] ?? '50%' } as CSSProperties} alt="" decoding="async" draggable={false} />
);
const PlayMark = ({ compact = false }: { compact?: boolean }) => (
  <span className={`cla-play${compact ? ' cla-play--compact' : ''}`}>
    <Play fill="currentColor" strokeWidth={0} />
    {!compact && <span>0:07</span>}
  </span>
);

/** One line of words, `size` tall in thousandths of the canvas's longer side, smaller if it wouldn't fit its width. */
function Words({ children, size, className = '', y }: { children: string; size: number; className?: string; y?: number }) {
  return (
    <span className={`cla-words ${className}`} style={{ '--n': children.length, '--s': size / 10, ...(y !== undefined && { top: `${y}%` }) } as CSSProperties}>
      {children}
    </span>
  );
}

function Bars({ top, bottom, src, video, white = false, children }: { top?: string; bottom?: string; src?: string; video: boolean; white?: boolean; children?: ReactNode }) {
  const bar = (words: string) => <span className="cla-bar"><Words size={white ? 52 : 78} className={white ? 'cla-words--plain' : 'cla-words--bar'}>{words}</Words></span>;
  return (
    <span className={`cla-column${white ? ' is-white' : ''}`}>
      {top && bar(top)}
      <span className="cla-middle">{children ?? <>{src && <Photo src={src} />}{video && <PlayMark />}</>}</span>
      {bottom && bar(bottom)}
    </span>
  );
}

function Panels({ rects, first = 0, video }: { rects: PanelRect[]; first?: number; video: boolean }) {
  return (
    <>
      {rects.map((r, i) => (
        <span key={i} className="cla-panel" style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.width * 100}%`, height: `${r.height * 100}%` }}>
          <span className="cla-panel-in">
            <Photo src={CAST[(first + i) % CAST.length]} />
            {video && rects.length <= 9 && <PlayMark compact={rects.length >= 3} />}
          </span>
        </span>
      ))}
    </>
  );
}

function drawing(id: string, video: boolean, size: GridSize): ReactNode {
  const layout = panelsOf(id, size);
  const rects = layout ? panelRects(layout) : [];
  switch (id) {
    case 'top-bar': return <Bars top="WHEN IT WORKS FIRST TRY" src={LEAD} video={video} />;
    case 'bottom-bar': return <Bars bottom="ME PRETENDING TO LISTEN" src={SECOND} video={video} />;
    case 'two-bars': return <Bars top="ME: JUST ONE EPISODE" bottom="ALSO ME AT 4 AM" src={DOG} video={video} />;
    case 'classic': return <><Photo src={LEAD} /><Words size={67} y={10}>I SAID FIVE MINUTES</Words><Words size={67} y={90}>THREE HOURS AGO</Words></>;
    case 'subtitle': return <><Photo src={CAT} /><Words size={46} y={90} className="cla-words--film">I’m not mad. I’m disappointed.</Words></>;
    case 'poster': return (
      <span className="cla-poster">
        <span className="cla-poster-pic"><Photo src={DOG} /></span>
        <Words size={63} y={81} className="cla-words--title">PATIENCE</Words>
        <Words size={28} y={90} className="cla-words--line">Mine left an hour ago.</Words>
      </span>
    );
    case 'news': return (
      <>
        <Photo src={ANGRY} />
        <span className="cla-news">
          <span className="cla-news-top"><b>● BREAKING</b><i>MEME NEWS 24</i></span>
          <span className="cla-news-head">STILL 5 MINUTES AWAY</span>
          <span className="cla-news-foot">LIVE ▶ HE HAS NOT LEFT HOME</span>
        </span>
      </>
    );
    case 'two-photos': return <><Panels rects={rects} first={2} video={video} /><Words size={56} y={43}>MONDAY ME</Words><Words size={56} y={93}>FRIDAY ME</Words></>;
    case 'then-now': return <><Panels rects={rects} first={4} video={video} /><Words size={50} y={43}>HOW IT STARTED</Words><Words size={50} y={93}>HOW IT’S GOING</Words></>;
    case 'side-by-side': return <Bars white bottom="They both know." video={video}><Panels rects={rects} first={1} video={video} /></Bars>;
    case 'four-photos': return <Bars white top="Every group chat" video={video}><Panels rects={rects} video={video} /></Bars>;
    default: return <Panels rects={rects} first={{ '3-horiz': 3, '3-hybrid': 1, '2-horiz': 4, '4-grid': 2 }[id] ?? 0} video={video} />;
  }
}

export default function LayoutArt({ id, video, size }: { id: string; video: boolean; size: GridSize }) {
  if (id === 'blank') {
    return (
      <span className="cla cla--blank">
        <span className="cla-blank-frame">
          <span className="cla-blank-plus"><Plus strokeWidth={1.9} /></span>
          <span className="cla-blank-label">{video ? 'Add video clip' : 'Add photo or text'}</span>
        </span>
      </span>
    );
  }
  return <span className="cla">{drawing(id, video, size)}</span>;
}
