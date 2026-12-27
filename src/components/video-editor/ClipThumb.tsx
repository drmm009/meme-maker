import { useEffect, useRef, useState } from 'react';
import { Clapperboard } from 'lucide-react';
import type { VideoClip } from './useVideoClips';

// How long a card waits for its picture before trying the next: a request that neither loads nor
// fails would otherwise leave the card shimmering for good.
const THUMB_WAIT_MS = 5000;
const FRAME_WAIT_MS = 8000;

// A clip's picture: its thumbnail, or, when that can't be had, a frame from half a second into the
// clip itself, loaded only once the card is near view;
// with neither, a quiet card with a film mark rather than an endless shimmer.
export default function ClipThumb({ clip, eager = false }: { clip: VideoClip; eager?: boolean }) {
  const [stage, setStage] = useState<'thumb' | 'frame' | 'none'>('thumb');
  const [ready, setReady] = useState(false);
  const [near, setNear] = useState(eager);
  const ref = useRef<HTMLSpanElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (stage === 'thumb' && imgRef.current?.complete && imgRef.current.naturalWidth > 0) setReady(true);
  }, [stage, clip.thumbnailUrl]);

  useEffect(() => {
    if (near) return undefined;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return undefined;
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setNear(true);
        io.disconnect();
      }
    }, { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  // Near view and still nothing: give up on this picture and try the next.
  useEffect(() => {
    if (!near || ready || stage === 'none') return undefined;
    const t = setTimeout(() => setStage(stage === 'thumb' ? 'frame' : 'none'), stage === 'thumb' ? THUMB_WAIT_MS : FRAME_WAIT_MS);
    return () => clearTimeout(t);
  }, [near, ready, stage]);

  const state = ready ? 'ready' : stage === 'none' ? 'failed' : 'loading';
  return (
    <span ref={ref} className={`ie-browse-thumb is-${state} ie-card-media vt-clip-media`}>
      {stage === 'thumb' && (
        <img ref={imgRef} src={clip.thumbnailUrl} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" onLoad={() => setReady(true)} onError={() => setStage('frame')} />
      )}
      {stage === 'frame' && near && (
        <video
          src={`${clip.videoUrl}#t=0.5`}
          muted
          playsInline
          preload="metadata"
          aria-hidden="true"
          onLoadedData={() => setReady(true)}
          onSeeked={() => setReady(true)}
          onError={() => setStage('none')}
        />
      )}
      {stage === 'none' && <Clapperboard className="vt-clip-none" size={26} strokeWidth={1.6} aria-hidden="true" />}
    </span>
  );
}
