// The hero banner's clock (HeroBento.tsx): it counts up every few seconds, and on each count the
// headline (HeroHeadline.tsx) and the picture (HeroMeme.tsx) change together. It runs only while the
// banner is on screen, and stays at 0 with less motion or on a low-end phone (motion.ts).
import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import { motionAllowed, watchOnScreen } from './motion';

/** How long each headline and its meme stay: time to type the caption, then to read it. */
export const HOLD_MS = 5400;

export default function useHeroTurn(banner: RefObject<HTMLElement | null>): number {
  const [moving] = useState(motionAllowed);
  const [onScreen, setOnScreen] = useState(false);
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    const el = banner.current;
    if (!moving || !el) return undefined;
    return watchOnScreen(el, setOnScreen);
  }, [moving, banner]);

  useEffect(() => {
    if (!moving || !onScreen) return undefined;
    const timer = window.setInterval(() => setTurn((t) => t + 1), HOLD_MS);
    return () => window.clearInterval(timer);
  }, [moving, onScreen]);

  return turn;
}
