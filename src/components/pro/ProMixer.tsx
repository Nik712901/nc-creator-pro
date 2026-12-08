import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type TouchEvent as ReactTouchEvent } from 'react';
import { MonitorPlay, SlidersHorizontal, Wand2 } from 'lucide-react';
import ChannelStrip from './ChannelStrip';
import MechanicalFader from '@/components/common/MechanicalFader';
import TouchLevel from './TouchLevel';
import VuMeter from './VuMeter';
import SpecialFxPanel from './SpecialFxPanel';
import VideoCrossfader from '@/components/mixer/VideoCrossfader';
import { SamplerEngine, type SamplerId } from '@/engine/Sampler';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, ProDeckState, VideoTransition } from '@/types';

export const DECK_ACCENTS: Record<DeckKey, string> = {
  A: '#00f3ff',
  B: '#bc13fe',
  C: '#10b981',
  D: '#f59e0b',
};

const VIDEO_TRANSITIONS: { id: VideoTransition; label: string }[] = [
  { id: 'dissolve', label: 'Dissolvenza' },
  { id: 'cube', label: 'Cube' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'strobe', label: 'Strobe' },
  { id: 'spatial-ai', label: 'Visual Spaziale AI' },
];

const MASTER_FX_PADS: { id: SamplerId; label: string; color: string; blinkMs: number }[] = [
  { id: 'airhorn', label: 'AIRHORN', color: '#00f3ff', blinkMs: 650 },
  { id: 'siren', label: 'SIREN', color: '#f43f5e', blinkMs: 1200 },
  { id: 'drop', label: 'DROP', color: '#f59e0b', blinkMs: 780 },
  { id: 'riser', label: 'RISER', color: '#bc13fe', blinkMs: 1500 },
];

function formatMasterDb(volume: number): string {
  if (volume <= 0) return '-∞ dB';
  const db = 20 * Math.log10(Math.max(0.0001, volume / 100));
  return `${db >= 0 ? '+' : ''}${db.toFixed(1)} dB`;
}

interface ProMixerProps {
  engine?: DJEngine;
  deckKeys: DeckKey[];
  states: Record<DeckKey, ProDeckState>;
  crossfader: number;
  masterVolume: number;
  onChannelChange: (deckKey: DeckKey, patch: Partial<ProDeckState>) => void;
  onCrossfaderChange: (value: number) => void;
  onMasterVolumeChange: (value: number) => void;
  video?: boolean;
  videoCrossfader?: number;
  onVideoCrossfaderChange?: (value: number) => void;
  videoTransition?: VideoTransition;
  onVideoTransitionChange?: (transition: VideoTransition) => void;
  onOpenVideoOut?: () => void;
  onAutoMix?: () => void;
  /** Mixer centrale sottile della nuova consolle desktop. */
  slim?: boolean;
  className?: string;
}

