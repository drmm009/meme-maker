// A template's picture on the pages (Home, Explore). For a video template whose thumbnail file
// can't be had (the meme site no longer serves them), it shows a frame from half a second into the
// video itself, loaded only once the card is near the screen. A picture still loading carries
// data-loading, so its card can show a placeholder shimmer (pages/templateShelf.css). The video editor's Clips sheet does
// the same for its own cards (video-editor/ClipsSheet.tsx).
import { useEffect, useRef, useState } from 'react';

interface TemplateThumbProps {
  src?: string;
  // Tried once if `src` fails (an image template's second address).
  fallbackSrc?: string;
  // A video template's file: its frame stands in when no picture loads.
  videoUrl?: string;
  alt?: string;
  className?: string;
  // Where a crop centres on the picture (CSS object-position), when the middle would miss the subject.
  focus?: string;
}

export default function TemplateThumb({ src, fallbackSrc, videoUrl, alt = '', className, focus }: TemplateThumbProps) {
  const [stage, setStage] = useState<'src' | 'fallback' | 'video'>(src ? 'src' : fallbackSrc ? 'fallback' : 'video');
  const [near, setNear] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const shown = stage === 'fallback' ? fallbackSrc : src;

  // Reset stage when the template picture changes, and catch cached images before onLoad fires.
  useEffect(() => {
    setStage(src ? 'src' : fallbackSrc ? 'fallback' : 'video');
  }, [src, fallbackSrc]);

  useEffect(() => {
    setLoaded(Boolean(imgRef.current?.complete && imgRef.current.naturalWidth > 0));
  }, [shown]);
  const showVideo = stage === 'video' && Boolean(videoUrl);

  useEffect(() => {
    if (!showVideo || near) return undefined;
    const el = videoRef.current;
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
  }, [showVideo, near]);

  if (showVideo) {
    return (
      <video
        ref={videoRef}
        className={className}
        src={near ? `${videoUrl}#t=0.5` : undefined}
        muted
        playsInline
        preload="metadata"
        aria-label={alt}
        onLoadedData={() => setLoaded(true)}
      />
    );
  }
  return (
    <img
      ref={imgRef}
      src={shown}
      alt={alt}
      data-loading={loaded ? undefined : ''}
      onLoad={() => setLoaded(true)}
      loading="lazy"
      decoding="async"
      className={className}
      style={focus ? { objectPosition: focus } : undefined}
      onError={() => setStage((s) => (s === 'src' && fallbackSrc ? 'fallback' : 'video'))}
    />
  );
}
