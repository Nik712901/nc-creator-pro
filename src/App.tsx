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
 *   - 'auto' / non impostato → rilevamento dinamico: lato corto < 600px = phone
 *                    (aggiornato a resize / rotazione schermo, vale anche per
 *                    la versione web su Vercel da telefono).
 */
import { useEffect, useState } from 'react';
import { ConsoleProvider } from '@/context/ConsoleContext';
import { PianoProvider } from '@/context/PianoContext';
import { KaraokeProvider } from '@/context/KaraokeContext';
import { StudioShell } from '@/components/layout/StudioShell';
import { PlatterModeProvider } from '@/context/PlatterModeContext';
import { DjStoreProvider } from '@/store/DjStore';
import { useIsPhone } from '@/hooks/useMediaQuery';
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
function resolveAppTarget(isPhone: boolean): 'phone' | 'tablet' | 'desktop' {
  const envTarget = (import.meta.env.VITE_APP_TARGET as string | undefined)?.trim().toLowerCase();
  if (envTarget === 'phone') return 'phone';
  if (envTarget === 'tablet') return 'tablet';
  if (envTarget === 'desktop') return 'desktop';
  // Rilevamento automatico per smartphone: lato corto < 600px (dinamico).
  return isPhone ? 'phone' : 'desktop';
}

export default function App() {
  const [route, setRoute] = useState<TVRoute>(getTVRoute);
  const isPhone = useIsPhone();
  const appTarget = resolveAppTarget(isPhone);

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
            <DjStoreProvider>
              <div data-app-target={appTarget} className="contents">
                <StudioShell appTarget={appTarget} />
              </div>
            </DjStoreProvider>
          </PlatterModeProvider>
        </KaraokeProvider>
      </PianoProvider>
    </ConsoleProvider>
  );
}
