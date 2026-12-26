// A layout as a finished meme, as big as the canvas it is drawn on (Choose Canvas Layout's stage): the bars, words, news
// bar, poster frame and panels where and as large as the editor puts them, with a joke in place of the words it opens
// with and MemeLime's animals in the photos: the smug shiba and the tabby, and in panels a capybara, a hamster, a penguin
// and a raccoon too, each on a calm colour of its own (public/images/layouts). A blank one is a white canvas with the
// Shiba at its laptop on it, a video's with the cat in headphones (public/images/makers), and a video's photos have a
// play mark. Sizes are shares of the canvas (layoutArt.css). Decorative: hidden from screen readers.
import type { CSSProperties, ReactNode } from 'react';
import { Play, Plus } from 'lucide-react';
import { panelRects } from '../canvas/layout/panels';
import type { PanelRect } from '../canvas/layout/panels';
import { panelsOf } from './layoutList';
import type { GridSize } from './layoutList';
import { CAST, CAT, FACE, SHIBA, pictureUrl } from './pictures';
import './layoutArt.css';

const Photo = ({ src }: { src: string }) => (
  <img className="cla-photo" src={pictureUrl(src)} style={{ '--face': FACE[src] ?? '50%' } as CSSProperties} alt="" decoding="async" draggable={false} />
);
const PlayMark = () => <span className="cla-play"><Play fill="currentColor" strokeWidth={0} /></span>;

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
            {video && rects.length <= 9 && <PlayMark />}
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
    case 'top-bar': return <Bars top="WHEN IT WORKS FIRST TRY" src={SHIBA} video={video} />;
    case 'bottom-bar': return <Bars bottom="ME PRETENDING TO LISTEN" src={CAT} video={video} />;
    case 'two-bars': return <Bars top="ME: JUST ONE EPISODE" bottom="ALSO ME AT 4 AM" src={SHIBA} video={video} />;
    case 'classic': return <><Photo src={CAT} /><Words size={67} y={10}>I SAID FIVE MINUTES</Words><Words size={67} y={90}>THREE HOURS AGO</Words></>;
    case 'subtitle': return <><Photo src={SHIBA} /><Words size={46} y={90} className="cla-words--film">I’m not mad. I’m disappointed.</Words></>;
    case 'poster': return (
      <span className="cla-poster">
        <span className="cla-poster-pic"><Photo src={CAT} /></span>
        <Words size={63} y={81} className="cla-words--title">PATIENCE</Words>
        <Words size={28} y={90} className="cla-words--line">Mine left an hour ago.</Words>
      </span>
    );
    case 'news': return (
      <>
        <Photo src={SHIBA} />
        <span className="cla-news">
          <span className="cla-news-top"><b>● BREAKING</b><i>MEME NEWS 24</i></span>
          <span className="cla-news-head">DOG KNOWS WHAT YOU DID</span>
          <span className="cla-news-foot">LIVE ▶ HE IS NOT IMPRESSED</span>
        </span>
      </>
    );
    case 'two-photos': return <><Panels rects={rects} first={2} video={video} /><Words size={56} y={43}>MONDAY ME</Words><Words size={56} y={93}>FRIDAY ME</Words></>;
    case 'then-now': return <><Panels rects={rects} first={5} video={video} /><Words size={50} y={43}>HOW IT STARTED</Words><Words size={50} y={93}>HOW IT’S GOING</Words></>;
    case 'side-by-side': return <Bars white bottom="They both know." video={video}><Panels rects={rects} first={4} video={video} /></Bars>;
    case 'four-photos': return <Bars white top="Every group chat" video={video}><Panels rects={rects} video={video} /></Bars>;
    default: return <Panels rects={rects} first={{ '3-horiz': 3, '3-hybrid': 1, '2-horiz': 4, '4-grid': 2 }[id] ?? 0} video={video} />;
  }
}

export default function LayoutArt({ id, video, size }: { id: string; video: boolean; size: GridSize }) {
  if (id === 'blank') {
    return (
      <>
        <span className="cla cla--blank"><Plus className="cla-plus" strokeWidth={1.6} /></span>
        <img className={`cla-sitter${video ? ' cla-sitter--video' : ''}`} src={`./images/makers/${video ? 'video' : 'image'}.webp`} alt="" decoding="async" draggable={false} />
      </>
    );
  }
  return <span className="cla">{drawing(id, video, size)}</span>;
}
