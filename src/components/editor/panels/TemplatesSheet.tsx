import { useMemo, useState } from 'react';
import { Briefcase, Drama, Flame, Heart, LayoutGrid, LayoutTemplate, PawPrint, Search, Shapes, Share2, Smile, Sparkles, Star } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import BrowseSheet, { BrowseEmpty, ResultsHead, Shelf, Thumb } from './BrowseSheet';
import { TEMPLATE_TAGS, filterTemplates } from './mediaPickers';
import type { PickerTemplate } from './mediaPickers';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { toggleFavorite, useFavorites } from '../../../utils/favorites';
import TemplateSources from '../../pages/TemplateSources';
import type { EditorActions } from './selection';
import './templatesSheet.css';

// Each category's icon and colour, as on the Explore page.
const TAG_META: Record<string, { label: string; Icon: LucideIcon; color: string }> = {
  all: { label: 'All', Icon: LayoutGrid, color: '#ff5e36' },
  social: { label: 'Social Cards', Icon: Share2, color: '#38bdf8' },
  formats: { label: 'Meme Formats', Icon: Shapes, color: '#84cc16' },
  reaction: { label: 'Reactions', Icon: Smile, color: '#a855f7' },
  comparison: { label: 'Comparison & VS', Icon: LayoutGrid, color: '#6366f1' },
  work: { label: 'Work & Office', Icon: Briefcase, color: '#f59e0b' },
  relatable: { label: 'Relationships', Icon: Heart, color: '#ec4899' },
  animals: { label: 'Animals', Icon: PawPrint, color: '#84cc16' },
  desi: { label: 'Bollywood', Icon: Sparkles, color: '#10b981' },
  classic: { label: 'Classics', Icon: Drama, color: '#eab308' },
  favorites: { label: 'Favorites', Icon: Star, color: '#fbbf24' },
};
const TABS = TEMPLATE_TAGS.map((t) => ({ ...TAG_META[t.id], id: t.id, label: t.label }));
const TRENDING = { label: 'Trending now', Icon: Flame, color: '#ff3b60' };
const SHELF_SIZE = 10;
// The shelves under Trending, in order; a shelf with nothing in it is left out.
const SHELVES = ['social', 'formats', 'reaction', 'comparison', 'work', 'relatable', 'animals', 'desi', 'classic'];

type SizedTemplate = PickerTemplate & { width?: number; height?: number };

// The badge on a grid card: the category the template is filed under.
function badgeOf(t: SizedTemplate) {
  if (t.category === 'social' || t.category === 'social media' || t.tags?.includes('social')) return TAG_META.social;
  return (t.category && t.category !== 'all' && t.category !== 'favorites' && TAG_META[t.category]) || { label: 'Popular', Icon: Flame, color: '#ff5e36' };
}

interface CardProps {
  template: SizedTemplate;
  starred: boolean;
  onStar: (id: string) => void;
  onPick: (t: SizedTemplate) => void;
}

function StarButton({ template, starred, onStar }: Omit<CardProps, 'onPick'>) {
  const name = template.name || 'template';
  return (
    <button type="button" className={`ie-tpl-star${starred ? ' is-on' : ''}`} aria-label={starred ? `Unstar ${name}` : `Star ${name}`} aria-pressed={starred} onClick={() => onStar(template.id)}>
      <Star size={13} strokeWidth={starred ? 2.2 : 1.8} fill={starred ? '#facc15' : 'none'} aria-hidden="true" />
    </button>
  );
}

