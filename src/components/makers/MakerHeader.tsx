import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import './makerPage.css';

/** The top of every phone editor: a round Back button, its title in the middle (or `middle` there, with the title said
    for screen readers only), and what the page puts on the right (Export). `packed`, for more than Export there, puts
    `middle` beside it rather than in the middle. Where the work stands (`status`) is said for screen readers only. */
export default function MakerHeader({ title, status, onBack, middle, packed, children }: {
  title: string;
  status?: string;
  onBack: () => void;
  middle?: ReactNode;
  packed?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className={`maker-head${packed ? ' maker-head--packed' : ''}`}>
      <button type="button" className="maker-back" onClick={onBack} aria-label="Back" title="Back">
        <ChevronLeft size={22} strokeWidth={2.4} />
      </button>
      {middle}
      <h1 className={`ui-topbar-title ${middle ? 'maker-unseen' : 'maker-title'}`}><span>{title}</span></h1>
      <div className="maker-head-end">{children}</div>
      {status !== undefined && <p className="maker-unseen ui-topbar-subtitle" aria-live="polite">{status}</p>}
    </header>
  );
}
