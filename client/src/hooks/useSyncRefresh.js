import { useEffect, useRef } from 'react';
import { ACCOUNT_CHANGED } from '../utils/syncState';

/**
 * Loads a page's data again when it was changed on another device. `refresh`
 * must not show a loading screen or touch a form that is being filled in.
 * `scope` is what the page shows (its date): when that changes while loading,
 * the answer is out of date and the page is loaded once more.
 */
export const useSyncRefresh = (refresh, scope = null) => {
  const latest = useRef({ refresh, scope });
  useEffect(() => {
    latest.current = { refresh, scope };
  });

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      const { refresh: load, scope: started } = latest.current;
      await load();
      if (mounted && latest.current.scope !== started) run();
    };
    window.addEventListener(ACCOUNT_CHANGED, run);
    return () => {
      mounted = false;
      window.removeEventListener(ACCOUNT_CHANGED, run);
    };
  }, []);
};
