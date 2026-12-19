import { useEffect, useRef } from 'react';

/** Finish the current interaction gently if play has been idle through closing grace. */
export function useIdleAssist(active: boolean, step: () => void) {
  const latest = useRef(step);
  latest.current = step;
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => { if (!document.hidden) latest.current(); }, 500);
    return () => clearInterval(timer);
  }, [active]);
}
