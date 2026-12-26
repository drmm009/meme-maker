// What a page shows while its code loads (App's Suspense fallbacks), in the pages' shared look
// (pageLoader.css): the page's own large title straight away, where the page will put it, and a faint
// shimmering outline of the rest in two parts: what is under the title on a phone and at the side on a
// desktop (Explore's search and categories; My Studio's account card and kinds; Canvas Layout's tiles),
// then the page's pictures. The outline fades in only after a moment, so a page that loads quickly just
// shows its title.
import type { CSSProperties, ReactNode } from 'react';
import './iosLook.css';
import './pageLoader.css';

export type PageLoaderLayout = 'explore' | 'studio' | 'builder';

// One faint shape; a chip takes its own width, a collage tile its own height.
function Bone({ className = '', w, h }: { className?: string; w?: number; h?: number }) {
  const size = { '--w': w && `${w}px`, '--h': h && `${h}px` } as CSSProperties;
  return <span className={`pl-bone ${className}`} style={size} />;
}

const Chips = ({ widths }: { widths: number[] }) => (
  <div className="pl-chips">
    {widths.map((w, i) => (
      <Bone key={i} className="pl-chip" w={w} />
    ))}
  </div>
);

// Pictures dealt into columns, by their heights; the last two columns are a desktop's.
const COLLAGE = [
  [150, 110],
  [110, 150],
  [170, 110],
  [120, 160],
];

type Part = () => ReactNode;

const OUTLINES: Record<PageLoaderLayout, { side: Part; main: Part }> = {
  explore: {
    side: () => (
      <>
        <Bone className="pl-sub" />
        <Bone className="pl-search" />
        <Chips widths={[72, 117, 146, 104, 96]} />
      </>
    ),
    main: () =>
      [212, 164].map((height) => (
        <div key={height} className="pl-shelf">
          <Bone className="pl-heading" />
          <div className="pl-cards">
            {[1, 1.22, 1, 1.22, 1].map((shape, i) => (
              <Bone key={i} w={Math.round(height * shape)} h={height} />
            ))}
          </div>
        </div>
      )),
  },
  studio: {
    side: () => (
      <>
        <Bone className="pl-card" />
        <Chips widths={[64, 104, 112, 88, 100]} />
      </>
    ),
    main: () => (
      <>
        <Bone className="pl-hero" />
        <div className="pl-collage">
          {COLLAGE.map((heights, c) => (
            <div key={c}>
              {heights.map((h) => (
                <Bone key={h} h={h} />
              ))}
            </div>
          ))}
        </div>
      </>
    ),
  },
  // (Choose Canvas Layout is a maker's page: Image or Video and its stage, then its tiles and button.)
  builder: {
    main: () => (
      <>
        <Bone className="pl-kinds" />
        <Bone className="pl-stage" />
      </>
    ),
    side: () => (
      <>
        <div className="pl-tiles">{Array.from({ length: 16 }, (_, i) => <Bone key={i} />)}</div>
        <Bone className="pl-button" />
      </>
    ),
  },
};

export default function PageLoader({ title, layout }: { title: string; layout: PageLoaderLayout }) {
  const { side, main } = OUTLINES[layout];
  return (
    <div className={`ios ios-page pl pl--${layout}`} role="status" aria-label={`Loading ${title}`}>
      <div className="ios-nav-row">
        <h1 className="ios-title">{title}</h1>
      </div>
      <div className="pl-outline pl-side" aria-hidden="true">
        {side()}
      </div>
      <div className="pl-outline pl-main" aria-hidden="true">
        {main()}
      </div>
    </div>
  );
}
