// Home's hero banner: a Cinematic Filmstrip Wall of real captioned meme frames scrolling gently in
// opposite directions behind a radial scrim + seamless edge fades (no side fades on edge-to-edge mobile),
// with a kinetic rotating headline ("The internet’s meme studio. / GIF machine. / reaction lab. / caption
// engine. / sticker shop."), the "100% free · Zero sign-up" pill badge, primary CTAs ("Create Now" on
// mobile, "Start creating" on tablet/desktop), and an infinite bottom feature ticker; followed by the
// shared search & category chips (Explore's).
// On desktop, dropping a photo or video directly onto the hero opens it in the editor.
import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEventHandler, DragEvent, RefObject } from 'react';
import { ArrowRight, Briefcase, Flame, Heart, Shapes, Share2, Smile, Upload } from 'lucide-react';
import SearchField from '../pages/SearchField';
import CategoryChips from '../pages/CategoryChips';
import type { CategoryChip } from '../pages/CategoryChips';
import { motionAllowed } from './motion';
import '../pages/iosLook.css';
import './heroBento.css';

export type HeroAction = 'creator' | 'custom' | 'upload' | 'ai' | 'video';

/** How long the chips' key takes to slide to a chip (categoryChips.css, .ex-chips-key). */
const KEY_SLIDE_MS = 340;
/** Interval between rotating headline phrases. */
const PHRASE_MS = 2600;
/** Matches heroBento.css mobile-to-tablet breakpoint. */
const MOBILE_QUERY = '(max-width: 719.98px)';

function getIsMobile(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(MOBILE_QUERY).matches;
}

const HERO_PHRASES = [
  'meme studio.',
  'GIF machine.',
  'reaction lab.',
  'caption engine.',
  'sticker shop.',
];

const TICKER_ITEMS = [
  'No watermark',
  'Instant export',
  'Video + GIF',
  'AI captions',
  'Sticker cutouts',
  'Face swap',
  '100% free',
];

// Matches Home's shelves in order (TemplateDiscovery.tsx), with Explore's icons (data/exploreCategories.ts).
// Trending is Home itself; the rest open that category on Explore.
const HOME_CATEGORIES: CategoryChip[] = [
  { id: 'featured', label: 'Trending', icon: Flame },
  { id: 'social', label: 'Social', icon: Share2 },
  { id: 'formats', label: 'Formats', icon: Shapes },
  { id: 'work', label: 'Work', icon: Briefcase },
  { id: 'relatable', label: 'Relationships', icon: Heart },
  { id: 'reaction', label: 'Reactions', icon: Smile },
];

// Decorative background reels (public/images/). Each row is rendered twice for a seamless -50% loop.
const REEL_TOP = [
  { src: './images/creator-drake.jpg', focus: '50% 35%', caption: 'NOPE / YEP' },
  { src: './images/Akshay-Kumar-funny-crying-1024x664.webp', focus: '50% 35%', caption: 'BUILD PASSED' },
  { src: './images/animals/judging-cat.webp', focus: '65% 45%', caption: 'LIGHT MODE?' },
  { src: './images/aura-farming-kid.webp', focus: '50% 20%', caption: 'DAY 1 AURA' },
  { src: './images/James-Doakes-Staring-1024x890.webp', focus: '50% 30%', caption: 'SUS...' },
  { src: './images/arjun-kapoor-angry-1024x1018.webp', focus: '50% 25%', caption: '2 MIN AWAY' },
];

