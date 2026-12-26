// The stage: the clip as the GIF will play it, looping between its trim at its speed (a bounce played back by
// stepping the video), or still on the moment held on the trim (`hold`); the caption laid over in the GIF's look; under
// it, clear of the caption, `children` (Change) and Pause / Play (paused, it holds the frame it's on), or, while the
// GIF is made, how far along it is and Cancel.
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Pause, Play, X } from 'lucide-react';
import type { CaptionPlace, Loop, Trim } from './gifPlan';
import { CAPTION_FONT } from './renderGif';

export default function GifPreview({ url, aspect, trim, speed, loop, caption, place, hold, progress, onCancel, children }: {
  url: string;
  aspect: number;
  trim: Trim;
  speed: number;
  loop: Loop;
  caption: string;
  place: CaptionPlace;
  hold: number | null;
  progress: number | null;
  onCancel: () => void;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);
  const making = progress !== null;
  const still = paused || making || hold !== null;

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const len = Math.max(0.1, trim.end - trim.start);
    v.playbackRate = speed;
    if (still) {
      v.pause();
      return;
    }
    // Looping natively too, so a trim that runs to the clip's very end doesn't stop it there.
    v.loop = loop === 'loop';
    let raf = 0;
    if (loop === 'loop') {
      // Carry on from where it is (after a pause), unless that's outside the trim; back to its start as it ends.
      const tick = () => {
        if (!v.seeking && (v.currentTime >= trim.end || v.currentTime < trim.start - 0.05)) v.currentTime = trim.start;
        raf = requestAnimationFrame(tick);
      };
      tick();
      void v.play().catch(() => {});
      return () => cancelAnimationFrame(raf);
    }
    v.pause();
    let seeking = false;
    const t0 = performance.now();
    const onSeeked = () => { seeking = false; };
    v.addEventListener('seeked', onSeeked);
    const tick = (now: number) => {
      const phase = (((now - t0) / 1000) * speed) % (len * 2);
      if (!seeking) {
        seeking = true;
        v.currentTime = trim.start + (phase < len ? phase : len * 2 - phase);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); v.removeEventListener('seeked', onSeeked); };
  }, [url, trim.start, trim.end, speed, loop, still]);

  // The moment held, or the latest one once the video has caught up.
  useEffect(() => {
    const v = ref.current;
    if (!v || hold === null) return;
    const show = () => { v.currentTime = hold; };
    if (!v.seeking) {
      show();
      return;
    }
    v.addEventListener('seeked', show, { once: true });
    return () => v.removeEventListener('seeked', show);
  }, [hold]);

  return (
    <div className="maker-stage gm-stage">
      <div className="gm-room">
        <div className="gm-preview" style={{ '--gm-ar': String(aspect) } as CSSProperties}>
          <video ref={ref} src={url} muted playsInline aria-label="Preview" />
          {caption.trim() && (
            <span className={`gm-preview-caption is-${place}`} style={{ fontFamily: CAPTION_FONT }} aria-hidden="true">{caption.toUpperCase()}</span>
          )}
          {making && <span className="gm-sweep" aria-hidden="true" />}
        </div>
      </div>
      <div className="gm-stage-tools">
        {making ? (
          <>
            <span className="maker-chip is-still gm-making" role="progressbar" aria-label="Making your GIF" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <span className="maker-spinner" aria-hidden="true" />
              Making your GIF… {Math.round(progress * 100)}%
            </span>
            <button type="button" className="maker-chip" onClick={onCancel}>
              <X size={15} strokeWidth={2.8} aria-hidden="true" />
              Cancel
            </button>
          </>
        ) : (
          <>
            {children}
            <button type="button" className="maker-chip" aria-label={paused ? 'Play the clip' : 'Pause the clip'} aria-pressed={paused} onClick={() => setPaused(!paused)}>
              {paused ? <Play size={15} strokeWidth={2.4} fill="currentColor" aria-hidden="true" /> : <Pause size={15} strokeWidth={2.4} fill="currentColor" aria-hidden="true" />}
              {paused ? 'Play' : 'Pause'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
