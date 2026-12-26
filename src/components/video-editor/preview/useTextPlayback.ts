import { useEffect, useRef, type RefObject } from 'react';
import type Konva from 'konva';
import { useEditorStore } from '../../../store/useVideoEditorStore';
import { REST_FRAME, animationLengthMs, textAnimFrame, type TextFrame } from '../../../utils/textAnimation';
import type { Clip, TextClip } from '../../../model/videoProject';
import { applyTextFrame, textBitmap, textImageAttrs } from '../../../utils/textBitmap';
import { isOnScreen } from './previewMath';

// A text clip's life on the preview, outside React renders: shown only during its time on the
// timeline, and animated (pop, shake, typewriter) while playing. Paused text rests, so a pop-in
// doesn't make text invisible while you edit it. Picking an animation in the tools fires
// 'vt-preview-text-animation', which plays it once from the start.
interface TextPlaybackRefs {
  itemRef: RefObject<TextClip>;
  groupRef: RefObject<Konva.Group | null>;
  nodeRef: RefObject<Konva.Image | null>;
  trRef: RefObject<Konva.Transformer | null>;
  scale: number;
}

const textById = (items: Clip[], id: string) => items.find((i): i is TextClip => i.id === id && i.type === 'text');

export function useTextPlayback(item: TextClip, { itemRef, groupRef, nodeRef, trRef, scale }: TextPlaybackRefs): void {
  const lastFrameRef = useRef(REST_FRAME);
  const previewingRef = useRef(false);

  // Applies an animation frame to the group (scale, fade, shake) and, for the typewriter, shows
  // the picture of the characters typed so far; skips repeat rests.
  const applyFrameRef = useRef<((frame: Readonly<TextFrame>) => void) | null>(null);
  applyFrameRef.current = (frame) => {
    const group = groupRef.current;
    const node = nodeRef.current;
    const last = lastFrameRef.current;
    if (!group || !node || (frame === REST_FRAME && last === REST_FRAME)) return;
    const latest = itemRef.current;
    const whole = textBitmap(latest, scale);
    applyTextFrame(group, whole, node, frame);
    if (frame.chars !== last.chars) node.setAttrs(textImageAttrs(latest, textBitmap(latest, scale, frame.chars)));
    lastFrameRef.current = frame;
    group.getLayer()?.batchDraw();
  };

  useEffect(() => {
    const show = (state: ReturnType<typeof useEditorStore.getState>) => {
      const latest = textById(state.items, itemRef.current.id) || itemRef.current;
      const visible = isOnScreen(latest, state.playhead);
      const node = nodeRef.current;
      if (node && node.visible() !== visible) {
        node.visible(visible);
        if (trRef.current) trRef.current.visible(visible);
        node.getLayer()?.batchDraw();
      }
      if (previewingRef.current) return;
      applyFrameRef.current?.(state.isPlaying && latest.animation
        ? textAnimFrame(latest, state.playhead - latest.startMs)
        : REST_FRAME);
    };
    // Now too: it may have been added at another moment than the one showing.
    show(useEditorStore.getState());
    return useEditorStore.subscribe(show);
  }, [item.startMs, item.endMs, itemRef, nodeRef, trRef]);

  // A one-off run of the animation from the start, when it is picked from the tools.
  useEffect(() => {
    let frameId = 0;
    const onPreview = (e: Event) => {
      if ((e as CustomEvent<{ id?: string } | null>).detail?.id !== itemRef.current.id) return;
      const latest = textById(useEditorStore.getState().items, itemRef.current.id);
      if (!latest?.animation) return;
      cancelAnimationFrame(frameId);
      previewingRef.current = true;
      const runMs = Math.min(1400, animationLengthMs(latest)) + 300;
      const t0 = performance.now();
      const tick = (now: number) => {
        const t = now - t0;
        if (t > runMs) {
          previewingRef.current = false;
          applyFrameRef.current?.(REST_FRAME);
          return;
        }
        applyFrameRef.current?.(textAnimFrame(latest, t));
        frameId = requestAnimationFrame(tick);
      };
      frameId = requestAnimationFrame(tick);
    };
    window.addEventListener('vt-preview-text-animation', onPreview);
    return () => {
      window.removeEventListener('vt-preview-text-animation', onPreview);
      cancelAnimationFrame(frameId);
      previewingRef.current = false;
    };
  }, [itemRef]);
}
