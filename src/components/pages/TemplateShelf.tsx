// A shelf of templates, as Explore and Home show them, in the pages' iOS look (templateShelf.css): a
// heading with its icon on a grey disc, a line under it and See all, then the templates in a row that
// scrolls sideways off the screen's edge. A chart (Trending) gives each card its place as a huge
// numeral outlined in orange, the picture sliding over its edge, as on a streaming app.
// TemplateCard is one template: its picture (a video's frame with its length; a social card's livelier
// preview), its name and views, and a star on the picture that keeps it as a favourite.
import type { LucideIcon } from 'lucide-react';
import { ChevronRight, Star } from 'lucide-react';
import { templateNumericId } from '../../utils/templateOrder';
import { durationClock } from '../../utils/timeLabels';
import TemplateThumb from '../TemplateThumb';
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
}

// The made-up view count on a card: [spread, lowest], in thousands, steady per template, the same on
// every page.
const SHELF_VIEWS: [number, number] = [28, 20];

interface TemplateCardProps<T extends ShelfTemplate> {
  template: T;
  // Its place in a chart (the Trending shelf), shown before the name.
  rank?: number;
  views?: [number, number];
  isFavorite: boolean;
  onToggleFavorite: (templateId: string) => void;
  onSelectTemplate?: (template: T) => void;
}

export function TemplateCard<T extends ShelfTemplate>({
  template,
  rank,
  views = SHELF_VIEWS,
  isFavorite,
  onToggleFavorite,
  onSelectTemplate,
}: TemplateCardProps<T>) {
  const isVideo = template.type === 'video';
  const [spread, lowest] = views;
  const hasLength = typeof template.durationMs === 'number' && Number.isFinite(template.durationMs);

  return (
    <article className={`ex-card${rank !== undefined ? ' ex-card--ranked' : ''}`}>
      {rank !== undefined && <span className={`ex-rank${rank >= 10 ? ' ex-rank--wide' : ''}`} aria-hidden="true">{rank}</span>}
      <button type="button" className="ex-card-open" onClick={() => onSelectTemplate?.(template)}>
        <span className="ex-card-pic">
          <TemplateThumb
            src={isVideo ? template.thumbnailUrl : (template.previewUrl || template.imageUrl || template.thumbnailUrl)}
            videoUrl={isVideo ? template.videoUrl : undefined}
            className="ex-card-img"
          />
          {isVideo && <span className="ex-card-time">{hasLength ? durationClock(template.durationMs as number) : 'Video'}</span>}
        </span>
        <span className="ex-card-text">
          <span className="ex-card-words">
            {rank !== undefined && <span className="ex-sr">Number {rank}: </span>}
            <span className="ex-card-name" title={template.name}>{template.name}</span>
            <span className="ex-card-views">{(templateNumericId(template) % spread) + lowest}K views</span>
          </span>
        </span>
      </button>
      <button
        type="button"
        className="ex-card-star"
        aria-pressed={isFavorite}
        aria-label={isFavorite ? `Remove ${template.name} from favorites` : `Add ${template.name} to favorites`}
        onClick={() => onToggleFavorite(template.id)}
      >
        <Star size={15} fill={isFavorite ? 'currentColor' : 'none'} strokeWidth={2} aria-hidden="true" />
      </button>
    </article>
  );
}

interface TemplateShelfProps<T extends ShelfTemplate> {
  title: string;
  subtitle: string;
  Icon: LucideIcon;
  templates: T[];
  // A chart: each card shows its place.
  ranked?: boolean;
  favorites: string[];
  onToggleFavorite: (templateId: string) => void;
  onSelectTemplate?: (template: T) => void;
  onSeeAll: () => void;
}

export default function TemplateShelf<T extends ShelfTemplate>({
  title,
  subtitle,
  Icon,
  templates,
  ranked = false,
  favorites,
  onToggleFavorite,
  onSelectTemplate,
  onSeeAll,
}: TemplateShelfProps<T>) {
  if (templates.length === 0) return null;
  return (
    <section className="ios ex-section" aria-label={title}>
      <div className="ex-section-head">
        <div className="ex-head-left">
          <span className="ex-head-icon" aria-hidden="true">
            <Icon size={18} />
          </span>
          <div className="ex-head-words">
            <h2 className="ios-section-title">{title}</h2>
            <span className="ex-head-sub">{subtitle}</span>
          </div>
        </div>
        <button type="button" className="ios-text-btn ex-see-all" onClick={onSeeAll} aria-label={`See all ${title}`}>
          <span>See all</span>
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
      <div className={`ex-shelf${ranked ? ' ex-shelf--ranked' : ''}`}>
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
    </section>
  );
}
