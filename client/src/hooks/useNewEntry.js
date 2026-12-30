import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Opens a page's form when its address asks for it: ?new=1 from the Add sheet,
 * ?new=timer from a stopped timer. `open` gets that value. `ready` is false
 * while the page still loads what the form starts with.
 */
export const useNewEntry = (open, ready = true) => {
  const [params, setParams] = useSearchParams();
  const wanted = params.get('new');
  const latest = useRef(open);
  useEffect(() => {
    latest.current = open;
  });

  useEffect(() => {
    if (!wanted || !ready) return;
    latest.current(wanted);
    setParams({}, { replace: true });
  }, [wanted, ready, setParams]);
};
