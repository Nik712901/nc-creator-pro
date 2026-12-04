import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { ClubFxEngine, type ClubFxId } from '@/engine/ClubFx';
import { TranceComposerFxEngine, type TranceComposerFxId } from '@/engine/TranceComposerFx';
import { GENRE_FX } from '@/engine/GenreFx';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';

interface ClubPad {
  id: ClubFxId;
  label: string;
  color: string;
  blinkMs: number;
}

interface TrancePad {
  id: TranceComposerFxId;
  label: string;
  color: string;
  blinkMs: number;
}

const CLUB_PADS: ClubPad[] = [
  { id: 'trance-riser', label: 'TRANCE RISER', color: '#00f3ff', blinkMs: 1550 },
  { id: 'house-pump', label: 'HOUSE PUMP', color: '#f59e0b', blinkMs: 680 },
  { id: 'techno-rumble', label: 'TECHNO RUMBLE', color: '#10b981', blinkMs: 1000 },
  { id: 'euphoria-sweep', label: 'EUPHORIA SWEEP', color: '#bc13fe', blinkMs: 1200 },
  { id: 'sub-impact', label: 'SUB IMPACT', color: '#f43f5e', blinkMs: 1000 },
  { id: 'cosmic-echo', label: 'COSMIC ECHO', color: '#38bdf8', blinkMs: 950 },
  { id: 'acid-zap', label: 'ACID ZAP', color: '#a3e635', blinkMs: 380 },
  { id: 'arena-crowd', label: 'ARENA CROWD', color: '#fb7185', blinkMs: 1500 },
  { id: 'vinyl-brake', label: 'VINYL BRAKE', color: '#f97316', blinkMs: 720 },
  { id: 'trance-gate', label: 'TRANCE GATE', color: '#22d3ee', blinkMs: 950 },
  { id: 'stutter', label: 'STUTTER 1/16', color: '#e879f9', blinkMs: 700 },
  { id: 'white-noise', label: 'WHITE NOISE', color: '#e2e8f0', blinkMs: 1050 },
];

const TRANCE_COMPOSER_PADS: TrancePad[] = [
  { id: 'trance-horn', label: 'TRANCE HORN', color: '#00f3ff', blinkMs: 950 },
  { id: 'uplift-arp', label: 'UPLIFT ARP', color: '#bc13fe', blinkMs: 900 },
  { id: 'angel-swell', label: 'ANGEL SWELL', color: '#f472b6', blinkMs: 1800 },
  { id: 'crystal-bell', label: 'CRYSTAL BELL', color: '#67e8f9', blinkMs: 1200 },
  { id: 'snare-roll', label: 'SNARE ROLL', color: '#f59e0b', blinkMs: 1100 },
  { id: 'rev-cymbal', label: 'REV CYMBAL', color: '#a3e635', blinkMs: 1400 },
  { id: '808-sub-dive', label: '808 SUB DIVE', color: '#f43f5e', blinkMs: 1250 },
  { id: 'psy-zap', label: 'PSY-ZAP', color: '#22d3ee', blinkMs: 350 },
];

type FxTab = 'club' | 'trance';

interface SpecialFxPanelProps {
  engine?: DJEngine;
  className?: string;
}

/**
 * Pannello SPECIAL FX inferiore con schede CLUB FX e TRANCE COMPOSER.
 * CLUB FX: 12 pad club sintetizzati Web Audio + pad FX grandi (prima: tastiera
 *          cromatica del Synth Spaziale C4-B4).
 * TRANCE COMPOSER: 8 effetti trance composer.
 */
