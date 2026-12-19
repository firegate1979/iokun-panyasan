import { createRoot } from 'react-dom/client';
import App from './App';
import { installGuard } from './input/guard';
import './style.css';

installGuard();
createRoot(document.getElementById('root')!).render(<App />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).catch(() => {});
}
