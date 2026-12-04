import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { cn } from '@/utils/cn';
import { EQ10_FREQUENCIES, EQ10_MAX, EQ10_MIN, EQ10_PRESETS, NEUTRAL_EQ10 } from '@/utils/eq';
import type { DeckKey, ProDeckState } from '@/types';

interface EQBandFaderProps {
  frequency: number;
  gain: number;
  onChange: (gain: number) => void;
  touch?: boolean;
}

function EQBandFader({ frequency, gain, onChange, touch = false }: EQBandFaderProps) {
  const railRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);

  // Rotellina mouse (onWheel): shift = passo fine (0.1 dB), altrimenti 0.5 dB per tick.
  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const step = event.shiftKey ? 0.1 : 0.5;
      const dir = event.deltaY < 0 ? 1 : -1;
      const next = Math.max(EQ10_MIN, Math.min(EQ10_MAX, Math.round((gain + dir * step) * 10) / 10));
      onChange(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [gain, onChange]);

  const applyFromClientY = (clientY: number) => {
    const rail = railRef.current;
    if (!rail) return;
    const rect = rail.getBoundingClientRect();
    const ratio = Math.min(Math.max((clientY - rect.top) / Math.max(rect.height, 1), 0), 1);
    const next = EQ10_MAX - ratio * (EQ10_MAX - EQ10_MIN);
    onChange(Math.round(next * 10) / 10);
  };

  const handleDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== null) return;
    pointerRef.current = e.pointerId;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    applyFromClientY(e.clientY);
  };

  const handleMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    applyFromClientY(e.clientY);
  };

  const handleUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    pointerRef.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const percent = ((gain - EQ10_MIN) / (EQ10_MAX - EQ10_MIN)) * 100;
  const gainLabel = `${gain >= 0 ? '+' : ''}${gain.toFixed(0)} dB`;
  const label = frequency >= 1000 ? `${Math.round(frequency / 1000)}k` : `${frequency}`;

  return (
    <div className={cn('flex flex-col items-center min-w-0', touch ? 'gap-1' : 'gap-0.5')}>
      <span className={cn('font-mono font-extrabold leading-none tabular-nums', touch ? 'text-[11px]' : 'text-[10px]', gain > 0.1 ? 'text-emerald-300' : gain < -0.1 ? 'text-rose-300' : 'text-cyan-100')}>
        {gainLabel}
      </span>
      <div
        ref={railRef}
        role="slider"
        tabIndex={0}
        aria-label={`EQ ${frequency} Hz`}
        aria-valuemin={EQ10_MIN}
        aria-valuemax={EQ10_MAX}
        aria-valuenow={gain}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        onLostPointerCapture={handleUp}
        onDoubleClick={() => onChange(0)}
        className={cn(
          'relative w-6 h-16 rounded-sm bg-cyan-500/40 border border-cyan-300/30 overflow-visible touch-none select-none',
          dragging ? 'cursor-grabbing' : 'cursor-grab',
        )}
      >
        <div className="absolute inset-x-0 top-1/2 h-px bg-white/35 pointer-events-none" />
        <div
          className="absolute left-1/2 w-5 h-3 bg-white rounded shadow-md pointer-events-none"
          style={{ bottom: `${percent}%`, transform: 'translate(-50%, 50%)', boxShadow: '0 0 8px rgba(255,255,255,0.95), 0 2px 4px rgba(0,0,0,0.45)' }}
        />
      </div>
      <span className={cn('font-mono text-white/60 leading-none truncate', touch ? 'text-[10px] font-extrabold' : 'text-[9px] font-bold')}>{label}</span>
    </div>
  );
}

interface EQ10PanelProps {
  deckKeys: DeckKey[];
  activeDeck: DeckKey;
  onActiveDeckChange: (deckKey: DeckKey) => void;
  states: Record<DeckKey, ProDeckState>;
  onEQChange: (deckKey: DeckKey, gains: number[]) => void;
  touch?: boolean;
  className?: string;
}

export default function EQ10Panel({
  deckKeys,
  activeDeck,
  onActiveDeckChange,
  states,
  onEQChange,
  touch = false,
  className,
}: EQ10PanelProps) {
  const gains = useMemo<number[]>(
    () => EQ10_FREQUENCIES.map((_, index) => states[activeDeck]?.eq10?.[index] ?? 0),
    [states, activeDeck],
  );
  const accent: Record<DeckKey, string> = { A: '#00f3ff', B: '#bc13fe', C: '#10b981', D: '#f59e0b' };

  // Al montaggio del pannello (apertura del pannello EQ 10-BAND) lo stato parte subito da neutro:
  // tutte e 10 le bande vengono inizializzate immediatamente a 0 dB ([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).
  useEffect(() => {
    onEQChange(activeDeck, [...NEUTRAL_EQ10]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={cn('flex flex-col gap-2 min-h-0', className)}>
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className={cn('font-extrabold uppercase tracking-widest text-white/60 truncate', touch ? 'text-xs font-extrabold' : 'text-xs font-extrabold')}>
          🎚️ EQ 10-BAND
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {deckKeys.map((deckKey) => (
            <button
              key={deckKey}
              type="button"
              onClick={() => onActiveDeckChange(deckKey)}
              className={cn(
                'rounded font-black transition-all active:scale-95 border',
                touch ? 'w-9 h-9 text-sm' : 'w-6 h-6 text-xs font-extrabold',
                activeDeck === deckKey ? 'text-black border-white/50' : 'text-white/45 border-white/10 bg-white/5',
              )}
              style={activeDeck === deckKey ? { background: accent[deckKey] } : undefined}
              aria-pressed={activeDeck === deckKey}
            >
              {deckKey}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-end justify-between gap-1 min-w-0 overflow-x-auto pb-1">
        {EQ10_FREQUENCIES.map((frequency, index) => (
          <EQBandFader
            key={frequency}
            frequency={frequency}
            gain={gains[index] ?? 0}
            touch={touch}
            onChange={(value) => {
              const next = [...gains];
              next[index] = value;
              onEQChange(activeDeck, next);
            }}
          />
        ))}
      </div>

      <div className="flex flex-wrap gap-1">
        {EQ10_PRESETS.map((preset) => {
          const active = preset.gains.every((value, index) => Math.abs((gains[index] ?? 0) - value) < 0.2);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onEQChange(activeDeck, [...preset.gains])}
              className={cn(
                'rounded border font-extrabold uppercase tracking-wide transition-all active:scale-95',
                touch ? 'min-h-9 px-2.5 text-xs font-extrabold' : 'px-1.5 py-0.5 text-xs font-extrabold',
                active
                  ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50'
                  : 'text-white/50 border-white/10 bg-white/5 hover:text-white/85',
              )}
              aria-pressed={active}
            >
              {preset.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onEQChange(activeDeck, [...NEUTRAL_EQ10])}
          className={cn(
            'rounded border font-bold uppercase tracking-wide text-white/50 border-white/10 bg-white/5 hover:text-white/85 active:scale-95 transition-all',
            touch ? 'min-h-9 px-2.5 text-xs font-extrabold' : 'px-1.5 py-0.5 text-xs font-extrabold',
          )}
        >
          Reset
        </button>
      </div>
    </div>
  );
}
