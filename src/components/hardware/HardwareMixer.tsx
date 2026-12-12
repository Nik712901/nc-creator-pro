import { useMemo } from 'react';
import { cn } from '@/utils/cn';
import HardwareKnob from './HardwareKnob';
import HardwareFader from './HardwareFader';
import HardwarePitchSlider from './HardwarePitchSlider';
import HardwareCrossfader from './HardwareCrossfader';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, ProDeckState } from '@/types';

interface HardwareMixerProps {
  engine?: DJEngine;
  deckKeys: DeckKey[];
  states: Record<DeckKey, ProDeckState>;
  crossfader: number;
  masterVolume: number;
  onChannelChange: (deckKey: DeckKey, patch: Partial<ProDeckState>) => void;
  onCrossfaderChange: (value: number) => void;
  onMasterVolumeChange: (value: number) => void;
  /** Deck accents */
  accents?: Record<DeckKey, string>;
  /** Altezza fader (default 180) */
  faderHeight?: number;
  /** Mostra pitch slider laterali */
  showPitchSliders?: boolean;
  /** Mostra master VU meter */
  showMasterVu?: boolean;
  /** HD REC attivo */
  isRecording?: boolean;
  /** Tempo registrazione */
  recordTime?: number;
  /** Callback toggle REC */
  onRecordToggle?: () => void;
  /** Callback cambio curva crossfader */
  onCrossfaderCurveChange?: (curve: 'linear' | 'dipped' | 'constant-power') => void;
  /** Video mode */
  video?: boolean;
  /** Video crossfader value */
  videoCrossfader?: number;
  /** Video crossfader change callback */
  onVideoCrossfaderChange?: (value: number) => void;
  /** Video transition type */
  videoTransition?: string;
  /** Video transition change callback */
  onVideoTransitionChange?: (transition: string) => void;
  /** Open video out callback */
  onOpenVideoOut?: () => void;
  /** Auto mix callback */
  onAutoMix?: () => void;
  /** Classe CSS */
  className?: string;
  /** Modalità compatta: lascia spazio al display playlist sopra il mixer. */
  compact?: boolean;
}

const DEFAULT_ACCENTS: Record<DeckKey, string> = {
  A: '#00f3ff',
  B: '#bc13fe',
  C: '#10b981',
  D: '#f59e0b',
};

const KNOB_CONFIG = [
  { key: 'filter' as const, label: 'FILTER', accent: '#10b981', min: 0, max: 100, defaultValue: 0, format: (v: number) => `${Math.round(v)}` },
  { key: 'gain' as const, label: 'GAIN', accent: '#fbbf24', min: 0, max: 100, defaultValue: 50, format: (v: number) => `${Math.round(v)}` },
  { key: 'high' as const, label: 'TREBLE', accent: '#f59e0b', min: 0, max: 24, defaultValue: 12, format: (v: number) => v === 12 ? '0' : `${v > 12 ? '+' : ''}${Math.round(v - 12)}` },
  { key: 'mid' as const, label: 'MID', accent: '#00f3ff', min: 0, max: 24, defaultValue: 12, format: (v: number) => v === 12 ? '0' : `${v > 12 ? '+' : ''}${Math.round(v - 12)}` },
  { key: 'low' as const, label: 'BASS', accent: '#bc13fe', min: 0, max: 24, defaultValue: 12, format: (v: number) => v === 12 ? '0' : `${v > 12 ? '+' : ''}${Math.round(v - 12)}` },
] as const;

