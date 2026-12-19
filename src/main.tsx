import React from 'react';
import ReactDOM from 'react-dom/client';
// Tailwind base/components/utilities + regole globali (index.css).
// Deve essere importato per primo: senza questo file la build perde tutte le utility.
import './index.css';
// Fogli di stile della console (tokens, layout, controls, deck, center, views,
// overlays, modules, phone, responsive-engine) + temi aggiuntivi.
import './ui/styles/console.css';
import './ui/styles/signature.css';
import './ui/styles/acid-rave.css';
import App from './App';
import { toggleAppFullscreen } from './utils/fullscreen';

// F11 = schermo intero reale (Electron IPC oppure requestFullscreen su Web/Android).
window.addEventListener('keydown', (event) => {
  if (event.key !== 'F11') return;
  const target = event.target as HTMLElement | null;
  if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
  event.preventDefault();
  void toggleAppFullscreen();
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// Hard-disable stale service workers/caches to prevent white-screen on first load.
if ('serviceWorker' in navigator) {
  void navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => {
      void registration.unregister();
    });
  }).catch(() => {});

  if ('caches' in window) {
    void caches.keys().then((keys) => {
      keys.forEach((key) => {
        void caches.delete(key);
      });
    }).catch(() => {});
  }
}
