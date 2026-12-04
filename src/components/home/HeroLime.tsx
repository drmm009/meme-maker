// The hero's lime (LimeWheel.tsx): the logo's slice cut out over meme templates (limeTiles.ts), peeking in
// at the banner's edge and turning slowly round with them, only while on screen; with less motion (or on a
// low-end phone) it stands still. Decorative.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import LimeWheel from './LimeWheel';
import { motionAllowed, watchOnScreen } from './motion';
import { LIME_TURN_SECONDS, limePicks } from './limeTiles';

export default function HeroLime() {
  const picks = useMemo(() => limePicks(), []);
  const stage = useRef<HTMLDivElement>(null);
  const [moving] = useState(motionAllowed);
  const [onScreen, setOnScreen] = useState(false);
  const live = moving && onScreen;

  useEffect(() => {
    const el = stage.current;
    if (!moving || !el) return undefined;
    return watchOnScreen(el, setOnScreen);
  }, [moving]);

  if (!picks.length) return null;
  return (
    <div
      className={`hr-stage${live ? '' : ' is-paused'}`}
      ref={stage}
      aria-hidden="true"
      style={{ '--lime-turn': `${LIME_TURN_SECONDS}s` } as CSSProperties}
    >
      <div className="hl-body">
        <LimeWheel picks={picks} />
      </div>
    </div>
  );
}
