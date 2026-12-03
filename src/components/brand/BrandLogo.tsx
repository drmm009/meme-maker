// The header's MemeLime logo (brandLogo.css): the slice (LimeMark.tsx) and the wordmark "memelime" in Baloo 2
// with a dark outline, "lime" in the site's coral. The slice plays its animation when the page opens and again
// when the pointer comes onto the logo (not while it is already playing). A tap on the slice also counts toward
// Meet the maker's secret.
import { useEffect, useRef, useState, type MouseEventHandler } from 'react';
import LimeMark from './LimeMark';
import { LIME_SECONDS } from './limeGeometry';
import './brandLogo.css';

interface Props {
  /** A tap on the lime. */
  onMarkClick?: MouseEventHandler<HTMLSpanElement>;
  /** Extra classes on the lime's box (Meet the maker's wiggle). */
  markClassName?: string;
}

export default function BrandLogo({ onMarkClick, markClassName = '' }: Props) {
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
    <span className="brand-logo" onPointerEnter={replay}>
      <span className={`brand-logo-mark ${markClassName}`.trim()} onClick={onMarkClick}>
        <LimeMark size={34} playKey={playKey} />
      </span>
      <h1 className="brand-wordmark" aria-label="MemeLime">
        <span className="brand-wordmark-meme" aria-hidden="true">meme</span>
        <span className="brand-wordmark-lime" aria-hidden="true">lime</span>
      </h1>
    </span>
  );
}
