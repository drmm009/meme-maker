// Explore (A + B revamp): Editorial mood discovery fused with an infinite mosaic wall.
// No sidebar and no repetitive horizontal shelves:
// - Compact header with pill search, Sort menu, and Shuffle button.
// - Full-width horizontal category pill strip (reusing pages/CategoryChips.tsx).
// - On `All` with no search: interactive "Pick your vibe" Mood Finder + Spotify-style
//   2×5 "Trending Memes" Live Chart + 4 tactile fanned Starter Packs.
// - Below (and on any category or search): full-width masonry wall (pages/TemplateWall.tsx)
//   with incremental "Show more" loading so large catalogs stay fast.
import { useState, useMemo, useEffect, useCallback, useRef, type CSSProperties } from 'react';
import { ArrowRight, ArrowUpDown, ChevronRight, Dices, Search, Star } from 'lucide-react';
import { MEME_TEMPLATES } from '../data/templates';
import { fetchOpenSourceMemes, fetchVideoClips } from '../services/memeService';
import { toggleFavorite, useFavorites } from '../utils/favorites';
import { templateNumericId, trendingTemplates } from '../utils/templateOrder';
import { EXPLORE_CATEGORIES } from '../data/exploreCategories';
import TemplateThumb from './TemplateThumb';
import SearchField from './pages/SearchField';
import TemplateWall from './pages/TemplateWall';
import PullDownMenu from './pages/PullDownMenu';
import CategoryChips from './pages/CategoryChips';
import TemplateSources from './pages/TemplateSources';
import './ExploreView.css';
import type { AppTemplate } from '../app/appTemplate';

type Template = AppTemplate;

interface ExploreViewProps {
  onSelectTemplate?: (template: Template) => void;
  onPreviewTemplate?: (template: Template, templates: Template[]) => void;
  initialCategory?: string;
}

const SORT_OPTIONS = [
  { id: 'trending', label: 'Trending' },
  { id: 'popular', label: 'Most Popular' },
  { id: 'newest', label: 'Newest' },
  { id: 'name', label: 'Name' },
];

// Curated editorial mood presets mapping human intent to existing categories.
const MOOD_PRESETS = [
  { id: 'formats', label: 'Meme Formats', category: 'formats', desc: 'Original layouts, ready to fill in', color: '#84cc16' },
  { id: 'roast', label: 'Group Chat', category: 'social', desc: 'Tweets, chats & Instagram cards', color: '#38bdf8' },
  { id: 'chaos', label: 'Video Chaos', category: 'videos', desc: 'Motion clips & viral video templates', color: '#06b6d4' },
  { id: 'twist', label: 'Big Reactions', category: 'reaction', desc: 'Unmatched face reactions & mood swings', color: '#a855f7' },
  { id: 'cinema', label: 'Bollywood Culture', category: 'desi', desc: 'Bollywood classics & iconic dialogue', color: '#10b981' },
];

const INITIAL_MOSAIC_COUNT = 36;
const MOSAIC_PAGE_SIZE = 36;

// Deterministic PRNG shuffle so Shuffle feels instant and stays stable between re-renders.
function seededShuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let s = seed >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

const previewSrc = (t: Template) =>
  t.type === 'video' ? t.thumbnailUrl : (t.previewUrl || t.imageUrl || t.thumbnailUrl);

