import { createRoot } from 'react-dom/client';
import App from './App';
import { installGuard } from './input/guard';
import './style.css';
import './adventure.css';
import './olderSteps.css';

installGuard();
createRoot(document.getElementById('root')!).render(<App />);
