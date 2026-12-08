// Over the canvas when the template's picture didn't load, in place of a blank meme: says why, with
// Try again. It tries again by itself when the phone is back online.
import { useEffect, useRef } from 'react';
import { ImageOff } from 'lucide-react';
import './pictureFailed.css';

export default function PictureFailed({ onRetry }: { onRetry: () => void }) {
  const retry = useRef(onRetry);
  retry.current = onRetry;
  useEffect(() => {
    const again = () => retry.current();
    window.addEventListener('online', again);
    return () => window.removeEventListener('online', again);
  }, []);
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  return (
    <div className="pic-failed" role="alert">
      <ImageOff size={28} aria-hidden="true" />
      <strong>This picture didn't load</strong>
      <span>{offline ? "You're offline. Connect to the internet to use it." : 'Check your internet, or pick another template.'}</span>
      <button type="button" onClick={onRetry} onMouseDown={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()}>Try again</button>
    </div>
  );
}
