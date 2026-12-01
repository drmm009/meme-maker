// Home's asymmetric bento hero: a main studio card (blank canvas + upload/dropzone) paired with
// quick-launch AI Meme and Video & GIF tiles. Adapts to dark and light themes via iosLook.css.
import { useId, useState } from 'react';
import type { ChangeEventHandler, DragEvent, RefObject } from 'react';
import { ArrowRight, Plus, Upload } from 'lucide-react';
import '../pages/iosLook.css';
import './heroBento.css';

export type HeroAction = 'custom' | 'upload' | 'ai' | 'video';

export interface HeroBentoProps {
  onAction: (action: HeroAction) => void;
  uploadInputRef: RefObject<HTMLInputElement | null>;
  onUploadSelected: ChangeEventHandler<HTMLInputElement>;
  onDropFile?: (file: File) => void;
}

const WAVE_BARS = [38, 72, 48, 92, 64, 34, 86, 56, 96, 46, 78, 52, 88, 42, 70, 50];

export default function HeroBento({
  onAction,
  uploadInputRef,
  onUploadSelected,
  onDropFile,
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
      <div className="hb-bento">
        <div
          className={`hb-main${isDragging ? ' is-dragging' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="hb-main-copy">
            <h2 id={headingId} className="hb-title">
              Drop a photo.
              <br />
              Ship a meme.
            </h2>
            <p className="hb-sub">
              Drop an image or video, or launch a blank canvas.
            </p>
          </div>

          <div className="hb-dropbar">
            <span className="hb-dropbar-hint">
              <Plus size={15} strokeWidth={2.8} aria-hidden="true" />
              <span>{isDragging ? 'Drop media to open' : 'Start creating'}</span>
            </span>

            <div className="hb-actions">
              <button
                type="button"
                className="hb-btn hb-btn-primary"
                onClick={() => onAction('custom')}
              >
                Blank Canvas
              </button>
              <button
                type="button"
                className="hb-btn hb-btn-secondary"
                onClick={() => onAction('upload')}
              >
                <Upload size={15} strokeWidth={2.4} aria-hidden="true" />
                <span>Upload</span>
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
            <span className="hb-tile-top">
              <span className="hb-pill hb-pill--ai">AI Meme</span>
              <span className="hb-ai-art hb-ai-art--mobile" aria-hidden="true">
                <img src="./images/layouts/penguin.svg" alt="" draggable={false} decoding="async" />
              </span>
            </span>

            <span className="hb-ai-body">
              <span className="hb-ai-copy">
                <span className="hb-tile-quote">“Friday deploy…”</span>
                <span className="hb-tile-sub" id={aiSubId}>Instant captions</span>
              </span>
              <span className="hb-ai-art hb-ai-art--desktop" aria-hidden="true">
                <img src="./images/layouts/penguin.svg" alt="" draggable={false} decoding="async" />
              </span>
            </span>
          </button>

          <button
            type="button"
            className="hb-tile hb-tile--video"
            onClick={() => onAction('video')}
            aria-label="Video and GIF"
            aria-describedby={videoSubId}
          >
            <span className="hb-tile-top">
              <span className="hb-pill hb-pill--video">Video &amp; GIF</span>
              <span className="hb-time" aria-hidden="true">0:08</span>
            </span>

            <span className="hb-wave" aria-hidden="true">
              {WAVE_BARS.map((height, idx) => (
                <span
                  key={idx}
                  className={`hb-wave-bar${idx === 4 ? ' is-playhead' : ''}`}
                  style={{ height: `${height}%` }}
                />
              ))}
            </span>

            <span className="hb-video-foot">
              <span className="hb-tile-action" id={videoSubId}>Trim &amp; Export</span>
              <ArrowRight size={16} strokeWidth={2.5} aria-hidden="true" className="hb-tile-arrow" />
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
