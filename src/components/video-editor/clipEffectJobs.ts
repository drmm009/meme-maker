// A video clip's one-click effects (Freeze, Reverse, Boomerang), each a job under the editor's busy label.
import { useEditorStore, clipEffectBase, sourceTimeMs } from '../../store/useVideoEditorStore';
import { EFFECT_MAX_SECONDS, captureFrame, renderClipEffect } from '../../utils/clipEffects';
import type { VideoClip } from '../../model/videoProject';
import { runJob } from './clipJobs';
import { sayNote } from './videoNote';
import { flashCanvas } from './preview/flashBus';

// Freeze the frame under the playhead (the still is cut from what's showing, effects included).
export const freezeAtPlayhead = (item: VideoClip, playhead: number) => runJob('Freezing frame…', async () => {
  const url = await captureFrame(item.url, sourceTimeMs(item, Math.min(Math.max(playhead, item.startMs), item.endMs)));
  useEditorStore.getState().insertFreeze(item.id, playhead, url);
  flashCanvas({ kind: 'freeze', url });
});

// Reverse/boomerang toggle: tapping the active effect switches it off.
export const toggleClipEffect = (item: VideoClip, effect: 'reverse' | 'boomerang') => {
  if (item.effect === effect) {
    useEditorStore.getState().applyClipEffect(item.id, null);
    return;
  }
  const base = clipEffectBase(item);
  const lengthMs = (base.endMs - item.startMs) * (item.playbackRate || 1);
  runJob(effect === 'reverse' ? 'Reversing clip…' : 'Making a boomerang…', async () => {
    const rendered = await renderClipEffect(base.url, effect, { startMs: base.trimStartMs || 0, lengthMs });
    useEditorStore.getState().applyClipEffect(item.id, effect, rendered);
    if (lengthMs > EFFECT_MAX_SECONDS * 1000 + 1) sayNote(`Only its first ${EFFECT_MAX_SECONDS} seconds: split a longer clip to do the rest.`, 'hint');
  });
};
