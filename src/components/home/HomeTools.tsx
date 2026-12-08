// Home's makers, below the Trending shelf, with no heading of their own (the section is named "Make
// your own" for screen readers): Meme video, Face swap, AI meme, GIF maker and
// Stickers as a fan of tall cards, like a hand of cards: one upright at the front, the others tilting
// and dropping away on each side, two either way, round in a ring (so the fan always stays full).
// Each card is its maker's colour (the Creator sheet's) holding one object that shows what the maker
// does (MakerObjects.tsx), with its name and a line about it.
// A tap on a side card, a swipe, or the arrow keys bring a card to the front; a tap on the front card
// opens its maker. Keyboard and screen-reader activation (a click with no pointer, detail 0) opens any
// card at once, and Tab brings the focused card forward. The front card's object plays its gesture when
// the fan first comes into view, when it comes to the front and on mouse hover; never when motion is
// reduced or on a low-end phone.
// On a desktop there is room for all five: a plain row, each opening at one click and playing on hover.
import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentType, CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { CaptionBubble, FaceSwapPair, GifLoop, StickerSheet, VideoEdit } from './MakerObjects';
import { fanOffset, fanPlace } from './makerFan';
import { motionAllowed, watchOnScreen } from './motion';
import { useWideScreen } from '../ui/useWideScreen';
import { FACE_SWAP } from '../../utils/features';
import '../pages/iosLook.css';
import '../pages/templateShelf.css';
import './homeTools.css';

export type ToolAction = 'video' | 'stickers' | 'faceswap' | 'ai' | 'gif';

interface ToolItem {
  action: ToolAction;
  label: string;
  about: string;
  Object: ComponentType;
}

// Round the ring in this order, Meme video first at the front.
const TOOLS: ToolItem[] = [
  { action: 'video', label: 'Meme video', about: 'Caption any clip', Object: VideoEdit },
  ...(FACE_SWAP ? [{ action: 'faceswap' as const, label: 'Face swap', about: 'Your face, any meme', Object: FaceSwapPair }] : []),
  { action: 'ai', label: 'AI meme', about: 'Idea in, meme out', Object: CaptionBubble },
  { action: 'gif', label: 'GIF maker', about: 'Clips into GIFs', Object: GifLoop },
  { action: 'stickers', label: 'Stickers', about: 'Cut out any photo', Object: StickerSheet },
];

const COUNT = TOOLS.length;
const HALF = Math.floor(COUNT / 2);

/** A swipe, in px, that turns the fan. */
const SWIPE_PX = 36;

interface Fan {
  front: number;
  /** The front before the last turn, so a card that wraps round the ring can jump rather than sweep. */
  was: number;
  /** Counts the turns; restarts the new front card's gesture. */
  turn: number;
}

function ToolCard({
  tool,
  offset,
  row,
  jump,
  playing,
  playKey,
  describedBy,
  buttonRef,
  onTap,
  onTabIn,
}: {
  tool: ToolItem;
  offset: number;
  // In the desktop's row, where every card is a front card.
  row: boolean;
  jump: boolean;
  playing: boolean;
  playKey: string;
  describedBy: string;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onTap: (fromPointer: boolean) => void;
  onTabIn: () => void;
}) {
  const { action, label, about, Object } = tool;
  const [moving] = useState(motionAllowed);
  // Mouse hovers over the front card, each one replaying its gesture.
  const [hovers, setHovers] = useState(0);
  const front = row || offset === 0;
  const { x, y, turn, size, away } = fanPlace(row ? 0 : offset);
  const place = { '--x': x, '--y': y, '--r': `${turn}deg`, '--s': size, '--away': away, zIndex: COUNT - away } as CSSProperties;

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`mf-card mf-card--${action}${front ? ' is-front' : ''}${jump ? ' is-jump' : ''}`}
      style={place}
      data-offset={offset}
      onClick={(e) => onTap(e.detail > 0)}
      onPointerEnter={(e: PointerEvent) => {
        if (moving && front && e.pointerType === 'mouse') setHovers((n) => n + 1);
      }}
      onKeyUp={(e) => {
        if (e.key === 'Tab') onTabIn();
      }}
      aria-label={label}
      aria-describedby={describedBy}
    >
      <span
        key={front ? `${playKey}-${hovers}` : 'rest'}
        className={`mf-stage${front && moving && (playing || hovers > 0) ? ' is-play' : ''}`}
        aria-hidden="true"
      >
        <Object />
      </span>
      <span className="mf-text">
        <span className="mf-name">{label}</span>
        <span className="mf-about" id={describedBy}>
          {about}
        </span>
        {/* On the front card only: a tap opens it (on the others, a tap brings them forward). */}
        <span className="mf-go" aria-hidden="true">
          <ArrowUpRight size={15} strokeWidth={2.6} />
        </span>
      </span>
    </button>
  );
}

