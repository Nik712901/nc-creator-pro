import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Music2, X } from 'lucide-react';
import JogWheel from '@/components/dj/JogWheel';
import PitchSlider from '@/components/dj/PitchSlider';
import MechanicalFader from '@/components/common/MechanicalFader';
import TouchCrossfader from '@/components/touch/TouchCrossfader';
import FxXYPad from '@/components/touch/FxXYPad';
import { ClubFxEngine, type ClubFxId } from '@/engine/ClubFx';
import { useLanguage } from '@/context/LanguageContext';
import { useViewportZoom } from '@/context/ViewportZoomContext';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, DeckTrack, JogMode, ProDeckState } from '@/types';

interface StarterViewProps {
  engine: DJEngine;
  deckKeys: DeckKey[];
  states: Record<DeckKey, ProDeckState>;
  tracks: Record<DeckKey, DeckTrack | null>;
  bpmFor: (deckKey: DeckKey) => number;
  onDeckChange: (deckKey: DeckKey, patch: Partial<ProDeckState>) => void;
  onSync: (deckKey: DeckKey) => void;
  crossfader: number;
  onCrossfaderChange: (value: number) => void;
  className?: string;
}

type FxTab = 'xy' | 'club' | 'vocals';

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

const VOCAL_PADS: Array<{ label: string; stem: 'vocal' | 'instr' | 'bass' | 'kick' }> = [
  { label: 'VOCAL', stem: 'vocal' },
  { label: 'INSTR', stem: 'instr' },
  { label: 'BASS', stem: 'bass' },
  { label: 'KICK', stem: 'kick' },
];

const PIANO_NOTES: Array<{ label: string; freq: number }> = [
  { label: 'C', freq: 261.63 },
  { label: 'D', freq: 293.66 },
  { label: 'E', freq: 329.63 },
  { label: 'G', freq: 392.0 },
];

function deckAccent(deckKey: DeckKey): string {
  if (deckKey === 'A') return '#00f3ff';
  if (deckKey === 'B') return '#bc13fe';
  if (deckKey === 'C') return '#10b981';
  return '#f59e0b';
}