export default function SpecialFxPanel({ engine, className }: SpecialFxPanelProps) {
  const fxRef = useRef<ClubFxEngine | null>(null);
  if (engine && !fxRef.current) fxRef.current = new ClubFxEngine(engine);
  const fx = fxRef.current;

  const tranceFxRef = useRef<TranceComposerFxEngine | null>(null);
  if (engine && !tranceFxRef.current) tranceFxRef.current = new TranceComposerFxEngine(engine);
  const tranceFx = tranceFxRef.current;

  const [tab, setTab] = useState<FxTab>('club');
  const [activePads, setActivePads] = useState<Partial<Record<ClubFxId, boolean>>>({});
  const [activeTrancePads, setActiveTrancePads] = useState<Partial<Record<TranceComposerFxId, boolean>>>({});
  const padTimersRef = useRef<Partial<Record<ClubFxId, number>>>({});
  const trancePadTimersRef = useRef<Partial<Record<TranceComposerFxId, number>>>({});

  useEffect(() => {
    const padTimers = padTimersRef.current;
    const tranceTimers = trancePadTimersRef.current;
    return () => {
      Object.values(padTimers).forEach((id) => {
        if (id !== undefined) window.clearTimeout(id);
      });
      Object.values(tranceTimers).forEach((id) => {
        if (id !== undefined) window.clearTimeout(id);
      });
    };
  }, []);

  const triggerPad = (pad: ClubPad) => {
    fx?.play(pad.id);
    setActivePads((prev) => (prev[pad.id] ? prev : { ...prev, [pad.id]: true }));

    const current = padTimersRef.current[pad.id];
    if (current !== undefined) window.clearTimeout(current);
    padTimersRef.current[pad.id] = window.setTimeout(() => {
      delete padTimersRef.current[pad.id];
      setActivePads((prev) => {
        if (!prev[pad.id]) return prev;
        const next = { ...prev };
        delete next[pad.id];
        return next;
      });
    }, pad.blinkMs);
  };

  const triggerTrancePad = (pad: TrancePad) => {
    tranceFx?.play(pad.id);
    setActiveTrancePads((prev) => (prev[pad.id] ? prev : { ...prev, [pad.id]: true }));

    const current = trancePadTimersRef.current[pad.id];
    if (current !== undefined) window.clearTimeout(current);
    trancePadTimersRef.current[pad.id] = window.setTimeout(() => {
      delete trancePadTimersRef.current[pad.id];
      setActiveTrancePads((prev) => {
        if (!prev[pad.id]) return prev;
        const next = { ...prev };
        delete next[pad.id];
        return next;
      });
    }, pad.blinkMs);
  };

  const triggerGenreFx = (engineId: ClubFxId, blinkMs: number) => {
    fx?.play(engineId);
    setActivePads((prev) => (prev[engineId] ? prev : { ...prev, [engineId]: true }));
    const current = padTimersRef.current[engineId];
    if (current !== undefined) window.clearTimeout(current);
    padTimersRef.current[engineId] = window.setTimeout(() => {
      delete padTimersRef.current[engineId];
      setActivePads((prev) => {
        if (!prev[engineId]) return prev;
        const next = { ...prev };
        delete next[engineId];
        return next;
      });
    }, blinkMs);
  };

  return (
    <div
      className={cn(
        'flex-1 flex flex-col gap-1 rounded-lg border border-white/10 bg-black/30 p-1.5 min-h-0 overflow-hidden',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-1 shrink-0">
        <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-widest text-spatial-cyan truncate">
          <Sparkles size={12} className="shrink-0" />
          Special FX
        </span>
        <span className="text-[6px] font-mono text-emerald-300/70 shrink-0">LIVE</span>
      </div>

      <div className="grid grid-cols-2 gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setTab('club')}
          className={cn(
            'min-h-0 rounded-md border px-2 py-1.5 text-xs font-extrabold uppercase tracking-wider transition-all',
            tab === 'club'
              ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/60 shadow-[0_0_10px_rgba(0,243,255,0.18)]'
              : 'bg-black/40 text-white/55 border-white/15 hover:text-white hover:border-white/30',
          )}
          aria-pressed={tab === 'club'}
        >
          🔥 CLUB FX
        </button>
        <button
          type="button"
          onClick={() => setTab('trance')}
          className={cn(
            'min-h-0 rounded-md border px-2 py-1.5 text-xs font-extrabold uppercase tracking-wider transition-all',
            tab === 'trance'
              ? 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/60 shadow-[0_0_10px_rgba(217,70,239,0.18)]'
              : 'bg-black/40 text-white/55 border-white/15 hover:text-white hover:border-white/30',
          )}
          aria-pressed={tab === 'trance'}
        >
          🎹 TRANCE COMPOSER
        </button>
      </div>

      {tab === 'club' ? (
        <>
          {/* Griglia 3 colonne × 4 righe: 12 effetti club istantanei */}
          <div className="grid grid-cols-3 grid-rows-4 gap-1 flex-1 min-h-0">
            {CLUB_PADS.map((pad) => {
              const on = Boolean(activePads[pad.id]);
              return (
                <button
                  key={pad.id}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    triggerPad(pad);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerPad(pad);
                    }
                  }}
                  className={cn(
                    'min-h-0 min-w-0 rounded border px-0.5 select-none touch-manipulation',
                    'flex items-center justify-center gap-0.5 font-black uppercase tracking-wider leading-none',
                    'transition-all duration-75 overflow-hidden',
                    on ? 'text-black active-hardware-blink' : 'text-white/70 hover:text-white',
                  )}
                  style={{
                    borderColor: on ? pad.color : `${pad.color}55`,
                    background: on
                      ? `linear-gradient(160deg, ${pad.color}, ${pad.color}cc)`
                      : `linear-gradient(160deg, ${pad.color}16, rgba(0,0,0,0.55))`,
                    boxShadow: on ? undefined : 'inset 0 1px 0 rgba(255,255,255,0.06)',
                    ['--blink-color' as string]: pad.color,
                  }}
                  aria-pressed={on}
                  aria-label={`Effetto club ${pad.label}`}
                  title={pad.label}
                >
                  <span
                    className="w-1 h-1 rounded-full shrink-0"
                    style={{
                      background: on ? 'rgba(0,0,0,0.65)' : pad.color,
                      boxShadow: on ? 'none' : `0 0 5px ${pad.color}`,
                    }}
                  />
                  <span className="text-[10px] font-extrabold leading-tight whitespace-normal break-words text-center">
                    {pad.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* PULSANTI FX GIGANTI: sostituiscono la vecchia tastiera del Synth
              Spaziale (C4-B4) con pad effetti grandi attivi in tempo reale. */}
          <div className="grid grid-cols-4 grid-rows-3 gap-1 shrink-0">
            {GENRE_FX.map((fxPad) => {
              const on = Boolean(activePads[fxPad.engineId]);
              const shortLabel = fxPad.label.split(/\s+/).slice(0, 2).join(' ');
              return (
                <button
                  key={fxPad.id}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    triggerGenreFx(fxPad.engineId, fxPad.blinkMs);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerGenreFx(fxPad.engineId, fxPad.blinkMs);
                    }
                  }}
                  className={cn(
                    'min-h-0 rounded border px-0.5 select-none touch-manipulation',
                    'flex items-center justify-center gap-0.5 font-black uppercase tracking-wider leading-none',
                    'transition-all duration-75 overflow-hidden text-center',
                    'h-9',
                    on ? 'text-black active-hardware-blink' : 'text-white/70 hover:text-white',
                  )}
                  style={{
                    borderColor: on ? fxPad.color : `${fxPad.color}55`,
                    background: on
                      ? `linear-gradient(160deg, ${fxPad.color}, ${fxPad.color}cc)`
                      : `linear-gradient(160deg, ${fxPad.color}16, rgba(0,0,0,0.55))`,
                    boxShadow: on ? undefined : 'inset 0 1px 0 rgba(255,255,255,0.06)',
                    ...(on ? ({ ['--blink-color' as string]: fxPad.color } as object) : {}),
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
                  <span className="text-[9px] font-extrabold leading-tight whitespace-normal break-words text-center">
                    {shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div className="grid grid-cols-4 grid-rows-2 gap-1 flex-1 min-h-0">
          {TRANCE_COMPOSER_PADS.map((pad) => {
            const on = Boolean(activeTrancePads[pad.id]);
            return (
              <button
                key={pad.id}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerTrancePad(pad);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerTrancePad(pad);
                  }
                }}
                className={cn(
                  'min-h-0 min-w-0 rounded border px-1 py-1 select-none touch-manipulation',
                  'flex items-center justify-center font-extrabold uppercase tracking-wider leading-tight',
                  'transition-all duration-75 overflow-hidden text-center',
                  on ? 'text-black active-hardware-blink' : 'text-white/85 hover:text-white',
                )}
                style={{
                  borderColor: on ? pad.color : `${pad.color}66`,
                  background: on
                    ? `linear-gradient(160deg, ${pad.color}, ${pad.color}cc)`
                    : `linear-gradient(160deg, ${pad.color}18, rgba(0,0,0,0.55))`,
                  boxShadow: on ? undefined : 'inset 0 1px 0 rgba(255,255,255,0.06)',
                  ['--blink-color' as string]: pad.color,
                }}
                aria-pressed={on}
                aria-label={`Effetto trance composer ${pad.label}`}
                title={pad.label}
              >
                <span className="text-xs font-extrabold leading-tight whitespace-normal break-words text-center">
                  {pad.label}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
