import { useEffect, useMemo, useRef, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import JogWheel from '@/components/dj/JogWheel';
import PitchSlider from '@/components/dj/PitchSlider';
import MechanicalFader from '@/components/common/MechanicalFader';
import TouchCrossfader from '@/components/touch/TouchCrossfader';
import WaveformRow from '@/components/pro/WaveformRow';
import { ClubFxEngine, type ClubFxId } from '@/engine/ClubFx';
import { TranceComposerFxEngine, type TranceComposerFxId } from '@/engine/TranceComposerFx';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, DeckTrack, JogMode, ProDeckState } from '@/types';

interface ClassicProViewProps {
  engine: DJEngine;
  deckKeys: DeckKey[];
  states: Record<DeckKey, ProDeckState>;
  tracks: Record<DeckKey, DeckTrack | null>;
  bpmFor: (deckKey: DeckKey) => number;
  onDeckChange: (deckKey: DeckKey, patch: Partial<ProDeckState>) => void;
  onSync: (deckKey: DeckKey) => void;
  crossfader: number;
  onCrossfaderChange: (value: number) => void;
  masterVolume: number;
  onMasterVolumeChange: (value: number) => void;
  className?: string;
}

type CenterTab = 'mixer' | 'waveforms' | 'pads';
type FlipMode = 'stems' | 'cues' | 'fx' | 'eq';
type CrossfaderFx = 'off' | 'filter' | 'echo' | 'riser' | 'brake';

const MAGIC_CUES = [
  { label: 'INTRO', color: '#22d3ee' },
  { label: 'VERSE', color: '#60a5fa' },
  { label: 'BUILDUP', color: '#f59e0b' },
  { label: 'DROP 1', color: '#f43f5e' },
  { label: 'BREAK', color: '#a78bfa' },
  { label: 'BUILD 2', color: '#fb923c' },
  { label: 'DROP 2', color: '#ef4444' },
  { label: 'OUTRO', color: '#34d399' },
] as const;

const CLUB_PADS: Array<{ kind: 'club'; id: ClubFxId; label: string; color: string }> = [
  { kind: 'club', id: 'trance-riser', label: 'RISER', color: '#00f3ff' },
  { kind: 'club', id: 'house-pump', label: 'PUMP', color: '#f59e0b' },
  { kind: 'club', id: 'techno-rumble', label: 'RUMBLE', color: '#10b981' },
  { kind: 'club', id: 'euphoria-sweep', label: 'SWEEP', color: '#bc13fe' },
  { kind: 'club', id: 'sub-impact', label: 'SUB', color: '#38bdf8' },
  { kind: 'club', id: 'white-noise', label: 'NOISE', color: '#e879f9' },
  { kind: 'club', id: 'stutter', label: 'STUTTER', color: '#fb7185' },
  { kind: 'club', id: 'vinyl-brake', label: 'BRAKE', color: '#a3e635' },
];

const TRANCE_PADS: Array<{ kind: 'trance'; id: TranceComposerFxId; label: string; color: string }> = [
  { kind: 'trance', id: 'trance-horn', label: 'HORN', color: '#f472b6' },
  { kind: 'trance', id: 'uplift-arp', label: 'ARP', color: '#22d3ee' },
  { kind: 'trance', id: 'angel-swell', label: 'ANGEL', color: '#c084fc' },
  { kind: 'trance', id: 'crystal-bell', label: 'BELL', color: '#34d399' },
  { kind: 'trance', id: 'snare-roll', label: 'SNARE', color: '#fbbf24' },
  { kind: 'trance', id: 'rev-cymbal', label: 'REV CYM', color: '#fb7185' },
  { kind: 'trance', id: 'psy-zap', label: 'PSY ZAP', color: '#818cf8' },
  { kind: 'trance', id: 'snare-roll', label: 'ROLL', color: '#f9a8d4' },
];

