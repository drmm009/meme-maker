// What a search on Home finds (or a kind, where there's no Explore page to go to), in place of the
// shelves: how many, a way back to them, and the templates as Explore's wall (pages/TemplateWall.tsx), more
// of them loading as the page scrolls.
import { ArrowLeft, Search, Star } from 'lucide-react';
import type { RefObject } from 'react';
import TemplateWall from '../pages/TemplateWall';
import type { AppTemplate } from '../../app/appTemplate';

export default function TemplateGrid({
  selectedTag,
  query,
  templates,
  found,
  favorites,
  onToggleFavorite,
  onSelectTemplate,
  sentinelRef,
  onMore,
  onReset,
}: {
  selectedTag: string;
  // What was searched for, or '' when a kind is picked.
  query: string;
  // The ones shown so far, of the `found`.
  templates: AppTemplate[];
  found: number;
  favorites: string[];
  onToggleFavorite: (templateId: string) => void;
  onSelectTemplate: (template: AppTemplate) => void;
  // In view, it loads more (TemplateDiscovery).
  sentinelRef: RefObject<HTMLDivElement | null>;
  onMore: () => void;
  onReset: () => void;
}) {
  const starred = selectedTag === 'favorites' && !query;
  const kind = templates.every((t) => t.remix) ? 'meme' : 'template';
  if (found === 0) {
    const Icon = starred ? Star : Search;
    return (
      <div className="ios ios-empty">
        <Icon className="ios-empty-icon" aria-hidden="true" />
        <h2 className="ios-empty-title">No Meme Templates Found</h2>
        <p className="ios-empty-text">
          {starred
            ? 'Tap the star on a template to keep it here.'
            : query
              ? `Nothing matches “${query}”. Check the spelling or try another word.`
              : 'There are no templates in this category yet.'}
        </p>
        <button type="button" className="ios-btn ios-btn--gray" onClick={onReset}>Back to Featured</button>
      </div>
    );
  }
  return (
    <section className="ios ex-section tg">
      <div className="ex-section-head">
        <div className="ex-head-words">
          <h2 className="ios-section-title">{query ? `Results for “${query}”` : 'Templates'}</h2>
          <span className="ex-head-sub">{found} {found === 1 ? kind : `${kind}s`}</span>
        </div>
        <button type="button" className="tg-back" onClick={onReset}>
          <ArrowLeft size={17} strokeWidth={2.4} aria-hidden="true" />
          Back to Featured
        </button>
      </div>
      <TemplateWall templates={templates} favorites={favorites} onToggleFavorite={onToggleFavorite} onSelectTemplate={onSelectTemplate} />
      {templates.length < found && (
        <div ref={sentinelRef} className="tg-more">
          <button type="button" className="ios-btn ios-btn--gray" onClick={onMore}>Load more {kind}s ({found - templates.length} remaining)</button>
        </div>
      )}
    </section>
  );
}
