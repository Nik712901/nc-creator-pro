/**
 * Display superiore del deck: barra compatta con titolo/artista, BPM, KEY,
 * LOCK (Master Tempo), FLUID GRID, tempo trascorso/rimanente, PITCH e
 * selettore range. Resta su poche righe sia in 2-DECK sia in 4-DECK, cosi
 * non ruba spazio al piatto e non esce mai dal pannello.
 */
import { useConsole } from '@/context/ConsoleContext';
import { PITCH_RANGES } from '@/context/ConsoleContext';
import { usePolledValue } from '@/hooks/usePolledValue';
import { formatTimecode } from '@/utils/library';
import type { DeckId } from '@/types';

export interface DeckDisplayProps {
  deckId: DeckId;
  accent: string;
  loading?: boolean;
  compact?: boolean;
  /** Mostra il pitch nel display (smartphone). Nei deck desktop il TEMPO vive nella griglia principale. */
  showTempoControls?: boolean;
}

export function DeckDisplay({
  deckId,
  accent,
  loading = false,
  compact = false,
  showTempoControls = true,
}: DeckDisplayProps) {
  const { engine, decks, setPitch, setPitchRange, toggleKeyLock, setFluidGrid } = useConsole();
  const deck = decks[deckId];
  const track = deck.track;

  const position = usePolledValue(() => engine.getPosition(deckId), 100);
  const duration = usePolledValue(() => engine.getDuration(deckId), 500);
  const fluid = usePolledValue(() => {
    const grid = engine.getFluidGrid(deckId);
    return `${grid.enabled ? '1' : '0'}|${grid.bpm.toFixed(1)}`;
  }, 300);
  const [fluidEnabledRaw, fluidBpm] = fluid.split('|');
  const fluidEnabled = fluidEnabledRaw === '1';

  const effectiveBpm = track ? track.bpm * (1 + deck.pitch / 100) : 0;
  const remaining = duration > 0 ? duration - position : 0;
  const pitchLabel = `${deck.pitch > 0 ? '+' : ''}${deck.pitch.toFixed(1)}%`;

  return (
    <div
      className={`hw-oled flex min-w-0 shrink-0 items-center overflow-hidden ${
        compact ? 'gap-1 px-1.5 py-0.5' : 'gap-1.5 px-2 py-1'
      }`}
    >
      {/* Badge deck */}
      <div className="flex shrink-0 flex-col items-center justify-center gap-0.5">
        <span
          className={`on-accent flex items-center justify-center rounded font-display font-bold ${
            compact ? 'h-4 w-4 text-[9px]' : 'h-6 w-6 text-[13px]'
          }`}
          style={{ background: accent }}
        >
          {deckId}
        </span>
        {loading && (
          <span className="h-1.5 w-1.5 animate-ping rounded-full" style={{ background: accent }} title="Caricamento…" />
        )}
      </div>

      {/* Info: titolo, tempo, meta compatti */}
      <div className="deck-meta flex min-w-0 flex-1 flex-col gap-0.5 overflow-hidden">
        <div className="flex min-w-0 items-center gap-1">
          <span
            className={`min-w-0 truncate font-display font-semibold leading-none text-white ${
              compact ? 'text-[11px]' : 'text-[12px]'
            }`}
            title={track?.title ?? 'Nessun brano'}
          >
            {track ? track.title : 'NESSUN BRANO'}
          </span>
          {track?.artist && (
            <span className="hidden min-w-0 max-w-[35%] truncate text-[8.5px] leading-none text-white/40 sm:inline">
              · {track.artist}
            </span>
          )}
          <span className="readout ml-auto shrink-0 text-[8px] leading-none text-white/60">
            {formatTimecode(position)}
            <span className="text-white/30"> / -{formatTimecode(Math.max(0, remaining))}</span>
          </span>
        </div>

        <div className={`flex min-w-0 flex-nowrap items-center overflow-hidden ${compact ? 'gap-x-0.5' : 'gap-x-1'}`}>
          <span
            className={`readout shrink-0 font-bold leading-none ${compact ? 'text-[14px]' : 'text-[17px]'}`}
            style={{ color: accent }}
            title="BPM effettivo"
          >
            {effectiveBpm > 0 ? effectiveBpm.toFixed(1) : '--.-'}
          </span>
          <span className="label-micro shrink-0 text-[6.5px] leading-none">BPM</span>
          <span
            className="readout shrink-0 rounded border border-white/15 bg-black/30 px-1 py-[1px] text-[9px] font-bold leading-none text-white/90"
            title={`KEY ${track?.key && track.key !== '--' ? track.key : '--'}`}
          >
            {track?.key && track.key !== '--' ? track.key : '--'}
          </span>
          <button
            type="button"
            onClick={() => toggleKeyLock(deckId)}
            disabled={!track}
            title="KEY LOCK / MASTER TEMPO: mantiene il tono anche variando il pitch"
            aria-pressed={deck.keyLock}
            className={`deck-opt readout shrink-0 rounded border px-1 py-[1px] text-[7.5px] font-bold leading-none tracking-wider transition disabled:opacity-35 ${
              deck.keyLock ? '' : 'border-white/15 bg-black/30 text-white/55 hover:bg-white/10'
            }`}
            style={
              deck.keyLock
                ? {
                    borderColor: accent,
                    color: accent,
                    background: `color-mix(in srgb, ${accent} 16%, transparent)`,
                    boxShadow: `0 0 12px -4px ${accent}`,
                  }
                : undefined
            }
          >
            LOCK
          </button>
          <button
            type="button"
            onClick={() => setFluidGrid(deckId, !fluidEnabled)}
            disabled={!track}
            title="FLUID GRID: griglia BPM adattiva a velocita variabile (segue il beat reale)"
            aria-pressed={fluidEnabled}
            className={`deck-opt readout shrink-0 rounded border px-1 py-[1px] text-[7.5px] font-bold leading-none tracking-wider transition disabled:opacity-35 ${
              fluidEnabled ? '' : 'border-white/15 bg-black/30 text-white/55 hover:bg-white/10'
            }`}
            style={
              fluidEnabled
                ? {
                    borderColor: accent,
                    color: accent,
                    background: `color-mix(in srgb, ${accent} 16%, transparent)`,
                    boxShadow: `0 0 12px -4px ${accent}`,
                  }
                : undefined
            }
          >
            FLUID{fluidEnabled ? ` ${fluidBpm}` : ''}
          </button>

          {showTempoControls && !compact && (
            <select
              value={deck.pitchRange}
              onChange={(event) => setPitchRange(deckId, Number(event.target.value))}
              title="Range pitch"
              aria-label={`Range pitch Deck ${deckId}`}
              className="deck-opt readout h-4 shrink-0 rounded border border-white/15 bg-black/40 px-0.5 text-[7.5px] font-bold leading-none text-white/60 outline-none"
            >
              {PITCH_RANGES.map((range) => (
                <option key={range} value={range}>
                  ±{range}%
                </option>
              ))}
            </select>
          )}

          {showTempoControls && (
            <>
              <span
                className="readout ml-auto shrink-0 text-[8.5px] leading-none"
                title="PITCH"
                style={{ color: deck.pitch === 0 ? 'color-mix(in srgb, var(--text) 50%, transparent)' : accent }}
              >
                {pitchLabel}
              </span>
              <PitchFader
                value={deck.pitch}
                max={deck.pitchRange}
                onChange={(v) => setPitch(deckId, v)}
                accent={accent}
                compact
              />
            </>
          )}
        </div>

        {/* Barra posizione */}
        <div className="h-0.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full"
            style={{
              width: duration > 0 ? `${Math.min(100, (position / duration) * 100)}%` : '0%',
              background: accent,
            }}
          />
        </div>
      </div>
    </div>
  );
}

