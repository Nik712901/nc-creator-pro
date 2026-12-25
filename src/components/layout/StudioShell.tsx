/**
 * Guscio radice: sceglie tra layout desktop/tablet (plancia completa multi-deck)
 * e mobile (schede a schermo intero), condivide la modale Impostazioni e le viste
 * a schermo intero. In 4-DECK PRO mostra i 4 deck indipendenti attorno al mixer
 * centrale a 4 canali verticali.
 *
 * appTarget comanda la differenziazione reale:
 *   - 'phone'   → navigazione a schede grandi (DECK A/B/C/D, MIXER, LIBRERIA,
 *                 PIANO, KARAOKE) con controlli ingranditi al touch.
 *   - 'tablet' / 'desktop' → plancia completa multi-deck con adattamento
 *                 proporzionale perfetto per tablet.
 */
import { useState } from 'react';
import { useIsPhone } from '@/hooks/useMediaQuery';
import { TopBar } from '@/components/layout/TopBar';
import { DualWaveform } from '@/components/waveform/DualWaveform';
import { DeckPanel } from '@/components/deck/DeckPanel';
import { MixerPanel } from '@/components/mixer/MixerPanel';
import { FourChannelMixer } from '@/components/mixer/FourChannelMixer';
import { LibraryPanel } from '@/components/library/LibraryPanel';
import { RackPanel } from '@/components/rack/RackPanel';
import { PianoView } from '@/components/views/PianoView';
import { KaraokeView } from '@/components/views/KaraokeView';
import { VJView } from '@/components/views/VJView';
import { SettingsModal } from '@/components/layout/SettingsModal';
import { MobileTabBar, type MobileTab } from '@/components/layout/MobileTabBar';
import { useConsole } from '@/context/ConsoleContext';

type AppTarget = 'phone' | 'tablet' | 'desktop';

export function StudioShell({ appTarget = 'desktop' }: { appTarget?: AppTarget }) {
  const isPhoneMedia = useIsPhone();
  const isPhone = appTarget === 'phone' || (appTarget === 'desktop' && isPhoneMedia);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { view } = useConsole();

  const openSettings = () => setSettingsOpen(true);
  const closeSettings = () => setSettingsOpen(false);

  // Viste a schermo intero (piano / karaoke / VJ).
  if (view === 'piano') {
    return (
      <div className="h-[100dvh] w-screen overflow-hidden bg-ink-950 text-white">
        <PianoView />
      </div>
    );
  }
  if (view === 'karaoke') {
    return (
      <div className="h-[100dvh] w-screen overflow-hidden bg-ink-950 text-white">
        <KaraokeView />
      </div>
    );
  }
  if (view === 'vj') {
    return (
      <div className="h-[100dvh] w-screen overflow-hidden bg-ink-950 text-white">
        <VJView />
      </div>
    );
  }

  return (
    <>
      {isPhone ? (
        <MobileLayout onOpenSettings={openSettings} appTarget={appTarget} />
      ) : (
        <DesktopLayout onOpenSettings={openSettings} appTarget={appTarget} />
      )}
      <SettingsModal open={settingsOpen} onClose={closeSettings} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Layout desktop/tablet: 2-DECK PRO (3 colonne) o 4-DECK PRO        */
/* ------------------------------------------------------------------ */

function DesktopLayout({ onOpenSettings, appTarget }: { onOpenSettings: () => void; appTarget: AppTarget }) {
  const { deckLayout } = useConsole();
  const fourDeck = deckLayout === '4';

  // Su tablet (appTarget === 'tablet') plancia completa multi-deck con
  // adattamento proporzionale; su desktop identico ma con più spazio.
  const isTablet = appTarget === 'tablet';

  return (
    <div className={`flex h-[100dvh] w-screen flex-col overflow-hidden bg-ink-950 text-white ${isTablet ? 'hw-tablet-only' : ''}`}>
      {/* Fascia 1: header + waveform parallele */}
      <TopBar onOpenSettings={onOpenSettings} />
      <div className="relative z-0 shrink-0">
        <DualWaveform />
      </div>

      {/* Fascia 2: consolle (isolata e ritagliata: nessun testo puo uscire verso la libreria) */}
      {fourDeck ? (
        <main className="relative z-0 flex min-h-0 min-w-0 flex-1 gap-1.5 overflow-hidden p-1.5">
          <DeckPanel deckId="A" compact className="min-w-0 flex-1" />
          <DeckPanel deckId="B" compact className="min-w-0 flex-1" />
          <FourChannelMixer className="w-72 shrink-0 xl:w-80 2xl:w-96" />
          <DeckPanel deckId="C" compact className="min-w-0 flex-1" />
          <DeckPanel deckId="D" compact className="min-w-0 flex-1" />
        </main>
      ) : (
        <main className="relative z-0 flex min-h-0 min-w-0 flex-1 gap-2 overflow-hidden p-2">
          <DeckPanel deckId="A" className="min-w-0 flex-1" />
          <MixerPanel className="w-80 shrink-0 xl:w-96" />
          <DeckPanel deckId="B" className="min-w-0 flex-1" />
        </main>
      )}

      {/* Fascia 3: libreria + rack laterale (separazione netta dalla console) */}
      <section
        className={`relative z-10 flex min-h-0 shrink-0 gap-2 overflow-hidden border-t border-white/10 px-2 pb-2 pt-1.5 ${
          fourDeck ? 'h-[clamp(132px,18vh,240px)]' : 'h-[clamp(188px,25vh,280px)]'
        }`}
      >
        <LibraryPanel className="min-w-0 flex-1" />
        <RackPanel className="w-72 shrink-0 xl:w-80" />
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Layout mobile (telefono): schede a schermo intero + barra inferiore */
/* ------------------------------------------------------------------ */

function MobileLayout({ onOpenSettings, appTarget }: { onOpenSettings: () => void; appTarget: AppTarget }) {
  const [tab, setTab] = useState<MobileTab>('deckA');
  const { deckLayout } = useConsole();

  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-ink-950 text-white hw-phone-only">
      <TopBar onOpenSettings={onOpenSettings} />
      <div className="relative z-0 shrink-0">
        <DualWaveform />
      </div>

      <main className="relative z-0 min-h-0 min-w-0 flex-1 overflow-hidden p-1.5">
        {tab === 'deckA' && <DeckPanel deckId="A" className="h-full" compact={deckLayout === '4'} />}
        {tab === 'deckB' && <DeckPanel deckId="B" className="h-full" compact={deckLayout === '4'} />}
        {tab === 'deckC' && <DeckPanel deckId="C" className="h-full" compact />}
        {tab === 'deckD' && <DeckPanel deckId="D" className="h-full" compact />}
        {tab === 'mixer' && deckLayout === '4' && <FourChannelMixer className="h-full w-full" />}
        {tab === 'mixer' && deckLayout === '2' && <MixerPanel className="h-full w-full" />}
        {tab === 'library' && <LibraryPanel className="h-full w-full" />}
        {tab === 'rack' && <RackPanel className="h-full w-full" />}
      </main>

      <MobileTabBar active={tab} onChange={setTab} appTarget={appTarget} />
    </div>
  );
}
