import { useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';

// Elements of the page that morph into their counterpart on the next page.
// They are named only for the length of a transition, so each name is used
// by one element at a time.
const MORPH_PARTS = [
  ['h1', 'page-title'],
  ['[data-tile]', 'hero-tile'],
];

const nameParts = (on) => {
  const page = document.querySelector('.page-enter');
  if (!page) return;
  MORPH_PARTS.forEach(([selector, name]) => {
    const el = page.querySelector(selector);
    if (el) el.style.viewTransitionName = on ? name : '';
  });
};

// Resolve once the new page has rendered (or after a short limit, so a slow
// page never holds the screen frozen).
const waitForPage = (pathname, limit = 700) =>
  new Promise((resolve) => {
    const start = performance.now();
    const check = () => {
      const page = document.querySelector('.page-enter');
      const ready = page?.dataset.path === pathname && !document.querySelector('main [aria-busy="true"]');
      if (ready || performance.now() - start > limit) resolve();
      else setTimeout(check, 16);
    };
    check();
  });

/**
 * Turns clicks on in-app links into a morph: the browser snapshots the old
 * screen, the route changes, and named parts (the active tab pill, the page
 * title, the first tile) glide into their new place and shape while the rest
 * cross-fades. Without View Transitions support, or with reduced motion, links
 * behave as before and the page uses its plain fade-in.
 */
export const useMorphNavigation = () => {
  const navigate = useNavigate();
  // navigate changes with every page. Read it through a ref, so the listener
  // is added once and still knows about a morph that began on the last page.
  const navigateRef = useRef(navigate);
  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  useEffect(() => {
    if (typeof document.startViewTransition !== 'function') return undefined;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const root = document.documentElement;
    let running = null;
    let missedTap = null;

    // Click what was under a missed tap. The browser needs a frame or more
    // after a morph before it can find it.
    const passOnTap = (framesLeft = 20) => {
      requestAnimationFrame(() => {
        if (!missedTap) return;
        const found = document.elementFromPoint(missedTap.x, missedTap.y);
        if ((!found || found === root) && framesLeft > 0) {
          passOnTap(framesLeft - 1);
          return;
        }
        missedTap = null;
        found?.closest('a[href], button')?.click();
      });
    };

    // Capture phase: runs before React Router's own link handler, which then
    // sees the event as handled and does not navigate a second time.
    const onClick = (event) => {
      // During a morph the browser sends every tap to <html>, not to what is
      // under the finger. End the morph and pass the tap on, so quick taps count.
      if ((running || missedTap) && event.target === root) {
        missedTap = { x: event.clientX, y: event.clientY };
        running?.skipTransition();
        return;
      }
      missedTap = null; // a newer tap that did land wins

      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (reduceMotion.matches || root.classList.contains('morphing')) return;

      const link = event.target.closest?.('a[href]');
      if (!link || link.hasAttribute('download')) return;
      if (link.target && link.target !== '_self') return;

      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname) return;

      event.preventDefault();
      nameParts(true);
      root.classList.add('morphing');

      const transition = document.startViewTransition(async () => {
        flushSync(() => navigateRef.current(url.pathname + url.search + url.hash));
        await waitForPage(url.pathname);
        nameParts(true);
      });

      running = transition;
      transition.finished.finally(() => {
        running = null;
        root.classList.remove('morphing');
        nameParts(false);
        if (missedTap) passOnTap();
      });
    };

    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
};

export default useMorphNavigation;
