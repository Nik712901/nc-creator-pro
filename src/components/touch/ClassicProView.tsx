import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box, SlidersHorizontal, Tv2, X } from 'lucide-react';
import JogWheel from '@/components/dj/JogWheel';
import PitchSlider from '@/components/dj/PitchSlider';
import MechanicalFader from '@/components/common/MechanicalFader';
import TouchCrossfader from '@/components/touch/TouchCrossfader';
import FxXYPad from '@/components/touch/FxXYPad';
import WaveformRow from '@/components/pro/WaveformRow';
import EQ10Panel from '@/components/pro/EQ10Panel';
import TouchKaraokeOverlay from '@/components/touch/TouchKaraokeOverlay';
import { ClubFxEngine, type ClubFxId } from '@/engine/ClubFx';
import { SamplerEngine, type SamplerId } from '@/engine/Sampler';
import { useLanguage } from '@/context/LanguageContext';
import { useViewportZoom } from '@/context/ViewportZoomContext';
import { useGlobalDeck } from '@/context/GlobalDeckContext';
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
  videoUrls?: Record<DeckKey, string | null>;
  musicalKey?: string;
  onLoadFile?: (deckKey: DeckKey, file: File) => void;
  className?: string;
}

type CenterTab = 'mixer' | 'waveforms' | 'pads';
type FlipMode = 'stems' | 'cues' | 'magic' | 'xy' | 'eq' | 'sampler';
type CrossfaderFx = 'off' | 'filter' | 'echo' | 'riser' | 'brake';