const PIANO_NOTES: Array<{ label: string; freq: number }> = [
  { label: 'C', freq: 261.63 },
  { label: 'D', freq: 293.66 },
  { label: 'E', freq: 329.63 },
  { label: 'G', freq: 392.0 },
];

const STEMS: Array<{ id: 'vocal' | 'instr' | 'bass' | 'kick'; label: string; color: string }> = [
  { id: 'vocal', label: 'VOCAL', color: '#00f3ff' },
  { id: 'instr', label: 'INSTR', color: '#bc13fe' },
  { id: 'bass', label: 'BASS', color: '#10b981' },
  { id: 'kick', label: 'KICK', color: '#f59e0b' },
];

function deckAccent(deckKey: DeckKey): string {
  if (deckKey === 'A') return '#00f3ff';
  if (deckKey === 'B') return '#bc13fe';
  if (deckKey === 'C') return '#10b981';
  return '#f59e0b';
}

export default function ClassicProView({
  engine,
  deckKeys,
  states,
  tracks,
  bpmFor,
  onDeckChange,
  onSync,
  crossfader,
  onCrossfaderChange,
  masterVolume,
  onMasterVolumeChange,
  className,
}: ClassicProViewProps) {
  const { t } = useLanguage();
  const pair = deckKeys.slice(0, 2);
  const [centerTab, setCenterTab] = useState<CenterTab>('mixer');
  const [selectedDeck, setSelectedDeck] = useState<DeckKey>(pair[0] ?? 'A');
  const [flippedDeck, setFlippedDeck] = useState<DeckKey | null>(null);
  const [flipMode, setFlipMode] = useState<FlipMode>('stems');
  const [crossfaderFx, setCrossfaderFx] = useState<CrossfaderFx>('off');
  const [fxOpen, setFxOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const [jogSize, setJogSize] = useState(220);
  const bendRef = useRef<Record<string, number>>({ A: 0, B: 0 });

  const club = useMemo(() => new ClubFxEngine(engine), [engine]);
  const trance = useMemo(() => new TranceComposerFxEngine(engine), [engine]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((value) => value + 1), 220);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const calc = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const center = Math.min(320, Math.max(220, width * 0.32));
      const byWidth = Math.floor((width - center - 20) / 2) - 16;
      const byHeight = height - 48 - 96 - 150;
      setJogSize(Math.max(120, Math.min(280, byWidth, byHeight)));
    };
    calc();
    window.addEventListener('resize', calc);
    window.addEventListener('orientationchange', calc);
    return () => {
      window.removeEventListener('resize', calc);
      window.removeEventListener('orientationchange', calc);
    };
  }, []);

  // Crossfader FX: filtro/echo/riser/brake applicati ai due deck.
  useEffect(() => {
    if (crossfaderFx === 'off') return;
    const outA = Math.max(0, crossfader);
    const outB = Math.max(0, -crossfader);
    const apply = (deck: DeckKey, amount: number) => {
      if (crossfaderFx === 'filter') {
        engine.setFilter(deck, Math.round(amount * 85));
        engine.setEchoStrength(deck, 0);
      } else if (crossfaderFx === 'echo') {
        engine.setEchoStrength(deck, Math.round(amount * 75));
        engine.setFilter(deck, Math.round(amount * 20));
      } else if (crossfaderFx === 'riser') {
        engine.setFilter(deck, Math.round(amount * 55));
        engine.setEchoStrength(deck, Math.round(amount * 55));
        engine.setFX(deck, 2, Math.round(amount * 35));
      } else {
        engine.setFilter(deck, Math.round(amount * 95));
        engine.setEchoStrength(deck, Math.round(amount * 45));
      }
    };
    apply(pair[0] ?? 'A', outA);
    apply(pair[1] ?? 'B', outB);
  }, [crossfader, crossfaderFx, engine, pair]);

  useEffect(() => {
    if (crossfaderFx !== 'off') return;
    pair.forEach((deck) => {
      engine.setFilter(deck, 0);
      engine.setEchoStrength(deck, 0);
    });
  }, [crossfaderFx, engine, pair]);

  const playNote = (freq: number) => {
    try {
      const ctx = engine.getContext();
      const out = engine.getMasterInput();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.2, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.6);
    } catch {
      // Audio ctx non sbloccato.
    }
  };

  const handlePlay = async (deckKey: DeckKey) => {
    if (states[deckKey].isPlaying) {
      engine.pause(deckKey);
      onDeckChange(deckKey, { isPlaying: false });
      return;
    }
    if (engine.getDuration(deckKey) <= 0) return;
    const started = await engine.play(deckKey);
    if (started) onDeckChange(deckKey, { isPlaying: true, isCue: false });
  };

  const handleCue = (deckKey: DeckKey) => {
    const state = states[deckKey];
    if (!state.isCue) {
      const cuePoint = engine.getPosition(deckKey);
      engine.setCuePoint(deckKey, cuePoint);
      onDeckChange(deckKey, { isCue: true, cueOffset: cuePoint });
      if (!state.isPlaying && engine.getDuration(deckKey) > 0) {
        engine.seek(deckKey, cuePoint);
        void engine.play(deckKey).then((started) => {
          if (started) onDeckChange(deckKey, { isPlaying: true });
        });
      }
      return;
    }
    onDeckChange(deckKey, { isCue: false });
    if (state.isPlaying) {
      engine.seek(deckKey, engine.getCuePoint(deckKey));
      void engine.unlock();
    }
  };

  const jumpToCue = (deckKey: DeckKey, index: number) => {
    const state = states[deckKey];
    const existing = state.hotCues[index];
    const position = engine.getPosition(deckKey);
    const target = existing ?? position;
    if (existing === null || existing === undefined) {
      const next = [...state.hotCues];
      next[index] = position;
      onDeckChange(deckKey, { hotCues: next });
    }
    engine.seek(deckKey, target);
    if (!state.isPlaying && engine.getDuration(deckKey) > 0) {
      void engine.play(deckKey).then((started) => {
        if (started) onDeckChange(deckKey, { isPlaying: true });
      });
    }
  };

  const jogHandlers = (deckKey: DeckKey) => ({
    onJogStart: (mode: JogMode) => {
      bendRef.current[deckKey] = 0;
      if (mode === 'vinyl') engine.beginScratch(deckKey);
      else engine.setPitchBend(deckKey, 0);
    },
    onJogMove: (delta: number, mode: JogMode) => {
      if (mode === 'vinyl') {
        const beat = 60 / Math.max(1, bpmFor(deckKey));
        engine.scratchTo(deckKey, engine.getPosition(deckKey) + delta * beat * 0.55, delta > 0 ? 1 : -1);
      } else {
        const next = Math.max(-0.24, Math.min(0.24, (bendRef.current[deckKey] ?? 0) + delta * 1.4));
        bendRef.current[deckKey] = next;
        engine.setPitchBend(deckKey, next);
      }
    },
    onJogEnd: (mode: JogMode) => {
      if (mode === 'vinyl') engine.endScratch(deckKey, true);
      else {
        bendRef.current[deckKey] = 0;
        engine.setPitchBend(deckKey, 0);
      }
    },
    onCenterClick: () => {
      void handlePlay(deckKey);
    },
    onCenterDoubleClick: () => {
      engine.pause(deckKey);
      engine.seek(deckKey, 0);
      onDeckChange(deckKey, { isPlaying: false, isCue: false });
    },
  });

  const setEq = (deckKey: DeckKey, band: 'low' | 'mid' | 'high', value: number) => {
    const next = { ...states[deckKey].eq, [band]: value };
    onDeckChange(deckKey, { eq: next });
  };

  const renderFlipPanel = (deckKey: DeckKey) => {
    const state = states[deckKey];
    return (
      <div
        className="flex min-h-0 flex-1 flex-col gap-1.5 rounded-xl border border-white/12 bg-[#0a0f1d] p-1.5"
        data-testid={`deck-flip-panel-${deckKey}`}
      >
        <div className="flex shrink-0 items-center gap-1">
          <span className="flex min-w-0 flex-1 items-center gap-1 text-[9px] font-black uppercase tracking-wider text-white/60">
            <SlidersHorizontal size={12} className="shrink-0 text-spatial-cyan" />
            <span className="truncate">{t('classic.deckTools')} {deckKey}</span>
          </span>
          <button
            type="button"
            onClick={() => setFlippedDeck(null)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/70 active:scale-95"
            aria-label={t('classic.close')}
            data-testid={`deck-flip-close-${deckKey}`}
          >
            <X size={14} />
          </button>
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-1">
          {(
            [
              { id: 'stems', label: t('classic.stems') },
              { id: 'cues', label: t('classic.hotCues') },
              { id: 'fx', label: t('classic.fxClub') },
              { id: 'eq', label: t('classic.eq') },
            ] as Array<{ id: FlipMode; label: string }>
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setFlipMode(mode.id)}
              aria-pressed={flipMode === mode.id}
              className={cn(
                'min-h-8 rounded-md border px-1 text-[8px] font-black uppercase tracking-wider active:scale-95',
                flipMode === mode.id
                  ? 'border-spatial-cyan/60 bg-spatial-cyan/15 text-spatial-cyan'
                  : 'border-white/10 bg-white/5 text-white/50',
              )}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {flipMode === 'stems' && (
            <div className="grid grid-cols-2 gap-1">
              {STEMS.map((stem) => {
                const active = Boolean(state.stems[stem.id]);
                return (
                  <button
                    key={stem.id}
                    type="button"
                    onClick={() => {
                      const next = !state.stems[stem.id];
                      if (stem.id === 'vocal') engine.setVocalIsolation(deckKey, next);
                      onDeckChange(deckKey, { stems: { ...state.stems, [stem.id]: next } });
                    }}
                    className={cn(
                      'min-h-11 rounded-lg border text-[9px] font-black uppercase tracking-wider active:scale-95',
                      active ? 'text-black' : 'border-white/12 bg-white/5 text-white/45',
                    )}
                    style={active ? { background: stem.color, borderColor: stem.color } : undefined}
                    aria-pressed={active}
                  >
                    {stem.label}
                  </button>
                );
              })}
            </div>
          )}

          {flipMode === 'cues' && (
            <div className="grid grid-cols-2 gap-1">
              {MAGIC_CUES.map((cue, index) => {
                const set = state.hotCues[index] !== null && state.hotCues[index] !== undefined;
                return (
                  <button
                    key={cue.label}
                    type="button"
                    onClick={() => jumpToCue(deckKey, index)}
                    className="min-h-11 rounded-lg border text-[8px] font-black uppercase tracking-wider active:scale-95"
                    style={{
                      borderColor: `${cue.color}66`,
                      background: set ? `${cue.color}33` : 'rgba(255,255,255,0.04)',
                      color: cue.color,
                    }}
                    aria-pressed={set}
                  >
                    {cue.label}
                  </button>
                );
              })}
            </div>
          )}

          {flipMode === 'fx' && (
            <div className="grid grid-cols-2 gap-1">
              {[...CLUB_PADS, ...TRANCE_PADS].map((pad, index) => (
                <button
                  key={`${pad.kind}-${pad.id}-${index}`}
                  type="button"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    if (pad.kind === 'club') void club.play(pad.id);
                    else void trance.play(pad.id);
                  }}
                  className="min-h-11 rounded-lg border text-[8px] font-black uppercase tracking-wider active:scale-95"
                  style={{
                    borderColor: `${pad.color}66`,
                    background: `linear-gradient(160deg, ${pad.color}22, rgba(0,0,0,0.5))`,
                    color: pad.color,
                  }}
                >
                  {pad.label}
                </button>
              ))}
            </div>
          )}

          {flipMode === 'eq' && (
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {(
                [
                  { band: 'low', label: t('classic.low') },
                  { band: 'mid', label: t('classic.mid') },
                  { band: 'high', label: t('classic.high') },
                ] as Array<{ band: 'low' | 'mid' | 'high'; label: string }>
              ).map((item) => (
                <div key={item.band} className="flex flex-col items-center gap-1">
                  <input
                    type="range"
                    min={0}
                    max={24}
                    step={1}
                    value={state.eq[item.band]}
                    onChange={(event) => setEq(deckKey, item.band, Number(event.target.value))}
                    className="h-20 w-8 accent-cyan-400"
                    style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                    aria-label={`${item.label} ${deckKey}`}
                  />
                  <span className="text-[8px] font-black uppercase tracking-wider text-white/55">
                    {item.label}
                  </span>
                  <span className="font-mono text-[8px] text-spatial-cyan">{state.eq[item.band]}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderDeck = (deckKey: DeckKey) => {
    const accent = deckAccent(deckKey);
    const state = states[deckKey];
    const isFlipped = flippedDeck === deckKey;
    return (
      <section
        className="flex min-h-0 min-w-0 flex-col rounded-2xl border border-white/10 bg-black/35 p-1.5"
        data-deck-column={deckKey}
      >
        <div className="flex shrink-0 items-center gap-1">
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[9px] font-black text-black"
            style={{ background: accent }}
          >
            {deckKey}
          </span>
          <span className="min-w-0 flex-1 truncate text-[9px] font-black uppercase tracking-wider text-white/70">
            {tracks[deckKey]?.title ?? t('starter.noTrack')}
          </span>
          <span className="shrink-0 font-mono text-[8px] text-white/40">
            {bpmFor(deckKey).toFixed(1)}
          </span>
        </div>

        {isFlipped ? (
          <div className="mt-1 flex min-h-0 flex-1 flex-col">{renderFlipPanel(deckKey)}</div>
        ) : (
          <>
            <div className="flex min-h-0 flex-1 items-center justify-center gap-1 pt-1">
              <JogWheel
                size={jogSize}
                accent={accent}
                isPlaying={state.isPlaying}
                position={engine.getPosition(deckKey)}
                duration={engine.getDuration(deckKey)}
                deckStatus={state.isPlaying ? 'playing' : state.isCue ? 'paused' : 'stopped'}
                {...jogHandlers(deckKey)}
              />
              <div className="flex h-full shrink-0 flex-col items-center justify-center gap-1">
                <PitchSlider
                  value={state.pitch}
                  onChange={(value) => onDeckChange(deckKey, { pitch: value })}
                  className="h-full"
                  compact
                />
                <MechanicalFader
                  value={state.volume}
                  min={0}
                  max={100}
                  onChange={(value) => onDeckChange(deckKey, { volume: value })}
                  className="h-16 w-7"
                  label={`${t('starter.volume')} ${deckKey}`}
                />
              </div>
            </div>

            <div className="mt-1 grid shrink-0 grid-cols-4 gap-1">
              <button
                type="button"
                onClick={() => void handlePlay(deckKey)}
                className={cn(
                  'min-h-9 rounded-lg border text-[9px] font-black uppercase active:scale-95',
                  state.isPlaying
                    ? 'border-emerald-300/70 bg-emerald-400/20 text-emerald-100'
                    : 'border-white/15 bg-white/5 text-white/65',
                )}
              >
                {state.isPlaying ? t('starter.pause') : t('starter.play')}
              </button>
              <button
                type="button"
                onClick={() => handleCue(deckKey)}
                className="min-h-9 rounded-lg border border-amber-300/45 bg-amber-400/10 text-[9px] font-black uppercase text-amber-200 active:scale-95"
              >
                {t('starter.cue')}
              </button>
              <button
                type="button"
                onClick={() => onSync(deckKey)}
                className="min-h-9 rounded-lg border border-white/15 bg-white/5 text-[9px] font-black uppercase text-white/65 active:scale-95"
              >
                {t('starter.sync')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFlippedDeck(isFlipped ? null : deckKey);
                  setSelectedDeck(deckKey);
                }}
                className={cn(
                  'flex min-h-9 items-center justify-center rounded-lg border active:scale-95',
                  isFlipped
                    ? 'border-spatial-cyan/60 bg-spatial-cyan/15 text-spatial-cyan'
                    : 'border-white/15 bg-white/5 text-white/65',
                )}
                aria-label={`${t('classic.deckTools')} ${deckKey}`}
                aria-pressed={isFlipped}
                data-testid={`deck-flip-${deckKey}`}
              >
                <span aria-hidden="true">🎛️</span>
              </button>
            </div>
          </>
        )}

        {isFlipped && (
          <button
            type="button"
            onClick={() => setFlippedDeck(null)}
            className="mt-1 min-h-8 shrink-0 rounded-lg border border-white/15 bg-white/5 text-[8px] font-black uppercase tracking-wider text-white/55 active:scale-95"
            data-testid={`deck-flip-back-${deckKey}`}
          >
            {t('classic.backToDeck')}
          </button>
        )}
      </section>
    );
  };

  const center = (
    <section
      className="relative flex min-h-0 min-w-0 flex-col rounded-2xl border border-white/10 bg-black/35 p-1.5"
      data-testid="classic-center-column"
    >
      <div className="grid shrink-0 grid-cols-3 gap-1" role="tablist" data-testid="classic-center-tabs">
        {(
          [
            { id: 'mixer', emoji: '🎚️', label: t('classic.mixer') },
            { id: 'waveforms', emoji: '〰️', label: t('classic.waveforms') },
            { id: 'pads', emoji: '⊞', label: t('classic.pads') },
          ] as Array<{ id: CenterTab; emoji: string; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={centerTab === tab.id}
            data-center-tab={tab.id}
            onClick={() => setCenterTab(tab.id)}
            className={cn(
              'flex min-h-9 flex-col items-center justify-center rounded-lg border px-0.5 py-0.5 text-[7px] font-black uppercase tracking-wide active:scale-95',
              centerTab === tab.id
                ? 'border-spatial-cyan/60 bg-spatial-cyan/15 text-spatial-cyan'
                : 'border-white/10 bg-white/5 text-white/45',
            )}
          >
            <span className="text-sm leading-none" aria-hidden="true">{tab.emoji}</span>
            <span className="mt-0.5 w-full truncate text-center">{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="mt-1 min-h-0 flex-1 overflow-y-auto">
        {centerTab === 'mixer' && (
          <div className="flex h-full min-h-0 flex-col gap-1.5" data-testid="classic-mixer-tab">
            {pair.map((deckKey) => {
              const state = states[deckKey];
              const accent = deckAccent(deckKey);
              return (
                <div key={deckKey} className="rounded-xl border border-white/10 bg-white/[0.03] p-1.5">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[9px] font-black uppercase tracking-wider" style={{ color: accent }}>
                      {t('classic.channel')} {deckKey}
                    </span>
                    <span className="font-mono text-[8px] text-white/40">{Math.round(state.volume)}%</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-7 shrink-0">
                      <MechanicalFader
                        value={state.volume}
                        min={0}
                        max={100}
                        onChange={(value) => onDeckChange(deckKey, { volume: value })}
                        className="h-20 w-7"
                        label={`${t('starter.volume')} ${deckKey}`}
                      />
                    </div>
                    <div className="grid min-w-0 flex-1 grid-cols-3 gap-1">
                      {(['low', 'mid', 'high'] as const).map((band) => (
                        <label key={band} className="flex min-w-0 flex-col items-center gap-0.5">
                          <input
                            type="range"
                            min={0}
                            max={24}
                            step={1}
                            value={state.eq[band]}
                            onChange={(event) => setEq(deckKey, band, Number(event.target.value))}
                            className="w-full accent-cyan-400"
                            aria-label={`${band} ${deckKey}`}
                          />
                          <span className="text-[7px] font-black uppercase text-white/40">
                            {t(`classic.${band}`)}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-1.5">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[9px] font-black uppercase tracking-wider text-white/55">
                  {t('classic.master')}
                </span>
                <span className="font-mono text-[8px] text-spatial-cyan">{Math.round(masterVolume)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={masterVolume}
                onChange={(event) => onMasterVolumeChange(Number(event.target.value))}
                className="w-full accent-cyan-400"
                aria-label={t('classic.master')}
              />
              <button
                type="button"
                onClick={() => setFxOpen((value) => !value)}
                className="mt-1.5 min-h-9 w-full rounded-lg border border-fuchsia-400/45 bg-fuchsia-500/10 text-[9px] font-black uppercase tracking-wider text-fuchsia-200 active:scale-95"
                aria-expanded={fxOpen}
                data-testid="crossfader-fx-trigger"
              >
                {t('classic.crossfaderFx')}
              </button>
            </div>
          </div>
        )}

        {centerTab === 'waveforms' && (
          <div className="flex flex-col gap-1.5" data-testid="classic-waveforms-tab">
            {pair.map((deckKey) => (
              <div key={deckKey} className="rounded-xl border border-white/10 bg-black/40 p-1">
                <WaveformRow
                  deckKey={deckKey}
                  accent={deckAccent(deckKey)}
                  engine={engine}
                  track={tracks[deckKey]}
                  bpm={bpmFor(deckKey)}
                  isPlaying={states[deckKey].isPlaying}
                  loading={false}
                  loopIn={states[deckKey].loopIn}
                  loopOut={states[deckKey].loopOut}
                  isLooping={states[deckKey].isLooping}
                  onStateChange={onDeckChange}
                  className="h-12"
                />
              </div>
            ))}
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-1.5">
              <div className="mb-1 text-[9px] font-black uppercase tracking-wider text-white/55">
                {t('classic.magicCue')} · {selectedDeck}
              </div>
              <div className="grid grid-cols-4 grid-rows-2 gap-1">
                {MAGIC_CUES.map((cue, index) => {
                  const set = states[selectedDeck].hotCues[index] !== null &&
                    states[selectedDeck].hotCues[index] !== undefined;
                  return (
                    <button
                      key={cue.label}
                      type="button"
                      onClick={() => jumpToCue(selectedDeck, index)}
                      className="min-h-8 rounded-md border text-[7px] font-black uppercase tracking-wider active:scale-95"
                      style={{
                        borderColor: `${cue.color}66`,
                        background: set ? `${cue.color}33` : 'rgba(255,255,255,0.04)',
                        color: cue.color,
                      }}
                      aria-pressed={set}
                      data-testid={`classic-magic-cue-${index}`}
                    >
                      {cue.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {centerTab === 'pads' && (
          <div className="flex h-full min-h-0 flex-col gap-1.5" data-testid="classic-pads-tab">
            <div className="flex shrink-0 items-center justify-between gap-1">
              <span className="text-[9px] font-black uppercase tracking-wider text-white/55">
                {t('classic.pads')}
              </span>
              <div className="flex gap-1">
                {pair.map((deckKey) => (
                  <button
                    key={deckKey}
                    type="button"
                    onClick={() => setSelectedDeck(deckKey)}
                    aria-pressed={selectedDeck === deckKey}
                    className={cn(
                      'h-7 w-7 rounded-md border text-[9px] font-black active:scale-95',
                      selectedDeck === deckKey
                        ? 'border-white/40 text-black'
                        : 'border-white/10 bg-white/5 text-white/45',
                    )}
                    style={selectedDeck === deckKey ? { background: deckAccent(deckKey) } : undefined}
                  >
                    {deckKey}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid flex-1 grid-cols-4 grid-rows-2 gap-1" data-testid="classic-pad-grid">
              {STEMS.map((stem) => {
                const active = Boolean(states[selectedDeck].stems[stem.id]);
                return (
                  <button
                    key={stem.id}
                    type="button"
                    onClick={() => {
                      const next = !states[selectedDeck].stems[stem.id];
                      if (stem.id === 'vocal') engine.setVocalIsolation(selectedDeck, next);
                      onDeckChange(selectedDeck, {
                        stems: { ...states[selectedDeck].stems, [stem.id]: next },
                      });
                    }}
                    className={cn(
                      'min-h-10 rounded-lg border text-[8px] font-black uppercase tracking-wider active:scale-95',
                      active ? 'text-black' : 'border-white/12 bg-white/5 text-white/45',
                    )}
                    style={active ? { background: stem.color, borderColor: stem.color } : undefined}
                    aria-pressed={active}
                  >
                    {stem.label}
                  </button>
                );
              })}
              {PIANO_NOTES.map((note) => (
                <button
                  key={note.label}
                  type="button"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    playNote(note.freq);
                  }}
                  className="min-h-10 rounded-lg border border-amber-300/40 bg-gradient-to-b from-white/15 to-amber-300/10 text-sm font-black text-amber-100 active:scale-95"
                  aria-label={`${t('starter.piano')} ${note.label}`}
                >
                  {note.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Popover Crossfader FX OPACO */}
      {fxOpen && centerTab === 'mixer' && (
        <div
          className="absolute inset-x-1 bottom-1 z-30 rounded-xl border-2 border-fuchsia-400/45 bg-[#0a0f1d] p-2 shadow-[0_18px_60px_rgba(0,0,0,0.9)]"
          data-testid="crossfader-fx-popover"
        >
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[9px] font-black uppercase tracking-widest text-fuchsia-200">
              {t('classic.crossfaderFx')}
            </span>
            <button
              type="button"
              onClick={() => setFxOpen(false)}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-white/5 text-white/65 active:scale-95"
              aria-label={t('classic.close')}
            >
              <X size={12} />
            </button>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {(['off', 'filter', 'echo', 'riser', 'brake'] as CrossfaderFx[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setCrossfaderFx(mode);
                  setFxOpen(false);
                }}
                aria-pressed={crossfaderFx === mode}
                className={cn(
                  'min-h-9 rounded-md border text-[8px] font-black uppercase tracking-wider active:scale-95',
                  crossfaderFx === mode
                    ? 'border-fuchsia-300 bg-fuchsia-300 text-black'
                    : 'border-white/12 bg-white/5 text-white/55',
                )}
              >
                {mode === 'off' ? 'OFF' : mode.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );

  return (
    <div
      className={cn(
        'touch-console flex h-full w-full min-h-0 flex-col overflow-hidden',
        className,
      )}
      data-testid="classic-pro-view"
      data-tick={tick}
    >
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_clamp(220px,32vw,320px)_minmax(0,1fr)] gap-1.5 p-1.5">
        {renderDeck(pair[0] ?? 'A')}
        {center}
        {renderDeck(pair[1] ?? 'B')}
      </div>

      <div
        className="flex h-[88px] shrink-0 items-center gap-2 border-t border-white/12 bg-[#0a0f1d]/90 px-2 pb-[env(safe-area-inset-bottom)]"
        data-testid="classic-bottom-bar"
      >
        <div className="min-w-0 flex-1">
          <TouchCrossfader value={crossfader} onChange={onCrossfaderChange} />
        </div>
        <div className="flex shrink-0 flex-col items-center gap-0.5">
          <span className="text-[7px] font-black uppercase tracking-widest text-white/40">
            {t('header.master')}
          </span>
          <span className="font-mono text-[10px] font-black text-spatial-cyan">{Math.round(masterVolume)}</span>
        </div>
      </div>
    </div>
  );
}
