import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import './makerPage.css';

export interface MakerPick {
  id: string;
  /** What it is, for screen readers; written on its tile if its picture can't be had. */
  name: string;
  /** Its picture, or something drawn in its place. */
  src?: string;
  picture?: ReactNode;
  /** A word in its corner: how long a clip is. */
  tag?: string;
}

// How many tiles hold the place of clips that are loading.
const WAITING = 6;

function Picture({ src, name }: { src?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="maker-pick-name" aria-hidden="true">{name}</span>;
  return <img src={src} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setFailed(true)} />;
}

/** Something to start with at one tap, under a maker's start card: a row of real pictures or clips that scrolls to
    the screen's edges, with See all for the rest. */
export default function MakerPicks({ title, picks, waiting, picked, onPick, onSeeAll, shape = 'square', oneRow, disabled, lead }: {
  title: string;
  picks: MakerPick[];
  /** Still loading: empty tiles hold the row's place. */
  waiting?: boolean;
  /** The one in use, ringed. */
  picked?: string | null;
  onPick: (id: string) => void;
  onSeeAll?: () => void;
  shape?: 'square' | 'wide' | 'round';
  /** Always a row that scrolls, however tall the phone (otherwise a tall one shows them all, in rows). */
  oneRow?: boolean;
  disabled?: boolean;
  /** A tile before the others (your own picture). */
  lead?: ReactNode;
}) {
  const holding = waiting ? WAITING : 0;
  return (
    <section className={`maker-picks maker-picks--${shape}${oneRow ? ' maker-picks--row' : ''}`} aria-label={title} aria-busy={waiting || undefined}>
      <div className="maker-picks-head">
        <h2 className="maker-picks-title">{title}</h2>
        {onSeeAll && (
          <button type="button" className="maker-picks-all" disabled={disabled} onClick={onSeeAll}>
            See all
            <ChevronRight size={15} strokeWidth={2.6} aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="maker-picks-row" style={{ '--count': picks.length + holding + (lead ? 1 : 0) } as CSSProperties}>
        {lead}
        {Array.from({ length: holding }, (_, i) => <span key={i} className="maker-pick maker-pick--wait" aria-hidden="true" />)}
        {picks.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`maker-pick${picked === p.id ? ' is-on' : ''}`}
            aria-label={p.name}
            aria-pressed={picked === undefined ? undefined : picked === p.id}
            title={p.name}
            disabled={disabled}
            onClick={() => onPick(p.id)}
          >
            {p.picture ?? <Picture key={p.src} src={p.src} name={p.name} />}
            {p.tag && <span className="maker-pick-tag" aria-hidden="true">{p.tag}</span>}
          </button>
        ))}
      </div>
    </section>
  );
}
