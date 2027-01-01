/**
 * Colonna TEMPO + FX del deck (STEP 5).
 *
 * - 2-DECK: TEMPO verticale e 3 manopole FX da 32px in colonna (70px).
 * - 4-DECK: TEMPO orizzontale (altezza 22px) e 3 manopole FX da 28px in
 *   colonna (52px).
 *
 * I controlli restano gli stessi dello stato ConsoleContext (pitch e slot FX),
 * cambia solo la disposizione per mantenere il piatto grande e centrato.
 */
import { Fader } from '@/components/controls/Fader';
import { Knob } from '@/components/controls/Knob';
import { useConsole } from '@/context/ConsoleContext';
import type { DeckId, FxSlotId } from '@/types';

export const FX_SLOT_OPTIONS: Array<{ id: FxSlotId; label: string }> = [
  { id: 'echo', label: 'ECHO' },
  { id: 'reverb', label: 'REVERB' },
  { id: 'flanger', label: 'FLANGER' },
  { id: 'filter', label: 'FILTER' },
  { id: 'spiral', label: 'SPIRAL' },
  { id: 'brake', label: 'BRAKE' },
  { id: 'trans', label: 'TRANS' },
  { id: 'drive', label: 'DRIVE' },
];

export function formatPitch(value: number): string {
  return `${value > 0 ? '+' : ''}${value.toFixed(1)}%`;
}

interface DeckControlProps {
  deckId: DeckId;
  accent: string;
}

/** TEMPO verticale 2-DECK (colonna sinistra 70px). */
export function DeckTempoVertical({ deckId, accent }: DeckControlProps) {
  const { decks, setPitch } = useConsole();
  const deck = decks[deckId];
  const range = deck.pitchRange;

  return (
    <div className="deck-tempo-v" title="TEMPO (pitch)">
      <Fader
        value={deck.pitch}
        min={-range}
        max={range}
        defaultValue={0}
        onChange={(value) => setPitch(deckId, value)}
        label="TEMPO"
        accent={accent}
        format={formatPitch}
      />
    </div>
  );
}

/** TEMPO orizzontale 4-DECK (altezza 22px, larghezza 100%). */
export function DeckTempoHorizontal({ deckId, accent }: DeckControlProps) {
  const { decks, setPitch } = useConsole();
  const deck = decks[deckId];
  const range = deck.pitchRange;
  const label = formatPitch(deck.pitch);

  return (
    <div className="deck-tempo-h" title="TEMPO (pitch)">
      <span className="deck-control-label">TEMPO</span>
      <input
        type="range"
        min={-range}
        max={range}
        step={0.1}
        value={deck.pitch}
        onChange={(event) => setPitch(deckId, Number(event.target.value))}
        onDoubleClick={() => setPitch(deckId, 0)}
        aria-label={`Tempo Deck ${deckId}`}
        aria-valuetext={label}
        className="deck-tempo-range"
        style={{ accentColor: accent }}
      />
      <span
        className="readout deck-tempo-value"
        style={{ color: deck.pitch === 0 ? 'color-mix(in srgb, var(--text) 55%, transparent)' : accent }}
      >
        {label}
      </span>
    </div>
  );
}

interface DeckFxColumnProps extends DeckControlProps {
  compact?: boolean;
}

/** 3 manopole FX in colonna: 32px in 2-DECK, 28px in 4-DECK. */
export function DeckFxColumn({ deckId, accent, compact = false }: DeckFxColumnProps) {
  const { decks, setFxSlot, setFxStrength } = useConsole();
  const deck = decks[deckId];

  return (
    <div
      className={`deck-fx-col ${compact ? 'deck-fx-col-compact' : 'deck-fx-col-large'}`}
      aria-label={`FX Deck ${deckId}`}
    >
      {deck.fxSlots.map((slot, index) => (
        <div key={index} className="deck-fx-item">
          <Knob
            label={`FX${index + 1}`}
            value={slot.str}
            min={0}
            max={100}
            defaultValue={0}
            accent={accent}
            size={compact ? 28 : 32}
            format={(value) => (value < 1 ? '0' : `${Math.round(value)}`)}
            onChange={(value) => setFxStrength(deckId, index, value)}
          />
          <select
            value={slot.id}
            onChange={(event) => setFxSlot(deckId, index, event.target.value as FxSlotId)}
            title={`FX${index + 1}: ${slot.id.toUpperCase()}`}
            aria-label={`Tipo FX${index + 1}`}
            className="deck-fx-select"
          >
            {FX_SLOT_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      ))}
    </div>
  );
}
