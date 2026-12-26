import ReactDOM from 'react-dom/client';
// Stili globali (Tailwind + token console). Deve essere importato per primo.
import './index.css';
import App from './App';
import { PhoneScaleStage } from '@/components/layout/PhoneScaleStage';
import { applyTheme, getStoredTheme } from '@/utils/theme';

// Applica la skin salvata prima del primo render (evita flash di tema).
applyTheme(getStoredTheme());

// F11 = schermo intero reale (requestFullscreen / exitFullscreen). Utile su
// desktop; su Electron la finestra e gia gestita dal main process.
window.addEventListener('keydown', (event) => {
  if (event.key !== 'F11') return;
  const target = event.target as HTMLElement | null;
  if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
  event.preventDefault();
  try {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen();
    }
  } catch {
    // fullscreen non consentito dal contesto
  }
});

// Disiscrizione preventiva da service worker/cache obsoleti (white-screen).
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

ReactDOM.createRoot(document.getElementById('root')!).render(
  <PhoneScaleStage>
    <App />
  </PhoneScaleStage>,
);
