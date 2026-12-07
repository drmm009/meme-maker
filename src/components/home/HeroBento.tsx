// Home's hero banner: a full-width card on top, then the search & category chips (the same
// SearchField and CategoryChips as Explore's, so the two pages look alike). The card's headline, a pill
// over the title, loops ("100% free app" / "Meme anything in seconds.", then "No sign-up required" /
// "Cook memes that slap. No cap."; HeroHeadline), beside the logo's lime, big and peeking in at the edge,
// cut over meme templates (HeroLime), with a "Create now" button opening the Creator sheet; on desktop a
// picture or clip dropped on it opens too. A chip other than Trending opens Explore, but first its key
// slides over to it, as on Explore, and Explore opens as it lands.
import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEventHandler, DragEvent, RefObject } from 'react';
import { ArrowRight, Upload } from 'lucide-react';
import SearchField from '../pages/SearchField';
import CategoryChips from '../pages/CategoryChips';
import type { CategoryChip } from '../pages/CategoryChips';
import HeroHeadline from './HeroHeadline';
import HeroLime from './HeroLime';
import { motionAllowed } from './motion';
import '../pages/iosLook.css';
import './heroBento.css';

export type HeroAction = 'creator' | 'custom' | 'upload' | 'ai' | 'video';

/** How long the chips' key takes to slide to a chip (categoryChips.css, .ex-chips-key). */
const KEY_SLIDE_MS = 340;

// Just their names, as Explore's chips. Trending is Home itself; the rest open Explore.
const HOME_CATEGORIES: CategoryChip[] = [
  { id: 'featured', label: 'Trending' },
  { id: 'desi', label: 'Desi' },
  { id: 'reaction', label: 'Reaction' },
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
  const bannerRef = useRef<HTMLDivElement>(null);
  // The chip just tapped, while its key slides over before Explore opens. It stays picked as Home
  // fades out (Home is unmounted after, so it starts afresh next time).
  const [picking, setPicking] = useState<string | null>(null);
  const pickTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(pickTimer.current), []);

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
      {/* The banner first, then the search and chips. It stays while a search is typed, so the
          field never jumps out from under the typing; results show below. */}
      {activeCategory === 'featured' && (
        <div className="hb-bento">
          <div
            ref={bannerRef}
            className={`hb-main${isDragging ? ' is-dragging' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="hb-main-copy">
              {isDragging ? (
                <h2 id={headingId} className="hb-title">
                  Drop it to start
                </h2>
              ) : (
                <HeroHeadline id={headingId} banner={bannerRef} />
              )}
              <div className="hb-actions">
                <button type="button" className="hb-start-btn" onClick={() => onAction('creator')}>
                  Create now
                  <ArrowRight size={18} strokeWidth={2.4} className="hb-start-arrow" aria-hidden="true" />
                </button>
                {/* On a desktop only (heroBento.css): the phone's Create sheet has it. */}
                <button type="button" className="hb-upload-btn" onClick={() => onAction('upload')}>
                  <Upload size={18} strokeWidth={2.2} aria-hidden="true" />
                  Upload a photo or video
                </button>
              </div>
              <p className="hb-drop-note">Or drop one here</p>
            </div>

            <HeroLime />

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
