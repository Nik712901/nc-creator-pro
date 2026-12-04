import { ArrowDownToLine, ArrowUpFromLine, Repeat } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, ProDeckState } from '@/types';

const LOOP_BEATS = [0.125, 0.25, 0.5, 1, 2, 4, 8, 16];
const LOOP_LABELS = ['1/8', '1/4', '1/2', '1', '2', '4', '8', '16'];

function formatLoop(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0.00s';
  return `${seconds.toFixed(2)}s`;
}

interface LoopBarProps {
  engine: DJEngine;
  deckKey: DeckKey;
  bpm: number;
  state: ProDeckState;
  onStateChange: (deckKey: DeckKey, patch: Partial<ProDeckState>) => void;
  /** touch = pulsanti grandi, desktop = compatto. */
  touch?: boolean;
  className?: string;
}

export default function LoopBar({
  engine,
  deckKey,
  bpm,
  state,
  onStateChange,
  touch = false,
  className,
}: LoopBarProps) {
  const beatSeconds = 60 / Math.max(1, bpm);
  const loopLength = state.loopIn !== null && state.loopOut !== null ? state.loopOut - state.loopIn : 0;

  const setLoop = (inPoint: number | null, outPoint: number | null, enabled: boolean, beats = state.loopBeats) => {
    onStateChange(deckKey, {
      loopIn: inPoint,
      loopOut: outPoint,
      isLooping: enabled,
      loopBeats: beats,
    });
    engine.setLoop(deckKey, inPoint, outPoint, enabled);
  };

  const handleIn = () => {
    const position = engine.getPosition(deckKey);
    setLoop(position, state.loopOut, false);
  };

  const handleOut = () => {
    if (state.isLooping) {
      setLoop(state.loopIn, state.loopOut, false);
      return;
    }
    const position = engine.getPosition(deckKey);
    const inPoint = state.loopIn ?? position;
    const outPoint = Math.max(position, inPoint + 0.1);
    setLoop(inPoint, outPoint, true);
  };

  const handleBeatLoop = (beats: number) => {
    const start = engine.getPosition(deckKey);
    setLoop(start, start + beats * beatSeconds, true, beats);
  };

  const handleReloop = () => {
    if (state.loopIn !== null && state.loopOut !== null) {
      setLoop(state.loopIn, state.loopOut, true);
    } else {
      handleBeatLoop(state.loopBeats || 4);
    }
  };

  const handleLength = (factor: 0.5 | 2) => {
    const nextBeats = Math.max(0.125, Math.min(64, state.loopBeats * factor));
    if (state.loopIn !== null) {
      setLoop(state.loopIn, state.loopIn + nextBeats * beatSeconds, state.isLooping, nextBeats);
    } else {
      onStateChange(deckKey, { loopBeats: nextBeats });
    }
  };

  const buttonBase = touch
    ? 'min-h-11 px-2.5 rounded-lg text-xs font-extrabold uppercase tracking-wide border transition-all active:scale-95 touch-manipulation'
    : 'min-h-6 px-1 rounded text-xs font-extrabold uppercase tracking-wide border transition-all active:scale-95';

  return (
    <div className={cn('flex flex-col gap-1 min-w-0', className)}>
      <div className="flex items-center gap-1 min-w-0">
        <button
          type="button"
          onClick={handleIn}
          className={cn(
            buttonBase,
            'inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap',
            state.loopIn !== null
              ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/45'
              : 'text-white/55 border-white/10 bg-white/5 hover:text-white/85',
          )}
          aria-label="Loop In"
        >
          <ArrowDownToLine size={touch ? 13 : 10} />
          IN
        </button>
        <button
          type="button"
          onClick={handleOut}
          className={cn(
            buttonBase,
            'inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap',
            state.isLooping
              ? 'bg-amber-500/25 text-amber-300 border-amber-400/50 shadow-[0_0_10px_rgba(245,158,11,0.35)]'
              : 'text-white/55 border-white/10 bg-white/5 hover:text-white/85',
          )}
          aria-label="Loop Out"
        >
          <ArrowUpFromLine size={touch ? 13 : 10} />
          OUT
        </button>
        <button
          type="button"
          onClick={handleReloop}
          className={cn(
            buttonBase,
            'inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap',
            state.isLooping || state.loopIn !== null
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/45'
              : 'text-white/55 border-white/10 bg-white/5 hover:text-white/85',
          )}
          aria-label="Reloop"
        >
          <Repeat size={touch ? 13 : 10} />
          RELOOP
        </button>
        <button
          type="button"
          onClick={() => handleLength(0.5)}
          className={cn(buttonBase, 'shrink-0 text-white/60 border-white/10 bg-white/5')}
          aria-label="Dimezza loop"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => handleLength(2)}
          className={cn(buttonBase, 'shrink-0 text-white/60 border-white/10 bg-white/5')}
          aria-label="Raddoppia loop"
        >
          +
        </button>
        <div className="flex-1 min-w-0 text-right font-mono leading-none truncate">
          <span className={cn('font-extrabold', touch ? 'text-[11px]' : 'text-xs font-extrabold', state.isLooping ? 'text-amber-300' : 'text-white/40')}>
            {state.isLooping ? formatLoop(loopLength) : 'LOOP OFF'}
          </span>
          <span className={cn('block text-white/30', touch ? 'text-xs font-extrabold' : 'text-xs font-extrabold')}>
            {state.loopBeats} BEAT
          </span>
        </div>
      </div>
      <div className="grid grid-cols-8 gap-0.5">
        {LOOP_BEATS.map((beats, index) => {
          const active = state.isLooping && Math.abs(state.loopBeats - beats) < 0.001;
          return (
            <button
              key={beats}
              type="button"
              onClick={() => handleBeatLoop(beats)}
              className={cn(
                'rounded border font-bold transition-all active:scale-95',
                touch ? 'min-h-9 text-xs font-extrabold' : 'min-h-5 text-xs font-extrabold',
                active
                  ? 'bg-amber-500/30 text-amber-200 border-amber-400/60'
                  : 'text-white/45 border-white/10 bg-white/[0.04] hover:text-white/80',
              )}
              aria-pressed={active}
            >
              {LOOP_LABELS[index]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