export default function HardwareMixer({
  engine,
  deckKeys,
  states,
  crossfader,
  masterVolume,
  onChannelChange,
  onCrossfaderChange,
  onMasterVolumeChange,
  accents = DEFAULT_ACCENTS,
  faderHeight = 180,
  showPitchSliders = true,
  showMasterVu = true,
  isRecording = false,
  recordTime = 0,
  onRecordToggle,
  onCrossfaderCurveChange,
  className,
  compact = false,
}: HardwareMixerProps) {
  // Memoize knob handlers per performance
  const knobHandlers = useMemo(() => {
    const handlers: Record<string, (deckKey: DeckKey, value: number) => void> = {};
    KNOB_CONFIG.forEach(({ key, min, max }) => {
      handlers[key] = (deckKey: DeckKey, value: number) => {
        const clamped = Math.max(min, Math.min(max, value));
        const patch: Partial<ProDeckState> = {};
        if (key === 'filter') patch.filter = clamped;
        else if (key === 'gain') patch.gain = clamped;
        else if (key === 'high') patch.eq = { ...states[deckKey].eq, high: clamped };
        else if (key === 'mid') patch.eq = { ...states[deckKey].eq, mid: clamped };
        else if (key === 'low') patch.eq = { ...states[deckKey].eq, low: clamped };
        onChannelChange(deckKey, patch);
      };
    });
    return handlers;
  }, [onChannelChange, states]);

  return (
    <div
      className={cn('hw-mixer flex flex-col p-4', compact ? 'gap-2 p-2.5' : 'gap-4', className)}
      style={{
        background: `
          linear-gradient(180deg, #0a0f1d 0%, #0d1220 50%, #0a0f1d 100%),
          radial-gradient(ellipse at 50% 0%, rgba(0,243,255,0.03) 0%, transparent 50%),
          radial-gradient(ellipse at 50% 100%, rgba(188,19,254,0.03) 0%, transparent 50%)
        `,
        border: '1px solid #1a1a2e',
        borderRadius: '12px',
        boxShadow: `
          inset 0 1px 0 rgba(255,255,255,0.03),
          0 0 40px rgba(0,0,0,0.8),
          0 0 0 1px rgba(255,255,255,0.02)
        `,
      }}
      role="region"
      aria-label="Mixer Centrale Hardware"
    >
      {/* ========== ROW 1: KNOBS (FILTER, GAIN, TREBLE, MID, BASS) ========== */}
      <div className={cn('flex items-end justify-center border-b border-white/5', compact ? 'gap-3 pb-2' : 'gap-6 pb-4')}>
        {deckKeys.map((deckKey) => {
          const state = states[deckKey];
          const accent = accents[deckKey];
          return (
            <div
              key={`${deckKey}-knobs`}
              className={cn('flex flex-col items-center', compact ? 'gap-1' : 'gap-2')}
              style={{ minWidth: compact ? 132 : 200 }}
            >
              {/* Deck label */}
              <div className={cn('flex items-center gap-2', compact ? 'mb-0.5' : 'mb-2')}>
                <span
                  className="w-6 h-6 rounded flex items-center justify-center text-[10px] font-black text-black shrink-0"
                  style={{
                    background: accent,
                    boxShadow: `0 0 12px ${accent}88`,
                  }}
                >
                  {deckKey}
                </span>
                <span className="text-[10px] font-black uppercase tracking-widest text-white/60">CHANNEL</span>
              </div>

              {/* Knobs row */}
              <div className={cn('flex items-end', compact ? 'gap-1.5' : 'gap-3')}>
                {KNOB_CONFIG.map((knob) => {
                  let value: number;
                  if (knob.key === 'filter') value = state.filter;
                  else if (knob.key === 'gain') value = state.gain;
                  else if (knob.key === 'high') value = state.eq.high;
                  else if (knob.key === 'mid') value = state.eq.mid;
                  else value = state.eq.low;

                  return (
                    <HardwareKnob
                      key={`${deckKey}-${knob.key}`}
                      label={knob.label}
                      value={value}
                      onChange={(v) => knobHandlers[knob.key](deckKey, v)}
                      min={knob.min}
                      max={knob.max}
                      accent={knob.accent}
                      format={knob.format}
                      size={compact ? 40 : 52}
                      showValue
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* ========== ROW 2: CHANNEL FADERS + PITCH SLIDERS ========== */}
      <div className={cn('flex items-end justify-center', compact ? 'gap-4 pb-2' : 'gap-8 pb-4')}>
        {deckKeys.map((deckKey) => {
          const state = states[deckKey];
          const accent = accents[deckKey];
          const vuLevel = engine ? engine.getDeckLevel(deckKey) : undefined;

          return (
            <div
              key={`${deckKey}-channel`}
              className={cn('flex flex-col items-center', compact ? 'gap-1.5' : 'gap-3')}
            >
              {/* Pitch Slider laterale (sopra fader) */}
              {showPitchSliders && (
                <HardwarePitchSlider
                  value={state.pitch}
                  onChange={(v) => onChannelChange(deckKey, { pitch: v })}
                  min={-16}
                  max={16}
                  accent={accent}
                  trackWidth={compact ? 120 : 140}
                  height={compact ? 36 : 44}
                  label={`PITCH ${deckKey}`}
                  showValue
                  step={0.1}
                  scale={0.9}
                />
              )}

              {/* Channel Fader verticale */}
              <HardwareFader
                value={state.volume}
                onChange={(v) => onChannelChange(deckKey, { volume: v })}
                min={0}
                max={100}
                accent={accent}
                trackHeight={faderHeight}
                width={compact ? 34 : 44}
                label={deckKey}
                showValue
                scaleType="yellow-cyan"
                vuLevel={vuLevel}
              />
            </div>
          );
        })}

        {/* Master Section centrale */}
        <div className={cn('flex flex-col items-center border-x border-white/5', compact ? 'gap-1.5 px-2' : 'gap-3 px-4')}>
          {/* Master VU Meter */}
          {showMasterVu && engine && (
            <div className="flex flex-col items-center gap-1">
              <span className="text-[9px] font-black uppercase tracking-wider text-white/40">MASTER VU</span>
              <div className={cn('flex items-end gap-1.5', compact ? 'h-24' : 'h-48')}>
                {/* Left channel */}
                <div className="relative flex-1">
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-full rounded-t" style={{
                    background: 'linear-gradient(0deg, #00f3ff 0%, #00f3ff88 50%, transparent 100%)',
                    height: `${(engine.getMasterStereoLevel().left || 0) * 100}%`,
                    boxShadow: '0 0 12px #00f3ff, 0 0 24px #00f3ff88',
                    transition: 'height 30ms linear',
                  }} />
                </div>
                {/* Right channel */}
                <div className="relative flex-1">
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-full rounded-t" style={{
                    background: 'linear-gradient(0deg, #bc13fe 0%, #bc13fe88 50%, transparent 100%)',
                    height: `${(engine.getMasterStereoLevel().right || 0) * 100}%`,
                    boxShadow: '0 0 12px #bc13fe, 0 0 24px #bc13fe88',
                    transition: 'height 30ms linear',
                  }} />
                </div>
              </div>
              <div className="flex gap-4 text-[8px] font-mono text-white/40">
                <span>L</span>
                <span>R</span>
              </div>
            </div>
          )}

          {/* Master Fader */}
          <HardwareFader
            value={masterVolume}
            onChange={onMasterVolumeChange}
            min={0}
            max={100}
            accent="#00f3ff"
            trackHeight={Math.round(faderHeight * (compact ? 0.72 : 0.9))}
            width={compact ? 30 : 40}
            label="MASTER"
            showValue
            scaleType="yellow-cyan"
          />
        </div>
      </div>

      {/* ========== ROW 3: CROSSFADER ========== */}
      <div className={cn('border-t border-white/5', compact ? 'pt-2' : 'pt-4')}>
        <HardwareCrossfader
          value={crossfader}
          onChange={onCrossfaderChange}
          accentA={accents[deckKeys[0] ?? 'A']}
          accentB={accents[deckKeys[1] ?? 'B']}
          trackWidth={compact ? 280 : 400}
          height={compact ? 44 : 56}
          showLabels
          curve="constant-power"
          isRecording={isRecording}
          recordTime={recordTime}
          onRecordToggle={onRecordToggle}
          onCurveChange={onCrossfaderCurveChange}
        />
      </div>
    </div>
  );
}