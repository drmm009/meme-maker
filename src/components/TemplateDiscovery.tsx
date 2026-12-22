import { useState, useMemo, useEffect, useRef, type ChangeEvent, type MouseEvent } from 'react';
import { MEME_TEMPLATES } from '../data/templates';
import { fetchOpenSourceMemes, fetchVideoClips } from '../services/memeService';
import { Zap, Briefcase, Flame, Heart, Shapes, Share2 } from 'lucide-react';
import HeroBento from './home/HeroBento';
import TemplateShelf from './pages/TemplateShelf';
import TemplateGrid from './home/TemplateGrid';
import TemplateSources from './pages/TemplateSources';
import { toggleFavorite as toggleStar, useFavorites } from '../utils/favorites';
import { templateNumericId } from '../utils/templateOrder';
import './TemplateDiscovery.css';
import HomeTools from './home/HomeTools';
import SiteFooter from './home/SiteFooter';
import { makerTemplate } from './editor/makers';
import type { AppTemplate } from '../app/appTemplate';

// One card in the grid's columns, with where it stands in the whole list (for its badge).
export interface GridCell { template: AppTemplate; originalIndex: number }

// A category's row on Home: its templates by the category they're filed under (data/templateCategories.ts),
// highest score first (the list puts the built-in ones before the catalog's, whatever their score).
const categoryRow = (list: AppTemplate[], category: string) => list
  .filter((t) => t.category === category)
  .sort((a, b) => (b.trendingScore || 0) - (a.trendingScore || 0))
  .slice(0, 10);

interface TemplateDiscoveryProps {
  onSelectTemplate?: (template: AppTemplate) => void;
  onPreviewTemplate?: (template: AppTemplate, templates: AppTemplate[]) => void;
  onCreateCustom?: (mode: 'image' | 'video') => void;
  onOpenAiGenerator?: (prompt?: string) => void;
  onNavigateExplore?: (category: string) => void;
  onOpenGifMaker?: () => void;
  onOpenCreator?: () => void;
}

// A tile's action on Home (HeroBento, HomeTools): its key, or the tile itself.
type FeatureAction = string | { action?: string; id?: string } | null | undefined;

