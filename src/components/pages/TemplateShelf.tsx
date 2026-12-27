// A shelf of templates, as Explore and Home show them (templateShelf.css): a heading with a line under it
// and See all, then the templates in a row that scrolls sideways off the screen's edge, all as tall as
// each other and each at its picture's own width (templateShape.ts), so the whole meme shows. A chart
// (Trending) is taller, each card with a big chart numeral on the picture's bottom-left corner.
// TemplateCard is one template: its picture (a video's frame with its length; a social card's livelier
// preview), its name, and a star on the picture that keeps it as a favourite. Or it is one of our finished
// memes (data/remixMemes.ts): its own words drawn on its picture and nothing else over it, so no star, and
// by its name the arrows that say it opens to be remixed.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ChevronLeft, ChevronRight, Repeat, Star } from 'lucide-react';
import { durationClock } from '../../utils/timeLabels';
import type { RemixMeme } from '../../data/remixMemes';
import TemplateThumb from '../TemplateThumb';
import { cardShape, WIDEST, WIDEST_RANKED } from './templateShape';
import './iosLook.css';
import './templateShelf.css';

export interface ShelfTemplate {
  id: string;
  name?: string;
  type?: string;
  imageUrl?: string;
  // A livelier picture for its card than the template's own (the social cards).
  previewUrl?: string;
  thumbnailUrl?: string;
  fallbackUrl?: string;
  videoUrl?: string;
  durationMs?: number;
  width?: number;
  height?: number;
  // A finished meme, not a template: its card shows its words.
  remix?: RemixMeme;
}

interface TemplateCardProps<T extends ShelfTemplate> {
  template: T;
  // Its place in a chart (the Trending shelf and tab), shown as a big numeral on the picture's corner.
  rank?: number;
  isFavorite: boolean;
  onToggleFavorite: (templateId: string) => void;
  onSelectTemplate?: (template: T) => void;
}

