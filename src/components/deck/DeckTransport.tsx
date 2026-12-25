/**
 * Controlli trasporto del deck (striscia inferiore compatta, 2-DECK e 4-DECK):
 *  - CUE / PLAY / SYNC (Play/Pause o Stutter, Cue Standard / Hold-To-Play / CUP)
 *  - Loop bar con < > e IN / OUT
 *  - 3 slot FX con manopola STR
 * Sono sempre visibili e restano dentro il pannello senza coprire il piatto
 * o sconfinare verso il mixer/la libreria.
 */
import { useRef } from 'react';
import { useConsole, loopBeatsLabel } from '@/context/ConsoleContext';
import { Knob } from '@/components/controls/Knob';
import { usePolledValue } from '@/hooks/usePolledValue';
import type { DeckId, FxSlotId } from '@/types';

export interface DeckTransportProps {
  deckId: DeckId;
  accent: string;
  compact?: boolean;
}

const FX_SLOT_OPTIONS: Array<{ id: FxSlotId; label: string }> = [
  { id: 'echo', label: 'ECHO' },
  { id: 'reverb', label: 'REVERB' },
  { id: 'flanger', label: 'FLANGER' },
  { id: 'filter', label: 'FILTER' },
  { id: 'spiral', label: 'SPIRAL' },
  { id: 'brake', label: 'BRAKE' },
  { id: 'trans', label: 'TRANS' },
  { id: 'drive', label: 'DRIVE' },
];