export default function ProMixer({
  engine,
  deckKeys,
  states,
  crossfader,
  masterVolume,
  onChannelChange,
  onCrossfaderChange,
  onMasterVolumeChange,
  video = false,
  videoCrossfader = 0,
  onVideoCrossfaderChange,
  videoTransition = 'dissolve',
  onVideoTransitionChange,
  onOpenVideoOut,
  onAutoMix,
  slim = false,
  className,
}: ProMixerProps) {
  const { t } = useLanguage();
  const crossRef = useRef<HTMLDivElement>(null);
  const crossPointerRef = useRef<number | null>(null);
  const crossTouchRef = useRef(false);
  const [crossActive, setCrossActive] = useState(false);
  const crossHideRef = useRef<number | null>(null);
  const crossValueRef = useRef(crossfader);
  crossValueRef.current = crossfader;
  const [crossfaderFx, setCrossfaderFx] = useState<'off' | 'filter' | 'echo' | 'riser' | 'brake'>('off');
  const compact = useMediaQuery('(max-height: 860px)');
  const samplerRef = useRef<SamplerEngine | null>(null);
  if (engine && !samplerRef.current) samplerRef.current = new SamplerEngine(engine);
  const [activeMasterFx, setActiveMasterFx] = useState<Partial<Record<SamplerId, boolean>>>({});
  const masterFxTimersRef = useRef<Partial<Record<SamplerId, number>>>({});

  useEffect(() => {
    const masterTimers = masterFxTimersRef.current;
    return () => {
      Object.values(masterTimers).forEach((id) => {
        if (id !== undefined) window.clearTimeout(id);
      });
    };
  }, []);

  const triggerMasterFx = (fx: (typeof MASTER_FX_PADS)[number]) => {
    samplerRef.current?.play(fx.id);
    setActiveMasterFx((prev) => (prev[fx.id] ? prev : { ...prev, [fx.id]: true }));
    const current = masterFxTimersRef.current[fx.id];
    if (current !== undefined) window.clearTimeout(current);
    masterFxTimersRef.current[fx.id] = window.setTimeout(() => {
      delete masterFxTimersRef.current[fx.id];
      setActiveMasterFx((prev) => {
        if (!prev[fx.id]) return prev;
        const next = { ...prev };
        delete next[fx.id];
        return next;
      });
    }, fx.blinkMs);
  };

  useEffect(() => {
    if (!engine) return;
    const mode = crossfaderFx;
    const x = crossfader; // -1 = A, +1 = B
    // Quanto il deck e' "in uscita" (0 = pienamente in, 1 = pienamente fuori lato opposto)
    const outA = Math.max(0, x);      // A esce quando si va verso B
    const outB = Math.max(0, -x);     // B esce quando si va verso A
    const apply = (deck: DeckKey, outAmount: number) => {
      if (mode === 'off') return;
      if (mode === 'filter') {
        // Lowpass progressivo sul deck in uscita
        engine.setFilter(deck, Math.round(outAmount * 85));
        engine.setEchoStrength(deck, 0);
      } else if (mode === 'echo') {
        engine.setEchoStrength(deck, Math.round(outAmount * 75));
        engine.setFilter(deck, Math.round(outAmount * 20));
      } else if (mode === 'riser') {
        // Build-up: filtro + echo + un po' di drive
        engine.setFilter(deck, Math.round(outAmount * 55));
        engine.setEchoStrength(deck, Math.round(outAmount * 55));
        engine.setFX(deck, 2, Math.round(outAmount * 35)); // drive slot
      } else if (mode === 'brake') {
        // Brake feel: filtro forte + echo tail
        engine.setFilter(deck, Math.round(outAmount * 95));
        engine.setEchoStrength(deck, Math.round(outAmount * 45));
      }
    };
    // Applica solo ai primi due deck (crossfader A/B principale)
    const deckA = deckKeys[0] ?? 'A';
    const deckB = deckKeys[1] ?? 'B';
    apply(deckA, outA);
    apply(deckB, outB);
  }, [crossfader, crossfaderFx, deckKeys, engine]);

  // Quando si passa a OFF, resetta gli effetti modulati dal crossfader.
  useEffect(() => {
    if (!engine) return;
    if (crossfaderFx !== 'off') return;
    const deckA = deckKeys[0] ?? 'A';
    const deckB = deckKeys[1] ?? 'B';
    [deckA, deckB].forEach((deck) => {
      engine.setFilter(deck, 0);
      engine.setEchoStrength(deck, 0);
      // non resettiamo FX drive per non interferire con impostazioni manuali
    });
  }, [crossfaderFx, deckKeys, engine]);

  // Crossfader FX: applica effetto selezionato durante lo spostamento.
  useEffect(() => {
    if (!engine) return;
    const mode = crossfaderFx;
    const x = crossfader; // -1 = A, +1 = B
    const outA = Math.max(0, x);
    const outB = Math.max(0, -x);
    const apply = (deck: DeckKey, outAmount: number) => {
      if (mode === 'off') return;
      if (mode === 'filter') {
        engine.setFilter(deck, Math.round(outAmount * 85));
        engine.setEchoStrength(deck, 0);
      } else if (mode === 'echo') {
        engine.setEchoStrength(deck, Math.round(outAmount * 75));
        engine.setFilter(deck, Math.round(outAmount * 20));
      } else if (mode === 'riser') {
        engine.setFilter(deck, Math.round(outAmount * 55));
        engine.setEchoStrength(deck, Math.round(outAmount * 55));
        engine.setFX(deck, 2, Math.round(outAmount * 35));
      } else if (mode === 'brake') {
        engine.setFilter(deck, Math.round(outAmount * 95));
        engine.setEchoStrength(deck, Math.round(outAmount * 45));
      }
    };
    const deckA = (deckKeys[0] ?? 'A') as DeckKey;
    const deckB = (deckKeys[1] ?? 'B') as DeckKey;
    apply(deckA, outA);
    apply(deckB, outB);
  }, [crossfader, crossfaderFx, deckKeys, engine]);

  useEffect(() => {
    if (!engine) return;
    if (crossfaderFx !== 'off') return;
    const deckA = (deckKeys[0] ?? 'A') as DeckKey;
    const deckB = (deckKeys[1] ?? 'B') as DeckKey;
    [deckA, deckB].forEach((deck) => {
      engine.setFilter(deck, 0);
      engine.setEchoStrength(deck, 0);
    });
  }, [crossfaderFx, deckKeys, engine]);

  const showCrossBadge = () => {
    setCrossActive(true);
    if (crossHideRef.current !== null) window.clearTimeout(crossHideRef.current);
    crossHideRef.current = window.setTimeout(() => setCrossActive(false), 900);
  };

  useEffect(() => () => { if (crossHideRef.current !== null) window.clearTimeout(crossHideRef.current); }, []);

  const applyCrossFromClientX = (clientX: number) => {
    const el = crossRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(Math.max((clientX - rect.left) / Math.max(rect.width, 1), 0), 1);
    onCrossfaderChange(Math.round((ratio * 2 - 1) * 100) / 100);
  };

  useEffect(() => {
    const el = crossRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const step = e.shiftKey ? 0.005 : 0.02;
      const dir = e.deltaY < 0 ? 1 : -1;
      const next = Math.max(-1, Math.min(1, Math.round((crossValueRef.current + dir * step) * 1000) / 1000));
      onCrossfaderChange(next);
      showCrossBadge();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onCrossfaderChange]);

  const handleCrossPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if (crossPointerRef.current !== null) return;
    crossPointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setCrossActive(true);
    applyCrossFromClientX(e.clientX);
  };

  const handleCrossPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (crossPointerRef.current !== e.pointerId) return;
    applyCrossFromClientX(e.clientX);
  };

  const handleCrossPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (crossPointerRef.current !== e.pointerId) return;
    crossPointerRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    showCrossBadge();
  };

  const handleCrossTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    e.preventDefault();
    crossTouchRef.current = true;
    setCrossActive(true);
    const touch = e.changedTouches[0];
    if (touch) applyCrossFromClientX(touch.clientX);
  };

  const handleCrossTouchMove = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (!crossTouchRef.current) return;
    e.preventDefault();
    const touch = e.changedTouches[0];
    if (touch) applyCrossFromClientX(touch.clientX);
  };

  const handleCrossTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (!crossTouchRef.current) return;
    e.preventDefault();
    crossTouchRef.current = false;
    showCrossBadge();
  };

  const crossPercent = ((crossfader + 1) / 2) * 100;

  if (slim) {
    const eqFormat = (value: number) => (value === 12 ? '0' : `${value > 12 ? '+' : ''}${Math.round(value - 12)}`);
    const knobRows = deckKeys.map((deckKey) => {
      const state = states[deckKey];
      const accent = DECK_ACCENTS[deckKey];
      return (
        <div
          key={`${deckKey}-slim-knobs`}
          className="flex items-center gap-0.5 min-w-0 rounded-md border border-white/10 bg-black/25 px-0.5 py-0.5"
        >
          <span
            className="w-4 h-4 rounded flex items-center justify-center text-[9px] font-black text-black shrink-0"
            style={{ background: accent, boxShadow: `0 0 8px ${accent}55` }}
          >
            {deckKey}
          </span>
          <TouchLevel
            label="GAIN"
            value={state.gain}
            size={18}
            dense
            accent={accent}
            defaultValue={50}
            onChange={(value) => onChannelChange(deckKey, { gain: value })}
            format={(value) => `${Math.round(value)}`}
            className="flex-1 min-w-0"
          />
          <TouchLevel
            label="HIGH"
            value={state.eq.high}
            min={0}
            max={24}
            size={18}
            dense
            accent="#f59e0b"
            defaultValue={12}
            onChange={(value) => onChannelChange(deckKey, { eq: { ...state.eq, high: value } })}
            format={eqFormat}
            className="flex-1 min-w-0"
          />
          <TouchLevel
            label="MID"
            value={state.eq.mid}
            min={0}
            max={24}
            size={18}
            dense
            accent="#00f3ff"
            defaultValue={12}
            onChange={(value) => onChannelChange(deckKey, { eq: { ...state.eq, mid: value } })}
            format={eqFormat}
            className="flex-1 min-w-0"
          />
          <TouchLevel
            label="LOW"
            value={state.eq.low}
            min={0}
            max={24}
            size={18}
            dense
            accent="#bc13fe"
            defaultValue={12}
            onChange={(value) => onChannelChange(deckKey, { eq: { ...state.eq, low: value } })}
            format={eqFormat}
            className="flex-1 min-w-0"
          />
          <TouchLevel
            label="FILTER"
            value={state.filter}
            size={18}
            dense
            accent="#10b981"
            onChange={(value) => onChannelChange(deckKey, { filter: value })}
            format={(value) => `${Math.round(value)}`}
            className="flex-1 min-w-0"
          />
        </div>
      );
    });

    return (
      <div data-console-part="mixer" className={cn('deck-slot flex flex-col gap-1 p-1.5 min-h-0', className)}>
        <div className="flex items-center justify-between gap-1 shrink-0">
          <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-widest text-white/55">
            <SlidersHorizontal size={11} className="text-spatial-cyan" />
            Mixer
          </span>
          <span className="text-[9px] font-extrabold font-mono text-white/30">{deckKeys.length} CH</span>
        </div>

        <div className="flex flex-col gap-0.5 shrink-0 min-h-0">
          {knobRows}
        </div>

        <div className="flex-1 min-h-0 flex items-center justify-center gap-1 pt-0.5">
          {deckKeys.map((deckKey) => (
            <div key={`${deckKey}-slim-fader`} className="flex flex-col items-center gap-0.5 flex-1 min-w-0">
              <span
                className="text-[9px] font-black uppercase tracking-wider leading-none"
                style={{ color: DECK_ACCENTS[deckKey] }}
              >
                {deckKey}
              </span>
              <MechanicalFader
                value={states[deckKey].volume}
                min={0}
                max={100}
                onChange={(value) => onChannelChange(deckKey, { volume: value })}
                className="w-8"
                style={{ height: 'clamp(120px, 24vh, 200px)' }}
              />
              <span className="text-[9px] font-extrabold font-mono text-white/45 leading-none">
                {Math.round(states[deckKey].volume)}
              </span>
            </div>
          ))}

          {engine && (
            <div className="flex flex-col items-center gap-0.5 px-0.5 shrink-0 min-h-0">
              <span className="text-[8px] font-black uppercase tracking-wider text-white/35 leading-none">VU</span>
              <VuMeter
                stereo
                segments={18}
                getLevel={() => engine.getMasterStereoLevel().left}
                getLevelRight={() => engine.getMasterStereoLevel().right}
                active={engine.isAnyPlaying()}
                engine={engine}
                className="w-5 h-[clamp(120px,24vh,200px)]"
              />
              <span className="text-[8px] font-mono text-white/30 leading-none">L/R</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 pt-0.5">
          <span className="text-[8px] font-black uppercase tracking-wider text-white/35 shrink-0">MASTER</span>
          <input
            type="range"
            min={0}
            max={100}
            value={masterVolume}
            onChange={(event) => onMasterVolumeChange(Number(event.target.value))}
            className="flex-1 min-w-0 h-1 accent-cyan-400"
            aria-label="Volume master del mixer"
          />
          <span className="w-6 text-right text-[9px] font-extrabold font-mono text-spatial-cyan shrink-0">
            {Math.round(masterVolume)}
          </span>
        </div>

        <div className="pt-1 border-t border-white/10 shrink-0">
          <div className="flex items-center gap-1 mb-1">
            <span className="text-[8px] font-black uppercase tracking-wider text-white/35 shrink-0 mr-0.5">XFX</span>
            {(['off','filter','echo','riser','brake'] as const).map((mode) => {
              const active = crossfaderFx === mode;
              const label = mode === 'off' ? 'OFF' : mode === 'echo' ? 'ECHO' : mode.toUpperCase();
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setCrossfaderFx(mode)}
                  className={cn(
                    'px-1 py-[2px] rounded text-[7px] font-extrabold uppercase tracking-wide border transition-all active:scale-95 leading-none',
                    active
                      ? 'text-black border-amber-300 bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.55)]'
                      : 'text-white/55 border-white/10 bg-white/5 hover:text-white/85 hover:border-white/25',
                  )}
                  aria-pressed={active}
                  aria-label={`Crossfader FX ${label}`}
                  title={`Crossfader FX: ${label}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-extrabold text-white/40 w-2.5">A</span>
            <div
              ref={crossRef}
              className="relative flex-1 h-5 flex items-center cursor-grab active:cursor-grabbing touch-none select-none"
              onPointerDown={handleCrossPointerDown}
              onPointerMove={handleCrossPointerMove}
              onPointerUp={handleCrossPointerUp}
              onPointerCancel={handleCrossPointerUp}
              onLostPointerCapture={handleCrossPointerUp}
              onTouchStart={handleCrossTouchStart}
              onTouchMove={handleCrossTouchMove}
              onTouchEnd={handleCrossTouchEnd}
              onTouchCancel={handleCrossTouchEnd}
              role="slider"
              aria-label="Crossfader"
              aria-valuemin={-1}
              aria-valuemax={1}
              aria-valuenow={crossfader}
              tabIndex={0}
            >
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-black/70 border border-white/15 shadow-inner" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-px h-3 bg-white/20" />
              <div
                className="absolute top-1/2 -translate-y-1/2 w-7 h-4 rounded-sm bg-gradient-to-b from-slate-200 via-slate-400 to-slate-600 border border-white/70 shadow-[0_3px_10px_rgba(0,0,0,0.6)]"
                style={{ left: `calc(${crossPercent}% - 14px)` }}
              >
                <div className="absolute inset-x-1 top-1/2 -translate-y-1/2 h-px bg-black/50" />
              </div>
              {crossActive && (
                <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-6 z-20 px-1.5 py-0.5 rounded bg-black/90 border border-spatial-cyan/50 text-[9px] font-mono font-extrabold text-spatial-cyan whitespace-nowrap">
                  {crossfader === 0 ? t('mixer.center') : crossfader < 0 ? `A ${Math.round(Math.abs(crossfader) * 100)}%` : `B ${Math.round(crossfader * 100)}%`}
                </div>
              )}
            </div>
            <span className="text-[9px] font-extrabold text-white/40 w-2.5 text-right">B</span>
          </div>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[9px] font-extrabold font-mono text-white/30">
              {crossfader === 0 ? t('mixer.center') : crossfader < 0 ? `A ${Math.round(Math.abs(crossfader) * 100)}%` : `B ${Math.round(crossfader * 100)}%`}
            </span>
            {onAutoMix && (
              <button
                type="button"
                onClick={onAutoMix}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider text-spatial-cyan border border-spatial-cyan/40 bg-spatial-cyan/10 hover:bg-spatial-cyan/20 active:scale-95 transition-all"
                aria-label={t('mixer.autoMix')}
              >
                <Wand2 size={10} />
                {t('mixer.autoMix')}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div data-console-part="mixer" className={cn('deck-slot flex flex-col gap-1.5 p-2 min-h-0', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-widest text-white/60">
          <SlidersHorizontal size={12} className="text-spatial-cyan" />
          Mixer
        </span>
        <span className="text-xs font-extrabold font-mono text-white/35">{deckKeys.length} CH</span>
      </div>

      <div className="flex flex-col gap-1 min-h-0 shrink-0">
        {/* Manopole: GAIN / HIGH / MID / LOW / FILTER */}
        <div
          className={cn(
            'w-full grid min-w-0 shrink-0',
            deckKeys.length > 2 ? 'grid-cols-4 gap-1.5' : 'grid-cols-2 gap-3',
          )}
        >
          {deckKeys.map((deckKey) => (
            <ChannelStrip
              key={`${deckKey}-knobs`}
              deckKey={deckKey}
              accent={DECK_ACCENTS[deckKey]}
              state={states[deckKey]}
              compact={compact}
              dense={deckKeys.length > 2}
              section="knobs"
              onChange={onChannelChange}
              video={video}
              className="w-full min-w-0"
            />
          ))}
        </div>

        {/* Slider volumi A/B/C/D + MASTER, subito sotto le manopole */}
        <div className="flex items-start gap-3 min-h-0 min-w-0 shrink-0 border-t border-white/10 pt-0.5">
          <div className="flex items-start gap-1 flex-1 min-w-0">
            {deckKeys.map((deckKey) => (
              <ChannelStrip
                key={`${deckKey}-fader`}
                deckKey={deckKey}
                accent={DECK_ACCENTS[deckKey]}
                state={states[deckKey]}
                compact={compact}
                dense={deckKeys.length > 2}
                section="fader"
                onChange={onChannelChange}
                getLevel={engine ? () => engine.getDeckLevel(deckKey) : undefined}
                engine={engine}
                video={video}
                className="flex-1 min-w-0"
              />
            ))}
          </div>

          <div className="w-px self-stretch bg-white/10 shrink-0" />

          <div className="flex flex-col items-center gap-1 px-2 py-1 rounded-lg border border-white/10 bg-black/30 shrink-0 w-[clamp(156px,14vw,200px)] min-w-[156px]">
            <span className="text-xs font-extrabold uppercase tracking-wider text-white/45">Master</span>
            <div className="flex items-stretch justify-center gap-1.5 w-full flex-1 min-h-0">
              <MechanicalFader
                value={masterVolume}
                min={0}
                max={100}
                onChange={onMasterVolumeChange}
                className={cn('w-9 shrink-0', video ? 'h-40' : 'h-64')}
              />
              <div className={cn('flex flex-col gap-1 flex-1 min-w-0', video ? 'h-40' : 'h-64')}>
                <div className="shrink-0 rounded border border-spatial-cyan/35 bg-black/60 px-2 py-1 text-center">
                  <span className="block text-xs font-extrabold uppercase tracking-wide text-spatial-cyan leading-none">
                    MASTER {formatMasterDb(masterVolume)}
                  </span>
                </div>
                <div className="grid grid-rows-4 gap-1 flex-1 min-h-0">
                  {MASTER_FX_PADS.map((fx) => {
                    const on = Boolean(activeMasterFx[fx.id]);
                    return (
                      <button
                        key={fx.id}
                        type="button"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          triggerMasterFx(fx);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            triggerMasterFx(fx);
                          }
                        }}
                        className={cn(
                          'min-h-0 w-full rounded border px-1 flex items-center justify-center font-extrabold uppercase tracking-wider leading-none transition-all duration-75 select-none touch-manipulation',
                          on ? 'text-black active-hardware-blink' : 'text-white/80 hover:text-white',
                        )}
                        style={{
                          borderColor: on ? fx.color : `${fx.color}66`,
                          background: on
                            ? `linear-gradient(160deg, ${fx.color}, ${fx.color}cc)`
                            : `linear-gradient(160deg, ${fx.color}18, rgba(0,0,0,0.55))`,
                          boxShadow: on ? undefined : 'inset 0 1px 0 rgba(255,255,255,0.06)',
                          ['--blink-color' as string]: fx.color,
                        }}
                        aria-pressed={on}
                        aria-label={`Effetto master ${fx.label}`}
                      >
                        <span className="truncate text-xs font-extrabold leading-none">{fx.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <span className="text-xs font-extrabold font-mono text-spatial-cyan leading-none">{Math.round(masterVolume)}</span>
          </div>
        </div>
      </div>

      {/* Crossfader */}
      <div className="pt-1 border-t border-white/10 shrink-0">
        <div className="flex items-center gap-1.5 mb-1.5">
          <span className="text-[9px] font-black uppercase tracking-wider text-white/40 shrink-0 mr-1">{t('mixer.crossfaderFx')}</span>
          {(['off','filter','echo','riser','brake'] as const).map((mode) => {
            const active = crossfaderFx === mode;
            const label = mode === 'off' ? 'OFF' : mode === 'echo' ? 'ECHO OUT' : mode.toUpperCase();
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setCrossfaderFx(mode)}
                className={cn(
                  'px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wide border transition-all active:scale-95 leading-none',
                  active
                    ? 'text-black border-amber-300 bg-amber-300 shadow-[0_0_10px_rgba(252,211,77,0.55)]'
                    : 'text-white/55 border-white/10 bg-white/5 hover:text-white/85 hover:border-white/25',
                )}
                aria-pressed={active}
                aria-label={`Crossfader FX ${label}`}
                title={`Crossfader FX: ${label}`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-white/40 w-3">A</span>
          <div
            ref={crossRef}
            className="relative flex-1 h-6 flex items-center cursor-grab active:cursor-grabbing touch-none select-none"
            onPointerDown={handleCrossPointerDown}
            onPointerMove={handleCrossPointerMove}
            onPointerUp={handleCrossPointerUp}
            onPointerCancel={handleCrossPointerUp}
            onLostPointerCapture={handleCrossPointerUp}
            onTouchStart={handleCrossTouchStart}
            onTouchMove={handleCrossTouchMove}
            onTouchEnd={handleCrossTouchEnd}
            onTouchCancel={handleCrossTouchEnd}
            role="slider"
            aria-label="Crossfader"
            aria-valuemin={-1}
            aria-valuemax={1}
            aria-valuenow={crossfader}
            tabIndex={0}
          >
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2 rounded-full bg-black/70 border border-white/15 shadow-inner" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-px h-4 bg-white/20" />
            <div
              className="absolute top-1/2 -translate-y-1/2 w-8 h-5 rounded-sm bg-gradient-to-b from-slate-200 via-slate-400 to-slate-600 border border-white/70 shadow-[0_3px_10px_rgba(0,0,0,0.6)]"
              style={{ left: `calc(${crossPercent}% - 16px)` }}
            >
              <div className="absolute inset-x-1 top-1/2 -translate-y-1/2 h-px bg-black/50" />
            </div>
            {crossActive && (
              <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-6 z-20 px-1.5 py-0.5 rounded bg-black/90 border border-spatial-cyan/50 text-xs font-mono font-extrabold text-spatial-cyan whitespace-nowrap">
                {crossfader === 0 ? t('mixer.center') : crossfader < 0 ? `A ${Math.round(Math.abs(crossfader) * 100)}%` : `B ${Math.round(crossfader * 100)}%`}
              </div>
            )}
          </div>
          <span className="text-xs font-extrabold text-white/40 w-3 text-right">B</span>
        </div>
        <div className="flex items-center justify-between mt-0.5">
          <span className="text-xs font-extrabold font-mono text-white/30">
            {crossfader === 0 ? t('mixer.center') : crossfader < 0 ? `A ${Math.round(Math.abs(crossfader) * 100)}%` : `B ${Math.round(crossfader * 100)}%`}
          </span>
          {onAutoMix && (
            <button
              type="button"
              onClick={onAutoMix}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-extrabold uppercase tracking-wider text-spatial-cyan border border-spatial-cyan/40 bg-spatial-cyan/10 hover:bg-spatial-cyan/20 active:scale-95 transition-all"
              aria-label={t('mixer.autoMix')}
            >
              <Wand2 size={12} />
              {t('mixer.autoMix')}
            </button>
          )}
        </div>
      </div>

      {/* Pannello SPECIAL FX & SYNTH SPAZIALE nello spazio sotto il crossfader */}
      {!video && <SpecialFxPanel engine={engine} className="flex-1 min-h-0" />}

      {/* MASTER VIDEO OUT */}
      {video && (
        <div className="pt-1 border-t border-white/10 shrink-0">
          <div className="flex items-center justify-between mb-1">
            <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-white/50">
              <MonitorPlay size={12} className="text-spatial-cyan" />
              {t('mixer.videoOut')}
            </span>
            <button
              type="button"
              onClick={onOpenVideoOut}
              className="px-2 py-0.5 rounded text-xs font-extrabold uppercase tracking-wider text-spatial-cyan border border-spatial-cyan/40 bg-spatial-cyan/10 hover:bg-spatial-cyan/20 active:scale-95 transition-all"
              aria-label="Apri schermo esterno video"
            >
              Schermo Esterno (Pop-out)
            </button>
          </div>

          <div
            className="relative h-16 rounded-md border border-white/10 bg-black overflow-hidden"
            style={{
              background:
                'radial-gradient(circle at 30% 20%, rgba(0,243,255,0.25), transparent 55%), radial-gradient(circle at 75% 80%, rgba(188,19,254,0.30), transparent 55%)',
            }}
          >
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-xs font-extrabold uppercase tracking-[0.25em] text-white/50">{t('mixer.videoOut')}</span>
            </div>
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ animation: `spatial-${videoTransition === 'spatial-ai' ? 'ai' : videoTransition} 1.6s ease forwards` }}
            />
          </div>

          <div className="mt-1.5">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-white/50 font-extrabold uppercase tracking-wider">{t('mixer.videoCrossfader')}</span>
              <span className="text-xs font-extrabold font-mono text-white/40">
                {videoCrossfader === 0 ? t('mixer.center') : videoCrossfader < 0 ? 'L' : 'R'}
              </span>
            </div>
            <VideoCrossfader value={videoCrossfader} onChange={onVideoCrossfaderChange ?? (() => undefined)} />
          </div>

          <div className="mt-1.5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-white/50">Transizioni Visive</span>
            <div className="flex flex-wrap gap-1 mt-1">
              {VIDEO_TRANSITIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onVideoTransitionChange?.(option.id)}
                  className={cn(
                    'px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider border transition-all active:scale-95',
                    videoTransition === option.id
                      ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50'
                      : 'text-white/50 border-white/10 bg-white/5 hover:text-white/90',
                  )}
                  aria-pressed={videoTransition === option.id}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
