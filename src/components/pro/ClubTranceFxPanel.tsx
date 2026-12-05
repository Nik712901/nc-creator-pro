import { useEffect, useRef, useState } from 'react';
import { Zap } from 'lucide-react';
import { ClubFxEngine, type ClubFxId } from '@/engine/ClubFx';
import { TranceComposerFxEngine, type TranceComposerFxId } from '@/engine/TranceComposerFx';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import { useInterfaceMode } from '@/context/InterfaceModeContext';

type ClubPad = { kind: 'club'; id: ClubFxId; label: string; color: string; blinkMs: number };
type TrancePad = { kind: 'trance'; id: TranceComposerFxId; label: string; color: string; blinkMs: number };
type FxPad = ClubPad | TrancePad;

const CLUB_PADS: ClubPad[] = [
  { kind: 'club', id: 'trance-riser', label: 'TRANCE RISER', color: '#00f3ff', blinkMs: 1550 },
  { kind: 'club', id: 'house-pump', label: 'HOUSE PUMP', color: '#f59e0b', blinkMs: 680 },
  { kind: 'club', id: 'techno-rumble', label: 'TECHNO RUMBLE', color: '#10b981', blinkMs: 1000 },
  { kind: 'club', id: 'euphoria-sweep', label: 'EUPHORIA SWEEP', color: '#bc13fe', blinkMs: 1200 },
  { kind: 'club', id: 'sub-impact', label: 'SUB IMPACT', color: '#f43f5e', blinkMs: 1000 },
  { kind: 'club', id: 'cosmic-echo', label: 'COSMIC ECHO', color: '#38bdf8', blinkMs: 950 },
  { kind: 'club', id: 'acid-zap', label: 'ACID ZAP', color: '#a3e635', blinkMs: 380 },
  { kind: 'club', id: 'arena-crowd', label: 'ARENA CROWD', color: '#fb7185', blinkMs: 1500 },
  { kind: 'club', id: 'vinyl-brake', label: 'VINYL BRAKE', color: '#f97316', blinkMs: 720 },
  { kind: 'club', id: 'trance-gate', label: 'TRANCE GATE', color: '#22d3ee', blinkMs: 950 },
  { kind: 'club', id: 'stutter', label: 'STUTTER 1/16', color: '#e879f9', blinkMs: 700 },
  { kind: 'club', id: 'white-noise', label: 'WHITE NOISE', color: '#e2e8f0', blinkMs: 1050 },
];

const TRANCE_PADS: TrancePad[] = [
  { kind: 'trance', id: 'trance-horn', label: 'TRANCE HORN', color: '#00f3ff', blinkMs: 950 },
  { kind: 'trance', id: 'uplift-arp', label: 'UPLIFT ARP', color: '#bc13fe', blinkMs: 900 },
  { kind: 'trance', id: 'angel-swell', label: 'ANGEL SWELL', color: '#f472b6', blinkMs: 1800 },
  { kind: 'trance', id: 'crystal-bell', label: 'CRYSTAL BELL', color: '#67e8f9', blinkMs: 1200 },
  { kind: 'trance', id: 'snare-roll', label: 'SNARE ROLL', color: '#f59e0b', blinkMs: 1100 },
  { kind: 'trance', id: 'rev-cymbal', label: 'REV CYMBAL', color: '#a3e635', blinkMs: 1400 },
  { kind: 'trance', id: '808-sub-dive', label: '808 SUB DIVE', color: '#f43f5e', blinkMs: 1250 },
  { kind: 'trance', id: 'psy-zap', label: 'PSY-ZAP', color: '#22d3ee', blinkMs: 350 },
];

const PADS: FxPad[] = [...CLUB_PADS, ...TRANCE_PADS];

interface ClubTranceFxPanelProps {
  engine?: DJEngine;
  className?: string;
}

/**
 * 20 EFFETTI CLUB & TRANCE: 12 pad club + 8 pad trance composer, tutti
 * sintetizzati in tempo reale via Web Audio. Pensato per la dock inferiore.
 */
export default function ClubTranceFxPanel({ engine, className }: ClubTranceFxPanelProps) {
  const { deviceClass } = useInterfaceMode();
  const isCompact = deviceClass === 'smartphone' || deviceClass === 'tablet';
  const clubRef = useRef<ClubFxEngine | null>(null);
  if (engine && !clubRef.current) clubRef.current = new ClubFxEngine(engine);
  const club = clubRef.current;

  const tranceRef = useRef<TranceComposerFxEngine | null>(null);
  if (engine && !tranceRef.current) tranceRef.current = new TranceComposerFxEngine(engine);
  const trance = tranceRef.current;

  const [activePads, setActivePads] = useState<Record<string, boolean>>({});
  const timersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach((id) => {
        if (id !== undefined) window.clearTimeout(id);
      });
    };
  }, []);

  const trigger = (pad: FxPad) => {
    if (pad.kind === 'club') void club?.play(pad.id);
    else void trance?.play(pad.id);

    setActivePads((prev) => (prev[pad.id] ? prev : { ...prev, [pad.id]: true }));
    const current = timersRef.current[pad.id];
    if (current !== undefined) window.clearTimeout(current);
    timersRef.current[pad.id] = window.setTimeout(() => {
      delete timersRef.current[pad.id];
      setActivePads((prev) => {
        if (!prev[pad.id]) return prev;
        const next = { ...prev };
        delete next[pad.id];
        return next;
      });
    }, pad.blinkMs);
  };

  return (
    <div className={cn('flex flex-col gap-1 min-h-0', isCompact ? 'overflow-auto' : 'overflow-hidden', className)}>
      <div className="flex items-center justify-between gap-1 shrink-0">
        <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-widest text-spatial-cyan truncate">
          <Zap size={12} className="shrink-0" />
          <span className="truncate">20 EFFETTI CLUB &amp; TRANCE</span>
        </span>
        <span className="text-[8px] font-mono text-emerald-300/70 shrink-0">LIVE</span>
      </div>

      <div className={cn(
        'grid gap-1 min-h-0',
        isCompact ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 auto-rows-min' : 'grid-cols-5 grid-rows-4 flex-1',
      )}>
        {PADS.map((pad) => {
          const on = Boolean(activePads[pad.id]);
          return (
            <button
              key={`${pad.kind}-${pad.id}`}
              type="button"
              onPointerDown={(event) => {
                event.preventDefault();
                trigger(pad);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  trigger(pad);
                }
              }}
              className={cn(
                'min-w-0 rounded border select-none touch-manipulation',
                'flex items-center justify-center gap-0.5 font-black uppercase tracking-wider leading-none',
                'transition-all duration-75 overflow-hidden text-center',
                isCompact ? 'min-h-9 px-1 py-1' : 'min-h-0 px-0.5',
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
              aria-label={`Effetto ${pad.kind} ${pad.label}`}
              title={`${pad.kind === 'club' ? 'CLUB' : 'TRANCE'} · ${pad.label}`}
            >
              <span
                className="w-1 h-1 rounded-full shrink-0"
                style={{
                  background: on ? 'rgba(0,0,0,0.65)' : pad.color,
                  boxShadow: on ? 'none' : `0 0 5px ${pad.color}`,
                }}
              />
              <span className={cn(
                'text-[9px] font-extrabold leading-tight text-center',
                isCompact ? 'whitespace-nowrap truncate' : 'whitespace-normal break-words',
              )}>
                {pad.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
