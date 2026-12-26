// Choose Canvas Layout: what an image or a video meme starts on. The Creator sheet's Image and Video open it
// (CreatorSheet.tsx), and on a desktop the site's Builder link. One of the makers' pages (makers/makerPage.css) in the
// app's orange, a page of its own on a phone, under the site's header on a desktop: the canvas itself, big, on a stage
// (layouts/LayoutStage), every layout being the next one along, drawn as a finished meme in the shape picked; the
// shapes on a pill under it (Square, Portrait, Story, Wide; remembered), and for Custom its columns and rows; then a
// tile for each layout, an outline of it, in one strip that scrolls (on a desktop all of them, in rows at the side);
// and the button that opens the editor on the one picked, over a line about it. Image or Video, in the header, changes
// which editor that is, and so which layouts there are (layouts/layoutList).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { ArrowRight, ChevronLeft, Clapperboard, Image as ImageIcon, Minus, Plus } from 'lucide-react';
import useSlidingKey from './pages/useSlidingKey';
import LayoutGlyph from './layouts/LayoutGlyph';
import LayoutStage from './layouts/LayoutStage';
import { ASPECTS, MOST, aspectById, layoutsFor } from './layouts/layoutList';
import type { Aspect, GridSize, Kind } from './layouts/layoutList';
import { safeGet, safeSet } from '../utils/storage';
import type { AppTemplate } from '../app/appTemplate';
import './makers/makerColours.css';
import './makers/makerPage.css';
import './CustomLayoutBuilder.css';

const ASPECT_KEY = 'canvas_layout_aspect';
const KINDS = [
  { id: 'image', name: 'Image', Icon: ImageIcon },
  { id: 'video', name: 'Video', Icon: Clapperboard },
] as const;

// The arrow keys, Home and End move along a set of choices, picking as they go, as radio buttons do.
function alongRadios(e: KeyboardEvent<HTMLElement>) {
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')];
  const at = all.findIndex((r) => r.getAttribute('aria-checked') === 'true');
  const step = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
  const to = e.key === 'Home' ? all[0] : e.key === 'End' ? all.at(-1) : step ? all[(at + step + all.length) % all.length] : null;
  if (!to) return;
  e.preventDefault();
  to.focus();
  to.click();
}

// One of the header's or the stage's two pills of choices, the picked one on a key that slides to it.
function Pill<T extends { id: string; name: string }>({ label, className, items, picked, nameOf = (i) => i.name, onPick, children }: {
  label: string;
  className: string;
  items: readonly T[];
  picked: string;
  nameOf?: (item: T) => string;
  onPick: (item: T) => void;
  children: (item: T) => ReactNode;
}) {
  const row = useRef<HTMLDivElement>(null);
  useSlidingKey(row, picked, '[aria-checked="true"]');
  return (
    <div className={`clb-pill ${className}`} role="radiogroup" aria-label={label} ref={row} onKeyDown={alongRadios}>
      <span className="clb-pill-key" aria-hidden="true" />
      {items.map((item) => (
        <button key={item.id} type="button" role="radio" aria-checked={item.id === picked} aria-label={nameOf(item)} tabIndex={item.id === picked ? 0 : -1} onClick={() => onPick(item)}>
          {children(item)}
          <span className="clb-pill-name">{item.name}</span>
        </button>
      ))}
    </div>
  );
}

// Custom's columns or rows: how many, between fewer and more.
function Count({ value, one, many, onChange }: { value: number; one: string; many: string; onChange: (value: number) => void }) {
  return (
    <div className="clb-count" role="group" aria-label={many}>
      <button type="button" aria-label={`Fewer ${many.toLowerCase()}`} disabled={value <= 1} onClick={() => onChange(value - 1)}><Minus size={17} strokeWidth={2.6} aria-hidden="true" /></button>
      <output>{value} {value === 1 ? one : many.toLowerCase()}</output>
      <button type="button" aria-label={`More ${many.toLowerCase()}`} disabled={value >= MOST} onClick={() => onChange(value + 1)}><Plus size={17} strokeWidth={2.6} aria-hidden="true" /></button>
    </div>
  );
}

