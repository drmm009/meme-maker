import { useEffect, useLayoutEffect, useRef } from 'react';

// A control laid over the canvas (a start card's buttons, a panel's card): its taps are its own, not
// the canvas's. Without this, the touch listener below would cancel the tap's click (preventDefault)
// and take it as a tap on the canvas. An `editable` field laid on the canvas, if any, keeps the
// canvas's handling.
export const isOverlayControl = (target, editable) =>
  typeof Element !== 'undefined' && target instanceof Element
  && !(editable && (target === editable || editable.contains(target)))
  && Boolean(target.closest('button, a[href], input, select, label'));

// Something is being dragged, drawn, pinched or panned, so moves are followed.
const isFollowing = (isDragging, isDrawingActive, isViewGesture) =>
  isDragging.current || isDrawingActive.current || Boolean(isViewGesture?.current);

// Listeners React can't attach for us: non-passive touch and wheel listeners on the wrapper (so a
// drag, stroke or zoom can block page scroll and browser zoom) and window listeners so a drag keeps
// going outside the canvas. They are attached once and call the latest handlers through refs.
export function usePointerListeners({
  wrapperRef, editableRef, isDragging, isDrawingActive, isViewGesture,
  handlePointerDown, handlePointerMove, handlePointerEnd, handleWheel
}) {
  const handlePointerDownRef = useRef(null);
  const handlePointerMoveRef = useRef(null);
  const handlePointerEndRef = useRef(null);
  const handleWheelRef = useRef(null);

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

    const onTouchStart = (e) => {
      if (isOverlayControl(e.target, editableRef?.current)) return;
      if (e.cancelable && e.target !== editableRef?.current) {
        e.preventDefault();
      }
      if (handlePointerDownRef.current) handlePointerDownRef.current(e);
    };

    const onTouchMove = (e) => {
      if (isOverlayControl(e.target, editableRef?.current) && !isFollowing(isDragging, isDrawingActive, isViewGesture)) return;
      if (e.cancelable) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (isFollowing(isDragging, isDrawingActive, isViewGesture) && handlePointerMoveRef.current) {
        handlePointerMoveRef.current(e);
      }
    };

    const onWheel = (e) => {
      if (handleWheelRef.current) handleWheelRef.current(e);
    };

    const onTouchEnd = (e) => {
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
    const onGlobalPointerMove = (e) => {
      if (isFollowing(isDragging, isDrawingActive, isViewGesture) && handlePointerMoveRef.current) {
        if (!wrapperRef.current || !wrapperRef.current.contains(e.target)) {
          handlePointerMoveRef.current(e);
        }
      }
    };
    const onGlobalPointerEnd = (e) => {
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
