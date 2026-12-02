// Home's hero banner: top search & category chips and a full-width studio card ("Your next meme
// starts here.") with a "Start creating" CTA opening the Creator sheet and a looping shades Cat/Doge cast.
import { useId, useState } from 'react';
import type { ChangeEventHandler, DragEvent, RefObject } from 'react';
import { ArrowRight, Flame, Sparkles } from 'lucide-react';
import SearchField from '../pages/SearchField';
import { SparkLines, Sparkles as SparkleDoodle } from './makerDoodles';
import '../pages/iosLook.css';
import './heroBento.css';

export type HeroAction = 'creator' | 'custom' | 'upload' | 'ai' | 'video';

// Main card characters cycled in a continuous loop (`hb-cast-loop` in heroBento.css),
// each paired with its own halo, doodle marks, and floating reaction tag.
const HERO_CAST = [
  { id: 'cat', src: './images/hero/bento-cat.webp', emoji: '😎', tag: 'Deal with it' },
  { id: 'doge', src: './images/hero/bento-doge.webp', emoji: '✨', tag: 'Much wow' },
] as const;
const CAST_STEP_SECONDS = 3.5;

interface HomeCategory {
  id: string;
  label: string;
  emoji?: string;
}

const HOME_CATEGORIES: HomeCategory[] = [
  { id: 'featured', label: 'Trending' },
  { id: 'desi', label: 'Desi', emoji: '🎬' },
  { id: 'reaction', label: 'Reaction', emoji: '😎' },
  { id: 'formats', label: 'Formats' },
  { id: 'relatable', label: 'Relatable' },
];

export interface HeroBentoProps {
  onAction: (action: HeroAction) => void;
  uploadInputRef: RefObject<HTMLInputElement | null>;
  onUploadSelected: ChangeEventHandler<HTMLInputElement>;
  onDropFile?: (file: File) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  activeCategory: string;
  onSelectCategory: (categoryId: string) => void;
}

export default function HeroBento({
  onAction,
  uploadInputRef,
  onUploadSelected,
  onDropFile,
  searchQuery,
  onSearchChange,
  activeCategory,
  onSelectCategory,
}: HeroBentoProps) {
  const headingId = useId();
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && onDropFile) onDropFile(file);
  };

  return (
    <section className="ios hb-section" aria-label="Studio Features Showcase">
      <div className="hb-topbar">
        <div className="hb-search-row">
          <SearchField
            value={searchQuery}
            onChange={onSearchChange}
            label="Search memes and templates"
            placeholder="Search memes, templates..."
            className="hb-search-field"
          />
          <SparkLines className="hb-search-spark" />
        </div>

        <nav className="hb-chips" aria-label="Template categories">
          {HOME_CATEGORIES.map((cat) => {
            const isSelected = activeCategory === cat.id && !searchQuery.trim();
            return (
              <button
                key={cat.id}
                type="button"
                className={`hb-chip${isSelected ? ' is-active' : ''}`}
                onClick={() => onSelectCategory(cat.id)}
                aria-pressed={isSelected}
              >
                {cat.id === 'featured' && <Flame size={13} strokeWidth={2.4} aria-hidden="true" />}
                <span>{cat.label}</span>
                {cat.emoji && <span aria-hidden="true">{cat.emoji}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      {!searchQuery.trim() && activeCategory === 'featured' && (
        <div className="hb-bento">
          <div
            className={`hb-main${isDragging ? ' is-dragging' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="hb-main-decor" aria-hidden="true">
              <span className="hb-blob hb-blob--orange" />
              <span className="hb-blob hb-blob--violet" />
            </div>

            <div className="hb-main-art" aria-hidden="true">
              {HERO_CAST.map((character, index) => (
                <div
                  key={character.id}
                  className={`hb-cast-frame hb-cast-frame--${character.id}`}
                  style={{ animationDelay: `${index * -CAST_STEP_SECONDS}s` }}
                >
                  <span className="hb-cast-halo" />
                  <span className="hb-cast-ring" />
                  {character.id === 'cat' ? (
                    <SparkLines className="hb-cast-doodle hb-cast-doodle--cat" />
                  ) : (
                    <SparkleDoodle className="hb-cast-doodle hb-cast-doodle--doge" />
                  )}
                  <span className="hb-cast-tag">
                    <span>{character.emoji}</span>{' '}
                    <span>{character.tag}</span>
                  </span>
                  <img
                    src={character.src}
                    alt=""
                    className="hb-cast-img"
                    draggable={false}
                    decoding="async"
                  />
                </div>
              ))}
            </div>

            <div className="hb-main-copy">
              <div className="hb-eyebrow">
                {!isDragging && <span aria-hidden="true">🚀</span>}
                <span>{isDragging ? 'Drop media to open' : '100% Free App'}</span>
              </div>
              <h2 id={headingId} className="hb-title">
                Your next
                <br />
                <span className="hb-title-accent">meme</span> starts here.
              </h2>

              <div className="hb-actions">
                <button
                  type="button"
                  className="hb-start-btn"
                  onClick={() => onAction('creator')}
                >
                  <Sparkles size={15} strokeWidth={2.4} aria-hidden="true" />
                  <span>Start creating</span>
                  <ArrowRight size={15} strokeWidth={2.4} className="hb-start-arrow" aria-hidden="true" />
                </button>
              </div>
            </div>

            <input
              type="file"
              ref={uploadInputRef}
              className="hb-file-input"
              accept="image/*,video/*"
              onChange={onUploadSelected}
              tabIndex={-1}
              aria-hidden="true"
            />
          </div>
        </div>
      )}
    </section>
  );
}
