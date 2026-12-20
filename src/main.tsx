import { createRoot } from 'react-dom/client';
import App from './App';
import { installGuard } from './input/guard';
import './style.css';
import './adventure.css';
import { queueVoicePacks } from './audio/packs';

installGuard();
createRoot(document.getElementById('root')!).render(<App />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  requestAnimationFrame(() => setTimeout(() => {
    void import('virtual:pwa-register').then(({ registerSW }) => {
      registerSW({ immediate: true, onRegisteredSW: () => {
        if (window.requestIdleCallback) window.requestIdleCallback(queueVoicePacks, { timeout: 12_000 });
        else setTimeout(queueVoicePacks, 5000);
      } });
    }).catch(() => {});
  }, 0));
}
