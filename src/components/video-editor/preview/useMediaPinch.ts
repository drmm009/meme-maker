import { useEffect, useRef, type RefObject } from 'react';
import type Konva from 'konva';
import type { ClipPatch } from '../../../store/useVideoEditorStore';
import { pinchChange, type TwoFingers } from '../../canvas/interaction/layerPinch';
import { holdSelection } from './selectionStyle';
import { centreOf, cornerForCentre, fingersOf } from './textGestures';

// The smallest a pinch makes a clip (its shorter side, in stage units).
const SMALLEST = 24;

interface Pinch { from: TwoFingers; scaleX: number; scaleY: number; width: number; height: number; rotation: number; centre: { x: number; y: number } }

/** Two fingers on the preview make the selected photo, sticker or video bigger or smaller and turn it, about its middle
    (a text's: useTextGestures). Saved once, as they lift. */
export function useMediaPinch({ isSelected, nodeRef, trRef, onChange }: {
  isSelected: boolean;
  nodeRef: RefObject<Konva.Image | null>;
  trRef: RefObject<Konva.Transformer | null>;
  onChange: (next: ClipPatch) => void;
}): void {
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  useEffect(() => {
    const node = nodeRef.current;
    const stage = node?.getStage();
    if (!isSelected || !node || !stage) return undefined;
    const el = stage.container();
    let pinch: Pinch | null = null;
    const down = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !node.visible()) return;
      node.stopDrag();
      const [scaleX, scaleY, rotation] = [node.scaleX(), node.scaleY(), node.rotation()];
      const [width, height] = [node.width() * scaleX, node.height() * scaleY];
      pinch = { from: fingersOf(e.touches), scaleX, scaleY, width, height, rotation, centre: centreOf(node.x(), node.y(), width, height, rotation) };
    };
    const move = (e: TouchEvent) => {
      if (!pinch || e.touches.length < 2) return;
      e.preventDefault();
      const p = pinch;
      const { scale, rotation } = pinchChange(p.from, fingersOf(e.touches), p.rotation);
      const k = Math.max(scale, SMALLEST / Math.min(p.width, p.height));
      holdSelection(trRef.current, () => {
        node.scale({ x: p.scaleX * k, y: p.scaleY * k });
        node.rotation(rotation);
        node.position(cornerForCentre(p.centre, p.width * k, p.height * k, rotation));
      });
      node.getLayer()?.batchDraw();
    };
    const up = (e: TouchEvent) => {
      if (!pinch || e.touches.length > 1) return;
      pinch = null;
      changeRef.current({ x: node.x(), y: node.y(), scaleX: node.scaleX(), scaleY: node.scaleY(), rotation: node.rotation() });
    };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', up);
    return () => {
      el.removeEventListener('touchstart', down);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', up);
      el.removeEventListener('touchcancel', up);
    };
  }, [isSelected, nodeRef, trRef]);
}
