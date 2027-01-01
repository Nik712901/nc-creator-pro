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
 *
 * Tutti i contenitori Grid/Flex usano min-w-0 min-h-0 per non uscire mai dai
 * bordi del viewport (Vercel Web, tablet Android, smartphone).
 */
import { useState, type CSSProperties } from 'react';
import { useIsPhone } from '@/hooks/useMediaQuery';
import { useLogarithmicPhoneScale } from '@/hooks/useLogarithmicPhoneScale';
import { TopBar } from '@/components/layout/TopBar';
import { DualWaveform } from '@/components/waveform/DualWaveform';
import { DeckPanel } from '@/components/deck/DeckPanel';
import { PhoneDeckPanel } from '@/components/deck/PhoneDeckPanel';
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
  // Rilevamento Smartphone reale: APK Phone (VITE_APP_TARGET==='phone') oppure
  // lato corto del viewport < 600px, aggiornato dinamicamente a resize/rotazione.
  // Con lato corto >= 600px (iPad / Tablet / PC) isPhone resta false e il layout
  // desktop/tablet non viene toccato.
  const isPhone = useIsPhone();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { view } = useConsole();

  const openSettings = () => setSettingsOpen(true);
  const closeSettings = () => setSettingsOpen(false);

  // Viste a schermo intero (piano / karaoke / VJ) su desktop e tablet.
  // Su smartphone restano dentro MobileLayout, cosi la barra inferiore a
  // schede resta sempre visibile e controlla DECK A/B, MIXER, LIBRERIA,
  // PIANO e KARAOKE.
  if (!isPhone && view === 'piano') {
    return (
      <div className="flex h-[100dvh] max-h-[100dvh] w-full min-h-0 min-w-0 overflow-hidden bg-ink-950 text-white">
        <PianoView />
      </div>
    );
  }
  if (!isPhone && view === 'karaoke') {
    return (
      <div className="flex h-[100dvh] max-h-[100dvh] w-full min-h-0 min-w-0 overflow-hidden bg-ink-950 text-white">
        <KaraokeView />
      </div>
    );
  }
  if (!isPhone && view === 'vj') {
    return (
      <div className="flex h-[100dvh] max-h-[100dvh] w-full min-h-0 min-w-0 overflow-hidden bg-ink-950 text-white">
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
  // Pannello inferiore (LIBRERIA + DETTAGLI + SAMPLER) collassabile: chiuso
  // libera spazio alla console, che con flex:1 fa crescere i piatti.
  const [bottomPanelOpen, setBottomPanelOpen] = useState(true);

  // Su tablet (appTarget === 'tablet') plancia completa multi-deck con
  // adattamento proporzionale; su desktop identico ma con più spazio.
  const isTablet = appTarget === 'tablet';

  return (
    <div
      className={`shell-desktop flex h-[100dvh] max-h-[100dvh] w-full max-w-full min-h-0 min-w-0 flex-col overflow-hidden bg-ink-950 text-white ${
        isTablet ? 'hw-tablet-only' : ''
      }`}
    >
      {/* Fascia 1: header + waveform parallele */}
      <TopBar onOpenSettings={onOpenSettings} />
      <div className="relative z-0 min-h-0 min-w-0 shrink-0">
        <DualWaveform />
      </div>

      {/* Fascia 2: consolle (isolata e ritagliata: nessun testo puo uscire verso la libreria) */}
      {fourDeck ? (
        <main className="relative z-0 flex min-h-0 min-w-0 flex-1 gap-1.5 overflow-hidden p-1.5">
          <DeckPanel deckId="A" compact className="min-h-0 min-w-0 flex-1" />
          <DeckPanel deckId="B" compact className="min-h-0 min-w-0 flex-1" />
          <FourChannelMixer className="shell-mixer-4 min-h-0 min-w-0 w-72 shrink-0 xl:w-80 2xl:w-96" />
          <DeckPanel deckId="C" compact className="min-h-0 min-w-0 flex-1" />
          <DeckPanel deckId="D" compact className="min-h-0 min-w-0 flex-1" />
        </main>
      ) : (
        <main className="relative z-0 flex min-h-0 min-w-0 flex-1 gap-2 overflow-hidden p-2">
          <DeckPanel deckId="A" className="min-h-0 min-w-0 flex-1" />
          <MixerPanel className="shell-mixer-2 min-h-0 min-w-0 w-80 shrink-0 xl:w-96" />
          <DeckPanel deckId="B" className="min-h-0 min-w-0 flex-1" />
        </main>
      )}

      {/* Fascia 3: maniglia sempre visibile + pannello inferiore collassabile
          (LIBRERIA + DETTAGLI + SAMPLER) con animazione height 300ms ease. */}
      <div className="shell-bottom-dock relative z-10 flex min-h-0 min-w-0 shrink-0 flex-col">
        <button
          type="button"
          onClick={() => setBottomPanelOpen((open) => !open)}
          aria-expanded={bottomPanelOpen}
          aria-controls="shell-bottom-panel"
          title={bottomPanelOpen ? 'Chiudi il pannello inferiore' : 'Riapri il pannello inferiore'}
          data-testid="bottom-panel-toggle"
          className={`shell-bottom-toggle ${bottomPanelOpen ? 'is-open' : 'is-collapsed'}`}
        >
          <span className="shell-bottom-toggle-line" aria-hidden="true" />
          <span className="shell-bottom-toggle-label">▲ LIBRERIA ▲</span>
          <span className="shell-bottom-toggle-line" aria-hidden="true" />
        </button>
        <section
          id="shell-bottom-panel"
          aria-hidden={!bottomPanelOpen}
          className={`shell-library-band relative z-10 flex min-h-0 min-w-0 shrink-0 gap-2 overflow-hidden border-t border-white/10 ${
            fourDeck ? 'shell-band-4' : 'shell-band-2'
          } ${bottomPanelOpen ? 'is-open' : 'is-collapsed'}`}
        >
          <LibraryPanel className="min-h-0 min-w-0 flex-1" />
          <RackPanel className="shell-rack min-h-0 min-w-0 w-72 shrink-0 xl:w-80" />
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Layout mobile (telefono): schede a schermo intero + barra inferiore */
/* ------------------------------------------------------------------ */

function MobileLayout({ onOpenSettings, appTarget }: { onOpenSettings: () => void; appTarget: AppTarget }) {
  const [tab, setTab] = useState<MobileTab>('deckA');
  const { deckLayout, view, setView } = useConsole();
  // Adattamento nativo con CSS `zoom` (nessuna transform:scale): il palco
  // logico (vw/scale x vh/scale) rientra esattamente al 100% nel viewport.
  const phoneScale = useLogarithmicPhoneScale();
  const zoom = phoneScale.enabled ? phoneScale.scale : 1;
  const zoomStageStyle: CSSProperties | undefined = phoneScale.enabled
    ? {
        zoom,
        width: `${phoneScale.vw / zoom}px`,
        height: `${phoneScale.vh / zoom}px`,
        maxWidth: 'none',
        maxHeight: 'none',
      }
    : undefined;

  // La barra inferiore controlla sia le schede console sia le viste PIANO /
  // KARAOKE a schermo intero. Se una vista torna a 'decks' (tasto indietro
  // interno), la scheda attiva ricade su DECK A.
  const activeTab: MobileTab =
    view === 'piano'
      ? 'piano'
      : view === 'karaoke'
        ? 'karaoke'
        : tab === 'piano' || tab === 'karaoke'
          ? 'deckA'
          : tab;

  const handleTabChange = (next: MobileTab) => {
    if (next === 'piano' || next === 'karaoke') {
      setView(next);
      return;
    }
    setTab(next);
    if (view !== 'decks') setView('decks');
  };

  const isFullView = view === 'piano' || view === 'karaoke' || view === 'vj';

  return (
    <div
      className="shell-mobile hw-phone-fit flex h-full max-h-full w-full max-w-full min-h-0 min-w-0 flex-col overflow-hidden bg-ink-950 text-white hw-phone-only"
      style={zoomStageStyle}
    >
      <TopBar onOpenSettings={onOpenSettings} phone />

      {isFullView ? (
        <main className="relative z-0 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {view === 'piano' && <PianoView />}
          {view === 'karaoke' && <KaraokeView />}
          {view === 'vj' && <VJView />}
        </main>
      ) : (
        <>
          {/* Smartphone: fascia LYRICS nascosta; mini-waveform h-7 solo nelle
              schede DECK A / DECK B. Nascosta in MIXER, LIBRERIA e viste a
              schermo intero (PIANO, KARAOKE). */}
          {(activeTab === 'deckA' || activeTab === 'deckB') && (
            <div className="relative z-0 h-7 min-h-0 min-w-0 shrink-0 overflow-hidden">
              <DualWaveform mini />
            </div>
          )}

          <main className="relative z-0 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-1">
            {activeTab === 'deckA' && <PhoneDeckPanel deckId="A" className="min-h-0 min-w-0 flex-1" compact={deckLayout === '4'} />}
            {activeTab === 'deckB' && <PhoneDeckPanel deckId="B" className="min-h-0 min-w-0 flex-1" compact={deckLayout === '4'} />}
            {activeTab === 'deckC' && <PhoneDeckPanel deckId="C" className="min-h-0 min-w-0 flex-1" compact />}
            {activeTab === 'deckD' && <PhoneDeckPanel deckId="D" className="min-h-0 min-w-0 flex-1" compact />}
            {activeTab === 'mixer' && <MixerPanel className="min-h-0 min-w-0 flex-1" />}
            {activeTab === 'library' && <LibraryPanel className="min-h-0 min-w-0 flex-1" />}
          </main>
        </>
      )}

      <MobileTabBar active={activeTab} onChange={handleTabChange} appTarget={appTarget} />
    </div>
  );
}