/** Fader verticale bipolare con range dinamico. */
function PitchFader({
  value,
  max,
  onChange,
  accent,
  compact = false,
}: {
  value: number;
  max: number;
  onChange: (v: number) => void;
  accent: string;
  compact?: boolean;
}) {
  const min = -max;
  const normalized = (value - min) / (max - min); // 0..1
  const centerNorm = 0.5;

  const fillBottom = Math.min(normalized, centerNorm);
  const fillHeight = Math.abs(normalized - centerNorm);
  const capHeight = compact ? 10 : 16;
  const capWidth = compact ? 10 : 24;

  return (
    <div
      role="slider"
      aria-label="Pitch"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      tabIndex={0}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        updateFromPointer(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) updateFromPointer(event);
      }}
      onPointerUp={(event) => {
        try {
          event.currentTarget.releasePointerCapture(event.pointerId);
        } catch {
          // già rilasciato
        }
      }}
      onDoubleClick={() => onChange(0)}
      onKeyDown={(event) => {
        const step = 0.2;
        if (event.key === 'ArrowUp') onChange(Math.min(max, value + step));
        if (event.key === 'ArrowDown') onChange(Math.max(min, value - step));
      }}
      className={`fader-track relative shrink-0 cursor-ns-resize ${compact ? 'mx-0.5 h-4 w-1.5' : 'h-7 w-2'}`}
    >
      {/* linea centrale */}
      <div className="fader-centerline absolute left-0 right-0 top-1/2 h-px -translate-y-1/2" />
      {/* riempimento bipolare */}
      <div
        className="absolute left-0 right-0 rounded-full"
        style={{
          bottom: `${fillBottom * 100}%`,
          height: `${fillHeight * 100}%`,
          background: accent,
          opacity: 0.6,
        }}
      />
      {/* cursore */}
      <div
        className="fader-cap absolute left-1/2 -translate-x-1/2"
        style={{ bottom: `calc(${normalized * 100}% - ${capHeight / 2}px)`, height: capHeight, width: capWidth }}
      >
        <div className="absolute left-1 right-1 top-1/2 h-px -translate-y-1/2 bg-white/40" />
      </div>
    </div>
  );

  function updateFromPointer(event: React.PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = 1 - (event.clientY - rect.top) / rect.height;
    const clamped = Math.max(0, Math.min(1, ratio));
    onChange(Math.round((min + clamped * (max - min)) * 10) / 10);
  }
}