export default function StarterView({
  engine,
  deckKeys,
  states,
  tracks,
  bpmFor,
  onDeckChange,
  onSync,
  crossfader,
  onCrossfaderChange,
  className,
}: StarterViewProps) {
  const { t } = useLanguage();
  const { zoom } = useViewportZoom();
  const pair = deckKeys.slice(0, 2);
  const [selectedDeck, setSelectedDeck] = useState<DeckKey>(pair[0] ?? 'A');
  const [fxOpen, setFxOpen] = useState(false);
  const [fxTab, setFxTab] = useState<FxTab>('xy');
  const [tick, setTick] = useState(0);
  const [jogSize, setJogSize] = useState(180);
  const stageRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLElement>(null);
  const bendRef = useRef<Record<string, number>>({ A: 0, B: 0 });

  const club = useMemo(() => new ClubFxEngine(engine), [engine]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((value) => value + 1), 220);
    return () => window.clearInterval(id);
  }, []);

  // Auto-Tiling matematico dei due piatti: il diametro è l'85% dello spazio
  // realmente disponibile nel deck (tra TopBar/barra inferiore e colonna
  // slider), sempre senza tagli. Misura il box REALE del deck con
  // ResizeObserver: funziona in orizzontale (2 colonne) e in verticale
  // (deck impilati a piena larghezza su smartphone in portrait).
  useLayoutEffect(() => {
    const el = deckRef.current;
    if (!el) return;

    const calc = () => {
      const rect = el.getBoundingClientRect();
      const cssWidth = rect.width / zoom;
      const cssHeight = rect.height / zoom;
      if (cssWidth < 40 || cssHeight < 40) return;

      // Padding deck (6+6) + colonna slider (Pitch 30 + gap + Volume 28) + aria.
      const byWidth = cssWidth - 12 - 52 - 10;
      // Padding deck + header traccia + footer BPM/SYNC + gap.
      const byHeight = cssHeight - 12 - 22 - 30 - 10;
      const target = Math.min(byWidth, byHeight, cssHeight * 0.85);
      setJogSize(Math.max(72, Math.round(target)));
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
      gain.gain.exponentialRampToValueAtTime(0.22, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.6);
    } catch {
      // Audio non ancora sbloccato: il tocco successivo lo riattiva.
    }
  };

  const handlePlay = async (deckKey: DeckKey) => {
    const state = states[deckKey];
    if (state.isPlaying) {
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

  const handleLoop = (deckKey: DeckKey) => {
    const state = states[deckKey];
    if (state.isLooping) {
      engine.setLoop(deckKey, null, null, false);
      onDeckChange(deckKey, { isLooping: false, loopIn: null, loopOut: null });
      return;
    }
    const beat = 60 / Math.max(1, bpmFor(deckKey));
    const start = engine.getPosition(deckKey);
    const end = start + beat * 4;
    engine.setLoop(deckKey, start, end, true);
    onDeckChange(deckKey, { isLooping: true, loopIn: start, loopOut: end, loopBeats: 4 });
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
        const next = engine.getPosition(deckKey) + delta * beat * 0.55;
        engine.scratchTo(deckKey, next, delta > 0 ? 1 : -1);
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

  const selected = states[selectedDeck] ?? states[pair[0] ?? 'A'];

  return (
    <div
      className={cn(
        'touch-console relative flex h-full w-full min-h-0 flex-col overflow-hidden px-1 pb-[84px] pt-1',
        className,
      )}
      data-testid="starter-view"
      data-tick={tick}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest('[data-deck-select]')) return;
        if (target.closest('[data-fx-panel]')) return;
        if (target.closest('[data-fx-trigger]') || target.closest('[data-starter-bar]')) return;
        setFxOpen(false);
      }}
    >
      {/* Pannello FX a 3 schede sopra i piatti */}
      {fxOpen && (
        <div
          data-fx-panel
          className="absolute inset-x-1 top-1 z-30 flex max-h-[62%] flex-col overflow-hidden rounded-2xl border-2 border-spatial-cyan/40 bg-[#0a0f1d] shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        >
          <div className="flex shrink-0 items-center gap-1 border-b border-white/10 p-1.5">
            {(
              [
                { id: 'xy', label: t('starter.xyPad') },
                { id: 'club', label: t('starter.clubFx') },
                { id: 'vocals', label: t('starter.oneTouch') },
              ] as Array<{ id: FxTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFxTab(tab.id)}
                aria-pressed={fxTab === tab.id}
                className={cn(
                  'min-h-9 flex-1 rounded-lg border px-1 text-[9px] font-black uppercase tracking-wider active:scale-95',
                  fxTab === tab.id
                    ? 'border-spatial-cyan/60 bg-spatial-cyan/15 text-spatial-cyan'
                    : 'border-white/10 bg-white/5 text-white/55',
                )}
              >
                {tab.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setFxOpen(false)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/70 active:scale-95"
              aria-label={t('starter.close')}
            >
              <X size={15} />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {fxTab === 'xy' && (
              <FxXYPad engine={engine} deckKey={selectedDeck} className="h-[220px]" />
            )}

            {fxTab === 'club' && (
              <div className="grid grid-cols-4 grid-rows-2 gap-1.5" data-testid="starter-club-fx">
                {CLUB_PADS.map((pad) => (
                  <button
                    key={`${pad.kind}-${pad.id}`}
                    type="button"
                    onPointerDown={(event) => {
                      event.preventDefault();
                      void club.play(pad.id);
                    }}
                    className="flex min-h-[54px] items-center justify-center rounded-lg border text-[9px] font-black uppercase tracking-wider active:scale-95"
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

            {fxTab === 'vocals' && (
              <div className="relative" data-testid="starter-vocals">
                <div className="grid grid-cols-4 grid-rows-2 gap-1.5">
                  {VOCAL_PADS.map((pad) => {
                    const active = Boolean(states[selectedDeck]?.stems[pad.stem]);
                    return (
                      <button
                        key={pad.stem}
                        type="button"
                        onClick={() => {
                          const next = !states[selectedDeck].stems[pad.stem];
                          if (pad.stem === 'vocal') engine.setVocalIsolation(selectedDeck, next);
                          onDeckChange(selectedDeck, {
                            stems: { ...states[selectedDeck].stems, [pad.stem]: next },
                          });
                        }}
                        className={cn(
                          'min-h-[54px] rounded-lg border text-[9px] font-black uppercase tracking-wider active:scale-95',
                          active
                            ? 'border-spatial-cyan/70 bg-spatial-cyan/25 text-spatial-cyan'
                            : 'border-white/12 bg-white/5 text-white/45',
                        )}
                        aria-pressed={active}
                      >
                        {pad.label}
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
                      className="min-h-[54px] rounded-lg border border-amber-300/40 bg-gradient-to-b from-white/15 to-amber-300/10 text-sm font-black text-amber-100 active:scale-95"
                      aria-label={`${t('starter.piano')} ${note.label}`}
                    >
                      {note.label}
                    </button>
                  ))}
                </div>
                {/* ✕ centrale del pannello 1-Touch */}
                <button
                  type="button"
                  onClick={() => setFxOpen(false)}
                  className="absolute left-1/2 top-1/2 z-10 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white/40 bg-black/85 text-white shadow-[0_0_18px_rgba(0,0,0,0.9)] active:scale-90"
                  aria-label={t('starter.close')}
                >
                  <X size={15} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Due piatti grandi + sliders: il piatto è il protagonista assoluto.
          Portrait stretto: deck impilati a piena larghezza (piatto ~2.4x). */}
      <div ref={stageRef} className="grid min-h-0 flex-1 grid-cols-2 gap-1.5 max-[560px]:portrait:grid-cols-1" data-testid="starter-stage">
        {pair.map((deckKey, index) => {
          const accent = deckAccent(deckKey);
          const state = states[deckKey];
          const active = selectedDeck === deckKey;
          const pitchScale = Math.max(0.7, Math.min(1.35, jogSize / 420));
          const faderHeight = Math.max(56, Math.min(132, Math.round(jogSize * 0.22)));
          const sliderColumn = (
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
                className="w-7"
                style={{ height: faderHeight }}
                label={`${t('starter.volume')} ${deckKey}`}
              />
            </div>
          );
          return (
            <section
              key={deckKey}
              ref={index === 0 ? deckRef : undefined}
              data-deck-select={deckKey}
              data-jog-size={jogSize}
              onClick={() => setSelectedDeck(deckKey)}
              className={cn(
                'flex min-h-0 min-w-0 flex-col rounded-2xl border bg-black/35 p-1.5 transition-all',
                active ? 'shadow-[0_0_18px_rgba(0,243,255,0.14)]' : 'border-white/10',
              )}
              style={{ borderColor: active ? `${accent}88` : undefined }}
            >
              <div className="flex shrink-0 items-center gap-1">
                <span
                  className="flex h-5 w-5 items-center justify-center rounded text-[9px] font-black text-black"
                  style={{ background: accent }}
                >
                  {deckKey}
                </span>
                <span className="min-w-0 flex-1 truncate text-[9px] font-black uppercase tracking-wider text-white/70">
                  {tracks[deckKey]?.title ?? t('starter.noTrack')}
                </span>
              </div>

              <div className="flex min-h-0 flex-1 items-center justify-center gap-1.5 pt-1">
                {/* Slider sul lato esterno: A a sinistra, B a destra. */}
                {index === 0 && sliderColumn}
                <JogWheel
                  size={jogSize}
                  accent={accent}
                  isPlaying={state.isPlaying}
                  position={engine.getPosition(deckKey)}
                  duration={engine.getDuration(deckKey)}
                  deckStatus={state.isPlaying ? 'playing' : state.isCue ? 'paused' : 'stopped'}
                  {...jogHandlers(deckKey)}
                />
                {index === 1 && sliderColumn}
              </div>

              <div className="mt-1 flex shrink-0 items-center justify-center gap-1">
                <span className="text-[8px] font-mono text-white/40">
                  {bpmFor(deckKey).toFixed(1)} BPM · {state.pitch > 0 ? '+' : ''}
                  {state.pitch.toFixed(1)}%
                </span>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onSync(deckKey);
                  }}
                  className="min-h-7 rounded-md border border-white/15 bg-white/5 px-1.5 text-[8px] font-black uppercase tracking-wider text-white/65 active:scale-95"
                >
                  {t('starter.sync')}
                </button>
              </div>
            </section>
          );
        })}
      </div>

      {/* Pulsante FX centrale sotto i piatti */}
      <button
        type="button"
        onClick={() => setFxOpen((value) => !value)}
        className="absolute bottom-[92px] left-1/2 z-20 flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-full border-2 border-spatial-cyan/70 bg-[#0a0f1d] text-spatial-cyan shadow-[0_0_22px_rgba(0,243,255,0.45)] active:scale-90"
        aria-label={t('starter.fx')}
        aria-expanded={fxOpen}
        data-testid="starter-fx-button"
        data-fx-trigger
      >
        <span className="text-base font-black" aria-hidden="true">✦</span>
      </button>

      {/* Barra inferiore fissa */}
      <div
        data-starter-bar
        className="fixed inset-x-0 bottom-0 z-30 flex h-[80px] items-center gap-1.5 border-t border-white/12 bg-[#0a0f1d]/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
      >
        <button
          type="button"
          onClick={() => void handlePlay(selectedDeck)}
          className={cn(
            'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border text-[10px] font-black uppercase active:scale-95',
            selected.isPlaying
              ? 'border-emerald-300/70 bg-emerald-400/25 text-emerald-100'
              : 'border-white/15 bg-white/5 text-white/70',
          )}
          aria-label={t('starter.play')}
        >
          {selected.isPlaying ? '❚❚' : '▶'}
        </button>
        <button
          type="button"
          onClick={() => handleCue(selectedDeck)}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-300/50 bg-amber-400/15 text-[9px] font-black uppercase text-amber-200 active:scale-95"
          aria-label={t('starter.cue')}
        >
          {selected.isCue ? t('starter.cueSet') : t('starter.cue')}
        </button>
        <button
          type="button"
          onClick={() => handleLoop(selectedDeck)}
          className={cn(
            'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border text-[9px] font-black uppercase active:scale-95',
            selected.isLooping
              ? 'border-spatial-cyan/70 bg-spatial-cyan/20 text-spatial-cyan'
              : 'border-white/15 bg-white/5 text-white/60',
          )}
          aria-label={t('starter.loop')}
        >
          {t('starter.loop')}
        </button>
        <div className="min-w-0 flex-1">
          <TouchCrossfader value={crossfader} onChange={onCrossfaderChange} />
        </div>
        <div className="flex w-5 shrink-0 items-center justify-center text-white/35" aria-hidden="true">
          <Music2 size={14} />
        </div>
      </div>
    </div>
  );
}
