// A layout as a finished meme, as big as the canvas it is drawn on (Choose Canvas Layout's stage): the bars, words, news
// bar, poster frame and panels where and as large as the editor puts them, each paired with an iconic text-free meme
// matched to that exact layout (pictures.ts). A blank one is a clean studio empty canvas with a soft dot-grid, dashed
// frame, and centered prompt; a video's photos show a frosted duration pill (matching Home/Explore cards). Sizes are
// shares of the canvas (layoutArt.css). Decorative: hidden from screen readers.
import type { CSSProperties, ReactNode } from 'react';
import { Play, Plus } from 'lucide-react';
import { panelRects } from '../canvas/layout/panels';
import type { PanelRect } from '../canvas/layout/panels';
import { panelsOf } from './layoutList';
import type { GridSize } from './layoutList';
import {
  CAST,
  CHEERS,
  CINEMA,
  CRYING,
  DISASTER,
  DOAKES,
  DONE_DOG,
  FACE,
  HAPPIEST_DOG,
  JUDGING_CAT,
  MORDOR,
  ROLL_SAFE,
  SAD_PUG,
  SCIENTIST,
  SHOCKED_CAT,
  SUSPICIOUS_MONKEY,
  pictureUrl,
} from './pictures';
import './layoutArt.css';

const Photo = ({ src }: { src: string }) => (
  <img className="cla-photo" src={pictureUrl(src)} style={{ '--face': FACE[src] ?? '50% 30%' } as CSSProperties} alt="" decoding="async" draggable={false} />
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

function Panels({ rects, pics = CAST, first = 0, video }: { rects: PanelRect[]; pics?: string[]; first?: number; video: boolean }) {
  return (
    <>
      {rects.map((r, i) => (
        <span key={i} className="cla-panel" style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.width * 100}%`, height: `${r.height * 100}%` }}>
          <span className="cla-panel-in">
            <Photo src={pics[(first + i) % pics.length]} />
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
    case 'top-bar': return <Bars top="WHEN IT WORKS FIRST TRY" src={CHEERS} video={video} />;
    case 'bottom-bar': return <Bars bottom="CAN’T FAIL IF YOU NEVER TRY" src={ROLL_SAFE} video={video} />;
    case 'two-bars': return <Bars top="ME: JUST ONE QUICK FIX" bottom="3 HOURS LATER: MASTERPIECE" src={CINEMA} video={video} />;
    case 'classic': return <><Photo src={MORDOR} /><Words size={67} y={10}>ONE DOES NOT SIMPLY</Words><Words size={67} y={90}>CHECK ONE NOTIFICATION</Words></>;
    case 'subtitle': return <><Photo src={SCIENTIST} /><Words size={44} y={90} className="cla-words--film">I’m something of a meme maker myself.</Words></>;
    case 'poster': return (
      <span className="cla-poster">
        <span className="cla-poster-pic"><Photo src={SAD_PUG} /></span>
        <Words size={63} y={81} className="cla-words--title">PATIENCE</Words>
        <Words size={28} y={90} className="cla-words--line">Mine left an hour ago.</Words>
      </span>
    );
    case 'news': return (
      <span className="cla-news-stage">
        <Photo src={DISASTER} />
        <span className="cla-news">
          <span className="cla-news-top"><b>● BREAKING</b><i>MEME NEWS 24</i></span>
          <span className="cla-news-head">IT WAS ALREADY LIKE THAT</span>
          <span className="cla-news-foot">LIVE ▶ WITNESSES SAY SHE JUST SMILED</span>
        </span>
      </span>
    );
    case 'two-photos': return <><Panels rects={rects} pics={[DONE_DOG, HAPPIEST_DOG]} video={video} /><Words size={56} y={43}>MONDAY ME</Words><Words size={56} y={93}>FRIDAY ME</Words></>;
    case 'then-now': return <><Panels rects={rects} pics={[CHEERS, CRYING]} video={video} /><Words size={50} y={43}>HOW IT STARTED</Words><Words size={50} y={93}>HOW IT’S GOING</Words></>;
    case 'side-by-side': return <Bars white bottom="They both know." video={video}><Panels rects={rects} pics={[DOAKES, JUDGING_CAT]} video={video} /></Bars>;
    case 'four-photos': return <Bars white top="Every group chat" video={video}><Panels rects={rects} pics={[SHOCKED_CAT, ROLL_SAFE, SUSPICIOUS_MONKEY, CHEERS]} video={video} /></Bars>;
    default: return <Panels rects={rects} first={{ '3-horiz': 2, '3-hybrid': 0, '2-horiz': 6, '4-grid': 1 }[id] ?? 0} video={video} />;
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
