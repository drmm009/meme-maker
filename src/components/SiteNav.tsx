// The header's links to the pages, on screens wide enough to do without the dock (siteHeader.css).
import './siteHeader.css';

export type SiteView = 'templates' | 'explore' | 'social' | 'builder' | 'gallery';

const LINKS: { id: SiteView; label: string }[] = [
  { id: 'templates', label: 'Home' },
  { id: 'explore', label: 'Explore' },
  { id: 'builder', label: 'Builder' },
  { id: 'social', label: 'Social' },
  { id: 'gallery', label: 'My Studio' },
];

export default function SiteNav({ current, saved, onGo }: {
  // The page showing (the builder's and its editors are Builder).
  current: SiteView;
  // How many things are in My Studio.
  saved: number;
  onGo: (view: SiteView) => void;
}) {
  return (
    <nav className="site-nav" aria-label="Pages">
      {LINKS.map(({ id, label }) => (
        <button key={id} type="button" className="site-nav-link" aria-current={current === id ? 'page' : undefined} onClick={() => onGo(id)}>
          {label}
          {id === 'gallery' && saved > 0 && <span className="site-nav-count">{saved}</span>}
        </button>
      ))}
    </nav>
  );
}
