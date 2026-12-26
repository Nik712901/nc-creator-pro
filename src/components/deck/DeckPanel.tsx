/**
 * Pannello deck completo fotorealistico hardware (stile Pioneer CDJ-3000 /
 * Technics SL-1200): telaio in alluminio anodizzato spazzolato con viti torx,
 * display OLED incassato con riflesso vetro, piatto rotante con braccetto ad S
 * e puntina animati, performance pad in gomma retroilluminati e trasporto
 * fisico su binari graduati.
 *
 * Le sezioni fisse sono shrink-0 così il piatto (flex-1) assorbe tutto lo
 * spazio restante e resta sempre il più grande possibile, mai tagliato, sia in
 * 2-DECK sia in 4-DECK.
 *
 * In 4-DECK PRO gli accent sono fissi: Deck 1 verde, Deck 2 rosso,
 * Deck 3 ambra, Deck 4 ciano.
 */
import { DeckDisplay } from '@/components/deck/DeckDisplay';
import { Platter } from '@/components/deck/Platter';
import { ModernJog } from '@/components/deck/ModernJog';
import { PadGrid } from '@/components/deck/PadGrid';
import { DeckTransport } from '@/components/deck/DeckTransport';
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
  /** Layout compatto 4-DECK: riduce display, pad e trasporto mantenendo il piatto. */
  compact?: boolean;
}

export function DeckPanel({ deckId, className, compact = false }: DeckPanelProps) {
  const { loadingDeck, deckLayout } = useConsole();
  const { mode: platterMode } = usePlatterMode();
  const fourDeck = deckLayout === '4';
  const accent = fourDeck ? DECK4_ACCENTS[deckId] : DECK_ACCENTS[deckId];
  const loading = loadingDeck === deckId;

  return (
    <section
      className={`hw-chassis hw-inset relative flex min-h-0 min-w-0 flex-col overflow-hidden ${compact ? 'gap-1 p-1' : 'gap-1 p-1.5'} ${compact ? '' : `deck-${deckId.toLowerCase()}-border`} ${className ?? ''}`}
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

      <DeckDisplay deckId={deckId} accent={accent} loading={loading} compact={compact} />

      {/* Piatto: assorbe tutto lo spazio centrale disponibile e resta centrato (2-DECK e 4-DECK) */}
      <div className={`flex min-h-0 min-w-0 flex-1 items-center justify-center ${compact ? 'min-h-[38px]' : 'min-h-[56px]'}`}>
        {platterMode === 'moderno' ? (
          <ModernJog deckId={deckId} accent={accent} compact={compact} />
        ) : (
          <Platter deckId={deckId} accent={accent} compact={compact} />
        )}
      </div>

      <div className="min-h-0 min-w-0 shrink-0">
        <PadGrid deckId={deckId} accent={accent} compact={compact} />
      </div>
      <div className="min-h-0 min-w-0 shrink-0">
        <DeckTransport deckId={deckId} accent={accent} compact={compact} />
      </div>
    </section>
  );
}
