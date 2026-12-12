import { useCallback } from 'react';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, ProDeckState } from '@/types';

const LOOP_BEATS = [0.125, 0.25, 0.5, 1, 2, 4, 8, 16];
const LOOP_LABELS = ['1/8', '1/4', '1/2', '1', '2', '4', '8', '16'];

function formatLoop(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0.00s';
  return `${seconds.toFixed(2)}s`;
}

interface LoopBarHardwareProps {
  engine: DJEngine;
  deckKey: DeckKey;
  bpm: number;
  state: ProDeckState;
  onStateChange: (deckKey: DeckKey, patch: Partial<ProDeckState>) => void;
  /** Dimensione compatta */
  compact?: boolean;
}

export default function LoopBarHardware({
  engine,
  deckKey,
  bpm,
  state,
  onStateChange,
  compact = false,
}: LoopBarHardwareProps) {
  const beatSeconds = 60 / Math.max(1, bpm);
  const loopLength = state.loopIn !== null && state.loopOut !== null ? state.loopOut - state.loopIn : 0;

  const setLoop = useCallback((inPoint: number | null, outPoint: number | null, enabled: boolean, beats = state.loopBeats) => {
    onStateChange(deckKey, {
      loopIn: inPoint,
      loopOut: outPoint,
      isLooping: enabled,
      loopBeats: beats,
    });
    engine.setLoop(deckKey, inPoint, outPoint, enabled);
  }, [engine, deckKey, onStateChange, state.loopBeats]);

  const handleIn = useCallback(() => {
    const position = engine.getPosition(deckKey);
    setLoop(position, state.loopOut, false);
  }, [engine, deckKey, state.loopOut, setLoop]);

  const handleOut = useCallback(() => {
    if (state.isLooping) {
      setLoop(state.loopIn, state.loopOut, false);
      return;
    }
    const position = engine.getPosition(deckKey);
    const inPoint = state.loopIn ?? position;
    const outPoint = Math.max(position, inPoint + 0.1);
    setLoop(inPoint, outPoint, true);
  }, [engine, deckKey, state, setLoop]);

  const handleBeatLoop = useCallback((beats: number) => {
    const start = engine.getPosition(deckKey);
    setLoop(start, start + beats * beatSeconds, true, beats);
  }, [engine, deckKey, beatSeconds, setLoop]);

  const handleReloop = useCallback(() => {
    if (state.loopIn !== null && state.loopOut !== null) {
      setLoop(state.loopIn, state.loopOut, true);
    } else {
      handleBeatLoop(state.loopBeats || 4);
    }
  }, [state, setLoop, handleBeatLoop]);

  const handleLength = useCallback((factor: 0.5 | 2) => {
    const nextBeats = Math.max(0.125, Math.min(64, state.loopBeats * factor));
    if (state.loopIn !== null) {
      setLoop(state.loopIn, state.loopIn + nextBeats * beatSeconds, state.isLooping, nextBeats);
    } else {
      onStateChange(deckKey, { loopBeats: nextBeats });
    }
  }, [state, beatSeconds, onStateChange, deckKey, setLoop]);

  const btnBase = compact
    ? 'min-h-8 px-2 rounded text-[9px] font-black uppercase tracking-wider border transition-all active:scale-95 touch-manipulation'
    : 'min-h-10 px-3 rounded-lg text-xs font-black uppercase tracking-wider border transition-all active:scale-95 touch-manipulation';

  return (
    <div className={cn('flex items-center gap-1.5 px-2', compact ? 'h-10' : 'h-12')}>
      {/* LOOP label */}
      <span className="shrink-0 text-[9px] font-black uppercase tracking-widest text-white/40">
        LOOP
      </span>

      {/* IN button */}
      <button
        type="button"
        onClick={handleIn}
        className={cn(
          btnBase,
          'inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap',
          state.loopIn !== null
            ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/45 shadow-[0_0_8px_rgba(0,243,255,0.2)]'
            : 'text-white/55 border-white/10 bg-white/5 hover:text-white/85 hover:border-white/25'
        )}
        aria-label="Loop In"
        title="IN - Imposta punto d'ingresso loop"
      >
        <span style={{ fontSize: compact ? '10px' : '12px' }}>⏮</span>
        IN
      </button>

      {/* OUT button */}
      <button
        type="button"
        onClick={handleOut}
        className={cn(
          btnBase,
          'inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap',
          state.isLooping
            ? 'bg-amber-500/25 text-amber-300 border-amber-400/50 shadow-[0_0_10px_rgba(245,158,11,0.35)]'
            : 'text-white/55 border-white/10 bg-white/5 hover:text-white/85 hover:border-white/25'
        )}
        aria-label="Loop Out"
        title="OUT - Imposta punto d'uscita loop / Attiva loop"
      >
        <span style={{ fontSize: compact ? '10px' : '12px' }}>⏭</span>
        OUT
      </button>

      {/* RELOOP button */}
      <button
        type="button"
        onClick={handleReloop}
        className={cn(
          btnBase,
          'inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap',
          state.isLooping || state.loopIn !== null
            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/45 shadow-[0_0_8px_rgba(16,185,129,0.25)]'
            : 'text-white/55 border-white/10 bg-white/5 hover:text-white/85 hover:border-white/25'
        )}
        aria-label="Reloop"
        title="RELOOP - Riattiva ultimo loop"
      >
        <span style={{ fontSize: compact ? '10px' : '12px' }}>↻</span>
        RELOOP
      </button>

      {/* 1/2x - 2x buttons */}
      <button
        type="button"
        onClick={() => handleLength(0.5)}
        className={cn(btnBase, 'shrink-0 text-white/60 border-white/10 bg-white/5 hover:text-white/85')}
        aria-label="Dimezza loop"
        title="½ - Dimezza lunghezza loop"
      >
        ½
      </button>
      <button
        type="button"
        onClick={() => handleLength(2)}
        className={cn(btnBase, 'shrink-0 text-white/60 border-white/10 bg-white/5 hover:text-white/85')}
        aria-label="Raddoppia loop"
        title="2x - Raddoppia lunghezza loop"
      >
        2x
      </button>

      {/* Display loop attivo */}
      <div className="flex-1 min-w-0 flex items-center justify-end gap-2">
        <div className="text-right min-w-0">
          <div className={cn('font-extrabold font-mono leading-none', compact ? 'text-[10px]' : 'text-xs', state.isLooping ? 'text-amber-300' : 'text-white/40')}>
            {state.isLooping ? formatLoop(loopLength) : 'LOOP OFF'}
          </div>
          <div className={cn('font-extrabold font-mono leading-none text-white/30', compact ? 'text-[9px]' : 'text-[10px]')}>
            {state.loopBeats} BEAT
          </div>
        </div>

        {/* Beat selector grid */}
        <div className={cn('grid gap-0.5', compact ? 'grid-cols-8' : 'grid-cols-8')}>
          {LOOP_BEATS.map((beats, index) => {
            const active = state.isLooping && Math.abs(state.loopBeats - beats) < 0.001;
            return (
              <button
                key={beats}
                type="button"
                onClick={() => handleBeatLoop(beats)}
                className={cn(
                  'rounded border font-bold transition-all active:scale-95 touch-manipulation',
                  compact ? 'min-h-7 text-[9px]' : 'min-h-8 text-xs',
                  active
                    ? 'bg-amber-500/30 text-amber-200 border-amber-400/60 shadow-[0_0_8px_rgba(245,158,11,0.3)]'
                    : 'text-white/45 border-white/10 bg-white/[0.04] hover:text-white/80 hover:border-white/25'
                )}
                aria-pressed={active}
                title={`${LOOP_LABELS[index]} beat loop`}
              >
                {LOOP_LABELS[index]}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}