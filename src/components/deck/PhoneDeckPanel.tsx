/**
 * Pannello deck per smartphone.
 *
 * In verticale riutilizza il DeckPanel standard (nessuna modifica al layout
 * tablet/desktop). In orizzontale, solo su smartphone (isPhone), dispone in
 * una griglia a 2 colonne:
 *   - sinistra: piatto SL-1200 / jog CDJ a piena altezza
 *   - destra: display BPM/pitch, Hot Cues, CUE / PLAY / SYNC e trasporto
 * così il disco e tutti i comandi restano interamente visibili e cliccabili.
 */
import { useIsLandscape } from '@/hooks/useMediaQuery';
import { useConsole } from '@/context/ConsoleContext';
import { usePlatterMode } from '@/context/PlatterModeContext';
import { DeckDisplay } from '@/components/deck/DeckDisplay';
import { Platter } from '@/components/deck/Platter';
import { ModernJog } from '@/components/deck/ModernJog';
import { PadGrid } from '@/components/deck/PadGrid';
import { DeckTransport } from '@/components/deck/DeckTransport';
import { DeckPanel, DECK_ACCENTS, DECK4_ACCENTS, type DeckPanelProps } from '@/components/deck/DeckPanel';

export function PhoneDeckPanel({ deckId, className, compact = false }: DeckPanelProps) {
  const isLandscape = useIsLandscape();
  const { loadingDeck, deckLayout } = useConsole();
  const { mode: platterMode } = usePlatterMode();

  // Verticale: identico al layout smartphone già esistente.
  if (!isLandscape) {
    return <DeckPanel deckId={deckId} className={className} compact={compact} />;
  }

  const fourDeck = deckLayout === '4';
  const accent = fourDeck ? DECK4_ACCENTS[deckId] : DECK_ACCENTS[deckId];
  const loading = loadingDeck === deckId;

  return (
    <section
      className={`hw-chassis hw-inset relative grid min-h-0 min-w-0 grid-cols-2 grid-rows-1 overflow-hidden ${
        compact ? 'gap-1 p-1' : 'gap-1 p-1.5'
      } ${compact ? '' : `deck-${deckId.toLowerCase()}-border`} ${className ?? ''}`}
      style={
        compact
          ? {
              borderColor: `color-mix(in srgb, ${accent} 55%, transparent)`,
              boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${accent} 16%, transparent), inset 0 0 26px -18px ${accent}`,
            }
          : undefined
      }
      aria-label={`Deck ${deckId}`}
    >
      {/* Viti torx agli angoli */}
      <div className="hw-corner tl" />
      <div className="hw-corner tr" />
      <div className="hw-corner bl" />
      <div className="hw-corner br" />

      {/* Colonna sinistra: piatto SL-1200 / CDJ a piena altezza */}
      <div className="flex min-h-0 min-w-0 items-center justify-center overflow-hidden">
        {platterMode === 'moderno' ? (
          <ModernJog deckId={deckId} accent={accent} compact={compact} />
        ) : (
          <Platter deckId={deckId} accent={accent} compact={compact} />
        )}
      </div>

      {/* Colonna destra: display + Hot Cues + trasporto */}
      <div className="flex min-h-0 min-w-0 flex-col justify-between gap-1 overflow-y-auto overflow-x-hidden">
        <div className="min-h-0 min-w-0 shrink-0">
          <DeckDisplay deckId={deckId} accent={accent} loading={loading} compact={compact} />
        </div>
        <div className="min-h-0 min-w-0 shrink-0">
          <PadGrid deckId={deckId} accent={accent} compact={compact} />
        </div>
        <div className="min-h-0 min-w-0 shrink-0">
          <DeckTransport deckId={deckId} accent={accent} compact={compact} />
        </div>
      </div>
    </section>
  );
}

