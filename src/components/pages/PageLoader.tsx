// What a page shows while its code loads (App's Suspense fallbacks), in the pages' iOS look
// (pageLoader.css): the page's own large title straight away, where the page will put it, and under
// it a faint shimmering outline of that page (Explore's search, chips and shelves; Social's creators
// and posts; My Studio's account card, chips and collage; Canvas Layout's picker and shapes). The
// outline fades in only after a moment, so a page that loads quickly just shows its title.
import './iosLook.css';
import './pageLoader.css';

export type PageLoaderLayout = 'explore' | 'social' | 'studio' | 'builder';

// One faint shape; a chip takes its own width, a collage tile its own height.
function Bone({ className = '', w, h }: { className?: string; w?: number; h?: number }) {
  return <span className={`pl-bone ${className}`} style={w || h ? { width: w, height: h } : undefined} />;
}

function Outline({ layout }: { layout: PageLoaderLayout }) {
  if (layout === 'explore') {
    return (
      <>
        <Bone className="pl-search" />
        <div className="pl-row">
          {[56, 84, 72, 92, 64].map((w, i) => (
            <Bone key={i} className="pl-chip" w={w} />
          ))}
        </div>
        {[0, 1].map((shelf) => (
          <div key={shelf} className="pl-shelf">
            <Bone className="pl-heading" />
            <div className="pl-row pl-row--cards">
              {[0, 1, 2].map((i) => (
                <Bone key={i} className="pl-poster" />
              ))}
            </div>
          </div>
        ))}
      </>
    );
  }
  if (layout === 'social') {
    return (
      <>
        <div className="pl-row">
          {[0, 1, 2, 3, 4].map((i) => (
            <Bone key={i} className="pl-avatar" />
          ))}
        </div>
        {[0, 1].map((i) => (
          <div key={i} className="pl-post">
            <div className="pl-post-head">
              <Bone className="pl-dot" />
              <Bone className="pl-line" />
            </div>
            <Bone className="pl-post-pic" />
          </div>
        ))}
      </>
    );
  }
  if (layout === 'studio') {
    return (
      <>
        <Bone className="pl-card" />
        <div className="pl-row">
          {[52, 82, 88, 66, 76].map((w, i) => (
            <Bone key={i} className="pl-chip" w={w} />
          ))}
        </div>
        <Bone className="pl-hero" />
        <div className="pl-collage">
          <div>
            <Bone className="pl-tile" h={150} />
            <Bone className="pl-tile" h={110} />
          </div>
          <div>
            <Bone className="pl-tile" h={110} />
            <Bone className="pl-tile" h={150} />
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      <Bone className="pl-segments" />
      <div className="pl-squares">
        {[0, 1, 2, 3].map((i) => (
          <Bone key={i} className="pl-square" />
        ))}
      </div>
    </>
  );
}

export default function PageLoader({ title, layout }: { title: string; layout: PageLoaderLayout }) {
  return (
    <div className="ios ios-page pl" role="status" aria-label={`Loading ${title}`}>
      <div className="ios-nav-row">
        <h1 className="ios-title">{title}</h1>
      </div>
      <div className="pl-outline" aria-hidden="true">
        <Outline layout={layout} />
      </div>
    </div>
  );
}
