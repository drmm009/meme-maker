// Explore: every template, in the pages' iOS look (pages/iosLook.css, ExploreView.css). A large title
// with a Sort menu, a search field, and a row of category chips (the picked one the page's opposite,
// kept in view); how many there are shows only on a category's or a search's results. With All picked
// and nothing searched it shows a shelf per category, each with See all; a category or a search shows a
// wall of them (pages/TemplateWall.tsx). A card opens its template's sheet (App's preview, or the editor
// without one); its star keeps it under My Favorites (on this device). A template with a `previewUrl`
// (the social cards: their own picture is a plain white mock-up) shows that on its card instead.
// Trending uses the exact same list and order as Home (utils/templateOrder.ts trendingTemplates),
// leaving out the social cards (they have their own shelf). Remix is our finished memes
// (data/remixMemes.ts), which a search finds too; a tap opens one in the editor at once.
import { useState, useMemo, useEffect, useCallback } from 'react';
import { ArrowUpDown, Search, Star } from 'lucide-react';
import { MEME_TEMPLATES } from '../data/templates';
import { REMIX_CARDS, type RemixMeme } from '../data/remixMemes';
import { fetchOpenSourceMemes, fetchVideoClips } from '../services/memeService';
import { toggleFavorite, useFavorites } from '../utils/favorites';
import { templateNumericId, TRENDING_LIMIT, trendingTemplates } from '../utils/templateOrder';
import { EXPLORE_CATEGORIES } from '../data/exploreCategories';
import SearchField from './pages/SearchField';
import TemplateShelf from './pages/TemplateShelf';
import TemplateWall from './pages/TemplateWall';
import PullDownMenu from './pages/PullDownMenu';
import CategoryChips from './pages/CategoryChips';
import TemplateSources from './pages/TemplateSources';
import './ExploreView.css';
import type { AppTemplate } from '../app/appTemplate';

type Template = AppTemplate;

interface ExploreViewProps {
  onSelectTemplate?: (template: Template) => void;
  // A card's tap shows the template's preview sheet (App) when given, with the page's templates.
  onPreviewTemplate?: (template: Template, templates: Template[]) => void;
  // A finished meme's card: it opens in the editor at once.
  onRemix?: (meme: RemixMeme) => void;
  initialCategory?: string;
}


const SORT_OPTIONS = [
  { id: 'trending', label: 'Trending' },
  { id: 'popular', label: 'Most Popular' },
  { id: 'newest', label: 'Newest' },
  { id: 'name', label: 'Name' },
];

// The shelves shown under All, in order, with how many each holds.
const SHELVES = [
  { id: 'trending', label: 'Trending Memes', size: TRENDING_LIMIT, subtitle: 'Our top picks' },
  { id: 'remix', label: 'Remix a meme', size: 10, subtitle: 'Finished memes to make your own' },
  { id: 'social', label: 'Social Media Cards', size: 8, subtitle: 'Twitter, WhatsApp & Instagram' },
  { id: 'formats', label: 'Meme Formats', size: 15, subtitle: 'Our own formats, ready to fill in' },
  { id: 'videos', label: 'Motion Video Templates', size: 8, subtitle: 'Motion clips & video templates' },
  { id: 'work', label: 'Work & 9-to-5 Memes', size: 10, subtitle: 'Relatable 9-to-5 & tech humor' },
  { id: 'reaction', label: 'Expressive Reactions', size: 10, subtitle: 'Timeless internet gold' },
  { id: 'comparison', label: 'Comparison & VS', size: 10, subtitle: 'This or that, side by side' },
  { id: 'animals', label: 'Animal Moods', size: 10, subtitle: 'Cats, dogs & other moods' },
  { id: 'relatable', label: 'Relationships Memes', size: 10, subtitle: 'Dating, couples & friendships' },
  { id: 'desi', label: 'Bollywood Culture', size: 10, subtitle: 'Iconic cinema & pop culture memes' },
  { id: 'classic', label: 'Classic Legends', size: 10, subtitle: 'Historic meme hall of fame' },
];