export default function HomeTools({ onAction }: { onAction: (action: ToolAction) => void }) {
  const row = useWideScreen();
  const id = useId();
  const fanRef = useRef<HTMLElement>(null);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const [fan, setFan] = useState<Fan>({ front: 0, was: 0, turn: 0 });
  const [moving] = useState(motionAllowed);
  // Whether the fan has come into view yet: its front card plays only from then.
  const [seen, setSeen] = useState(false);
  // Where a press on the fan began, and whether it turned into a swipe (so its click is dropped).
  const press = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  useEffect(() => {
    const el = fanRef.current;
    if (!moving || !el) return undefined;
    return watchOnScreen(
      el,
      (onScreen) => {
        if (onScreen) setSeen(true);
      },
      0.5,
    );
  }, [moving]);

  const bringForward = (i: number) => setFan((f) => (f.front === i ? f : { front: i, was: f.front, turn: f.turn + 1 }));
  const step = (by: number) => bringForward((((fan.front + by) % COUNT) + COUNT) % COUNT);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = (((fan.front + (e.key === 'ArrowRight' ? 1 : -1)) % COUNT) + COUNT) % COUNT;
    bringForward(next);
    buttons.current[next]?.focus();
  };

  return (
    <section className={`ios ex-section hh-makers${row ? ' hh-makers--row' : ''}`} aria-label="Make your own">
      <nav
        ref={fanRef}
        className="mf-fan"
        aria-label="Makers"
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          press.current = { x: e.clientX, y: e.clientY };
          swiped.current = false;
        }}
        onPointerUp={(e) => {
          const start = press.current;
          press.current = null;
          if (!start) return;
          const dx = e.clientX - start.x;
          if (!row && Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - start.y)) {
            swiped.current = true;
            step(dx < 0 ? 1 : -1);
          }
        }}
        onPointerCancel={() => {
          press.current = null;
        }}
      >
        {TOOLS.map((tool, i) => {
          const offset = fanOffset(i, fan.front, COUNT);
          return (
            <ToolCard
              key={tool.action}
              tool={tool}
              offset={offset}
              jump={Math.abs(offset - fanOffset(i, fan.was, COUNT)) > HALF}
              row={row}
              playing={seen && !row}
              playKey={`t${fan.turn}`}
              describedBy={`${id}-${tool.action}`}
              buttonRef={(el) => {
                buttons.current[i] = el;
              }}
              onTap={(fromPointer) => {
                if (swiped.current) {
                  swiped.current = false;
                  return;
                }
                if (row || offset === 0 || !fromPointer) onAction(tool.action);
                else bringForward(i);
              }}
              onTabIn={() => bringForward(i)}
            />
          );
        })}
      </nav>
      {!row && (
        <div className="mf-dots" aria-hidden="true">
          {TOOLS.map((tool, i) => (
            <span key={tool.action} className={`mf-dot${i === fan.front ? ' is-on' : ''}`} />
          ))}
        </div>
      )}
    </section>
  );
}
