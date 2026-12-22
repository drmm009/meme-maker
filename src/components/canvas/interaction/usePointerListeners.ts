import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

// A mouse or touch event, as the canvas's handlers take it.
export type CanvasPointerEvent = MouseEvent | TouchEvent;
type Handler<E> = (e: E) => void;
type Flag = { readonly current: boolean };

interface Options {
  wrapperRef: RefObject<HTMLElement | null>;
  // A text field laid on the canvas (typing a caption), if any.
  editableRef?: RefObject<HTMLElement | null> | null;
  isDragging: Flag;
  isDrawingActive: Flag;
  // A pinch or pan of the editor's view.
  isViewGesture?: { readonly current: unknown } | null;
  handlePointerDown?: Handler<CanvasPointerEvent> | null;
  handlePointerMove?: Handler<CanvasPointerEvent> | null;
  handlePointerEnd?: Handler<CanvasPointerEvent> | null;
  handleWheel?: Handler<WheelEvent> | null;
}

// A control laid over the canvas (a start card's buttons, a panel's card): its taps are its own, not
// the canvas's. Without this, the touch listener below would cancel the tap's click (preventDefault)
// and take it as a tap on the canvas. An `editable` field laid on the canvas, if any, keeps the
// canvas's handling.
export const isOverlayControl = (target: EventTarget | null, editable: Node | null | undefined): boolean =>
  typeof Element !== 'undefined' && target instanceof Element
  && !(editable && (target === editable || editable.contains(target)))
  && Boolean(target.closest('button, a[href], input, select, label'));

// Something is being dragged, drawn, pinched or panned, so moves are followed.
const isFollowing = (isDragging: Flag, isDrawingActive: Flag, isViewGesture: { readonly current: unknown } | null | undefined): boolean =>
  isDragging.current || isDrawingActive.current || Boolean(isViewGesture?.current);

// Listeners React can't attach for us: non-passive touch and wheel listeners on the wrapper (so a
// drag, stroke or zoom can block page scroll and browser zoom) and window listeners so a drag keeps
// going outside the canvas. They are attached once and call the latest handlers through refs.
export function usePointerListeners({
  wrapperRef, editableRef, isDragging, isDrawingActive, isViewGesture,
  handlePointerDown, handlePointerMove, handlePointerEnd, handleWheel
}: Options): void {
  const handlePointerDownRef = useRef<Handler<CanvasPointerEvent> | null | undefined>(null);
  const handlePointerMoveRef = useRef<Handler<CanvasPointerEvent> | null | undefined>(null);
  const handlePointerEndRef = useRef<Handler<CanvasPointerEvent> | null | undefined>(null);
  const handleWheelRef = useRef<Handler<WheelEvent> | null | undefined>(null);

  useLayoutEffect(() => {
    handlePointerDownRef.current = handlePointerDown;
    handlePointerMoveRef.current = handlePointerMove;
    handlePointerEndRef.current = handlePointerEnd;
    handleWheelRef.current = handleWheel;
  });

  // Native non-passive touch listeners: handle drag & drawing AND block page scroll
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const onTouchStart = (e: TouchEvent) => {
      if (isOverlayControl(e.target, editableRef?.current)) return;
      if (e.cancelable && e.target !== editableRef?.current) {
        e.preventDefault();
      }
      if (handlePointerDownRef.current) handlePointerDownRef.current(e);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (isOverlayControl(e.target, editableRef?.current) && !isFollowing(isDragging, isDrawingActive, isViewGesture)) return;
      if (e.cancelable) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (isFollowing(isDragging, isDrawingActive, isViewGesture) && handlePointerMoveRef.current) {
        handlePointerMoveRef.current(e);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (handleWheelRef.current) handleWheelRef.current(e);
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (isOverlayControl(e.target, editableRef?.current) && !isFollowing(isDragging, isDrawingActive, isViewGesture)) return;
      if (handlePointerEndRef.current) handlePointerEndRef.current(e);
    };

    wrapper.addEventListener('touchstart', onTouchStart, { passive: false });
    wrapper.addEventListener('touchmove', onTouchMove, { passive: false });
    wrapper.addEventListener('touchend', onTouchEnd, { passive: false });
    wrapper.addEventListener('touchcancel', onTouchEnd, { passive: false });
    wrapper.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      wrapper.removeEventListener('touchstart', onTouchStart);
      wrapper.removeEventListener('touchmove', onTouchMove);
      wrapper.removeEventListener('touchend', onTouchEnd);
      wrapper.removeEventListener('touchcancel', onTouchEnd);
      wrapper.removeEventListener('wheel', onWheel);
    };
  }, [wrapperRef, editableRef, isDragging, isDrawingActive, isViewGesture]);

  // Global window listeners for mouse & touch drag so continuous dragging outside canvas never freezes
  useEffect(() => {
    const onGlobalPointerMove = (e: CanvasPointerEvent) => {
      if (isFollowing(isDragging, isDrawingActive, isViewGesture) && handlePointerMoveRef.current) {
        if (!wrapperRef.current || !wrapperRef.current.contains(e.target as Node | null)) {
          handlePointerMoveRef.current(e);
        }
      }
    };
    const onGlobalPointerEnd = (e: CanvasPointerEvent) => {
      if (isFollowing(isDragging, isDrawingActive, isViewGesture)) {
        if (handlePointerEndRef.current) handlePointerEndRef.current(e);
      }
    };

    window.addEventListener('mousemove', onGlobalPointerMove);
    window.addEventListener('mouseup', onGlobalPointerEnd);
    window.addEventListener('touchmove', onGlobalPointerMove, { passive: false });
    window.addEventListener('touchend', onGlobalPointerEnd);
    window.addEventListener('touchcancel', onGlobalPointerEnd);

    return () => {
      window.removeEventListener('mousemove', onGlobalPointerMove);
      window.removeEventListener('mouseup', onGlobalPointerEnd);
      window.removeEventListener('touchmove', onGlobalPointerMove);
      window.removeEventListener('touchend', onGlobalPointerEnd);
      window.removeEventListener('touchcancel', onGlobalPointerEnd);
    };
  }, [wrapperRef, isDragging, isDrawingActive, isViewGesture]);
}
