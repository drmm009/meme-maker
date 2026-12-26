import { useMemo, useState } from 'react';
import { Clapperboard, LayoutGrid, Play, Search } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import BrowseSheet, { BrowseEmpty, ResultsHead, Shelf } from '../editor/panels/BrowseSheet';
import { EXPLORE_CATEGORIES } from '../../data/exploreCategories';
import ClipThumb from './ClipThumb';
import { clipLength } from './clipPicks';
import { useVideoClips, type VideoClip } from './useVideoClips';

const SHELF_SIZE = 10;
const LABELS = new Map<string, string>(EXPLORE_CATEGORIES.map((c: { id: string; label: string }) => [c.id, c.label]));
const labelOf = (id: string) => LABELS.get(id) || id.replace(/(^|-)(\w)/g, (_m, dash: string, ch: string) => (dash ? ' ' : '') + ch.toUpperCase());

function ClipCard({ clip, onPick }: { clip: VideoClip; onPick: (c: VideoClip) => void }) {
  return (
    <button type="button" className="ie-browse-item ie-card" aria-label={clip.name} onClick={() => onPick(clip)}>
      <span className="vt-clip-thumb">
        <ClipThumb clip={clip} />
        <span className="vt-clip-play" aria-hidden="true"><Play size={14} fill="currentColor" /></span>
        <span className="vt-clip-dur">{clipLength(clip)}</span>
      </span>
      <span className="ie-card-name">{clip.name}</span>
    </button>
  );
}

// Media > Clips: the catalog's meme video clips laid out like the image editor's Templates, a shelf
// per category (the one with the most clips first) with See all; a category or a search shows a grid. A pick adds the clip. A page
// that shows it in its own look (the GIF maker: `gm-clips` in gifMaker.css) gives a class, a title
// and an icon for the header.
export default function ClipsSheet({ onPick, onClose, className, title = 'Clips', Icon, clips: given }: {
  onPick: (c: VideoClip) => void;
  onClose: () => void;
  className?: string;
  title?: string;
  Icon?: LucideIcon;
  /** The clips to show instead of the catalog's (tests). */
  clips?: VideoClip[];
}) {
  const loaded = useVideoClips(given);
  const CLIPS = useMemo(() => loaded ?? [], [loaded]);
  const CATEGORIES = useMemo(() => {
    const ids = [...new Set(CLIPS.map((c) => c.category))];
    return ids
      .map((id) => ({ id, label: labelOf(id), items: CLIPS.filter((c) => c.category === id) }))
      .sort((a, b) => b.items.length - a.items.length);
  }, [CLIPS]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const q = query.trim().toLowerCase();
  const browsing = !q && category === 'all';
  const list = useMemo(
    () => (browsing ? [] : q ? CLIPS.filter((c) => c.name.toLowerCase().includes(q) || labelOf(c.category).toLowerCase().includes(q)) : CATEGORIES.find((c) => c.id === category)?.items ?? []),
    [browsing, q, category, CLIPS, CATEGORIES],
  );

  const pick = (c: VideoClip) => {
    onPick(c);
    onClose();
  };
  const choose = (id: string) => { setCategory(id); setQuery(''); };

  return (
    <BrowseSheet
      title={title}
      Icon={Icon}
      className={className}
      total={CLIPS.length}
      onClose={onClose}
      search={{ value: query, onChange: setQuery, placeholder: 'Search clips', label: 'Search clips' }}
      chips={[{ id: 'all', label: 'All', Icon: LayoutGrid }, ...CATEGORIES.map(({ id, label, items }) => ({ id, label, count: items.length }))]}
      active={query ? null : category}
      onChip={choose}
    >
      {browsing && CATEGORIES.map((s) => (
        <Shelf key={s.id} label={s.label} Icon={Clapperboard} color="var(--ui-accent)" onSeeAll={s.items.length > SHELF_SIZE ? () => choose(s.id) : undefined}>
          {s.items.slice(0, SHELF_SIZE).map((c) => <div key={c.id} className="ie-shelf-card vt-clip-card"><ClipCard clip={c} onPick={pick} /></div>)}
        </Shelf>
      ))}

      {!browsing && (
        <ResultsHead backLabel="All clips" summary={q ? `${list.length} for “${query.trim()}”` : `${labelOf(category)} · ${list.length}`} onBack={() => choose('all')} />
      )}

      {list.length > 0 && (
        <section className="ie-browse-section" aria-label="Results">
          <div className="ie-card-grid vt-clip-grid">
            {list.map((c) => <div key={c.id} className="ie-grid-card"><ClipCard clip={c} onPick={pick} /></div>)}
          </div>
        </section>
      )}

      {browsing && !CLIPS.length && (
        loaded === null
          ? <p className="vt-clips-loading" role="status">Loading clips…</p>
          : <BrowseEmpty Icon={Clapperboard} title="No clips right now" text="The clip library couldn't be reached. Check your connection and try again." />
      )}

      {!browsing && !list.length && (
        <BrowseEmpty Icon={Search} title={`No clips match “${query.trim()}”`} text="Try a shorter word, or a meme’s nickname." action={{ label: 'Clear search', onClick: () => setQuery('') }} />
      )}
    </BrowseSheet>
  );
}
