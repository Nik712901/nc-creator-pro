/**
 * Griglia 8 performance pad con quattro modalita:
 * - HOT CUES: memorizza/richiama 8 cue point.
 * - LOOP: loop di lunghezza in battiti (tap per attivare/disattivare).
 * - ROLL: slice ripetuta momentanea (tieni premuto).
 * - SLICER: one-shot sulle 8 fette della battuta/bar.
 */
import { useCallback, useRef } from 'react';
import { useConsole } from '@/context/ConsoleContext';
import { formatDuration } from '@/utils/library';
import type { DeckId, PadMode } from '@/types';

export interface PadGridProps {
  deckId: DeckId;
  accent: string;
  /** Layout compatto 4-DECK: pad piu piccoli. */
  compact?: boolean;
}

const PAD_MODES: Array<{ id: PadMode; label: string }> = [
  { id: 'cue', label: 'HOT CUES' },
  { id: 'loop', label: 'LOOP' },
  { id: 'roll', label: 'ROLL' },
  { id: 'slicer', label: 'SLICER' },
];

// Lunghezze (in battiti) per LOOP e ROLL.
const LOOP_BEATS = [0.25, 0.5, 1, 2, 4, 8, 16, 32];
const ROLL_BEATS = [0.125, 0.25, 0.5, 1, 2, 4, 8, 16];

/** Etichetta leggibile per una durata in battiti. */
function beatLabel(beats: number): string {
  if (beats >= 1) return String(beats);
  if (beats === 0.5) return '1/2';
  if (beats === 0.25) return '1/4';
  if (beats === 0.125) return '1/8';
  return String(beats);
}

export function PadGrid({ deckId, accent, compact = false }: PadGridProps) {
  const { engine, decks, setPadMode, triggerHotCue, clearHotCue, toggleLoop } = useConsole();
  const deck = decks[deckId];
  const padMode = deck.padMode;
  const heldRef = useRef<number | null>(null);

  const bpm = (deck.track?.bpm ?? 120) * (1 + deck.pitch / 100);
  const beatSeconds = 60 / Math.max(1, bpm);

  /* ---- HOT CUES ---- */
  const handleCue = useCallback(
    (index: number, clear: boolean) => {
      if (clear) clearHotCue(deckId, index);
      else triggerHotCue(deckId, index);
    },
    [deckId, triggerHotCue, clearHotCue],
  );

  /* ---- LOOP ---- */
  const handleLoop = useCallback(
    (index: number) => {
      toggleLoop(deckId, LOOP_BEATS[index]);
    },
    [deckId, toggleLoop],
  );

  /* ---- ROLL (momentaneo) ---- */
  const startRoll = useCallback(
    (index: number) => {
      const key = deckId;
      const beats = ROLL_BEATS[index];
      const position = engine.getPosition(key);
      const snapped = Math.floor(position / beatSeconds) * beatSeconds;
      const end = snapped + beats * beatSeconds;
      engine.setLoop(key, snapped, end, true);
      if (!engine.isDeckPlaying(key)) void engine.play(key);
      heldRef.current = index;
    },
    [deckId, engine, beatSeconds],
  );

  const endRoll = useCallback(() => {
    if (heldRef.current === null) return;
    heldRef.current = null;
    engine.setLoop(deckId, null, null, false);
  }, [deckId, engine]);

  /* ---- SLICER (one-shot) ---- */
  const fireSlice = useCallback(
    (index: number) => {
      const key = deckId;
      const position = engine.getPosition(key);
      // 8 fette della battuta corrente (ogni mezza battuta).
      const barStart = Math.floor(position / (beatSeconds * 4)) * (beatSeconds * 4);
      const sliceStart = barStart + index * (beatSeconds * 0.5);
      engine.seek(key, sliceStart);
      if (!engine.isDeckPlaying(key)) void engine.play(key);
    },
    [deckId, engine, beatSeconds],
  );

  const renderPadContent = (index: number) => {
    if (padMode === 'cue') {
      const cue = deck.hotCues[index];
      return (
        <>
          <span className="deck-pad-num font-bold">{index + 1}</span>
          {cue && <span className="deck-pad-time readout opacity-80">{formatDuration(cue.at)}</span>}
        </>
      );
    }
    if (padMode === 'loop') return <span className="deck-pad-num font-bold">{beatLabel(LOOP_BEATS[index])}</span>;
    if (padMode === 'roll') return <span className="deck-pad-num font-bold">{beatLabel(ROLL_BEATS[index])}</span>;
    return <span className="deck-pad-num font-bold">S{index + 1}</span>;
  };

  const isPadActive = (index: number): boolean => {
    if (padMode === 'cue') return deck.hotCues[index] !== null;
    if (padMode === 'loop') return deck.loop.enabled && Math.abs(deck.loop.beats - LOOP_BEATS[index]) < 0.001;
    if (padMode === 'roll') return heldRef.current === index;
    return false;
  };

  const handlePadPointerDown = (index: number, event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (padMode === 'cue') {
      handleCue(index, event.button === 2 || event.ctrlKey);
    } else if (padMode === 'loop') {
      handleLoop(index);
    } else if (padMode === 'roll') {
      event.currentTarget.setPointerCapture(event.pointerId);
      startRoll(index);
    } else if (padMode === 'slicer') {
      fireSlice(index);
    }
  };

  const handlePadPointerUp = (index: number) => {
    if (padMode === 'roll') endRoll();
  };

  return (
    <div className={`deck-padgrid flex min-h-0 min-w-0 flex-col ${compact ? 'gap-1' : 'gap-1.5'}`}>
      {/* Selettore modalita */}
      <div className="deck-pad-modes">
        {PAD_MODES.map((mode) => {
          const active = padMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => setPadMode(deckId, mode.id)}
              className={`deck-pad-mode overflow-hidden truncate rounded-md border px-1 leading-tight ${
                compact ? 'py-0 text-[7px]' : 'py-[1px] text-[8px]'
              } font-bold tracking-wider transition-colors ${
                active ? 'on-accent' : 'border-white/10 bg-white/5 text-white/55 hover:bg-white/10'
              }`}
              style={active ? { background: accent, borderColor: accent } : undefined}
            >
              {mode.label}
            </button>
          );
        })}
      </div>

      {/* 8 pad Hot Cue: 2x4 in 2-DECK, 4x2 in 4-DECK */}
      <div
        className={`deck-hotcue-grid ${compact ? 'deck-hotcue-grid-compact' : 'deck-hotcue-grid-large'}`}
        data-deck-hotcues={compact ? '4x2' : '2x4'}
      >
        {Array.from({ length: 8 }, (_, index) => {
          const active = isPadActive(index);
          return (
            <button
              key={index}
              type="button"
              onPointerDown={(event) => handlePadPointerDown(index, event)}
              onPointerUp={() => handlePadPointerUp(index)}
              onPointerCancel={endRoll}
              onPointerLeave={() => {
                if (padMode === 'roll' && heldRef.current === index) endRoll();
              }}
              onContextMenu={(event) => {
                if (padMode === 'cue') {
                  event.preventDefault();
                  clearHotCue(deckId, index);
                }
              }}
              className={`hw-pad3d deck-hotcue-pad flex min-w-0 flex-col items-center justify-center overflow-hidden ${active ? 'lit' : ''}`}
              style={
                active
                  ? {
                      color: accent,
                      boxShadow: `0 0 18px -2px ${accent}`,
                    }
                  : { color: 'color-mix(in srgb, var(--text) 75%, transparent)' }
              }
            >
              <div className="hw-pad-light" style={{ background: active ? accent : 'transparent' }} />
              {renderPadContent(index)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
