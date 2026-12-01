// Home's asymmetric bento hero: top search & category chips, a main hero card ("Your next meme
// starts here.") with a "Start creating" CTA (opening the Creator sheet) and MemeLime's shades
// cat, plus AI Meme and Video & GIF quick-launch cards. Supports drag-and-drop media and dark/light themes.
import { useId, useState } from 'react';
import type { ChangeEventHandler, DragEvent, RefObject } from 'react';
import { ArrowRight, Flame, Play, Sparkles } from 'lucide-react';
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

function ClapperArt() {
  return (
    <svg className="hb-clapper-svg" viewBox="0 0 124 114" aria-hidden="true">
      <defs>
        <linearGradient id="hb-clap-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#27272a" />
          <stop offset="100%" stopColor="#141417" />
        </linearGradient>
        <linearGradient id="hb-clap-play" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff7a45" />
          <stop offset="100%" stopColor="#ff4532" />
        </linearGradient>
      </defs>
      {/* Tilted top clapper arm */}
      <g transform="rotate(-16 14 44)">
        <rect x="12" y="24" width="98" height="17" rx="5" fill="#18181b" />
        <path d="M27 24h14l-7 17H20zM55 24h14l-7 17H48zM83 24h14l-7 17H76z" fill="#f8fafc" />
      </g>
      {/* Hinge & clapper body */}
      <rect x="12" y="42" width="98" height="64" rx="13" fill="url(#hb-clap-body)" />
      <rect x="12" y="42" width="98" height="14" rx="4" fill="#2e2e34" />
      <path d="M27 42h14l-7 14H20zM55 42h14l-7 14H48zM83 42h14l-7 14H76z" fill="#e2e8f0" />
      <circle cx="20" cy="49" r="2.5" fill="#71717a" />
      {/* Orange play button */}
      <rect x="44" y="63" width="34" height="29" rx="9" fill="url(#hb-clap-play)" />
      <path d="M57 71l11 6.5-11 6.5z" fill="#ffffff" />
    </svg>
  );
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
  const aiSubId = useId();
  const videoSubId = useId();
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

          <div className="hb-side">
            <button
              type="button"
              className="hb-tile hb-tile--ai"
              onClick={() => onAction('ai')}
              aria-label="AI Meme"
              aria-describedby={aiSubId}
            >
              <SparkleDoodle className="hb-tile-doodle hb-tile-doodle--ai" />
              <span className="hb-tile-art hb-tile-art--ai" aria-hidden="true">
                <img src="./images/hero/bento-shiba.webp" alt="" draggable={false} decoding="async" />
              </span>

              <span className="hb-tile-copy">
                <span className="hb-pill hb-pill--ai">
                  <Sparkles size={11} strokeWidth={2.6} aria-hidden="true" />
                  <span>AI Meme</span>
                </span>
                <span className="hb-tile-title">“Friday deploy…”</span>
                <span className="hb-tile-sub" id={aiSubId}>Instant captions</span>
              </span>
            </button>

            <button
              type="button"
              className="hb-tile hb-tile--video"
              onClick={() => onAction('video')}
              aria-label="Video and GIF"
              aria-describedby={videoSubId}
            >
              <SparkLines className="hb-tile-doodle hb-tile-doodle--video" />
              <span className="hb-tile-art hb-tile-art--video" aria-hidden="true">
                <ClapperArt />
              </span>

              <span className="hb-tile-copy">
                <span className="hb-pill hb-pill--video">
                  <Play size={10} fill="currentColor" strokeWidth={2} aria-hidden="true" />
                  <span>Video &amp; GIF</span>
                </span>
                <span className="hb-tile-title">Trim &amp; Export</span>
                <span className="hb-tile-sub" id={videoSubId}>Edit in seconds</span>
              </span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