export function TemplateCard<T extends ShelfTemplate>({
  template,
  rank,
  isFavorite,
  onToggleFavorite,
  onSelectTemplate,
}: TemplateCardProps<T>) {
  const isVideo = template.type === 'video';
  const hasLength = typeof template.durationMs === 'number' && Number.isFinite(template.durationMs);
  const shape = cardShape(template, rank !== undefined ? WIDEST_RANKED : WIDEST);
  const { remix } = template;
  const rankClass = `ex-rank${rank === 1 ? ' ex-rank--top' : ''}${rank !== undefined && rank >= 10 ? ' ex-rank--wide' : ''}`;

  return (
    <article className={`ex-card${rank !== undefined ? ' ex-card--ranked' : ''}${remix ? ' ex-card--meme' : ''}`} style={{ '--shape': shape } as CSSProperties}>
      <button
        type="button"
        className="ex-card-open"
        aria-label={remix && `Remix ${remix.title}: ${remix.captions.map((c) => c.text).join(' ')}`}
        onClick={() => onSelectTemplate?.(template)}
      >
        <span className="ex-card-pic-wrap">
          <span className="ex-card-pic">
            <TemplateThumb
              src={isVideo ? template.thumbnailUrl : (template.previewUrl || template.imageUrl || template.thumbnailUrl)}
              videoUrl={isVideo ? template.videoUrl : undefined}
              className="ex-card-img"
              focus={remix?.focus}
            />
            {remix?.captions.map((c, i) => (
              <span key={i} className="ex-card-caption" style={{ '--y': c.y } as CSSProperties}>{c.text}</span>
            ))}
            {isVideo && <span className="ex-card-time">{hasLength ? durationClock(template.durationMs as number) : 'Video'}</span>}
          </span>
          {rank !== undefined && <span className={rankClass} aria-hidden="true">{rank}</span>}
        </span>
        <span className="ex-card-words">
          {rank !== undefined && <span className="ex-sr">Number {rank}: </span>}
          <span className="ex-card-name" title={template.name}>{template.name}</span>
          {remix && <span className="ex-card-remix"><Repeat size={15} strokeWidth={2.5} aria-hidden="true" /></span>}
        </span>
      </button>
      {!remix && (
        <button
          type="button"
          className="ex-card-star"
          aria-pressed={isFavorite}
          aria-label={isFavorite ? `Remove ${template.name} from favorites` : `Add ${template.name} to favorites`}
          onClick={() => onToggleFavorite(template.id)}
        >
          <Star size={17} fill={isFavorite ? 'currentColor' : 'none'} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </article>
  );
}

interface TemplateShelfProps<T extends ShelfTemplate> {
  title: string;
  subtitle: string;
  templates: T[];
  // A chart: each card shows its place.
  ranked?: boolean;
  // Bigger cards, for memes whose words are to be read.
  large?: boolean;
  favorites: string[];
  onToggleFavorite: (templateId: string) => void;
  onSelectTemplate?: (template: T) => void;
  onSeeAll: () => void;
}

export default function TemplateShelf<T extends ShelfTemplate>({
  title,
  subtitle,
  templates,
  ranked = false,
  large = false,
  favorites,
  onToggleFavorite,
  onSelectTemplate,
  onSeeAll,
}: TemplateShelfProps<T>) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const firstId = templates[0]?.id;

  const updateScroll = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
  }, []);

  // A new list under the row (the catalog arriving after the cached one, in another order) left the
  // row part-way along: the browser keeps the card it had snapped to where it was, so on a phone
  // Trending opened on #2, and a shelf whose first card moved far down opened near its end. Start
  // again from the first card whenever the first card changes.
  useLayoutEffect(() => {
    if (rowRef.current) rowRef.current.scrollLeft = 0;
  }, [firstId]);

  useEffect(() => {
    updateScroll();
    const el = rowRef.current;
    if (!el) return undefined;
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(updateScroll) : null;
    ro?.observe(el);
    window.addEventListener('resize', updateScroll);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateScroll);
    };
  }, [templates.length, updateScroll]);

  const scrollShelf = (dir: -1 | 1) => {
    const el = rowRef.current;
    if (!el) return;
    const amount = Math.max(240, Math.round(el.clientWidth * 0.78));
    if (typeof el.scrollBy === 'function') el.scrollBy({ left: dir * amount, behavior: 'smooth' });
    else el.scrollLeft += dir * amount;
  };

  if (templates.length === 0) return null;
  return (
    <section className="ios ex-section" aria-label={title}>
      <div className="ex-section-head">
        <div className="ex-head-words">
          <h2 className="ios-section-title">{title}</h2>
          <span className="ex-head-sub">{subtitle}</span>
        </div>
        <button type="button" className="ios-text-btn ex-see-all" onClick={onSeeAll} aria-label={`See all ${title}`}>
          <span>See all</span>
          <ChevronRight size={18} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
      <div className="ex-shelf-wrap">
        {canPrev && (
          <button
            type="button"
            className="ex-shelf-nav ex-shelf-nav--prev"
            aria-label={`Scroll ${title} left`}
            onClick={() => scrollShelf(-1)}
          >
            <ChevronLeft size={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}
        <div
          ref={rowRef}
          className={`ex-shelf${ranked ? ' ex-shelf--ranked' : ''}${large ? ' ex-shelf--large' : ''}`}
          onScroll={updateScroll}
        >
          {templates.map((template, idx) => (
            <TemplateCard
              key={template.id}
              template={template}
              rank={ranked ? idx + 1 : undefined}
              isFavorite={favorites.includes(template.id)}
              onToggleFavorite={onToggleFavorite}
              onSelectTemplate={onSelectTemplate}
            />
          ))}
        </div>
        {canNext && (
          <button
            type="button"
            className="ex-shelf-nav ex-shelf-nav--next"
            aria-label={`Scroll ${title} right`}
            onClick={() => scrollShelf(1)}
          >
            <ChevronRight size={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