export default function ExploreView({ onSelectTemplate, onPreviewTemplate, initialCategory = 'all' }: ExploreViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [sortBy, setSortBy] = useState('trending');
  const [activeMood, setActiveMood] = useState(MOOD_PRESETS[0].id);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [visibleCount, setVisibleCount] = useState(INITIAL_MOSAIC_COUNT);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const favorites = useFavorites();
  const [templatesList, setTemplatesList] = useState<Template[]>(() => [...MEME_TEMPLATES]);

  const toggleMobileSearch = () => {
    setMobileSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        requestAnimationFrame(() => {
          searchWrapRef.current?.querySelector<HTMLInputElement>('input')?.focus();
        });
      }
      return next;
    });
  };

  const pickTemplate = (template: Template) => {
    if (onPreviewTemplate) onPreviewTemplate(template, templatesList);
    else onSelectTemplate?.(template);
  };

  const handleSelectCategory = (catId: string, shouldScrollTop = false) => {
    setSelectedCategory(catId);
    setVisibleCount(INITIAL_MOSAIC_COUNT);
    if (shouldScrollTop && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleShuffle = () => {
    setShuffleSeed((prev) => prev + 1);
  };

  useEffect(() => {
    if (initialCategory) {
      setSelectedCategory(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    let isCancelled = false;
    Promise.all([fetchOpenSourceMemes(), fetchVideoClips()]).then(([online, clips]) => {
      if (!isCancelled && online && online.length > 0) {
        setTemplatesList([...online, ...clips] as Template[]);
      }
    });
    return () => {
      isCancelled = true;
    };
  }, []);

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
    let result = selectedCategory === 'trending' ? trendingList : templatesList;

    if (selectedCategory === 'all' && searchQuery.trim().length === 0) {
      result = result.filter((t) => t.category !== 'social');
    } else if (selectedCategory !== 'all' && selectedCategory !== 'trending') {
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

    return shuffleSeed > 0 && !(selectedCategory === 'trending' && !searchQuery.trim() && sortBy === 'trending')
      ? seededShuffle(sorted, shuffleSeed * 2654435761)
      : sorted;
  }, [templatesList, trendingList, selectedCategory, searchQuery, sortBy, shuffleSeed, matchesCategory]);

  const isLanding = searchQuery.trim().length === 0 && selectedCategory === 'all';

  // Starter Packs: curated 3-card fanned bundles from real category templates.
  const starterPacks = useMemo(() => {
    if (!isLanding) return [];
    const byScore = (a: Template, b: Template) => (b.trendingScore || 0) - (a.trendingScore || 0);
    const defs = [
      { id: 'social', title: 'Social Media Cards', regionLabel: 'Social Media Cards', subtitle: 'Posts, chats & stories', color: '#38bdf8', keepOrder: true },
      { id: 'work', title: 'Work & 9-to-5', regionLabel: 'Work & 9-to-5 Memes', subtitle: 'Office & tech humor', color: '#f59e0b', keepOrder: false },
      { id: 'formats', title: 'Meme Formats', regionLabel: 'Meme Formats', subtitle: 'Ready-to-fill layouts', color: '#84cc16', keepOrder: true },
      { id: 'desi', title: 'Bollywood Culture', regionLabel: 'Bollywood Culture', subtitle: 'Cinema & pop classics', color: '#10b981', keepOrder: false },
    ];
    return defs
      .map((d) => {
        const matched = templatesList.filter((t) => matchesCategory(t, d.id));
        const ordered = d.keepOrder ? matched : [...matched].sort(byScore);
        return { ...d, count: ordered.length, top: ordered[0], stack: ordered.slice(0, 3) };
      })
      .filter((p) => p.count > 0);
  }, [isLanding, templatesList, matchesCategory]);

  // Mood Finder preview cards (re-sorted by score, keeping social/formats in list order).
  const currentMood = MOOD_PRESETS.find((m) => m.id === activeMood) || MOOD_PRESETS[0];
  const moodPreviewCards = useMemo(() => {
    if (!isLanding) return [];
    const matched = templatesList.filter((t) => matchesCategory(t, currentMood.category));
    const ordered = currentMood.category === 'social' || currentMood.category === 'formats'
      ? matched
      : [...matched].sort((a, b) => (b.trendingScore || 0) - (a.trendingScore || 0));
    return ordered.slice(0, 3);
  }, [isLanding, templatesList, matchesCategory, currentMood.category]);

  // Precomputed full-bleed Vibe Cards for the mobile horizontal swipe strip (Mobile 2).
  const mobileVibeCards = useMemo(() => {
    if (!isLanding) return [];
    const byScore = (a: Template, b: Template) => (b.trendingScore || 0) - (a.trendingScore || 0);
    return MOOD_PRESETS.map((mood) => {
      const matched = templatesList.filter((t) => matchesCategory(t, mood.category));
      const ordered = mood.category === 'social' || mood.category === 'formats' ? matched : [...matched].sort(byScore);
      return {
        ...mood,
        count: ordered.length,
        preview: ordered[0],
      };
    }).filter((v) => v.count > 0 && v.preview);
  }, [isLanding, templatesList, matchesCategory]);

  const activeCategory = EXPLORE_CATEGORIES.find((c) => c.id === selectedCategory) || EXPLORE_CATEGORIES[0];
  const categoryLabel = activeCategory.label;
  const ActiveCategoryIcon = activeCategory.icon;
  const activeSortLabel = SORT_OPTIONS.find((opt) => opt.id === sortBy)?.label || 'Trending';
  const query = searchQuery.trim();
  const found = filteredTemplates.length;
  const isRankedTrending = selectedCategory === 'trending' && !query && sortBy === 'trending' && shuffleSeed === 0;
  const mosaicItems = useMemo(() => {
    if (isLanding || found > INITIAL_MOSAIC_COUNT) {
      return filteredTemplates.slice(0, visibleCount);
    }
    return filteredTemplates;
  }, [filteredTemplates, isLanding, found, visibleCount]);
  const hasMore = mosaicItems.length < found;

  const viewKey = `${selectedCategory}|${sortBy}|${shuffleSeed}|${query ? 'search' : 'browse'}`;

  return (
    <div className={`explore-view-page ex ios ios-page${isLanding ? ' is-landing' : ''}`}>
      {/* Compact Editorial Command Header */}
      <header className="ex-nav">
        <div className="ex-nav-main">
          <h1 className="ios-title">Explore</h1>
          <p className="ios-subtitle">
            <span className="ex-sub-desktop">Pick a vibe, grab a pack, or browse all {templatesList.length} templates</span>
            <span className="ex-sub-mobile">{templatesList.length} templates</span>
          </p>
        </div>

        <div className="ex-nav-actions">
          <button
            type="button"
            className={`ex-search-toggle${mobileSearchOpen || query ? ' is-open' : ''}`}
            onClick={toggleMobileSearch}
            aria-label={mobileSearchOpen || query ? 'Hide search' : 'Open search'}
            aria-expanded={mobileSearchOpen || Boolean(query)}
          >
            <Search size={18} strokeWidth={2.2} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ex-shuffle-btn"
            onClick={handleShuffle}
            aria-label="Shuffle templates"
          >
            <span
              key={shuffleSeed}
              className={`ex-shuffle-icon${shuffleSeed > 0 ? ' is-rolling' : ''}`}
              aria-hidden="true"
            >
              <Dices size={17} strokeWidth={2.2} />
            </span>
            <span className="ex-shuffle-label">Shuffle</span>
          </button>
          <PullDownMenu
            label="Sort templates"
            menuLabel="Sort by"
            buttonClassName="ios-menu-btn--filled"
            actions={SORT_OPTIONS.map((opt) => ({
              id: opt.id,
              label: opt.label,
              checked: sortBy === opt.id,
              run: () => {
                setSortBy(opt.id);
                setShuffleSeed(0);
              },
            }))}
          >
            <ArrowUpDown size={18} aria-hidden="true" />
          </PullDownMenu>
        </div>

        <div
          ref={searchWrapRef}
          className={`ex-nav-search${mobileSearchOpen || query ? ' is-open' : ''}`}
        >
          <SearchField value={searchQuery} onChange={setSearchQuery} label="Search templates" placeholder="Search templates" />
        </div>
      </header>

      {/* Full-width horizontal category pill strip (NO sidebar) */}
      <CategoryChips
        items={EXPLORE_CATEGORIES}
        selected={selectedCategory}
        onSelect={(id) => handleSelectCategory(id)}
        label="Categories"
        className="ex-pill-strip"
      />

      <div key={viewKey} className="ex-results">
        {isLanding && (
          <>
            {/* Mobile 2: Bold full-bleed swipeable Vibe Cards (zero nested boxes/pills) */}
            {mobileVibeCards.length > 0 && (
              <div className="ex-mobile-vibes" aria-label="Featured vibes">
                {mobileVibeCards.map((vibe) => (
                  <button
                    key={vibe.id}
                    type="button"
                    className="ex-vibe-card"
                    style={{ '--vibe-color': vibe.color } as CSSProperties}
                    onClick={() => handleSelectCategory(vibe.category, true)}
                  >
                    <span className="ex-vibe-media" aria-hidden="true">
                      <TemplateThumb
                        src={previewSrc(vibe.preview)}
                        videoUrl={vibe.preview.type === 'video' ? vibe.preview.videoUrl : undefined}
                        className="ex-vibe-img"
                      />
                      <span className="ex-vibe-scrim" />
                    </span>
                    <span className="ex-vibe-copy">
                      <span className="ex-vibe-title">{vibe.label}</span>
                      <span className="ex-vibe-meta">
                        {vibe.count} templates
                        <ArrowRight size={13} strokeWidth={2.5} aria-hidden="true" />
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Option B: Mood Finder + Spotify-style Live Chart */}
            <div className="ex-editorial-grid">
              <section
                className="ex-mood-panel"
                aria-label="Pick your vibe"
                style={{ '--mood-color': currentMood.color } as CSSProperties}
              >
                <div className="ex-mood-top">
                  <div className="ex-mood-copy">
                    <h2 className="ex-mood-title">What are you making today?</h2>
                    <p className="ex-mood-desc">{currentMood.desc}</p>
                  </div>
                  <button
                    type="button"
                    className="ex-mood-go"
                    onClick={() => handleSelectCategory(currentMood.category, true)}
                  >
                    Open
                    <ArrowRight size={14} strokeWidth={2.5} aria-hidden="true" />
                  </button>
                </div>

                <div className="ex-mood-pills" role="group" aria-label="Mood presets">
                  {MOOD_PRESETS.map((mood) => {
                    const isOn = mood.id === activeMood;
                    return (
                      <button
                        key={mood.id}
                        type="button"
                        aria-pressed={isOn}
                        className={`ex-mood-pill${isOn ? ' is-on' : ''}`}
                        style={{ '--pill-color': mood.color } as CSSProperties}
                        onClick={() => setActiveMood(mood.id)}
                      >
                        {mood.label}
                      </button>
                    );
                  })}
                </div>

                {moodPreviewCards.length > 0 && (
                  <div className="ex-mood-deck">
                    {moodPreviewCards.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        className="ex-mood-card"
                        onClick={() => pickTemplate(card)}
                      >
                        <span className="ex-mood-card-media">
                          <TemplateThumb
                            src={previewSrc(card)}
                            videoUrl={card.type === 'video' ? card.videoUrl : undefined}
                            className="ex-mood-card-img"
                          />
                        </span>
                        <span className="ex-mood-card-name">{card.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* Spotify-style Live Chart holding all 10 Trending Memes in exact order */}
              {trendingList.length > 0 && (
                <section className="ex-chart" aria-labelledby="ex-trending-heading">
                  <div className="ex-chart-head">
                    <div>
                      <h2 id="ex-trending-heading" className="ex-chart-title">Trending Memes</h2>
                      <span className="ex-chart-sub">Live top {trendingList.length} chart</span>
                    </div>
                    <button
                      type="button"
                      className="ex-chart-see-all"
                      aria-label="See all Trending Memes"
                      onClick={() => handleSelectCategory('trending', true)}
                    >
                      See all
                      <ChevronRight size={15} strokeWidth={2.6} aria-hidden="true" />
                    </button>
                  </div>

                  <ol className="ex-chart-grid">
                    {trendingList.map((item, idx) => (
                      <li key={item.id} className="ex-chart-li">
                        <button
                          type="button"
                          className="ex-chart-row"
                          onClick={() => pickTemplate(item)}
                        >
                          <span className={`ex-chart-rank${idx === 0 ? ' is-top' : ''}`}>
                            <span className="ex-chart-rank-d">{String(idx + 1).padStart(2, '0')}</span>
                            <span className="ex-chart-rank-m">{idx + 1}</span>
                          </span>
                          <span className="ex-chart-thumb">
                            <TemplateThumb
                              src={previewSrc(item)}
                              videoUrl={item.type === 'video' ? item.videoUrl : undefined}
                              className="ex-chart-img"
                            />
                          </span>
                          <span className="ex-chart-meta">
                            <span className="ex-card-name">{item.name}</span>
                            <span className="ex-chart-cat">{item.type === 'video' ? 'Video' : (item.category || 'Meme')}</span>
                          </span>
                          <span className="ex-chart-arrow" aria-hidden="true">
                            <ArrowRight size={13} strokeWidth={2.5} />
                          </span>
                          <span className="ex-chart-chevron" aria-hidden="true">
                            <ChevronRight size={17} strokeWidth={2.2} />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
            </div>

            {/* Option B: Curated Fanned Starter Packs */}
            {starterPacks.length > 0 && (
              <div className="ex-packs">
                {starterPacks.map((pack) => (
                  <section
                    key={pack.id}
                    className="ex-pack"
                    aria-label={pack.regionLabel}
                    style={{ '--pack-color': pack.color } as CSSProperties}
                  >
                    <button
                      type="button"
                      className="ex-pack-btn"
                      onClick={() => handleSelectCategory(pack.id, true)}
                    >
                      <span className="ex-pack-stack" aria-hidden="true">
                        {pack.stack.map((item, i) => (
                          <span key={item.id} className={`ex-pack-card ex-pack-card--${i}`}>
                            <TemplateThumb
                              src={previewSrc(item)}
                              videoUrl={item.type === 'video' ? item.videoUrl : undefined}
                              className="ex-pack-img"
                            />
                          </span>
                        ))}
                      </span>
                      <article className="ex-pack-info">
                        <span className="ex-pack-title">{pack.title}</span>
                        <span className="ex-pack-sub">{pack.subtitle}</span>
                        <span className="ex-pack-count">{pack.count} templates</span>
                        {pack.top && <span className="ex-sr">{pack.top.name}</span>}
                      </article>
                      <span className="ex-pack-arrow" aria-hidden="true">
                        <ArrowRight size={14} strokeWidth={2.4} />
                      </span>
                    </button>
                  </section>
                ))}
              </div>
            )}
          </>
        )}

        {/* Option A: Full-Width Infinite Mosaic Wall */}
        {found > 0 ? (
          <section className="ex-section ex-mosaic-section">
            <div className="ex-section-head ex-section-head--wall">
              <div className="ex-wall-head">
                {!query && !isLanding && (
                  <span
                    className="ex-wall-badge"
                    style={{ '--badge-color': activeCategory.color } as CSSProperties}
                    aria-hidden="true"
                  >
                    <ActiveCategoryIcon size={20} strokeWidth={2.2} />
                  </span>
                )}
                <div className="ex-head-words">
                  <h2 className="ios-section-title">
                    {query
                      ? `Results for “${query}”`
                      : isLanding
                        ? 'All Templates'
                        : categoryLabel}
                  </h2>
                  <span className="ex-head-sub">
                    {found} {found === 1 ? 'template' : 'templates'}
                    {query && selectedCategory !== 'all' ? ` in ${categoryLabel}` : ''}
                    {shuffleSeed > 0 ? ' · Shuffled' : sortBy !== 'trending' ? ` · Sorted by ${activeSortLabel}` : ''}
                  </span>
                </div>
              </div>
            </div>

            <TemplateWall
              templates={mosaicItems}
              ranked={isRankedTrending}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              onSelectTemplate={pickTemplate}
            />

            {hasMore && (
              <div className="ex-load-more-wrap">
                <button
                  type="button"
                  className="ex-load-more"
                  onClick={() => setVisibleCount((c) => c + MOSAIC_PAGE_SIZE)}
                >
                  Show more templates ({found - mosaicItems.length} left)
                </button>
              </div>
            )}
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
                setShuffleSeed(0);
                handleSelectCategory('all', true);
              }}
            >
              Browse All Templates
            </button>
          </div>
        )}
      </div>

      <TemplateSources />
    </div>
  );
}
