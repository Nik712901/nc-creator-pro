/**
 * Radice dell'applicazione: compone i provider (motore console, piano,
 * karaoke) e monta il guscio UI che adatta il layout a desktop/tablet/phone.
 * Con hash #karaoke-tv mostra la pagina TV karaoke standalone; con hash
 * #video-tv mostra il TV out del banco VIDEO.
 *
 * VITE_APP_TARGET comanda la differenziazione reale tablet vs phone:
 *   - 'phone'      → UI smartphone a schede grandi (DECK A/B/C/D, MIXER,
 *                    LIBRERIA, PIANO, KARAOKE) con controlli ingranditi al
 *                    touch e adattamento al viewport verticale/orizzontale.
 *   - 'tablet'     → Plancia completa Multi-Deck con adattamento proporzionale
 *                    perfetto per tablet.
 *   - 'auto' / non impostato → rilevamento per media query (< 768px = phone).
 */
import { useEffect, useState } from 'react';
import { ConsoleProvider } from '@/context/ConsoleContext';
import { PianoProvider } from '@/context/PianoContext';
import { KaraokeProvider } from '@/context/KaraokeContext';
import { StudioShell } from '@/components/layout/StudioShell';
import { PlatterModeProvider } from '@/context/PlatterModeContext';
import KaraokeTVPage from '@/components/views/KaraokeTVPage';
import VideoTVPage from '@/components/views/VideoTVPage';

type TVRoute = 'karaoke-tv' | 'video-tv' | null;

function getTVRoute(): TVRoute {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (hash === 'karaoke-tv') return 'karaoke-tv';
  if (hash === 'video-tv') return 'video-tv';
  return null;
}

/** Risolve il target dell'app: phone | tablet | desktop. */
function resolveAppTarget(): 'phone' | 'tablet' | 'desktop' {
  const envTarget = (import.meta.env.VITE_APP_TARGET as string | undefined)?.trim().toLowerCase();
  if (envTarget === 'phone') return 'phone';
  if (envTarget === 'tablet') return 'tablet';
  if (envTarget === 'desktop') return 'desktop';
  // Rilevamento automatico per smartphone: lato corto < 600px (verticale o orizzontale).
  if (typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 600) {
    return 'phone';
  }
  return 'desktop';
}

export default function App() {
  const [route, setRoute] = useState<TVRoute>(getTVRoute);
  const appTarget = resolveAppTarget();

  useEffect(() => {
    const onHash = () => setRoute(getTVRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  if (route === 'karaoke-tv') {
    return <KaraokeTVPage />;
  }
  if (route === 'video-tv') {
    return <VideoTVPage />;
  }

  return (
    <ConsoleProvider>
      <PianoProvider>
        <KaraokeProvider>
          <PlatterModeProvider>
            <div data-app-target={appTarget} className="contents">
              <StudioShell appTarget={appTarget} />
            </div>
          </PlatterModeProvider>
        </KaraokeProvider>
      </PianoProvider>
    </ConsoleProvider>
  );
}