// A shelf card: square picture, the name under it; the top three trending carry their rank.
function ShelfCard({ template, rank, ...rest }: CardProps & { rank?: number }) {
  const name = template.name || 'Template';
  return (
    <div className="ie-shelf-card">
      <button type="button" className="ie-browse-item ie-card" aria-label={name} onClick={() => rest.onPick(template)}>
        <Thumb src={template.previewUrl || template.imageUrl} className="ie-card-media" />
        <span className="ie-card-name">{name}</span>
      </button>
      {rank && rank <= 3 && <span className="ie-tpl-rank" aria-hidden="true">#{rank}</span>}
      <StarButton template={template} starred={rest.starred} onStar={rest.onStar} />
    </div>
  );
}

// A grid card: a square picture like every other, its kind as a badge, the name under it.
function GridCard({ template, ...rest }: CardProps) {
  const name = template.name || 'Template';
  const badge = badgeOf(template);
  return (
    <div className="ie-grid-card">
      <button type="button" className="ie-browse-item ie-card" aria-label={name} onClick={() => rest.onPick(template)}>
        <Thumb src={template.previewUrl || template.imageUrl} className="ie-card-media" />
        <span className="ie-card-name">{name}</span>
      </button>
      <span className="ie-tpl-badge" style={{ borderColor: `${badge.color}55` }} aria-hidden="true">
        <badge.Icon size={11} strokeWidth={2.4} style={{ color: badge.color }} />
        {badge.label}
      </span>
      <StarButton template={template} starred={rest.starred} onStar={rest.onStar} />
    </div>
  );
}

// Media > Templates, laid out like the Explore page: shelves by category, trending first, each with
// See all; a category or a search shows a grid. A pick adds the template's picture as a photo layer;
// the star is shared with the home screen and Explore. `onPick` and `title` reuse it for another
// job (the Face Swap maker's meme picker); `pictures` leaves the social cards out, where the pick is used
// as a picture: a card is made of words on a plain canvas. It wears the libraries' look (`sst-templates`, libraryLook.css),
// in the image editor in the editor's orange (`ie-tpl-orange`, templatesSheet.css), in a maker in the
// maker's colour.
export default function TemplatesSheet({ className = 'sst-templates ie-tpl-orange', ...props }: Omit<TemplatesBrowserProps, 'templates'>) {
  const templates = useEditorUiStore((s) => s.openSourceTemplates);
  return <TemplatesBrowser {...props} className={className} templates={templates} />;
}

interface TemplatesBrowserProps {
  templates: SizedTemplate[];
  actions: EditorActions;
  onClose: () => void;
  onPick?: (t: SizedTemplate) => void;
  title?: string;
  /** The sheet's look: a maker's is `sst-templates` alone, in its colour. */
  className?: string;
  /** Only templates with a picture of their own. */
  pictures?: boolean;
}

// The sheet itself, on any list of templates (the video editor's, outside the image editor's store).
export function TemplatesBrowser({ templates: all, actions, onClose, onPick, title = 'Templates', className, pictures = false }: TemplatesBrowserProps) {
  const templates = useMemo(() => (pictures ? all.filter((t) => t.category !== 'social') : all), [all, pictures]);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('all');
  const favorites = useFavorites();

  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.id, filterTemplates(templates, '', t.id, favorites).length])), [templates, favorites]);
  const browsing = !query.trim() && tag === 'all';
  const shelves = useMemo(() => {
    if (!browsing) return [];
    // Trending leads with real memes; social cards (a post mockup) have a shelf of their own.
    const trending = filterTemplates(templates, '', 'all', favorites).filter((t) => t.category !== 'social').slice(0, SHELF_SIZE);
    return [
      { id: 'trending', ...TRENDING, items: trending },
      ...SHELVES.map((id) => ({ id, ...TAG_META[id], label: TAG_META[id].label, items: filterTemplates(templates, '', id, favorites).slice(0, SHELF_SIZE) })),
    ].filter((s) => s.items.length);
  }, [browsing, templates, favorites]);
  const list: SizedTemplate[] = browsing ? [] : filterTemplates(templates, query, tag, favorites);

  const pick = (t: SizedTemplate) => {
    if (!t.imageUrl) return;
    if (onPick) onPick(t);
    else actions.handleAddImageLayer(t.imageUrl);
    onClose();
  };
  const star = (id: string) => toggleFavorite(id);
  const choose = (id: string) => { setTag(id); setQuery(''); };
  const backToAll = () => { setTag('all'); setQuery(''); };
  const card = (t: SizedTemplate) => ({ template: t, starred: favorites.includes(t.id), onStar: star, onPick: pick });

  return (
    <BrowseSheet
      className={`ie-templates-sheet${className ? ` ${className}` : ''}`}
      title={title}
      Icon={LayoutTemplate}
      total={counts.all}
      onClose={onClose}
      search={{ value: query, onChange: setQuery, placeholder: 'Search Drake, Doge, Chad…', label: 'Search templates' }}
      chips={TABS.filter((t) => !pictures || t.id !== 'social').map((t) => ({ ...t, count: t.id === 'all' ? undefined : counts[t.id] }))}
      active={query ? null : tag}
      onChip={choose}
    >
      {shelves.map((s) => (
        <Shelf key={s.id} label={s.label} Icon={s.Icon} color={s.color} onSeeAll={s.id === 'trending' ? undefined : () => choose(s.id)}>
          {s.items.map((t, i) => <ShelfCard key={t.id} {...card(t)} rank={s.id === 'trending' ? i + 1 : undefined} />)}
        </Shelf>
      ))}

      {!browsing && (
        <ResultsHead backLabel="All templates" summary={query.trim() ? `${list.length} for “${query.trim()}”` : `${TAG_META[tag]?.label ?? 'Templates'} · ${list.length}`} onBack={backToAll} />
      )}

      {list.length > 0 && (
        <section className="ie-browse-section" aria-label="Results">
          <div className="ie-card-grid">
            {list.map((t) => <GridCard key={t.id} {...card(t)} />)}
          </div>
        </section>
      )}

      {!browsing && !list.length && (tag === 'favorites' && !query
        ? <BrowseEmpty Icon={Star} title="No favourites yet" text="Tap the star on any template and it’ll wait for you here." />
        : <BrowseEmpty Icon={Search} title={`Nothing matches “${query.trim()}”`} text="Try a shorter word, or a meme’s nickname." action={{ label: 'Clear search', onClick: () => setQuery('') }} />)}
      <TemplateSources />
    </BrowseSheet>
  );
}

// The Face Swap maker's memes: the same browser in the makers' look, a pick starting the maker afresh on that meme.
// Closed without one, it goes back to Face Swap's page, which it opened from.
export function MemePickerSheet({ actions }: { actions: EditorActions; onClose: () => void }) {
  const openSheet = useEditorUiStore((s) => s.openSheet);
  return <TemplatesSheet actions={actions} onClose={() => openSheet('faceSwap')} title="Pick a meme" className="sst-templates" pictures onPick={(t) => actions.handleChangeMeme(t)} />;
}
