import { useEffect, useRef, type RefObject } from 'react';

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

/** Two quiet gestures per view, starting nine seconds after the last input. */
export function useIdleBeckon(root: RefObject<HTMLElement | null>, view: string, active: boolean) {
  useEffect(() => {
    const host = root.current;
    if (!active || !host) return;
    let timer: ReturnType<typeof setTimeout>;
    let count = 0;
    let cue: Element | null = null;
    const beckon = () => {
      if (document.hidden) return;
      cue?.classList.remove('idle-beckon');
      cue = host.querySelector('.guide') ??
        host.querySelector('[data-target="true"]:is(button,label):not(:disabled):not([aria-disabled="true"])') ??
        host.querySelector('.screen button:not(:disabled), .screen label.tap:not([aria-disabled="true"]), .picnic-screen .tap:not([aria-disabled="true"]):not(:disabled), .dock .tap:not([aria-disabled="true"]):not(:disabled)');
      if (cue) {
        void (cue as HTMLElement).offsetWidth;
        cue.classList.add('idle-beckon');
      }
      if (++count < 2) timer = setTimeout(beckon, 1800);
    };
    const reset = () => {
      clearTimeout(timer);
      cue?.classList.remove('idle-beckon');
      if (count < 2 && !document.hidden) timer = setTimeout(beckon, 9000);
    };
    reset();
    host.addEventListener('pointerdown', reset, true);
    host.addEventListener('keydown', reset, true);
    document.addEventListener('visibilitychange', reset);
    return () => {
      clearTimeout(timer);
      cue?.classList.remove('idle-beckon');
      host.removeEventListener('pointerdown', reset, true);
      host.removeEventListener('keydown', reset, true);
      document.removeEventListener('visibilitychange', reset);
    };
  }, [root, view, active]);
}
