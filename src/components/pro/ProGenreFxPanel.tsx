import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { ClubFxEngine, type ClubFxId } from '@/engine/ClubFx';
import { GENRE_FX } from '@/engine/GenreFx';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';

interface ProGenreFxPanelProps {
  engine?: DJEngine;
  className?: string;
}

/**
 * PRO DJ SPATIAL & GENRE FX: pannello desktop che sostituisce il vecchio
 * mini-sequencer nella colonna destra. 12 pad di effetti di genere con trigger
 * sintetizzati in tempo reale.
 */
export default function ProGenreFxPanel({ engine, className }: ProGenreFxPanelProps) {
  const fxRef = useRef<ClubFxEngine | null>(null);
  if (engine && !fxRef.current) fxRef.current = new ClubFxEngine(engine);
  const fx = fxRef.current;

  const [activePads, setActivePads] = useState<Record<string, boolean>>({});
  const padTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = padTimersRef.current;
    return () => {
      Object.values(timers).forEach((id) => {
        if (id !== undefined) window.clearTimeout(id);
      });
    };
  }, []);

  const triggerPad = (id: ClubFxId, blinkMs: number) => {
    if (!fx) return;
    void fx.play(id);
    setActivePads((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
    const current = padTimersRef.current[id];
    if (current !== undefined) window.clearTimeout(current);
    padTimersRef.current[id] = window.setTimeout(() => {
      delete padTimersRef.current[id];
      setActivePads((prev) => {
        if (!prev[id]) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }, blinkMs);
  };

  return (
    <div className={cn('deck-slot flex flex-col gap-1 p-2 min-h-0 overflow-hidden', className)}>
      <div className="flex items-center justify-between gap-1 shrink-0">
        <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-widest text-spatial-cyan truncate">
          <Sparkles size={12} className="shrink-0" />
          <span className="truncate">PRO DJ SPATIAL &amp; GENRE FX</span>
        </span>
        <span className="text-[6px] font-mono text-emerald-300/70 shrink-0">LIVE</span>
      </div>

      {/* Griglia 12 pad effetti di genere: 3 colonne x 4 righe, pad grandi. */}
      <div className="grid grid-cols-3 grid-rows-4 gap-1 flex-1 min-h-0">
        {GENRE_FX.map((fxPad) => {
          const on = Boolean(activePads[fxPad.id]);
          return (
            <button
              key={fxPad.id}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                triggerPad(fxPad.engineId, fxPad.blinkMs);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  triggerPad(fxPad.engineId, fxPad.blinkMs);
                }
              }}
              className={cn(
                'min-h-0 min-w-0 rounded border px-0.5 select-none touch-manipulation',
                'flex items-center justify-center gap-0.5 font-black uppercase tracking-wider leading-none',
                'transition-all duration-75 overflow-hidden text-center',
                on ? 'text-black active-hardware-blink' : 'text-white/70 hover:text-white',
              )}
              style={{
                borderColor: on ? fxPad.color : `${fxPad.color}55`,
                background: on
                  ? `linear-gradient(160deg, ${fxPad.color}, ${fxPad.color}cc)`
                  : `linear-gradient(160deg, ${fxPad.color}16, rgba(0,0,0,0.55))`,
                boxShadow: on ? undefined : 'inset 0 1px 0 rgba(255,255,255,0.06)',
              }}
              aria-pressed={on}
              aria-label={`Effetto genre ${fxPad.label}`}
              title={fxPad.label}
            >
              <span
                className="w-1 h-1 rounded-full shrink-0"
                style={{
                  background: on ? 'rgba(0,0,0,0.65)' : fxPad.color,
                  boxShadow: on ? 'none' : `0 0 5px ${fxPad.color}`,
                }}
              />
              <span className="text-[11px] font-extrabold leading-tight whitespace-normal break-words text-center">
                {fxPad.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
