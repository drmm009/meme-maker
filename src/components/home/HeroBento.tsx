// Home's asymmetric bento hero: top search & category chips, a main hero card ("Your next meme
// starts here.") with a "Start creating" CTA (opening the Creator sheet) and MemeLime's shades
// cat, plus AI Meme and Video & GIF quick-launch cards. Supports drag-and-drop media and dark/light themes.
import { useId, useState } from 'react';
import type { ChangeEventHandler, DragEvent, RefObject } from 'react';
import { ArrowRight, ArrowUpRight, Clapperboard, Flame, Sparkles } from 'lucide-react';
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

function AiPreviewArt() {
  return (
    <svg className="hb-widget-svg hb-ai-widget-svg" viewBox="0 0 156 88" aria-hidden="true">
      <defs>
        <linearGradient id="hb-ai-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#ec4899" />
        </linearGradient>
      </defs>
      {/* Back tilted meme sheet */}
      <g transform="rotate(-5 78 48)">
        <rect x="20" y="12" width="112" height="72" rx="12" fill="var(--hb-w-card-back)" />
      </g>
      {/* Front meme caption studio card */}
      <g transform="rotate(3 78 46)">
        <rect x="18" y="10" width="118" height="72" rx="13" fill="var(--hb-w-card)" />
        {/* Mini visual meme frame */}
        <rect x="26" y="18" width="44" height="44" rx="9" fill="var(--hb-w-thumb)" />
        {/* Pixel shades accent inside thumb */}
        <rect x="33" y="34" width="13" height="7" rx="1.5" fill="var(--hb-w-ink)" />
        <rect x="50" y="34" width="13" height="7" rx="1.5" fill="var(--hb-w-ink)" />
        <rect x="44" y="35" width="8" height="2.5" fill="var(--hb-w-ink)" />
        <rect x="37" y="36" width="3" height="3" fill="#ffffff" />
        <rect x="54" y="36" width="3" height="3" fill="#ffffff" />
        <path d="M42 48q6 5 12 0" fill="none" stroke="var(--hb-w-ink)" strokeWidth="2.2" strokeLinecap="round" />
        {/* Auto-written caption lines */}
        <rect x="78" y="21" width="48" height="7" rx="3.5" fill="url(#hb-ai-grad)" />
        <rect x="78" y="33" width="38" height="6" rx="3" fill="var(--hb-w-line)" />
        <rect x="78" y="44" width="44" height="6" rx="3" fill="var(--hb-w-line-soft)" />
        <rect x="26" y="68" width="70" height="6" rx="3" fill="var(--hb-w-line-soft)" />
      </g>
      {/* Floating AI sparkle badge */}
      <rect x="108" y="4" width="36" height="18" rx="9" fill="url(#hb-ai-grad)" />
      <path d="M126 8l1.4 3.6L131 13l-3.6 1.4L126 18l-1.4-3.6L121 13l3.6-1.4z" fill="#ffffff" />
    </svg>
  );
}

function VideoTimelineArt() {
  return (
    <svg className="hb-widget-svg hb-video-widget-svg" viewBox="0 0 156 88" aria-hidden="true">
      <defs>
        <linearGradient id="hb-vid-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff5e36" />
          <stop offset="100%" stopColor="#ec4899" />
        </linearGradient>
      </defs>
      {/* Floating mini video preview player */}
      <g transform="rotate(-2 78 28)">
        <rect x="22" y="6" width="112" height="44" rx="11" fill="var(--hb-w-card)" />
        <rect x="28" y="12" width="60" height="32" rx="7" fill="var(--hb-w-thumb-warm)" />
        <circle cx="58" cy="28" r="10" fill="url(#hb-vid-grad)" />
        <path d="M55.5 23.8l7 4.2-7 4.2z" fill="#ffffff" />
        {/*Clip metadata bars */}
        <rect x="95" y="16" width="30" height="6" rx="3" fill="var(--hb-w-line)" />
        <rect x="95" y="26" width="22" height="5" rx="2.5" fill="var(--hb-w-line-soft)" />
        <rect x="95" y="35" width="26" height="5" rx="2.5" fill="url(#hb-vid-grad)" opacity="0.7" />
      </g>
      {/* Interactive NLE trim bar */}
      <rect x="12" y="57" width="132" height="24" rx="8" fill="var(--hb-w-track)" />
      {/* Active trimmed clip range */}
      <rect x="34" y="59" width="76" height="20" rx="6" fill="url(#hb-vid-grad)" opacity="0.22" />
      <rect x="34" y="59" width="76" height="20" rx="6" fill="none" stroke="url(#hb-vid-grad)" strokeWidth="2" />
      {/* Audio waveform bars inside clip */}
      <rect x="44" y="65" width="3" height="8" rx="1.5" fill="var(--hb-w-wave)" />
      <rect x="51" y="63" width="3" height="12" rx="1.5" fill="var(--hb-w-wave)" />
      <rect x="58" y="66" width="3" height="6" rx="1.5" fill="var(--hb-w-wave)" />
      <rect x="65" y="62" width="3" height="14" rx="1.5" fill="var(--hb-w-wave)" />
      <rect x="72" y="64" width="3" height="10" rx="1.5" fill="var(--hb-w-wave)" />
      <rect x="79" y="63" width="3" height="12" rx="1.5" fill="var(--hb-w-wave)" />
      <rect x="86" y="65" width="3" height="8" rx="1.5" fill="var(--hb-w-wave)" />
      <rect x="93" y="63" width="3" height="12" rx="1.5" fill="var(--hb-w-wave)" />
      <rect x="100" y="66" width="3" height="6" rx="1.5" fill="var(--hb-w-wave)" />
      {/* Trim handles */}
      <rect x="32" y="62" width="4" height="14" rx="2" fill="var(--hb-w-handle)" />
      <rect x="108" y="62" width="4" height="14" rx="2" fill="var(--hb-w-handle)" />
      {/* Playhead */}
      <rect x="64" y="54" width="2.5" height="30" rx="1.25" fill="var(--hb-w-handle)" />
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
              aria-label="AI Captions"
              aria-describedby={aiSubId}
            >
              <span className="hb-tile-arrow" aria-hidden="true">
                <ArrowUpRight size={14} strokeWidth={2.5} />
              </span>

              <span className="hb-tile-top">
                <span className="hb-tile-icon hb-tile-icon--ai" aria-hidden="true">
                  <Sparkles size={16} strokeWidth={2.2} />
                </span>
                <span className="hb-tile-title">AI Captions</span>
                <span className="hb-tile-sub" id={aiSubId}>Auto captions in 1 tap</span>
              </span>

              <span className="hb-tile-stage" aria-hidden="true">
                <AiPreviewArt />
              </span>
            </button>

            <button
              type="button"
              className="hb-tile hb-tile--video"
              onClick={() => onAction('video')}
              aria-label="Video and GIF"
              aria-describedby={videoSubId}
            >
              <span className="hb-tile-arrow" aria-hidden="true">
                <ArrowUpRight size={14} strokeWidth={2.5} />
              </span>

              <span className="hb-tile-top">
                <span className="hb-tile-icon hb-tile-icon--video" aria-hidden="true">
                  <Clapperboard size={16} strokeWidth={2.2} />
                </span>
                <span className="hb-tile-title">Video &amp; GIF</span>
                <span className="hb-tile-sub" id={videoSubId}>Trim clips &amp; export GIFs</span>
              </span>

              <span className="hb-tile-stage" aria-hidden="true">
                <VideoTimelineArt />
              </span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
