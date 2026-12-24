import { useEffect, useRef } from 'react';
import { pushBackHandler } from '../utils/nativeBack';

// While `active`, the Android back button calls `onBack` (for example to close
// a drawer or modal) instead of navigating.
export const useBackHandler = (active, onBack) => {
  const onBackRef = useRef(onBack);
  useEffect(() => {
    onBackRef.current = onBack;
  });
  useEffect(() => {
    if (!active) return undefined;
    return pushBackHandler(() => onBackRef.current?.());
  }, [active]);
};
