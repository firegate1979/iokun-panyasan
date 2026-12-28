import { useEffect, useRef } from 'react';
import { queueVoicePacks } from './audio/packs';

/** Keep the playing tab on one build until it reaches the plaza. */
export function usePwaUpdate(safe: boolean, checkpoint: () => void) {
  const latest = useRef({ safe, checkpoint });
  latest.current = { safe, checkpoint };
  const apply = useRef(() => {});
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const workers = navigator.serviceWorker;
    let controller = workers.controller;
    let registration: ServiceWorkerRegistration | undefined;
    let installing: ServiceWorker | null = null;
    let reload = false, live = true;
    const resume = () => {
      if (!live || !latest.current.safe || document.hidden) return;
      if (reload) {
        latest.current.checkpoint();
        window.location.reload();
      } else registration?.waiting?.postMessage({ type: 'SKIP_WAITING' });
    };
    apply.current = resume;
    const controlled = () => {
      if (controller && workers.controller && controller !== workers.controller) reload = true;
      controller = workers.controller;
      resume();
    };
    const watch = () => {
      installing?.removeEventListener('statechange', resume);
      installing = registration?.installing ?? null;
      installing?.addEventListener('statechange', resume);
      resume();
    };
    const check = () => {
      if (document.hidden) return;
      resume();
      void registration?.update().catch(() => {});
    };
    workers.addEventListener('controllerchange', controlled);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    const timer = window.setInterval(check, 60_000);
    void workers.register(new URL('sw.js', document.baseURI), { updateViaCache: 'none' }).then(reg => {
      if (!live) return;
      registration = reg;
      reg.addEventListener('updatefound', watch);
      watch();
      if (window.requestIdleCallback) window.requestIdleCallback(queueVoicePacks, { timeout: 12_000 });
      else setTimeout(queueVoicePacks, 5000);
    }).catch(() => {});
    return () => {
      live = false;
      clearInterval(timer);
      installing?.removeEventListener('statechange', resume);
      registration?.removeEventListener('updatefound', watch);
      workers.removeEventListener('controllerchange', controlled);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
    };
  }, []);
  useEffect(() => { apply.current(); }, [safe]);
}
