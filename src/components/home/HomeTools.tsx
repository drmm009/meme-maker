// Home's makers, below the Trending shelf, with no heading of their own (the section is named "Make your own"
// for screen readers): a card for each in a calm shade of its maker's colour, its name large with a
// line about it, and one of MemeLime's characters slapped on as a die-cut sticker, bigger than the card, so it
// sticks out over the top (makers/MakerArt.tsx). All of them show at once, and one tap opens a maker, whose page
// starts on the same card grown large (makers/MakerStart.tsx).
// On a phone Meme video goes right across, its words beside its sticker, and the others stand two by two (the
// last goes across too when it would stand alone, as in the published app, which has no Face swap); on a tablet
// they fill two rows, on a desktop one.
// A sticker is pressed on as its card first comes into view (a row's one after another), and lifts under a
// mouse; never when motion is reduced or on a low-end phone.
import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import MakerArt from '../makers/MakerArt';
import type { MakerId } from '../makers/MakerArt';
import { motionAllowed, watchOnScreen } from './motion';
import { FACE_SWAP } from '../../utils/features';
import '../pages/iosLook.css';
import '../pages/templateShelf.css';
import './homeTools.css';

export type ToolAction = Exclude<MakerId, 'image'>;

interface ToolItem {
  action: ToolAction;
  label: string;
  about: string;
}

const TOOLS: ToolItem[] = [
  { action: 'video', label: 'Meme video', about: 'Caption any clip' },
  { action: 'ai', label: 'AI meme', about: 'Idea in, meme out' },
  { action: 'stickers', label: 'Stickers', about: 'Cut out any photo' },
  { action: 'gif', label: 'GIF maker', about: 'Clips into GIFs' },
  ...(FACE_SWAP ? [{ action: 'faceswap' as const, label: 'Face swap', about: 'Be the meme' }] : []),
];

/** One maker's card. Its sticker is pressed on, and does its one thing, the first time the card is in view. */
function MakerCard({ tool, n, onOpen }: { tool: ToolItem; n: number; onOpen: () => void }) {
  const { action, label, about } = tool;
  const aboutId = useId();
  const cardRef = useRef<HTMLButtonElement>(null);
  const [moving] = useState(motionAllowed);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!moving || seen || !el) return undefined;
    return watchOnScreen(
      el,
      (onScreen) => {
        if (onScreen) setSeen(true);
      },
      0.45,
    );
  }, [moving, seen]);

  return (
    <button
      ref={cardRef}
      type="button"
      className={`mkr-card mkr-card--${action}${seen ? ' is-play' : ''}`}
      data-maker={action}
      style={{ '--n': n } as CSSProperties}
      onClick={onOpen}
      aria-label={label}
      aria-describedby={aboutId}
    >
      <span className="mkr-fig" aria-hidden="true">
        <MakerArt maker={action} />
      </span>
      <span className="mkr-name">{label}</span>
      <span className="mkr-about" id={aboutId}>
        {about}
      </span>
    </button>
  );
}

export default function HomeTools({ onAction }: { onAction: (action: ToolAction) => void }) {
  return (
    <section className="ios ex-section hh-makers" aria-label="Make your own">
      <nav className="mkr" aria-label="Makers">
        <div className="mkr-grid" style={{ '--count': TOOLS.length } as CSSProperties}>
          {TOOLS.map((tool, n) => (
            <MakerCard key={tool.action} tool={tool} n={n} onOpen={() => onAction(tool.action)} />
          ))}
        </div>
      </nav>
    </section>
  );
}