export default function TemplateDiscovery({ onSelectTemplate, onPreviewTemplate, onCreateCustom, onOpenAiGenerator, onNavigateExplore, onOpenGifMaker, onOpenCreator }: TemplateDiscoveryProps) {
  const [selectedTag, setSelectedTag] = useState('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('trending');

  // My Favorites: one list for the whole app (utils/favorites), synced with the account when signed in.
  const favorites = useFavorites();

  // Responsive columns count

  const [columnsCount, setColumnsCount] = useState(() => {
    if (typeof window !== 'undefined') {
      if (window.innerWidth >= 1200) return 4;
      if (window.innerWidth >= 680) return 3;
      return 2;
    }
    return 2;
  });

  useEffect(() => {
    const updateDimensions = () => {
      const w = window.innerWidth;
      if (w >= 1200) setColumnsCount(4);
      else if (w >= 680) setColumnsCount(3);
      else setColumnsCount(2);
    };
    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  // A template in or out of My Favorites (shared with Explore and the editor).
  const toggleFavoriteId = (templateId: string) => toggleStar(templateId);

  const toggleFavorite = (e: MouseEvent, templateId: string) => {
    e.stopPropagation();
    toggleFavoriteId(templateId);
  };

    // Template List with dynamic fetch
  const [templatesList, setTemplatesList] = useState<AppTemplate[]>(() => [...MEME_TEMPLATES]);

  useEffect(() => {
    let isCancelled = false;
    Promise.all([fetchOpenSourceMemes(), fetchVideoClips()]).then(([online, clips]) => {
      if (!isCancelled && Array.isArray(online) && online.length > 0) {
        setTemplatesList([...online, ...clips] as AppTemplate[]);
      }
    });
    return () => {
      isCancelled = true;
    };
  }, []);

  // Filtered Templates for Masonry Grid View
  const filteredTemplates = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return templatesList.filter((template) => {
      if (query) {
        const nameMatch = (template.name || '').toLowerCase().includes(query);
        const catMatch = (template.category || '').toLowerCase().includes(query);
        const tagMatch = Array.isArray(template.tags) && template.tags.some((t) => t.toLowerCase().includes(query));
        if (!nameMatch && !catMatch && !tagMatch) return false;
      }
      if (selectedTag === 'featured' || selectedTag === 'all') return true;
      if (selectedTag === 'favorites') return favorites.includes(template.id);
      if (selectedTag === 'social') {
        return template.category === 'social' || (template.tags && template.tags.includes('social'));
      }
      if (selectedTag === 'images') return template.type !== 'video';
      if (selectedTag === 'videos') return template.type === 'video';
      // Every other category by the one each template is filed under (data/templateCategories.ts).
      if (selectedTag === 'classics') return template.category === 'classic';
      return template.category === selectedTag;
    }).sort((a, b) => {
      if (sortBy === 'popular') return (b.trendingScore || 0) - (a.trendingScore || 0);
      if (sortBy === 'newest') return templateNumericId(b) - templateNumericId(a);
      if (sortBy === 'name') return (a.name || '').localeCompare(b.name || '');
      return (b.trendingScore || 0) - (a.trendingScore || 0);
    });
  }, [templatesList, selectedTag, searchQuery, sortBy, favorites]);

  // Curated Shelves Data
  const trendingShelfTemplates = useMemo(() => {
    return templatesList
      .filter(t => t.category !== 'social' && !(t.tags && t.tags.includes('social')))
      .sort((a, b) => (b.trendingScore || 0) - (a.trendingScore || 0))
      .slice(0, 14);
  }, [templatesList]);

  const socialShelfTemplates = useMemo(() => {
    return templatesList.filter(t => t.category === 'social' || (t.tags && t.tags.includes('social'))).slice(0, 6);
  }, [templatesList]);

  // MemeLime's own formats (data/memeFormats.ts), in their own order.
  const formatsShelfTemplates = useMemo(() => {
    return templatesList.filter(t => t.category === 'formats').slice(0, 15);
  }, [templatesList]);

  const workShelfTemplates = useMemo(() => categoryRow(templatesList, 'work'), [templatesList]);
  const relationshipShelfTemplates = useMemo(() => categoryRow(templatesList, 'relatable'), [templatesList]);
  const reactionsShelfTemplates = useMemo(() => categoryRow(templatesList, 'reaction'), [templatesList]);

  // Determine active view mode: Shelves vs Grid
  const isGridView = selectedTag !== 'featured' || searchQuery.trim().length > 0;

  // Pagination for grid
  const PAGE_SIZE = 24;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedTag, searchQuery, sortBy]);

  const displayedTemplates = useMemo(() => {
    return filteredTemplates.slice(0, visibleCount);
  }, [filteredTemplates, visibleCount]);

  useEffect(() => {
    if (visibleCount >= filteredTemplates.length) return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0] && entries[0].isIntersecting) {
            setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredTemplates.length));
          }
        },
        { rootMargin: '400px 0px' }
      );
      observer.observe(sentinel);
      return () => observer.disconnect();
    }
  }, [visibleCount, filteredTemplates.length]);

  const masonryColumns = useMemo(() => {
    const cols = Array.from({ length: columnsCount }, (): GridCell[] => []);
    displayedTemplates.forEach((template, index) => {
      cols[index % columnsCount].push({ template, originalIndex: index });
    });
    return cols;
  }, [displayedTemplates, columnsCount]);

  // The AI Meme maker, with no meme picked yet, its prompt screen starting from `prompt` (or the
  // AI caption generator when there's no editor to open).
  const openAiMeme = (prompt = '') => {
    const template = makerTemplate('ai', templatesList, prompt);
    if (onSelectTemplate && template) onSelectTemplate(template);
    else if (onOpenAiGenerator) onOpenAiGenerator(prompt);
  };

  // A template card's tap: the preview sheet when the app has one (App), else straight to the editor.
  const pickTemplate = (template: AppTemplate) => {
    if (onPreviewTemplate) onPreviewTemplate(template, templatesList);
    else if (onSelectTemplate) onSelectTemplate(template);
  };

  const handleShelfSeeAll = (tagId: string, sortOption = 'trending') => {
    if (onNavigateExplore) {
      onNavigateExplore(tagId);
    } else {
      setSelectedTag(tagId);
      setSortBy(sortOption);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const cutoutFileInputRef = useRef<HTMLInputElement>(null);

  const openUploadedFile = (file: File | null | undefined) => {
    if (!file || (!file.type.startsWith('image/') && !file.type.startsWith('video/'))) return;
    const isVideo = file.type.startsWith('video/');
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result;
      if (typeof dataUrl === 'string' && dataUrl && onSelectTemplate) {
        onSelectTemplate({
          id: `upload-${Date.now()}`,
          name: file.name.replace(/\.[^/.]+$/, '') || (isVideo ? 'Uploaded Video' : 'Uploaded Meme'),
          imageUrl: dataUrl,
          rawImageUrl: dataUrl,
          videoUrl: isVideo ? dataUrl : undefined,
          type: isVideo ? 'video' : 'image',
          category: 'custom',
          width: 800,
          height: 800
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCutoutImageSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) openUploadedFile(file);
    e.target.value = '';
  };

  const handleFeatureClick = (feature: FeatureAction) => {
    const actionKey = typeof feature === 'string' ? feature : (feature?.action || feature?.id);
    if (actionKey === 'stickers' || actionKey === 'faceswap') {
      // The Stickers maker (a blank see-through square) or the Face Swap maker (editor/makers.ts).
      const template = makerTemplate(actionKey === 'stickers' ? 'sticker' : 'faceswap', templatesList);
      if (onSelectTemplate && template) onSelectTemplate(template);
    } else if (actionKey === 'creator') {
      if (onOpenCreator) onOpenCreator();
      else if (onCreateCustom) onCreateCustom('image');
    } else if (actionKey === 'video') {
      if (onCreateCustom) onCreateCustom('video');
    } else if (actionKey === 'custom') {
      if (onCreateCustom) onCreateCustom('image');
    } else if (actionKey === 'social') {
      const cardTemplate = makerTemplate('social', templatesList);
      if (onSelectTemplate && cardTemplate) {
        onSelectTemplate(cardTemplate);
      } else {
        setSelectedTag('social');
      }
    } else if (actionKey === 'ai') {
      openAiMeme();
    } else if (actionKey === 'gif') {
      if (onOpenGifMaker) onOpenGifMaker();
    } else if (actionKey === 'upload') {
      cutoutFileInputRef.current?.click();
    }
  };

  const handleResetToFeatured = () => {
    setSelectedTag('featured');
    setSearchQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectHomeCategory = (categoryId: string) => {
    setSearchQuery('');
    if (categoryId === 'featured') {
      setSelectedTag('featured');
      return;
    }
    handleShelfSeeAll(categoryId);
  };

  return (
    <div className="template-discovery animate-fade-in">
      {/* 1. TOP SEARCH, CATEGORY CHIPS & ASYMMETRIC BENTO HERO */}
      <HeroBento
        onAction={handleFeatureClick}
        uploadInputRef={cutoutFileInputRef}
        onUploadSelected={handleCutoutImageSelected}
        onDropFile={openUploadedFile}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        activeCategory={selectedTag}
        onSelectCategory={handleSelectHomeCategory}
      />

      {/* VIEW MODE 1: FEATURED SHELVES (Default Homescreen) */}
      {!isGridView ? (
        <div className="featured-shelves-container">
          {/* The rows look as Explore's (pages/TemplateShelf.tsx): Trending as a chart. */}
          <TemplateShelf
            title="Trending Memes"
            subtitle="Our top picks"
            Icon={Flame}
            templates={trendingShelfTemplates}
            ranked
            favorites={favorites}
            onToggleFavorite={toggleFavoriteId}
            onSelectTemplate={pickTemplate}
            onSeeAll={() => handleShelfSeeAll('trending')}
          />

          {/* The makers as tiles, below trending */}
          <HomeTools onAction={handleFeatureClick} />

          <TemplateShelf
            title="Social Media Cards"
            subtitle="Twitter, WhatsApp & Instagram"
            Icon={Share2}
            templates={socialShelfTemplates}
            favorites={favorites}
            onToggleFavorite={toggleFavoriteId}
            onSelectTemplate={pickTemplate}
            onSeeAll={() => handleShelfSeeAll('social')}
          />

          <TemplateShelf
            title="Meme Formats"
            subtitle="Our own formats, ready to fill in"
            Icon={Shapes}
            templates={formatsShelfTemplates}
            favorites={favorites}
            onToggleFavorite={toggleFavoriteId}
            onSelectTemplate={pickTemplate}
            onSeeAll={() => handleShelfSeeAll('formats')}
          />

          <TemplateShelf
            title="Work & Office"
            subtitle="Relatable 9-to-5 & tech humor"
            Icon={Briefcase}
            templates={workShelfTemplates}
            favorites={favorites}
            onToggleFavorite={toggleFavoriteId}
            onSelectTemplate={pickTemplate}
            onSeeAll={() => handleShelfSeeAll('work')}
          />

          <TemplateShelf
            title="Relationships & Life"
            subtitle="Dating, couples & friendships"
            Icon={Heart}
            templates={relationshipShelfTemplates}
            favorites={favorites}
            onToggleFavorite={toggleFavoriteId}
            onSelectTemplate={pickTemplate}
            onSeeAll={() => handleShelfSeeAll('relatable')}
          />

          <TemplateShelf
            title="Reactions"
            subtitle="Timeless internet gold"
            Icon={Zap}
            templates={reactionsShelfTemplates}
            favorites={favorites}
            onToggleFavorite={toggleFavoriteId}
            onSelectTemplate={pickTemplate}
            onSeeAll={() => handleShelfSeeAll('reaction')}
          />
        </div>
      ) : (
        /* VIEW MODE 2: RESPONSIVE MASONRY GRID VIEW (Search, Category Filters, "See All") */
        <TemplateGrid
          onSelectTemplate={pickTemplate}
          selectedTag={selectedTag}
          favorites={favorites}
          visibleCount={visibleCount}
          setVisibleCount={setVisibleCount}
          toggleFavorite={toggleFavorite}
          filteredTemplates={filteredTemplates}
          PAGE_SIZE={PAGE_SIZE}
          sentinelRef={sentinelRef}
          masonryColumns={masonryColumns}
          handleResetToFeatured={handleResetToFeatured}
        />
      )}
      <TemplateSources />
      {/* Privacy, Terms, Report and support, always visible (Google's brand check needs the privacy link). */}
      <SiteFooter />
    </div>
  );
}
