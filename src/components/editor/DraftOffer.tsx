import { useState } from 'react';
import { ChevronDown, History, X } from 'lucide-react';
import './DraftOffer.css';

export interface OlderDraft {
  id: string;
  // What it was and when, as the banner's own line.
  details: (string | null | undefined | false)[];
}

// The "Continue editing?" offer, shown under the top bar until the first edit, in both editors
// (MemeEditor, VideoEditor): a frosted card with the history mark on a soft orange tile, the
// question and a short line under it (what it was and when), a compact Restore pill and a round
// close. With drafts from before it (`older`, kept instead of lost when a new one replaced them),
// "+N older" under the line opens them in the card, each with its own Restore. `className` places
// it (the image editor's .meme-draft-offer, the video editor's .vt-draft).
export default function DraftOffer({ title, details, onRestore, onDismiss, older = [], onRestoreOlder, className = '' }: {
  title: string;
  details: (string | null | undefined | false)[];
  onRestore: () => void;
  onDismiss: () => void;
  older?: OlderDraft[];
  onRestoreOlder?: (id: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const line = (d: (string | null | undefined | false)[]) => d.filter(Boolean).join(' · ');
  const hasOlder = older.length > 0 && Boolean(onRestoreOlder);
  return (
    <div className={`draft-offer${open ? ' is-open' : ''} ${className}`} role="status">
      <div className="draft-offer-main">
        <span className="draft-offer-mark" aria-hidden="true"><History size={17} strokeWidth={2.2} /></span>
        <span className="draft-offer-text">
          <span className="draft-offer-title">{title}</span>
          <small>
            <span className="draft-offer-line">{line(details)}</span>
            {hasOlder && (
              <button type="button" className="draft-offer-more" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
                +{older.length} older
                <ChevronDown size={12} strokeWidth={2.6} aria-hidden="true" />
              </button>
            )}
          </small>
        </span>
        <button type="button" className="draft-offer-restore" onClick={onRestore}>Restore</button>
        <button type="button" className="draft-offer-close" onClick={onDismiss} aria-label="Dismiss"><X size={15} strokeWidth={2.4} /></button>
      </div>
      {open && hasOlder && (
        <ul className="draft-offer-older" aria-label="Older drafts">
          {older.map((d) => (
            <li key={d.id}>
              <span>{line(d.details)}</span>
              <button type="button" onClick={() => onRestoreOlder?.(d.id)}>Restore</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
