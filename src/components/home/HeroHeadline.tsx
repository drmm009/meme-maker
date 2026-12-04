// The hero banner's headline (HeroBento.tsx): a pill above the title, the two taking turns in a loop. Each
// headline holds for a few seconds, then leaves upward as the next comes up from below, its pill first and
// its title a beat after (heroBento.css). It loops only while the banner is on screen; with less motion
// (or on a low-end phone) the first stays. Screen readers get the headline showing; the others are hidden.
import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import { motionAllowed, watchOnScreen } from './motion';

interface Headline {
  /** The pill: its emoji and words. */
  emoji: string;
  pill: string;
  /** The title, its middle words in the accent. */
  title: [string, string, string];
}

const HEADLINES: Headline[] = [
  { emoji: '🚀', pill: '100% free app', title: ['Meme ', 'anything', ' in seconds.'] },
  { emoji: '⚡', pill: 'No sign-up required', title: ['Cook memes that ', 'slap', '. No cap.'] },
];

/** How long each headline stays. */
const HOLD_MS = 4200;

export default function HeroHeadline({ id, banner }: { id: string; banner: RefObject<HTMLElement | null> }) {
  const [moving] = useState(motionAllowed);
  const [onScreen, setOnScreen] = useState(false);
  // The headline showing, the one leaving, and whether it has turned yet (none moves on first show).
  const [turn, setTurn] = useState({ now: 0, was: -1, turned: false });

  useEffect(() => {
    const el = banner.current;
    if (!moving || !el) return undefined;
    return watchOnScreen(el, setOnScreen);
  }, [moving, banner]);

  useEffect(() => {
    if (!moving || !onScreen) return undefined;
    const timer = window.setInterval(
      () => setTurn(({ now }) => ({ now: (now + 1) % HEADLINES.length, was: now, turned: true })),
      HOLD_MS,
    );
    return () => window.clearInterval(timer);
  }, [moving, onScreen]);

  return (
    <div className={`hb-head${turn.turned ? ' is-turning' : ''}`}>
      {HEADLINES.map(({ emoji, pill, title }, i) => {
        const showing = i === turn.now;
        return (
          <div
            key={pill}
            className={`hb-slide${showing ? ' is-on' : ''}${i === turn.was ? ' is-off' : ''}`}
            aria-hidden={showing ? undefined : true}
          >
            <span className="hb-pill">
              <span className="hb-pill-emoji" aria-hidden="true">
                {emoji}
              </span>
              {pill}
            </span>
            <h2 id={showing ? id : undefined} className="hb-title">
              {title[0]}
              <span className="hb-title-accent">{title[1]}</span>
              {title[2]}
            </h2>
          </div>
        );
      })}
    </div>
  );
}