// The shelves that keep the list's order rather than sorting by score.
const LIST_ORDER = new Set(['remix', 'social', 'formats']);

export default function ExploreView({ onSelectTemplate, onPreviewTemplate, onRemix, initialCategory = 'all' }: ExploreViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [sortBy, setSortBy] = useState('trending');
  const favorites = useFavorites();
  const [templatesList, setTemplatesList] = useState<Template[]>(() => [...MEME_TEMPLATES]);
  const everything = useMemo<Template[]>(() => [...templatesList, ...REMIX_CARDS], [templatesList]);
  const pickTemplate = (template: Template) => {
    if (template.remix) onRemix?.(template.remix);
    else if (onPreviewTemplate) onPreviewTemplate(template, templatesList);
    else onSelectTemplate?.(template);
  };

  const handleSelectCategory = (catId: string, shouldScrollTop = false) => {
    setSelectedCategory(catId);
    if (shouldScrollTop && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Follow the category the page was opened on (Home's See all).
  useEffect(() => {
    if (initialCategory) {
      setSelectedCategory(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    let isCancelled = false;
    Promise.all([fetchOpenSourceMemes(), fetchVideoClips()]).then(([online, clips]) => {
      if (!isCancelled && online && online.length > 0) {
        // As Home: the whole list again, so the database's version of a template replaces the built-in
        // one; the database's video clips after the pictures.
        setTemplatesList([...online, ...clips] as Template[]);
      }
    });
    return () => {
      isCancelled = true;
    };
  }, []);


  // Which templates a category holds: Trending matches Home (trendingTemplates), Popular, Social Cards,
  // Video Memes and My Favorites are worked out here; every other category is the one each template is
  // filed under (data/templateCategories.ts), the same as on Home and in the editor's Templates sheet.
  const trendingList = useMemo(() => trendingTemplates(templatesList), [templatesList]);

  const matchesCategory = useCallback((t: Template, catId: string) => {
    if (!t) return false;
    const tags = t.tags || [];

    switch (catId) {
      case 'all':
        return true;
      case 'trending':
        return trendingList.includes(t);
      case 'social':
        return t.category === 'social' || tags.includes('social');
      case 'popular':
        return (t.trendingScore && t.trendingScore >= 50) || t.tag === 'popular';
      case 'videos':
        return t.type === 'video';
      case 'favorites':
        return favorites.includes(t.id);
      default:
        return t.category === catId;
    }
  }, [favorites, trendingList]);

  const filteredTemplates = useMemo(() => {
    let result = selectedCategory === 'trending' ? trendingList : everything;

    if (selectedCategory !== 'all' && selectedCategory !== 'trending') {
      result = result.filter((t) => matchesCategory(t, selectedCategory));
    }

    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((t) => {
        const nameMatch = (t.name || '').toLowerCase().includes(q);
        const tagMatch = (t.tags || []).some((tg) => tg.toLowerCase().includes(q));
        const catMatch = (t.category || '').toLowerCase().includes(q);
        return nameMatch || tagMatch || catMatch;
      });
    }

    const sorted = [...result];
    if (sortBy === 'trending') {
      sorted.sort((a, b) => (b.trendingScore || 0) - (a.trendingScore || 0));
    } else if (sortBy === 'popular') {
      sorted.sort((a, b) => templateNumericId(b) - templateNumericId(a));
    } else if (sortBy === 'name') {
      sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (sortBy === 'newest') {
      sorted.reverse();
    }

    return sorted;
  }, [everything, trendingList, selectedCategory, searchQuery, sortBy, matchesCategory]);

  // The shelves, shown only under All with nothing searched: Trending matches Home's exact list and
  // order; every other category shows its highest by score, as the grid sorts them (except Remix a meme,
  // Social Media Cards and Meme Formats, which keep the list's own order).
  const shelves = useMemo(() => {
    if (searchQuery.trim().length > 0 || selectedCategory !== 'all') return null;
    const byScore = (a: Template, b: Template) => (b.trendingScore || 0) - (a.trendingScore || 0);
    return SHELVES
      .map((s) => {
        if (s.id === 'trending') return { ...s, templates: trendingList };
        const held = everything.filter((t) => matchesCategory(t, s.id));
        return { ...s, templates: (LIST_ORDER.has(s.id) ? held : held.sort(byScore)).slice(0, s.size) };
      })
      .filter((s) => s.templates.length > 0);
  }, [everything, trendingList, searchQuery, selectedCategory, matchesCategory]);

  const categoryLabel = (EXPLORE_CATEGORIES.find((c) => c.id === selectedCategory) || EXPLORE_CATEGORIES[0]).label;
  const query = searchQuery.trim();
  const found = filteredTemplates.length;
  const kind = filteredTemplates.every((t) => t.remix) ? 'meme' : 'template';

  return (
    <div className="explore-view-page ex ios ios-page">
      <header className="ex-nav">
        <div className="ios-nav-row">
          <h1 className="ios-title">Explore</h1>
          <PullDownMenu
            label="Sort templates"
            menuLabel="Sort by"
            buttonClassName="ios-menu-btn--filled"
            actions={SORT_OPTIONS.map((opt) => ({
              id: opt.id,
              label: opt.label,
              checked: sortBy === opt.id,
              run: () => setSortBy(opt.id),
            }))}
          >
            <ArrowUpDown size={18} aria-hidden="true" />
          </PullDownMenu>
        </div>
        <p className="ios-subtitle">Find a template to start from</p>
        <SearchField value={searchQuery} onChange={setSearchQuery} label="Search templates" placeholder="Search templates" />
      </header>

      <CategoryChips items={EXPLORE_CATEGORIES} selected={selectedCategory} onSelect={(id) => handleSelectCategory(id)} label="Categories" />

      {shelves && shelves.length > 0 ? (
        shelves.map((shelf) => (
          <TemplateShelf
            key={shelf.id}
            title={shelf.label}
            subtitle={shelf.subtitle}
            templates={shelf.templates}
            ranked={shelf.id === 'trending'}
            large={shelf.id === 'remix'}
            favorites={favorites}
            onToggleFavorite={toggleFavorite}
            onSelectTemplate={pickTemplate}
            onSeeAll={() => handleSelectCategory(shelf.id, true)}
          />
        ))
      ) : found > 0 ? (
        <section className="ex-section">
          <div className="ex-section-head">
            <div className="ex-head-words">
              <h2 className="ios-section-title">{query ? `Results for “${query}”` : categoryLabel}</h2>
              <span className="ex-head-sub">
                {found} {found === 1 ? kind : `${kind}s`}
                {query && selectedCategory !== 'all' ? ` in ${categoryLabel}` : ''}
              </span>
            </div>
          </div>
          <TemplateWall
            templates={filteredTemplates}
            large={selectedCategory === 'remix'}
            ranked={selectedCategory === 'trending' && !query && sortBy === 'trending'}
            favorites={favorites}
            onToggleFavorite={toggleFavorite}
            onSelectTemplate={pickTemplate}
          />
        </section>
      ) : (
        <div className="ios-empty">
          {selectedCategory === 'favorites' && !query ? (
            <Star className="ios-empty-icon" aria-hidden="true" />
          ) : (
            <Search className="ios-empty-icon" aria-hidden="true" />
          )}
          <h2 className="ios-empty-title">No Meme Templates Found</h2>
          <p className="ios-empty-text">
            {query
              ? `Nothing matches “${query}”. Check the spelling or try another word.`
              : selectedCategory === 'favorites'
                ? 'Tap the star on a template to keep it here.'
                : 'There are no templates in this category yet.'}
          </p>
          <button
            type="button"
            className="ios-btn ios-btn--gray"
            onClick={() => {
              setSearchQuery('');
              handleSelectCategory('all', true);
            }}
          >
            Browse All Templates
          </button>
        </div>
      )}
      <TemplateSources />
    </div>
  );
}
