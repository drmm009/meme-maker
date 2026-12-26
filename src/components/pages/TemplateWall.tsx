// A wall of templates: the cards of a category or a search in columns, each picture at its own shape
// (templateShape.ts), as many columns as the window has room for (three at most when `large`, for memes
// whose words are to be read). Shared by Explore and Home's search.
import { useMemo } from 'react';
import useCollageColumns from '../useCollageColumns';
import { TemplateCard, type ShelfTemplate } from './TemplateShelf';
import { wallColumns } from './templateShape';

interface TemplateWallProps<T extends ShelfTemplate> {
  templates: T[];
  large?: boolean;
  favorites: string[];
  onToggleFavorite: (templateId: string) => void;
  onSelectTemplate?: (template: T) => void;
}

export default function TemplateWall<T extends ShelfTemplate>({ templates, large = false, favorites, onToggleFavorite, onSelectTemplate }: TemplateWallProps<T>) {
  const fit = useCollageColumns();
  const count = large ? Math.min(fit, 3) : fit;
  const columns = useMemo(() => wallColumns(templates, count), [templates, count]);
  return (
    <div className="ex-wall">
      {columns.map((column, i) => (
        <div key={i} className="ex-wall-col">
          {column.map((template) => (
            <TemplateCard
              key={template.id}
              template={template}
              isFavorite={favorites.includes(template.id)}
              onToggleFavorite={onToggleFavorite}
              onSelectTemplate={onSelectTemplate}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
