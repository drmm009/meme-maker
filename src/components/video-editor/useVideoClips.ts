import { useEffect, useState } from 'react';
import { fetchVideoClips } from '../../services/memeService';

export interface VideoClip {
  id: string;
  name: string;
  category: string;
  videoUrl: string;
  thumbnailUrl: string;
  durationMs: number;
  width?: number;
  height?: number;
}

// The clips, from the catalog (services/memeService: fetchVideoClips), best first; null while they load.
export function useVideoClips(given?: VideoClip[]): VideoClip[] | null {
  const [clips, setClips] = useState<VideoClip[] | null>(given ?? null);
  useEffect(() => {
    if (given) return undefined;
    let live = true;
    fetchVideoClips().then((list) => { if (live) setClips(list as unknown as VideoClip[]); });
    return () => { live = false; };
  }, [given]);
  return given ?? clips;
}