const REEL_BOTTOM = [
  { src: './images/animals/done-dog.webp', focus: '50% 35%', caption: 'ME RN' },
  { src: './images/creator-batman-slap.jpg', focus: '55% 40%', caption: 'WORKS ON MY PC' },
  { src: './images/akshay-kumar-slapping-rajpal-yadav-1024x575.jpg', focus: '50% 30%', caption: 'ONE MORE REEL' },
  { src: './images/Lekin-ye-sala-kar-kya-raha-hai-yaha-1024x576.webp', focus: '50% 30%', caption: 'WHO? ME?' },
  { src: './images/sunny-deol-hugging-juhi-chawla-angry-shahrukh-khan-1024x1024.jpg', focus: '50% 25%', caption: 'PLOT TWIST' },
  { src: './images/Magnus-Carlsen-table-slam-1024x419.webp', focus: '72% 40%', caption: 'SNOOZE #6' },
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
  const [moving] = useState(motionAllowed);
  const [isMobile, setIsMobile] = useState(getIsMobile);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [prevIdx, setPrevIdx] = useState<number | null>(null);
  // The chip just tapped, while its key slides over before Explore opens. It stays picked as Home
  // fades out (Home is unmounted after, so it starts afresh next time).
  const [picking, setPicking] = useState<string | null>(null);
  const pickTimer = useRef(0);

  useEffect(() => () => window.clearTimeout(pickTimer.current), []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia(MOBILE_QUERY);
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (!moving || activeCategory !== 'featured' || isDragging) return undefined;
    const timer = window.setInterval(() => {
      setPhraseIdx((curr) => {
        setPrevIdx(curr);
        return (curr + 1) % HERO_PHRASES.length;
      });
    }, PHRASE_MS);
    return () => window.clearInterval(timer);
  }, [moving, activeCategory, isDragging]);

  const pickCategory = (id: string) => {
    window.clearTimeout(pickTimer.current);
    if (id === 'featured' || id === activeCategory || !motionAllowed()) {
      setPicking(null);
      onSelectCategory(id);
      return;
    }
    setPicking(id);
    pickTimer.current = window.setTimeout(() => onSelectCategory(id), KEY_SLIDE_MS);
  };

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
      {/* The banner stays while a search is typed, so the field never jumps out from under the typing. */}
      {activeCategory === 'featured' && (
        <div className="hb-bento">
          <div
            className={`hb-main${moving ? ' is-moving' : ''}${isDragging ? ' is-dragging' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            aria-labelledby={headingId}
          >
            {/* Decorative opposing scrolling filmstrip reels with meme captions */}
            <div className="hb-reel" aria-hidden="true">
              <div className="hb-reel-row hb-reel-row--left">
                {[...REEL_TOP, ...REEL_TOP].map((item, i) => (
                  <div key={`t-${i}`} className="hb-reel-card">
                    <img
                      src={item.src}
                      alt=""
                      style={{ objectPosition: item.focus }}
                      decoding="async"
                      fetchPriority={i < 3 ? 'high' : 'low'}
                      draggable={false}
                    />
                    <span className="hb-reel-cap">{item.caption}</span>
                  </div>
                ))}
              </div>
              <div className="hb-reel-row hb-reel-row--right">
                {[...REEL_BOTTOM, ...REEL_BOTTOM].map((item, i) => (
                  <div key={`b-${i}`} className="hb-reel-card">
                    <img
                      src={item.src}
                      alt=""
                      style={{ objectPosition: item.focus }}
                      decoding="async"
                      fetchPriority="low"
                      draggable={false}
                    />
                    <span className="hb-reel-cap">{item.caption}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="hb-scrim" aria-hidden="true" />

            <div className="hb-center">
              <span className="hb-pill">
                <span className="hb-pill-dot" aria-hidden="true" />
                100% free · Zero sign-up
              </span>

              <h2 id={headingId} className="hb-title">
                {isDragging ? (
                  'Drop it to start'
                ) : (
                  <>
                    <span className="hb-title-line">The internet’s</span>{' '}
                    <span className="hb-sr">meme studio.</span>
                    <span className="hb-slot" aria-hidden="true">
                      {HERO_PHRASES.map((phrase, i) => {
                        const isActive = i === phraseIdx;
                        const isLeaving = prevIdx !== null && i === prevIdx && i !== phraseIdx;
                        return (
                          <span
                            key={phrase}
                            className={`hb-slot-word${isActive ? ' is-on' : ''}${isLeaving ? ' is-out' : ''}`}
                          >
                            {phrase}
                          </span>
                        );
                      })}
                    </span>
                  </>
                )}
              </h2>

              <p className="hb-note">
                <span className="hb-note-full">
                  Images, videos, GIFs, stickers &amp; AI captions — right in your browser.
                </span>
                <span className="hb-note-short">
                  Images, videos, GIFs &amp; stickers.
                </span>
              </p>

              <div className="hb-actions">
                <button type="button" className="hb-start-btn" onClick={() => onAction('creator')}>
                  {isMobile ? 'Create Now' : 'Start creating'}
                  <ArrowRight size={19} strokeWidth={2.5} className="hb-start-arrow" aria-hidden="true" />
                </button>
                <button type="button" className="hb-upload-btn" onClick={() => onAction('upload')}>
                  <Upload size={17} strokeWidth={2.2} aria-hidden="true" />
                  Upload file
                </button>
                <p className="hb-drop-note">Or drop a photo or video here</p>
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

            {/* Seamless infinite feature ticker: 2 identical groups (each 2x items) so -50% never shows a gap even on wide screens. */}
            <div className="hb-ticker" aria-hidden="true">
              <div className="hb-ticker-track">
                {[0, 1].map((group) => (
                  <div key={group} className="hb-ticker-group">
                    {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, i) => (
                      <span key={`${group}-${item}-${i}`} className="hb-ticker-item">
                        {item}
                        <span className="hb-ticker-dot" />
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="hb-topbar">
        <SearchField
          value={searchQuery}
          onChange={onSearchChange}
          label="Search memes and templates"
          placeholder="Search memes, templates..."
        />
        <CategoryChips
          items={HOME_CATEGORIES}
          selected={picking ?? (searchQuery.trim() ? null : activeCategory)}
          onSelect={pickCategory}
          label="Template categories"
          mode="toggles"
          className="hb-chips"
        />
      </div>
    </section>
  );
}