const SAMPLER_PADS: Array<{ id: SamplerId; label: string; color: string }> = [
  { id: 'kick', label: 'KICK', color: '#38bdf8' },
  { id: 'clap', label: 'CLAP', color: '#f59e0b' },
  { id: 'hihat1', label: 'HAT', color: '#a3e635' },
  { id: 'vox', label: 'VOX', color: '#e879f9' },
  { id: 'siren', label: 'SIREN', color: '#fb7185' },
  { id: 'riser', label: 'RISER', color: '#00f3ff' },
  { id: 'drop', label: 'DROP', color: '#bc13fe' },
  { id: 'laser', label: 'LASER', color: '#22d3ee' },
];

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
  videoUrls,
  musicalKey = '08A',
  onLoadFile,
  className,
}: ClassicProViewProps) {
  const { t } = useLanguage();
  const { zoom } = useViewportZoom();
  const { is3dView: is3d, toggle3dView } = useGlobalDeck();
  const pair = deckKeys.slice(0, 2);
  const [centerTab, setCenterTab] = useState<CenterTab>('mixer');
  const [selectedDeck, setSelectedDeck] = useState<DeckKey>(pair[0] ?? 'A');
  const [flippedDeck, setFlippedDeck] = useState<DeckKey | null>(null);
  const [flipMode, setFlipMode] = useState<FlipMode>('stems');
  const [crossfaderFx, setCrossfaderFx] = useState<CrossfaderFx>('off');
  const [fxOpen, setFxOpen] = useState(false);
  const [eqOpen, setEqOpen] = useState(false);
  const [eqDeck, setEqDeck] = useState<DeckKey>(pair[0] ?? 'A');
  const [karaokeOpen, setKaraokeOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const [jogSize, setJogSize] = useState(220);
  const deckRef = useRef<HTMLElement>(null);
  const bendRef = useRef<Record<string, number>>({ A: 0, B: 0 });

  const club = useMemo(() => new ClubFxEngine(engine), [engine]);
  const sampler = useMemo(() => new SamplerEngine(engine), [engine]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((value) => value + 1), 220);
    return () => window.clearInterval(id);
  }, []);

  // Piatti protagonisti: diametro calcolato sull'ingombro reale della colonna
  // deck (ResizeObserver), non su valori fissi. 86% dell'altezza utile, sempre
  // dentro la larghezza disponibile e mai tagliato da header o tasti trasporto.
  useLayoutEffect(() => {
    const el = deckRef.current;
    if (!el) return;

    const calc = () => {
      const rect = el.getBoundingClientRect();
      const cssWidth = rect.width / zoom;
      const cssHeight = rect.height / zoom;
      if (cssWidth < 60 || cssHeight < 60) return;

      // Padding deck (6+6) + colonna Pitch/Volume (30 + gap + 28).
      const byWidth = cssWidth - 12 - 50 - 10;
      // Header traccia (20) + riga CUE/PLAY/SYNC/TOOLS (36) + gap.
      const byHeight = cssHeight - 12 - 20 - 36 - 12;
      // Su desktop limita a min(44vh, 330px) per proporzioni hardware realistiche;
      // su tablet/smartphone il vinile resta grande per il tocco.
      const desktopCap = typeof window !== 'undefined' && window.innerWidth > 1180
        ? Math.min(window.innerHeight * 0.44, 330)
        : 700;
      const target = Math.min(byWidth, byHeight, cssHeight * 0.86, desktopCap);
      setJogSize(Math.max(120, Math.round(target)));
    };

    calc();
    const observer = new ResizeObserver(calc);
    observer.observe(el);
    window.addEventListener('resize', calc);
    window.addEventListener('orientationchange', calc);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', calc);
      window.removeEventListener('orientationchange', calc);
    };
  }, [zoom]);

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
                            <span className="rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap text-spatial-cyan/20 text-white/45">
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
              { id: 'magic', label: t('classic.magicCue') },
              { id: 'xy', label: t('classic.padXy') },
              { id: 'eq', label: t('classic.eq') },
              { id: 'sampler', label: 'SAMPLER' },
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
            <div className="grid grid-cols-2 gap-1" data-testid={`deck-hot-cues-${deckKey}`}>
              {Array.from({ length: 8 }, (_, index) => {
                const set = state.hotCues[index] !== null && state.hotCues[index] !== undefined;
                return (
                  <button
                    key={index}
                    type="button"
                    onClick={() => jumpToCue(deckKey, index)}
                    className={cn(
                      'min-h-11 rounded-lg border text-[9px] font-black uppercase tracking-wider active:scale-95',
                      set
                        ? 'border-spatial-cyan/60 bg-spatial-cyan/20 text-spatial-cyan'
                        : 'border-white/12 bg-white/5 text-white/45',
                    )}
                    aria-pressed={set}
                  >
                    CUE {index + 1}
                  </button>
                );
              })}
            </div>
          )}

          {flipMode === 'magic' && (
            <div className="grid grid-cols-2 gap-1" data-testid={`deck-magic-cues-${deckKey}`}>
              {MAGIC_CUES.map((cue, index) => {
                const set = state.hotCues[index] !== null && state.hotCues[index] !== undefined;
                return (
                  <button
                    key={cue.label}
                    type="button"
                    onClick={() => jumpToCue(deckKey, index)}
                    className="rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap text-spatial-cyan active:scale-95"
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

          {flipMode === 'xy' && (
            <FxXYPad
              engine={engine}
              deckKey={deckKey}
              className="min-h-[170px] w-full"
            />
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

          {flipMode === 'sampler' && (
            <div className="grid grid-cols-2 gap-1" data-testid={`deck-sampler-${deckKey}`}>
              {SAMPLER_PADS.map((pad) => (
                <button
                  key={pad.id}
                  type="button"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    sampler.play(pad.id);
                  }}
                  className="rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap text-spatial-cyan active:scale-95"
                  style={{
                    borderColor: `${pad.color}77`,
                    background: `linear-gradient(160deg, ${pad.color}22, rgba(0,0,0,0.55))`,
                    color: pad.color,
                  }}
                >
                  {pad.label}
                </button>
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
    const pitchScale = Math.max(0.8, Math.min(1.3, jogSize / 420));
    const faderHeight = Math.max(64, Math.min(168, Math.round(jogSize * 0.22)));
    return (
      <section
        ref={deckKey === pair[0] ? deckRef : undefined}
        className="flex min-h-0 min-w-0 flex-col rounded-2xl border border-white/10 bg-black/35 p-1.5"
        data-deck-column={deckKey}
        data-jog-size={jogSize}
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
            <div className="flex min-h-0 flex-1 items-center justify-center gap-1.5 pt-1">
              <JogWheel
                size={jogSize}
                accent={accent}
                isPlaying={state.isPlaying}
                position={engine.getPosition(deckKey)}
                duration={engine.getDuration(deckKey)}
                deckStatus={state.isPlaying ? 'playing' : state.isCue ? 'paused' : 'stopped'}
                {...jogHandlers(deckKey)}
              />
              <div className="flex h-full shrink-0 flex-col items-center justify-center gap-1.5">
                <PitchSlider
                  value={state.pitch}
                  onChange={(value) => onDeckChange(deckKey, { pitch: value })}
                  compact
                  scale={pitchScale}
                  className="shrink-0"
                />
                <MechanicalFader
                  value={state.volume}
                  min={0}
                  max={100}
                  onChange={(value) => onDeckChange(deckKey, { volume: value })}
                  className="w-8"
                  style={{ height: faderHeight }}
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
                className="rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap text-amber-200 active:scale-95"
              >
                {t('starter.cue')}
              </button>
              <button
                type="button"
                onClick={() => onSync(deckKey)}
                className="rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap text-white/65 active:scale-95"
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
              {CLUB_PADS.slice(0, 4).map((pad) => (
                <button
                  key={pad.id}
                  type="button"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    void club.play(pad.id);
                  }}
                  className="min-h-10 rounded-lg border text-[8px] font-black uppercase tracking-wider active:scale-95"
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
        'touch-console relative flex h-full w-full min-h-0 flex-col overflow-hidden',
        className,
      )}
      data-testid="classic-pro-view"
      data-tick={tick}
    >
      <div className="relative z-20 flex shrink-0 items-center gap-1 px-1.5 pt-1.5">
        <button
          type="button"
          onClick={() => setEqOpen((value) => !value)}
          aria-expanded={eqOpen}
          className={cn(
            'flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border text-[9px] font-black uppercase tracking-wider active:scale-95',
            eqOpen
              ? 'border-emerald-300 bg-emerald-400/20 text-emerald-100'
              : 'border-white/12 bg-white/5 text-white/60',
          )}
          data-testid="classic-eq-button"
        >
          <SlidersHorizontal size={13} />
          EQ 10
        </button>
        <button
          type="button"
          onClick={toggle3dView}
          aria-pressed={is3d}
          className={cn(
            'flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border text-[9px] font-black uppercase tracking-wider active:scale-95',
            is3d
              ? 'border-spatial-purple/60 bg-spatial-purple/20 text-fuchsia-200'
              : 'border-white/12 bg-white/5 text-white/60',
          )}
          data-testid="classic-3d-button"
        >
          <Box size={13} />
          3D VIEW
        </button>
        <button
          type="button"
          onClick={() => setKaraokeOpen(true)}
          className="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-amber-300/50 bg-amber-400/15 text-[9px] font-black uppercase tracking-wider text-amber-100 active:scale-95"
          data-testid="classic-karaoke-button"
        >
          <Tv2 size={13} />
          KARAOKE
        </button>
      </div>

      {eqOpen && (
        <div
          className="absolute inset-x-1 top-10 z-40 flex max-h-[70%] flex-col overflow-hidden rounded-2xl border-2 border-emerald-300/40 bg-[#0a0f1d] shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
          data-testid="classic-eq-drawer"
        >
          <div className="flex shrink-0 items-center gap-1 border-b border-white/10 p-1.5">
            <span className="flex flex-1 items-center gap-1 text-[10px] font-black uppercase tracking-wider text-emerald-200">
              <SlidersHorizontal size={13} /> EQ GRAFICO 10 BAND
            </span>
            <button
              type="button"
              onClick={() => setEqOpen(false)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/70 active:scale-95"
              aria-label={t('classic.close')}
            >
              <X size={15} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            <EQ10Panel
              deckKeys={pair}
              activeDeck={eqDeck}
              onActiveDeckChange={setEqDeck}
              states={states}
              onEQChange={(deckKey, gains) => {
                engine.setEQ10(deckKey, gains);
                onDeckChange(deckKey, { eq10: gains });
              }}
              className="max-h-[55vh] overflow-auto"
            />
          </div>
        </div>
      )}

      <div
        className={cn('classic-stage-3d', is3d && 'is-3d')}
        data-testid="classic-3d-scene"
        data-3d={is3d || undefined}
      >
        <div className="classic-stage-floor" aria-hidden />
        <div className="classic-3d-rig" data-testid="classic-3d-rig">
          <div className="classic-3d-slab">
            <div
              className="classic-3d-grid grid min-h-0 grid-cols-[minmax(0,1fr)_clamp(200px,24vw,290px)_minmax(0,1fr)] gap-1.5 p-1.5 transition-transform duration-300"
              data-testid="classic-stage"
            >
              {renderDeck(pair[0] ?? 'A')}
              {center}
              {renderDeck(pair[1] ?? 'B')}
            </div>
            <div className="classic-3d-face classic-3d-face-front" aria-hidden />
            <div className="classic-3d-face classic-3d-face-right" aria-hidden />
            <div className="classic-3d-face classic-3d-face-left" aria-hidden />
            <div className="classic-3d-face classic-3d-face-bottom" aria-hidden />
          </div>
        </div>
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

      <TouchKaraokeOverlay
        open={karaokeOpen}
        onClose={() => setKaraokeOpen(false)}
        engine={engine}
        deckKeys={pair}
        states={states}
        tracks={tracks}
        bpmFor={bpmFor}
        videoUrls={videoUrls ?? { A: null, B: null, C: null, D: null }}
        musicalKey={musicalKey}
        onLoadFile={onLoadFile}
      />
    </div>
  );
}
