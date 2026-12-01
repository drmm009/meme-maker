// Home's asymmetric bento hero: top search & category chips, a main hero card ("Your next meme
// starts here.") with Image/Video/AI/Upload actions and MemeLime's shades cat, plus AI Meme and
// Video & GIF quick-launch cards. Supports drag-and-drop media and both dark & light themes.
import { useId, useState } from 'react';
import type { ChangeEventHandler, DragEvent, RefObject } from 'react';
import { Clapperboard, Flame, Image as ImageIcon, Play, Sparkles, Upload } from 'lucide-react';
import SearchField from '../pages/SearchField';
import { SparkLines, Sparkles as SparkleDoodle } from './makerDoodles';
import '../pages/iosLook.css';
import './heroBento.css';

export type HeroAction = 'custom' | 'upload' | 'ai' | 'video';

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
    <svg className="hb-clapper-svg" viewBox="0 0 120 110" aria-hidden="true">
      {/* Tilted top clapper arm */}
      <g transform="rotate(-14 14 42)">
        <rect x="12" y="24" width="96" height="17" rx="5" fill="#18181b" />
        <path d="M26 24h14l-7 17H19zM54 24h14l-7 17H47zM82 24h14l-7 17H75z" fill="#f8fafc" />
      </g>
      {/* Hinge & clapper body */}
      <rect x="12" y="42" width="96" height="62" rx="12" fill="#18181b" />
      <rect x="12" y="42" width="96" height="14" rx="4" fill="#27272a" />
      <path d="M26 42h14l-7 14H19zM54 42h14l-7 14H47zM82 42h14l-7 14H75z" fill="#e2e8f0" />
      <circle cx="20" cy="49" r="2.5" fill="#71717a" />
      {/* Orange play button */}
      <rect x="44" y="63" width="32" height="28" rx="8" fill="#ff5a36" />
      <path d="M56 71l11 6-11 6z" fill="#ffffff" />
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
              <SparkLines className="hb-hero-spark" />
            </div>

            <div className="hb-main-art" aria-hidden="true">
              <img src="./images/makers/cast-video.webp" alt="" draggable={false} decoding="async" />
            </div>

            <div className="hb-main-copy">
              <div className="hb-eyebrow">
                <Sparkles size={13} strokeWidth={2.5} aria-hidden="true" />
                <span>{isDragging ? 'Drop media to open' : 'Create something funny'}</span>
              </div>
              <h2 id={headingId} className="hb-title">
                Your next
                <br />
                <span className="hb-title-accent">meme</span> starts here.
              </h2>

              <div className="hb-actions">
                <button
                  type="button"
                  className="hb-pill-btn"
                  onClick={() => onAction('custom')}
                >
                  <ImageIcon size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>Image</span>
                </button>
                <button
                  type="button"
                  className="hb-pill-btn"
                  onClick={() => onAction('video')}
                >
                  <Clapperboard size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>Video</span>
                </button>
                <button
                  type="button"
                  className="hb-pill-btn"
                  onClick={() => onAction('ai')}
                >
                  <Sparkles size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>AI</span>
                </button>
                <button
                  type="button"
                  className="hb-pill-btn hb-pill-btn--upload"
                  onClick={() => onAction('upload')}
                  aria-label="Upload"
                >
                  <Upload size={14} strokeWidth={2.3} aria-hidden="true" />
                  <span className="hb-upload-label">Upload</span>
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
                <img src="./images/makers/cast-faceswap.webp" alt="" draggable={false} decoding="async" />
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
