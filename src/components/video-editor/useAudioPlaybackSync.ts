import { useEffect, useRef } from 'react';
import { useEditorStore } from '../../store/useVideoEditorStore';
import { clipGain } from '../../utils/audioFades';
import { duckGain, voiceSpans } from '../../utils/ducking';
import { soundsCutAt, videoEndMs } from '../../utils/videoLength';
import type { AudioClip, Clip } from '../../model/videoProject';

// A sound's element, the play() still starting (seeking or pausing meanwhile would abort it), and
// a short hold after the browser refused to play.
interface AudioEntry {
  audio: HTMLAudioElement;
  playPromise: Promise<void> | null;
  itemRef: AudioClip;
  hasEnded: boolean;
  playBlockedTimeout: ReturnType<typeof setTimeout> | null;
}

// The sounds, each ending with the video at the latest, so that its fade out is heard.
const soundsIn = (items: Clip[]) => soundsCutAt(items.filter((i): i is AudioClip => i.type === 'audio' && Boolean(i.url)), videoEndMs(items));

/**
 * Custom hook to synchronize audio tracks on the timeline with the video editor playhead.
 * Keeps audio elements pooled and smoothly synced during playback, seeking, and scrubbing
 * without constantly resetting currentTime or spamming play() calls.
 */
export const useAudioPlaybackSync = (items: Clip[]): void => {
  const audioPoolRef = useRef(new Map<string, AudioEntry>());
  const itemsRef = useRef(items);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Manage pool of HTMLAudioElements for audio items
  useEffect(() => {
    const audioItems = soundsIn(items);
    const activeIds = new Set(audioItems.map(i => i.id));
    const pool = audioPoolRef.current;

    // Remove deleted items
    for (const [id, entry] of pool.entries()) {
      if (!activeIds.has(id)) {
        try {
          if (entry.playPromise) {
            entry.playPromise.then(() => {
              try {
                entry.audio.pause();
                entry.audio.src = '';
              } catch {}
            }).catch(() => {});
          } else {
            entry.audio.pause();
            entry.audio.src = '';
          }
        } catch {}
        pool.delete(id);
      }
    }

    // Create or update audio elements
    audioItems.forEach(item => {
      let entry = pool.get(item.id);
      if (!entry) {
        const audio = new Audio();
        audio.preload = 'auto';
        audio.crossOrigin = 'anonymous';
        audio.src = item.url;
        entry = { audio, playPromise: null, itemRef: item, hasEnded: false, playBlockedTimeout: null };
        pool.set(item.id, entry);
      } else if (entry.audio.src !== item.url && !entry.audio.src.endsWith(item.url)) {
        entry.audio.src = item.url;
        entry.hasEnded = false;
      }
      entry.itemRef = item;

      // Update volume and mute settings
      const targetMuted = item.muted || false;
      if (entry.audio.muted !== targetMuted) {
        entry.audio.muted = targetMuted;
      }
      const targetVol = item.volume !== undefined ? item.volume : 1;
      if (entry.audio.volume !== targetVol) {
        entry.audio.volume = targetVol;
      }
      const targetRate = item.playbackRate || 1;
      if (entry.audio.playbackRate !== targetRate) {
        entry.audio.playbackRate = targetRate;
      }
    });

    return () => {
      for (const entry of pool.values()) {
        try {
          if (entry.playPromise) {
            entry.playPromise.then(() => {
              try { entry.audio.pause(); } catch {}
            }).catch(() => {});
          } else {
            entry.audio.pause();
          }
        } catch {}
      }
    };
  }, [items]);

  // Sync playback using Zustand subscribe to avoid 60FPS re-renders in the parent component
  useEffect(() => {
    const unsub = useEditorStore.subscribe((state) => {
      const isPlaying = state.isPlaying;
      const playhead = state.playhead;
      const currentItems = itemsRef.current;
      const audioItems = soundsIn(currentItems);
      const pool = audioPoolRef.current;

      audioItems.forEach(item => {
        const entry = pool.get(item.id);
        if (!entry || !entry.audio) return;
        const audio = entry.audio;

        const isInside = playhead >= item.startMs && playhead < item.endMs;
        const gain = clipGain(item, playhead) * (item.duck ? duckGain(voiceSpans(currentItems), playhead) : 1);
        if (Math.abs(audio.volume - gain) > 0.01) audio.volume = gain;
        const targetRate = item.playbackRate || 1;
        const trimStartSec = (item.trimStartMs || 0) / 1000;
        const mediaTimeSec = trimStartSec + (((playhead - item.startMs) / 1000) * targetRate);

        const audioDuration = audio.duration;
        const hasDuration = Number.isFinite(audioDuration) && audioDuration > 0;
        const isPastAudioEnd = hasDuration && mediaTimeSec >= (audioDuration - 0.05);

        if (isPlaying && isInside && !isPastAudioEnd) {
          entry.hasEnded = false;

          if (audio.paused) {
            if (!entry.playPromise && !entry.playBlockedTimeout) {
              if (Math.abs(audio.currentTime - mediaTimeSec) > 0.08) {
                try {
                  audio.currentTime = Math.max(0, mediaTimeSec);
                } catch {}
              }
              const p = audio.play();
              if (p && typeof p.then === 'function') {
                entry.playPromise = p;
                p.then(() => {
                  entry.playPromise = null;
                }).catch((err: unknown) => {
                  entry.playPromise = null;
                  if (err instanceof Error && err.name === 'NotAllowedError') {
                    entry.playBlockedTimeout = setTimeout(() => {
                      entry.playBlockedTimeout = null;
                    }, 1000);
                  }
                });
              }
            }
          } else {
            if (Math.abs(audio.currentTime - mediaTimeSec) > 1.0) {
              try {
                audio.currentTime = Math.max(0, mediaTimeSec);
              } catch {}
            }
          }
        } else {
          if (!audio.paused) {
            if (entry.playPromise) {
              entry.playPromise.then(() => {
                try { audio.pause(); } catch {}
              }).catch(() => {});
              entry.playPromise = null;
            } else {
              try {
                audio.pause();
              } catch {}
            }
          }

          if (!isPlaying && isInside && !isPastAudioEnd) {
            if (Math.abs(audio.currentTime - mediaTimeSec) > 0.08) {
              try {
                audio.currentTime = Math.max(0, mediaTimeSec);
              } catch {}
            }
          } else if (!isInside && playhead < item.startMs) {
            entry.hasEnded = false;
            if (Math.abs(audio.currentTime - trimStartSec) > 0.08) {
              try {
                audio.currentTime = trimStartSec;
              } catch {}
            }
          }
        }
      });
    });
    
    return unsub;
  }, []);
};
