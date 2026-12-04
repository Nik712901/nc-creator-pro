import { useEffect, useRef, useState } from 'react';
import { SamplerEngine, type SamplerId } from '@/engine/Sampler';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey } from '@/types';

interface InstantFx {
  id: SamplerId;
  label: string;
  color: string;
  /** Durata approssimativa del suono: mantiene il LED acceso mentre suona. */
  blinkMs: number;
}

const INSTANT_FX: InstantFx[] = [
  { id: 'airhorn', label: 'AIRHORN', color: '#00f3ff', blinkMs: 650 },
  { id: 'laser', label: 'LASER', color: '#38bdf8', blinkMs: 380 },
  { id: 'riser', label: 'RISER', color: '#bc13fe', blinkMs: 1500 },
  { id: 'drop', label: 'DROP', color: '#f59e0b', blinkMs: 780 },
  { id: 'siren', label: 'SIREN', color: '#f43f5e', blinkMs: 1200 },
];

interface InstantFxBarProps {
  engine: DJEngine;
  deckKey: DeckKey;
  className?: string;
}

/**
 * Barra compatta di effetti sonori istantanei per la vista 4 Deck Desktop.
 * I suoni sono sintetizzati in tempo reale dal SamplerEngine (Web Audio API),
 * senza campioni esterni; il tasto lampeggia per tutta la durata del suono.
 */
export default function InstantFxBar({ engine, deckKey, className }: InstantFxBarProps) {
  const samplerRef = useRef<SamplerEngine | null>(null);
  if (!samplerRef.current) samplerRef.current = new SamplerEngine(engine);
  const sampler = samplerRef.current;

  const [active, setActive] = useState<Partial<Record<SamplerId, boolean>>>({});
  const timersRef = useRef<Partial<Record<SamplerId, number>>>({});

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach((id) => {
        if (id !== undefined) window.clearTimeout(id);
      });
    };
  }, []);

  const trigger = (fx: InstantFx) => {
    sampler.play(fx.id);
    setActive((prev) => (prev[fx.id] ? prev : { ...prev, [fx.id]: true }));

    const current = timersRef.current[fx.id];
    if (current !== undefined) window.clearTimeout(current);
    timersRef.current[fx.id] = window.setTimeout(() => {
      delete timersRef.current[fx.id];
      setActive((prev) => {
        if (!prev[fx.id]) return prev;
        const next = { ...prev };
        delete next[fx.id];
        return next;
      });
    }, fx.blinkMs);
  };

  return (
    <div
      className={cn('grid grid-cols-5 gap-1 w-full shrink-0', className)}
      aria-label={`Effetti sonori istantanei Deck ${deckKey}`}
    >
      {INSTANT_FX.map((fx) => {
        const on = Boolean(active[fx.id]);
        return (
          <button
            key={fx.id}
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              trigger(fx);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                trigger(fx);
              }
            }}
            className={cn(
              'hw-press relative min-w-0 h-[clamp(22px,3.2vh,30px)] rounded border',
              'flex flex-col items-center justify-center gap-0.5 select-none touch-manipulation',
              'font-black uppercase tracking-wider leading-none transition-all duration-75',
              on ? 'text-black active-hardware-blink' : 'text-white/65 hover:text-white',
            )}
            style={{
              borderColor: on ? fx.color : `${fx.color}66`,
              background: on
                ? `linear-gradient(160deg, ${fx.color}, ${fx.color}cc)`
                : `linear-gradient(160deg, ${fx.color}18, rgba(0,0,0,0.55))`,
              boxShadow: on ? undefined : `inset 0 1px 0 rgba(255,255,255,0.07)`,
              ['--blink-color' as string]: fx.color,
            }}
            aria-pressed={on}
            aria-label={`Effetto ${fx.label}`}
            title={`${fx.label} istantaneo`}
          >
            <span
              className="w-1 h-1 rounded-full shrink-0"
              style={{
                background: on ? 'rgba(0,0,0,0.6)' : fx.color,
                boxShadow: on ? 'none' : `0 0 6px ${fx.color}`,
              }}
            />
            <span className="truncate max-w-full px-0.5 text-[6px] leading-none">
              {fx.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
