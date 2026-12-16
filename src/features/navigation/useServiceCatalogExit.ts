import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Let the outgoing scene remove its native blur before starting the pop. */
export function useServiceCatalogExit(focused: boolean, dismiss: () => void) {
  const [leaving, setLeaving] = useState(false);
  const requested = useRef(false);
  const dismissRef = useRef(dismiss);
  dismissRef.current = dismiss;

  useEffect(() => {
    if (!focused) return;
    requested.current = false;
    setLeaving(false);
  }, [focused]);

  useLayoutEffect(() => {
    if (!leaving || !focused) return;
    const frame = requestAnimationFrame(() => dismissRef.current());
    return () => cancelAnimationFrame(frame);
  }, [focused, leaving]);

  const leave = useCallback(() => {
    if (!focused || requested.current) return;
    requested.current = true;
    setLeaving(true);
  }, [focused]);

  return { leaving, leave };
}
