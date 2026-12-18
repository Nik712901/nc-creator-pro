import { ChevronLeft, ChevronRight, Repeat } from 'lucide-react';
import { useConsole } from '@/ui/store/ConsoleContext';
import { formatLoopBeats, type DeckSide } from '@/ui/types';

/** Pannello auto-loop in-place sul singolo piatto. */
export default function LoopPanel({ side }: { side: DeckSide }) {
  const { decks, adjustLoop, toggleLoop } = useConsole();
  const deck = decks[side];
  const color = side === 'A' ? 'var(--deck-a)' : 'var(--deck-b)';

  return (
    <div className="loop-panel">
      <div className="loop-panel__head">
        <span className="loop-panel__brand">
          <Repeat size={13} /> AUTO LOOP
        </span>
        <span className="loop-panel__state" style={{ color: deck.loopActive ? color : 'var(--muted)' }}>
          {deck.loopActive ? 'LOOP ATTIVO' : 'IN ATTESA'}
        </span>
      </div>

      <div className="loop-panel__value" style={{ color }}>
        <strong>{formatLoopBeats(deck.loopBeats)}</strong>
        <small>battute</small>
      </div>

      <div className="loop-panel__controls">
        <button
          type="button"
          className="loop-panel__btn"
          onClick={() => adjustLoop(side, -1)}
          title="Riduci durata loop"
          aria-label="Riduci durata loop"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          className={`loop-panel__toggle ${deck.loopActive ? 'is-active' : ''}`}
          onClick={() => toggleLoop(side)}
          aria-pressed={deck.loopActive}
          style={deck.loopActive ? { background: color, borderColor: color, color: '#04111f' } : undefined}
        >
          {deck.loopActive ? 'ESCI DAL LOOP' : 'ATTIVA LOOP'}
        </button>
        <button
          type="button"
          className="loop-panel__btn"
          onClick={() => adjustLoop(side, 1)}
          title="Aumenta durata loop"
          aria-label="Aumenta durata loop"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      <p className="loop-panel__hint">
        Il loop segue la griglia del brano: da ½ battuta a 32 battute, sincronizzato al BPM.
      </p>
    </div>
  );
}
