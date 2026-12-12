import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import type { DeckKey } from '@/types';

interface CoreConsoleProps {
  /** Array of deck components in order: A, B, C, D */
  decks: ReactNode[];
  /** Mixer centrale originale (ProMixer). */
  mixer: ReactNode;
  /** Active deck keys (2 or 4 decks) */
  activeDecks: DeckKey[];
  className?: string;
}

/**
 * Consolle centrale a dimensioni bloccate.
 * - 2 deck: Deck A | Mixer | Deck B
 * - 4 deck: Deck A | Deck B | Mixer | Deck C | Deck D (simmetrico)
 * Non contiene alcun controllo dei moduli (piano, vocali, AI, karaoke…):
 * quelli vivono esclusivamente nei 4 dock perimetrali.
 * Le proporzioni sono fisse: i deck non vengono mai compressi o stirati.
 */
export default function CoreConsole({ decks, mixer, activeDecks, className }: CoreConsoleProps) {
  const is4Deck = activeDecks.length === 4;

  // Grid template for 2-deck vs 4-deck
  const gridTemplateColumns = is4Deck
    ? 'minmax(0, 1fr) minmax(0, 1fr) minmax(240px, 268px) minmax(0, 1fr) minmax(0, 1fr)'
    : 'minmax(0, 1fr) minmax(240px, 268px) minmax(0, 1fr)';

  return (
    <div
      data-core-console
      data-deck-count={activeDecks.length}
      className={cn('core-console grid h-full w-full min-h-0 min-w-0 gap-1.5 p-1.5', className)}
      style={{ gridTemplateColumns }}
    >
      {is4Deck ? (
        <>
          <div data-core-deck="A" className="min-w-0 min-h-0 flex">
            {decks[0]}
          </div>
          <div data-core-deck="B" className="min-w-0 min-h-0 flex">
            {decks[1]}
          </div>
          <div data-console-part="mixer" className="min-w-0 min-h-0 flex">
            {mixer}
          </div>
          <div data-core-deck="C" className="min-w-0 min-h-0 flex">
            {decks[2]}
          </div>
          <div data-core-deck="D" className="min-w-0 min-h-0 flex">
            {decks[3]}
          </div>
        </>
      ) : (
        <>
          <div data-core-deck="A" className="min-w-0 min-h-0 flex">
            {decks[0]}
          </div>
          <div data-console-part="mixer" className="min-w-0 min-h-0 flex">
            {mixer}
          </div>
          <div data-core-deck="B" className="min-w-0 min-h-0 flex">
            {decks[1]}
          </div>
        </>
      )}
    </div>
  );
}