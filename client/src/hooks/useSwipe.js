import { useRef } from 'react';

const DISTANCE = 56;

// Touch handlers for a sideways swipe. onSwipe gets 1 for forward and -1 for
// back, following the reading direction. Mostly vertical moves are scrolling.
export const useSwipe = (onSwipe, isRTL) => {
  const start = useRef(null);
  return {
    onTouchStart: (e) => {
      start.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    },
    onTouchCancel: () => {
      start.current = null;
    },
    onTouchEnd: (e) => {
      if (!start.current) return;
      const dx = e.changedTouches[0].clientX - start.current.x;
      const dy = e.changedTouches[0].clientY - start.current.y;
      start.current = null;
      if (Math.abs(dx) < DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      onSwipe((dx < 0) === !isRTL ? 1 : -1);
    },
  };
};
