import { History, X } from 'lucide-react';
import './DraftOffer.css';

// The "Continue editing?" offer, shown under the top bar until the first edit, in both editors
// (MemeEditor, VideoEditor): a frosted card with the history mark on a soft orange tile, the
// question and a short line under it (what it was and when), a compact Restore pill and a round
// close. `className` places it (the image editor's .meme-draft-offer, the video editor's .vt-draft).
export default function DraftOffer({ title, details, onRestore, onDismiss, className = '' }: {
  title: string;
  details: (string | null | undefined | false)[];
  onRestore: () => void;
  onDismiss: () => void;
  className?: string;
}) {
  const line = details.filter(Boolean).join(' · ');
  return (
    <div className={`draft-offer ${className}`} role="status">
      <span className="draft-offer-mark" aria-hidden="true"><History size={17} strokeWidth={2.2} /></span>
      <span className="draft-offer-text">
        <span className="draft-offer-title">{title}</span>
        {line && <small>{line}</small>}
      </span>
      <button type="button" className="draft-offer-restore" onClick={onRestore}>Restore</button>
      <button type="button" className="draft-offer-close" onClick={onDismiss} aria-label="Dismiss"><X size={15} strokeWidth={2.4} /></button>
    </div>
  );
}
