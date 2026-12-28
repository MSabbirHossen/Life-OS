import { useEffect } from 'react';
import { runTopBackHandler } from '../utils/nativeBack';

// While `active`, going back in the browser (on iPad: a swipe from the left
// edge, easy to do with the side of the hand) closes the newest overlay, which
// asks about unsaved work, instead of leaving the page.
export const useBackSwipeGuard = (active) => {
  useEffect(() => {
    if (!active) return undefined;
    let timer;
    // Pushed a moment later, so an effect that runs twice doesn't push twice.
    const guard = (delay) => {
      timer = setTimeout(() => {
        if (!window.history.state?.backGuard) window.history.pushState({ ...window.history.state, backGuard: true }, '');
      }, delay);
    };
    const onPop = () => {
      if (window.history.state?.backGuard) return;
      runTopBackHandler();
      guard(50);
    };
    guard(0);
    window.addEventListener('popstate', onPop);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('popstate', onPop);
      if (window.history.state?.backGuard) window.history.back();
    };
  }, [active]);
};
