// The header's MemeLime logo (brandLogo.css): the wordmark "memelime" in Baloo 2 with a dark outline, "lime" in
// the site's coral, with the slice (LimeMark.tsx) on its left, a third of it tucked behind the first "m". The slice plays its animation when the page
// opens and again when the pointer comes onto the logo (not while it is already playing). A tap on the logo also
// counts toward Meet the maker's secret.
import { useEffect, useRef, useState, type MouseEventHandler } from 'react';
import LimeMark from './LimeMark';
import { LIME_SECONDS } from './limeGeometry';
import './brandLogo.css';

interface Props {
  /** A tap on the logo. */
  onTap?: MouseEventHandler<HTMLSpanElement>;
  /** Extra classes on the slice's box (Meet the maker's wiggle). */
  markClassName?: string;
}

export default function BrandLogo({ onTap, markClassName = '' }: Props) {
  const [playKey, setPlayKey] = useState(0);
  // The first play starts when the lime mounts; hovering again only replays once that has finished.
  const busyUntil = useRef(0);
  useEffect(() => {
    busyUntil.current = performance.now() + LIME_SECONDS * 1000;
  }, []);

  const replay = () => {
    const now = performance.now();
    if (now < busyUntil.current) return;
    busyUntil.current = now + LIME_SECONDS * 1000;
    setPlayKey((k) => k + 1);
  };

  return (
    <span className="brand-logo" onPointerEnter={replay} onClick={onTap}>
      <span className={`brand-logo-mark ${markClassName}`.trim()}>
        <LimeMark size={34} playKey={playKey} />
      </span>
      <h1 className="brand-wordmark" aria-label="MemeLime">
        <span className="brand-wordmark-meme" aria-hidden="true">meme</span>
        <span className="brand-wordmark-lime" aria-hidden="true">lime</span>
      </h1>
    </span>
  );
}
