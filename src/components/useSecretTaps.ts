// A secret in a few quick taps: call the returned handler on every tap; after `count` taps, each within
// `windowMs` of the one before, `onUnlock` runs. `tap` counts up (0 between attempts), so the tapped
// thing can react a little more each time.
import { useCallback, useRef, useState } from 'react';

export default function useSecretTaps(onUnlock: () => void, count = 5, windowMs = 1200) {
  const [tap, setTap] = useState(0);
  const last = useRef(0);
  const taps = useRef(0);

  const onTap = useCallback(() => {
    const now = Date.now();
    taps.current = now - last.current <= windowMs ? taps.current + 1 : 1;
    last.current = now;
    if (taps.current >= count) {
      taps.current = 0;
      setTap(0);
      onUnlock();
    } else setTap(taps.current);
  }, [count, windowMs, onUnlock]);

  return { onTap, tap };
}