export function DeckTransport({ deckId, accent, compact = false }: DeckTransportProps) {
  const {
    engine,
    decks,
    togglePlay,
    stutterStart,
    stutterEnd,
    fireCue,
    cueHoldStart,
    cueHoldEnd,
    syncDeck,
    stepLoopBar,
    setLoopIn,
    setLoopOut,
    setFxSlot,
    setFxStrength,
  } = useConsole();
  const deck = decks[deckId];
  const playing = usePolledValue(() => engine.isDeckPlaying(deckId), 150);
  const hasTrack = deck.track !== null;
  const cueHoldRef = useRef(false);

  // SYNC attivo quando il BPM effettivo coincide con un altro deck caricato.
  const otherIds = (['A', 'B', 'C', 'D'] as DeckId[]).filter((id) => id !== deckId);
  const myBpm = deck.track ? deck.track.bpm * (1 + deck.pitch / 100) : 0;
  const synced =
    myBpm > 0 &&
    otherIds.some((id) => {
      const other = decks[id];
      const otherBpm = other.track ? other.track.bpm * (1 + other.pitch / 100) : 0;
      return otherBpm > 0 && Math.abs(myBpm - otherBpm) < 0.15;
    });

  /* ---- PLAY con modalita Stutter ---- */
  const handlePlayPointerDown = () => {
    if (!hasTrack) return;
    if (deck.playMode === 'stutter') stutterStart(deckId);
  };
  const handlePlayPointerUp = () => {
    if (!hasTrack) return;
    if (deck.playMode === 'stutter') stutterEnd(deckId);
    else togglePlay(deckId);
  };

  /* ---- CUE con modalita Hold-To-Play / CUP ---- */
  const handleCuePointerDown = () => {
    if (!hasTrack) return;
    if (deck.cueMode === 'standard') {
      fireCue(deckId);
      return;
    }
    cueHoldRef.current = true;
    cueHoldStart(deckId);
  };
  const handleCuePointerUp = () => {
    if (!hasTrack || !cueHoldRef.current) return;
    cueHoldRef.current = false;
    cueHoldEnd(deckId);
  };

  const loopActive = deck.loop.enabled;
  const loopLabel = loopActive ? loopBeatsLabel(deck.loop.beats) : '1';
  const btn = compact ? 'h-7 w-7' : 'h-8 w-8';
  const icon = compact ? 10 : 13;
  const knobSize = compact ? 14 : 18;

  return (
    <div className={`relative flex min-w-0 flex-col overflow-hidden ${compact ? 'gap-0.5' : 'gap-1'}`}>
      {/* Riga 1: CUE / PLAY / SYNC + LOOP */}
      <div className="flex min-w-0 items-stretch gap-1">
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onPointerDown={handleCuePointerDown}
            onPointerUp={handleCuePointerUp}
            onPointerLeave={handleCuePointerUp}
            disabled={!hasTrack}
            title={`CUE (${deck.cueMode === 'standard' ? 'Standard' : deck.cueMode === 'hold' ? 'Hold-To-Play' : 'CUP'})`}
            className={`hw-pad3d ${btn} flex flex-col items-center justify-center ${!hasTrack ? 'opacity-45' : ''}`}
          >
            CUE
            <span className="text-[6.5px] font-semibold leading-none text-white/55">
              {deck.cueMode === 'standard' ? 'STD' : deck.cueMode === 'hold' ? 'HOLD' : 'CUP'}
            </span>
          </button>
          <button
            type="button"
            onPointerDown={handlePlayPointerDown}
            onPointerUp={handlePlayPointerUp}
            disabled={!hasTrack}
            aria-label={playing ? 'Pausa' : 'Play'}
            title={`PLAY (${deck.playMode === 'playPause' ? 'Play/Pause' : 'Stutter'})`}
            className={`hw-pad3d ${btn} flex items-center justify-center rounded-full ${!hasTrack ? 'opacity-45' : ''}`}
            style={
              playing
                ? {
                    color: 'var(--on-accent)',
                    boxShadow: `0 0 18px -2px ${accent}`,
                  }
                : undefined
            }
          >
            {playing ? (
              <svg width={icon} height={icon} viewBox="0 0 16 16" fill="currentColor">
                <rect x="3" y="2" width="4" height="12" rx="1" />
                <rect x="9" y="2" width="4" height="12" rx="1" />
              </svg>
            ) : (
              <svg width={icon} height={icon} viewBox="0 0 16 16" fill="currentColor">
                <path d="M4 2.5v11a1 1 0 0 0 1.5.87l9-5.5a1 1 0 0 0 0-1.74l-9-5.5A1 1 0 0 0 4 2.5z" />
              </svg>
            )}
          </button>
          <button
            type="button"
            onClick={() => syncDeck(deckId)}
            disabled={!hasTrack || !otherIds.some((id) => decks[id].track)}
            title="SYNC: allineati al BPM del deck attivo"
            aria-pressed={synced}
            className={`hw-pad3d ${btn} flex flex-col items-center justify-center ${!hasTrack ? 'opacity-45' : ''}`}
            style={
              synced
                ? {
                    color: accent,
                    boxShadow: `0 0 16px -3px ${accent}`,
                  }
                : undefined
            }
          >
            SYNC
          </button>
        </div>

        {/* Loop bar: < beats > + IN / OUT */}
        <div className="panel-inset flex min-w-0 flex-1 items-center gap-0.5 overflow-hidden px-1 py-0.5">
          <button
            type="button"
            onClick={() => stepLoopBar(deckId, -1)}
            disabled={!hasTrack}
            title="Loop inferiore"
            className={`tbtn h-6 shrink-0 text-[10px] font-bold disabled:opacity-30 ${
              compact ? 'w-4' : 'w-5'
            }`}
          >
            &lt;
          </button>
          <div
            className="readout flex h-6 min-w-0 flex-1 items-center justify-center rounded border text-[9.5px] font-bold"
            style={
              loopActive
                ? { borderColor: accent, color: accent, background: `color-mix(in srgb, ${accent} 12%, transparent)` }
                : { borderColor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.6)' }
            }
            title="Lunghezza loop in battiti (1/32 .. 64)"
          >
            <span className="truncate">{loopLabel}</span>
          </div>
          <button
            type="button"
            onClick={() => stepLoopBar(deckId, 1)}
            disabled={!hasTrack}
            title="Loop superiore"
            className={`tbtn h-6 shrink-0 text-[10px] font-bold disabled:opacity-30 ${
              compact ? 'w-4' : 'w-5'
            }`}
          >
            &gt;
          </button>
          {!compact && (
            <>
              <MiniButton label="IN" title="Imposta punto di ingresso loop" accent={accent} active={deck.loop.in !== null} disabled={!hasTrack} onClick={() => setLoopIn(deckId)} />
              <MiniButton label="OUT" title="Imposta punto di uscita loop" accent={accent} active={deck.loop.out !== null} disabled={!hasTrack} onClick={() => setLoopOut(deckId)} />
            </>
          )}
        </div>
      </div>

      {/* Riga 2: 3 slot FX con manopola STR — una sola riga compatta (FX1 | FX2 | FX3) */}
      <div
        className={`panel-inset deck-fx-row grid w-full max-w-full min-w-0 grid-cols-3 overflow-hidden ${
          compact ? 'deck-fx-compact gap-0.5 px-0.5 py-0.5' : 'gap-1 px-1 py-0.5'
        }`}
      >
        {deck.fxSlots.map((slot, index) => (
          <div key={index} className="flex min-w-0 max-w-full items-center gap-0.5 overflow-hidden">
            <select
              value={slot.id}
              onChange={(event) => setFxSlot(deckId, index, event.target.value as FxSlotId)}
              title={`FX${index + 1}: ${slot.id.toUpperCase()}`}
              aria-label={`FX${index + 1}`}
              className={`min-w-0 flex-1 rounded border border-white/15 bg-black/40 px-0.5 font-bold text-white/70 outline-none ${
                compact ? 'h-4 text-[6.5px]' : 'h-5 text-[7px]'
              }`}
            >
              {FX_SLOT_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {compact ? option.label : `${index + 1} ${option.label}`}
                </option>
              ))}
            </select>
            <Knob
              label="STR"
              value={slot.str}
              min={0}
              max={100}
              defaultValue={0}
              accent={accent}
              size={compact ? 12 : knobSize}
              format={(v) => (v < 1 ? '0' : `${Math.round(v)}`)}
              onChange={(v) => setFxStrength(deckId, index, v)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

interface MiniButtonProps {
  label: string;
  title: string;
  accent: string;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

function MiniButton({ label, title, accent, active, disabled, onClick }: MiniButtonProps) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`tbtn h-6 shrink-0 px-1.5 text-[8px] font-extrabold tracking-wider transition disabled:opacity-30 ${
        active ? '' : 'text-white/65'
      }`}
      style={
        active
          ? {
              background: `color-mix(in srgb, ${accent} 18%, transparent)`,
              borderColor: accent,
              color: accent,
            }
          : undefined
      }
    >
      {label}
    </button>
  );
}
