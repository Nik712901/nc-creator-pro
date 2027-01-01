/**
 * Pannello deck completo fotorealistico hardware (stile Pioneer CDJ-3000 /
 * Technics SL-1200): telaio in alluminio anodizzato spazzolato con viti torx,
 * display OLED incassato con riflesso vetro, piatto rotante con braccio
 * realistico, performance pad in gomma retroilluminati e trasporto fisico.
 *
 * Layout proporzionale stabile (STEP 5):
 * - 2-DECK: griglia 70px | minmax(0,1fr) | 110px (TEMPO+FX, piatto, Hot Cue 2x4).
 * - 4-DECK: TEMPO orizzontale sopra, griglia minmax(0,1fr) | 52px (piatto, FX),
 *   Hot Cue 4x2 sotto.
 * Il contenitore principale usa flex:1 + min-height:0 così il piatto resta
 * centrato e proporzionato con il pannello inferiore aperto o chiuso.
 *
 * In 4-DECK PRO gli accent sono fissi: Deck 1 verde, Deck 2 rosso,
 * Deck 3 ambra, Deck 4 ciano.
 */
import { DeckDisplay } from '@/components/deck/DeckDisplay';
import { Platter } from '@/components/deck/Platter';
import { ModernJog } from '@/components/deck/ModernJog';
import { PadGrid } from '@/components/deck/PadGrid';
import { DeckTransport } from '@/components/deck/DeckTransport';
import {
  DeckFxColumn,
  DeckTempoHorizontal,
  DeckTempoVertical,
} from '@/components/deck/DeckTempoFx';
import { useConsole } from '@/context/ConsoleContext';
import { usePlatterMode } from '@/context/PlatterModeContext';
import type { DeckId } from '@/types';

/** Accent 2-DECK PRO (derivati dal tema). */
export const DECK_ACCENTS: Record<DeckId, string> = {
  A: 'var(--deck-a)',
  B: 'var(--deck-b)',
  C: 'var(--deck-c)',
  D: 'var(--deck-d)',
};

/** Accent fissi 4-DECK PRO: verde / rosso / ambra / ciano. */
export const DECK4_ACCENTS: Record<DeckId, string> = {
  A: 'var(--deck4-1)',
  B: 'var(--deck4-2)',
  C: 'var(--deck4-3)',
  D: 'var(--deck4-4)',
};

export interface DeckPanelProps {
  deckId: DeckId;
  className?: string;
  /** Layout compatto 4-DECK: piatto + colonna FX, TEMPO sopra, Hot Cue sotto. */
  compact?: boolean;
}

export function DeckPanel({ deckId, className, compact = false }: DeckPanelProps) {
  const { loadingDeck, deckLayout } = useConsole();
  const { mode: platterMode } = usePlatterMode();
  const fourDeck = deckLayout === '4';
  const accent = fourDeck ? DECK4_ACCENTS[deckId] : DECK_ACCENTS[deckId];
  const loading = loadingDeck === deckId;

  const platter =
    platterMode === 'moderno' ? (
      <ModernJog deckId={deckId} accent={accent} compact={compact} />
    ) : (
      <Platter deckId={deckId} accent={accent} compact={compact} />
    );

  return (
    <section
      className={`deck-panel hw-chassis hw-inset relative flex min-h-0 min-w-0 flex-col overflow-hidden ${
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
      {/* Viti torx agli angoli (sovrapposte al telaio) */}
      <div className="hw-corner tl" />
      <div className="hw-corner tr" />
      <div className="hw-corner bl" />
      <div className="hw-corner br" />

      <DeckDisplay
        deckId={deckId}
        accent={accent}
        loading={loading}
        compact={compact}
        showTempoControls={false}
      />

      {compact ? (
        <>
          {/* 4-DECK: TEMPO orizzontale sopra la griglia principale */}
          <DeckTempoHorizontal deckId={deckId} accent={accent} />

          <div className="deck-main deck-main-compact">
            <div className="deck-jog-col">{platter}</div>
            <DeckFxColumn deckId={deckId} accent={accent} compact />
          </div>

          {/* 4-DECK: Hot Cue 4x2 orizzontale sotto la griglia */}
          <div className="deck-hotcues deck-hotcues-compact">
            <PadGrid deckId={deckId} accent={accent} compact />
          </div>
        </>
      ) : (
        <div className="deck-main deck-main-large">
          {/* 2-DECK: colonna TEMPO verticale + 3 manopole FX (70px) */}
          <div className="deck-side deck-side-large">
            <DeckTempoVertical deckId={deckId} accent={accent} />
            <DeckFxColumn deckId={deckId} accent={accent} />
          </div>

          {/* 2-DECK: colonna piatto centrato (1fr) */}
          <div className="deck-jog-col">{platter}</div>

          {/* 2-DECK: colonna Hot Cue 2x4 (110px) */}
          <div className="deck-hotcues deck-hotcues-large">
            <PadGrid deckId={deckId} accent={accent} />
          </div>
        </div>
      )}

      <DeckTransport deckId={deckId} accent={accent} compact={compact} />
    </section>
  );
}