export default function CustomLayoutBuilder({ kind: opened = 'image', onSelectTemplate, onBack }: {
  /** What it opens on, image or video layouts; App starts it over on every pick in the Creator sheet. */
  kind?: Kind;
  onSelectTemplate?: (template: AppTemplate) => void;
  onBack?: () => void;
}) {
  const [kind, setKind] = useState<Kind>(opened);
  const [aspect, setAspect] = useState<Aspect>(() => aspectById(safeGet(ASPECT_KEY)));
  const [id, setId] = useState('blank');
  const [size, setSize] = useState<GridSize>({ cols: 2, rows: 2 });
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, []);

  const groups = layoutsFor(kind);
  const layouts = useMemo(() => groups.flatMap((g) => g.layouts), [groups]);
  // (Image's own layouts give way to a blank one on Video.)
  const picked = Math.max(0, layouts.findIndex((l) => l.id === id));
  const layout = layouts[picked];

  const pickAspect = (a: Aspect) => {
    setAspect(a);
    safeSet(ASPECT_KEY, a.id);
  };

  // The tile of the one picked, in the middle of the strip.
  const strip = useRef<HTMLDivElement>(null);
  const shown = useRef(false);
  useLayoutEffect(() => {
    const el = strip.current;
    const on = el?.querySelector('[aria-checked="true"]')?.getBoundingClientRect();
    if (!el || !on || el.scrollWidth <= el.clientWidth) return;
    const room = el.getBoundingClientRect();
    el.scrollTo?.({ left: el.scrollLeft + on.left - room.left - (room.width - on.width) / 2, behavior: shown.current ? 'smooth' : 'auto' });
    shown.current = true;
  }, [picked, kind]);

  return (
    <div className="clb maker-page" data-maker={kind} style={{ '--shape': aspect.ratio } as CSSProperties}>
      <header className="clb-head">
        {onBack && (
          <button type="button" className="maker-back" onClick={onBack} aria-label="Back" title="Back">
            <ChevronLeft size={22} strokeWidth={2.4} />
          </button>
        )}
        <h1 className="clb-title">Canvas layout</h1>
        <Pill label="Kind of meme" className="clb-kinds" items={KINDS} picked={kind} onPick={(k) => setKind(k.id)}>
          {({ Icon }) => <Icon size={16} strokeWidth={2.4} aria-hidden="true" />}
        </Pill>
      </header>

      <div className="maker-stage clb-stage">
        <LayoutStage
          key={kind}
          layouts={layouts}
          picked={picked}
          shape={aspect.id}
          video={kind === 'video'}
          size={size}
          onPick={(i) => setId(layouts[i].id)}
          onUse={() => onSelectTemplate?.(layout.make(aspect, size))}
        />
        {layout.id === 'custom' && (
          <div className="clb-size">
            <Count value={size.cols} one="column" many="Columns" onChange={(cols) => setSize({ ...size, cols })} />
            <Count value={size.rows} one="row" many="Rows" onChange={(rows) => setSize({ ...size, rows })} />
          </div>
        )}
        <Pill label="Canvas shape" className="clb-shapes" items={ASPECTS} picked={aspect.id} nameOf={(a) => `${a.name} ${a.id}`} onPick={pickAspect}>
          {(a) => <span className="clb-shape-line" style={{ aspectRatio: a.ratio, ...(a.ratio >= 1 ? { width: 17 } : { height: 17 }) }} aria-hidden="true" />}
        </Pill>
      </div>

      <div className="clb-groups" role="radiogroup" aria-label="Layout" ref={strip} onKeyDown={alongRadios}>
        {groups.map((g) => (
          <div key={g.name} className="clb-group" role="group" aria-labelledby={`clb-${g.name.toLowerCase().replace(/\W+/g, '-')}`} style={{ '--rows': Math.ceil(g.layouts.length / 4) } as CSSProperties}>
            <h2 className="clb-group-name" id={`clb-${g.name.toLowerCase().replace(/\W+/g, '-')}`}>{g.name}</h2>
            <div className="clb-tiles">
              {g.layouts.map((l) => (
                <button key={l.id} type="button" className="clb-tile" role="radio" aria-checked={l === layout} tabIndex={l === layout ? 0 : -1} onClick={() => setId(l.id)}>
                  <span className="clb-tile-pic"><LayoutGlyph id={l.id} size={size} /></span>
                  <span className="clb-tile-name">{l.name}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="maker-foot clb-foot">
        <button type="button" className="maker-main" onClick={() => onSelectTemplate?.(layout.make(aspect, size))}>
          {layout.id === 'blank' ? 'Start blank' : 'Use this layout'}
          <ArrowRight size={20} strokeWidth={2.5} aria-hidden="true" />
        </button>
        <p className="maker-note" aria-live="polite">{layout.about}</p>
      </div>
    </div>
  );
}
