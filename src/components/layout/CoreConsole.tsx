import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface CoreConsoleProps {
  /** Deck A originale (ProDeck in consoleMode). */
  deckA: ReactNode;
  /** Mixer centrale originale (ProMixer). */
  mixer: ReactNode;
  /** Deck B originale (ProDeck in consoleMode). */
  deckB: ReactNode;
  className?: string;
}

/**
 * Consolle centrale a dimensioni bloccate: Deck A | Mixer | Deck B.
 * Non contiene alcun controllo dei moduli (piano, vocali, AI, karaoke…):
 * quelli vivono esclusivamente nei 4 dock perimetrali.
 * Le proporzioni sono fisse: i deck non vengono mai compressi o stirati.
 */
export default function CoreConsole({ deckA, mixer, deckB, className }: CoreConsoleProps) {
  return (
    <div
      data-core-console
      className={cn('core-console grid h-full w-full min-h-0 min-w-0 gap-1.5 p-1.5', className)}
      style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(240px, 268px) minmax(0, 1fr)' }}
    >
      <div data-core-deck="A" className="min-w-0 min-h-0 flex">
        {deckA}
      </div>
      <div data-console-part="mixer" className="min-w-0 min-h-0 flex">
        {mixer}
      </div>
      <div data-core-deck="B" className="min-w-0 min-h-0 flex">
        {deckB}
      </div>
    </div>
  );
}
