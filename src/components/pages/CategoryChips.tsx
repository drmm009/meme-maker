// A row of category chips on the pages' iOS look (categoryChips.css), shared by Explore and Home so
// they look the same: an icon and the name, in grey pills, the picked one on a black key that slides
// between chips (useSlidingKey) and is kept in view, centred in the row. The row scrolls sideways
// and runs off the screen's edge (--chips-bleed, the page's side margin).
//
// Explore's chips are tabs (they switch what the page shows). Home's open Explore instead, so they
// are plain buttons, the picked one pressed (`mode="toggles"`).
import { useEffect, useRef, type CSSProperties } from 'react';
import type { LucideIcon } from 'lucide-react';
import useSlidingKey from './useSlidingKey';
import './iosLook.css';
import './categoryChips.css';

export interface CategoryChip {
  id: string;
  label: string;
  icon?: LucideIcon;
  color?: string;
}

interface CategoryChipsProps {
  items: readonly CategoryChip[];
  // The picked chip's id, or null for none (the key folds away).
  selected: string | null;
  onSelect: (id: string) => void;
  // What the row is, for screen readers.
  label: string;
  mode?: 'tabs' | 'toggles';
  className?: string;
}

export default function CategoryChips({ items, selected, onSelect, label, mode = 'tabs', className = '' }: CategoryChipsProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const tabs = mode === 'tabs';
  const picked = tabs ? '[aria-selected="true"]' : '[aria-pressed="true"]';
  useSlidingKey(rowRef, selected ?? '', picked);

  // Keep the picked chip in view, centred in the row.
  useEffect(() => {
    const centre = () => {
      const row = rowRef.current;
      const on = row?.querySelector<HTMLElement>(picked);
      if (!row || !on) return;
      const rowBox = row.getBoundingClientRect();
      const onBox = on.getBoundingClientRect();
      const left = Math.max(0, onBox.left - rowBox.left + row.scrollLeft - row.clientWidth / 2 + onBox.width / 2);
      if (typeof row.scrollTo === 'function') row.scrollTo({ left, behavior: 'smooth' });
      else row.scrollLeft = left;
    };
    const rafId = requestAnimationFrame(centre);
    return () => cancelAnimationFrame(rafId);
  }, [selected, picked]);

  return (
    <div className={`ex-chips ${className}`.trim()} role={tabs ? 'tablist' : 'group'} aria-label={label} ref={rowRef}>
      <span className="ex-chips-key" aria-hidden="true" />
      {items.map((item) => {
        const on = item.id === selected;
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            role={tabs ? 'tab' : undefined}
            aria-selected={tabs ? on : undefined}
            aria-pressed={tabs ? undefined : on}
            className={Icon ? 'ex-chip ex-chip--icon' : 'ex-chip'}
            style={item.color ? ({ '--chip-color': item.color } as CSSProperties) : undefined}
            onClick={() => onSelect(item.id)}
          >
            {Icon && <Icon size={16} strokeWidth={2.2} aria-hidden="true" />}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
