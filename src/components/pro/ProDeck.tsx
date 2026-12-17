import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react';
import { Play, Pause, CircleDot, Repeat, Zap, Headphones } from 'lucide-react';
import TouchLevel from './TouchLevel';
import PadGrid from './PadGrid';
import LoopBar from './LoopBar';
import InstantFxBar from './InstantFxBar';
import JogWheel from '@/components/dj/JogWheel';
import PitchSlider from '@/components/dj/PitchSlider';
import VideoPreview from '@/components/pro/VideoPreview';
import { useJogZoom } from '@/context/JogZoomContext';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useInterfaceMode } from '@/context/InterfaceModeContext';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, DeckTrack, JogMode, ProDeckState } from '@/types';

const STEMS = [
  { id: 'vocal', label: 'Vocal', color: '#00f3ff' },
  { id: 'instr', label: 'Instr', color: '#bc13fe' },
  { id: 'bass', label: 'Bass', color: '#10b981' },
  { id: 'kick', label: 'Kick', color: '#f59e0b' },
  { id: 'hihat', label: 'HiHat', color: '#f43f5e' },
];

const FX = [
  { label: 'Filter', color: '#00f3ff' },
  { label: 'Echo', color: '#bc13fe' },
  { label: 'Drive', color: '#f59e0b' },
];

interface ProDeckProps {
  deckKey: DeckKey;
  accent: string;
  engine: DJEngine;
  state: ProDeckState;
  track: DeckTrack | null;
  bpm: number;
  onStateChange: (deckKey: DeckKey, patch: Partial<ProDeckState>) => void;
  onSync: (deckKey: DeckKey) => void;
  onPhraseSync?: (deckKey: DeckKey) => void;
  video?: boolean;
  onOpenBpmPoi?: (deckKey: DeckKey) => void;
  className?: string;
  /** Dimensione jog-wheel in px (default: responsive interno). */
  jogSize?: number;
  /** Layout essenziale per la griglia 4 Deck: jog + trasporto, senza scroll. */
  compact?: boolean;
  /** Consolle desktop ridisegnata: header unico, hot cues, niente FX/stems. */
  consoleMode?: boolean;
  /** Colonne hot cues nella consolle desktop (8 nella vista 4 Deck). */
  hotCueColumns?: 4 | 8;
  /** Vista 4 Deck: jog e hot cues affiancati per stare nell'altezza ridotta. */
  sidePads?: boolean;
  /** Dimensione uniforme sincronizzata (4 Deck): stesso valore numerico per A/B/C/D. */
  uniformJogSize?: number;
  /** Report dimensione piatto calcolata (usato per sincronizzazione uniforme 4 Deck). */
  onPlatterSize?: (deckKey: DeckKey, size: number) => void;
  onLoadFile?: (file: File) => void;
  recording?: boolean;
  recordSeconds?: number;
  onToggleRecord?: () => void;
}

export default function ProDeck({
  deckKey,
  accent,
  engine,
  state,
  track,
  bpm,
  onStateChange,
  onSync,
  onPhraseSync,
  video = false,
  onOpenBpmPoi,
  className,
  jogSize,
  compact = false,
  consoleMode = false,
  hotCueColumns = 4,
  sidePads = false,
  uniformJogSize,
  onPlatterSize,
  onLoadFile,
  recording = false,
  recordSeconds = 0,
  onToggleRecord,
}: ProDeckProps) {
  const { t } = useLanguage();
  const [position, setPosition] = useState(0);
  const tallDeck = useMediaQuery('(min-height: 1000px)');
  const shortDeck = useMediaQuery('(max-height: 620px)');
  const bendRef = useRef(0);
  const preTrigTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { zoom: jogZoom } = useJogZoom();
  const { deviceClass } = useInterfaceMode();
  const isCompactDevice = deviceClass === 'smartphone' || deviceClass === 'tablet';
  const baseJogSize = jogSize ?? (tallDeck ? 150 : shortDeck ? 78 : 108);
  const zoomedJogSize = Math.round(baseJogSize * jogZoom);
  // Diametro reale del piatto: 280px (2 Deck) / 190px (4 Deck) × zoom PIATTI.
  // Il valore "moltiplicato per lo zoom PIATTI" è quello definitivo: nessun
  // max-w o padding interno che lo rimpicciolisca, il piatto riempie il riquadro.
  const effectiveJogSize = zoomedJogSize;

  // Il piatto viene limitato allo spazio reale della fascia centrale: con
  // zoom testo alto o nella griglia 4 Deck non sborda mai su hot cues/trasporto.
  const jogAreaRef = useRef<HTMLDivElement>(null);
  const [jogArea, setJogArea] = useState({ width: 0, height: 0 });
  const onPlatterSizeRef = useRef(onPlatterSize);
  onPlatterSizeRef.current = onPlatterSize;

  useLayoutEffect(() => {
    const el = jogAreaRef.current;
    if (!el) return;
    let lastFullscreenAt = 0;
    const onFullscreenChange = () => {
      lastFullscreenAt = Date.now();
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    const update = (width: number, height: number) => {
      // Ignora i ricalcoli indotti da uscita/entrata fullscreen (evita sfarfallio disco).
      if (Date.now() - lastFullscreenAt < 900) return;
      setJogArea((current) =>
        Math.abs(current.width - width) < 1 && Math.abs(current.height - height) < 1
          ? current
          : { width, height },
      );
    };
    // Misura immediata (riavvio / primo mount) + osservazione continua.
    const rect = el.getBoundingClientRect();
    setJogArea((current) =>
      Math.abs(current.width - rect.width) < 1 && Math.abs(current.height - rect.height) < 1
        ? current
        : { width: rect.width, height: rect.height },
    );
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (!box) return;
      update(box.width, box.height);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, []);

  const MAX_JOG_SIZE = 390;
  const fittedJogSize = Math.round(
    Math.max(
      44,
      Math.min(
        MAX_JOG_SIZE,
        effectiveJogSize,
        jogArea.height > 0 ? jogArea.height - 2 : effectiveJogSize,
        jogArea.width > 0 ? jogArea.width - 52 : effectiveJogSize,
      ),
    ),
  );

  // Diametro dinamico anti-taglio (4 Deck / layout compatti): deriva dal
  // contenitore centrale reale misurato via ResizeObserver, cosi il piatto resta
  // rotondo, identico e mai tagliato (finestra normale, fullscreen, riavvio).
  const dynamicJogSize = (() => {
    const w = jogArea.width;
    const h = jogArea.height;
    if (w <= 0 || h <= 0) return Math.max(96, Math.round(effectiveJogSize * jogZoom));
    const availableW = sidePads ? Math.max(0, w - 56) : w;
    const base = Math.min(availableW, h);
    const cap = Math.min(MAX_JOG_SIZE, Math.floor(base * 0.94));
    return Math.min(MAX_JOG_SIZE, Math.max(96, Math.min(Math.floor(base * 0.88 * jogZoom), cap)));
  })();

  useEffect(() => () => { clearPreTrigTimer(); }, []);

  useEffect(() => {
    if (!sidePads) return;
    if (jogArea.width <= 0 || jogArea.height <= 0) return;
    onPlatterSizeRef.current?.(deckKey, dynamicJogSize);
  }, [sidePads, deckKey, dynamicJogSize, jogArea.width, jogArea.height]);

  const resolvedSidePadsJogSize =
    sidePads && typeof uniformJogSize === 'number' && uniformJogSize > 0
      ? uniformJogSize
      : dynamicJogSize;

  useEffect(() => {
    // JogWheel/position: nessun loop quando il deck è fermo o l'AudioContext
    // è sospeso (prima del primo gesto utente). Evita frame e re-render inutili.
    if (!state.isPlaying) return;
    let rafId = 0;
    let last = 0;
    const tick = (time: number) => {
      if (engine.isContextRunning() && time - last > 90) {
        last = time;
        setPosition(engine.getPosition(deckKey));
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [engine, deckKey, state.isPlaying]);

  const clearPreTrigTimer = () => {
    if (preTrigTimerRef.current !== null) {
      window.clearTimeout(preTrigTimerRef.current);
      preTrigTimerRef.current = null;
    }
  };

  const msUntilNextBar = (): number => {
    const rate = Math.max(0.01, Math.abs(engine.getRate(deckKey)));
    const effectiveBpm = Math.max(1, bpm || 120);
    const beatSec = 60 / effectiveBpm;
    const barSec = beatSec * 4;
    const pos = engine.getPosition(deckKey);
    const nextBarPos = Math.ceil((pos + 0.02) / barSec) * barSec;
    const delta = Math.max(0, nextBarPos - pos);
    return (delta / rate) * 1000;
  };

  const scheduleOnNextBar = (fn: () => void) => {
    clearPreTrigTimer();
    const delay = msUntilNextBar();
    if (delay < 25) { fn(); return; }
    preTrigTimerRef.current = window.setTimeout(() => { preTrigTimerRef.current = null; fn(); }, delay);
  };

  const startPlayback = async (seconds: number) => {
    if (engine.getDuration(deckKey) <= 0) return false;
    engine.seek(deckKey, seconds);
    const started = await engine.play(deckKey);
    if (!started) return false;
    onStateChange(deckKey, { isPlaying: true, isCue: false });
    return true;
  };

  const handlePlayPause = async () => {
    if (state.isPlaying) {
      clearPreTrigTimer();
      engine.pause(deckKey);
      onStateChange(deckKey, { isPlaying: false });
    } else {
      if (engine.getDuration(deckKey) <= 0) return;
      const doPlay = async () => {
        const started = await engine.play(deckKey);
        if (started) onStateChange(deckKey, { isPlaying: true, isCue: false });
      };
      if (state.preTrig) {
        scheduleOnNextBar(() => { void doPlay(); });
      } else {
        await doPlay();
      }
    }
  };

  const handleStop = () => {
    engine.pause(deckKey);
    engine.seek(deckKey, 0);
    engine.setCuePoint(deckKey, 0);
    setPosition(0);
    onStateChange(deckKey, { isPlaying: false, isCue: false, cueOffset: 0 });
  };

  const handleCue = () => {
    if (!state.isCue) {
      const cuePoint = engine.getPosition(deckKey);
      engine.setCuePoint(deckKey, cuePoint);
      onStateChange(deckKey, { isCue: true, cueOffset: cuePoint });
      if (!state.isPlaying) void startPlayback(cuePoint);
    } else {
      onStateChange(deckKey, { isCue: false });
      if (state.isPlaying) void startPlayback(engine.getCuePoint(deckKey));
    }
  };

  const toggleStem = (stemId: string) => {
    if (stemId === 'vocal') {
      // "ESTRAI VOCE": isola davvero lo stem vocale nel motore audio.
      const next = !engine.isVocalIsolation(deckKey);
      const apply = () => {
        engine.setVocalIsolation(deckKey, next);
        onStateChange(deckKey, { stems: { ...state.stems, vocal: next } });
      };
      // PRE-TRIG: quantizza l'avvio (attivazione) sul prossimo beat 1.
      if (next && state.preTrig) { scheduleOnNextBar(apply); return; }
      apply();
      return;
    }
    const next = !state.stems[stemId];
    const apply = () => onStateChange(deckKey, { stems: { ...state.stems, [stemId]: next } });
    if (next && state.preTrig) { scheduleOnNextBar(apply); return; }
    apply();
  };

  const setFx = (index: number, value: number) => {
    const next = [...state.fx] as [number, number, number];
    next[index] = value;
    onStateChange(deckKey, { fx: next });
  };

  const handleJogStart = (mode: JogMode) => {
    bendRef.current = 0;
    if (mode === 'vinyl') engine.beginScratch(deckKey);
    else engine.setPitchBend(deckKey, 0);
  };

  const handleJogMove = (delta: number, mode: JogMode) => {
    if (mode === 'vinyl') {
      const beatSeconds = 60 / Math.max(1, bpm);
      const next = engine.getPosition(deckKey) + delta * beatSeconds * 0.55;
      engine.scratchTo(deckKey, next, delta > 0 ? 1 : -1);
    } else {
      bendRef.current = Math.max(-0.24, Math.min(0.24, bendRef.current + delta * 1.3));
      engine.setPitchBend(deckKey, bendRef.current);
    }
  };

  const handleJogEnd = (mode: JogMode) => {
    if (mode === 'vinyl') {
      engine.endScratch(deckKey, true);
    } else {
      bendRef.current = 0;
      engine.setPitchBend(deckKey, 0);
    }
  };

  const startBend = (amount: number) => () => {
    bendRef.current = 0;
    engine.setPitchBend(deckKey, amount);
  };

  const endBend = () => {
    bendRef.current = 0;
    engine.setPitchBend(deckKey, 0);
  };

  const handleVideoCuePad = (index: number) => {
    const beatSeconds = 60 / Math.max(1, bpm);
    const cuePoint = Math.max(0, engine.getPosition(deckKey) + index * beatSeconds);
    engine.setCuePoint(deckKey, cuePoint);
    onStateChange(deckKey, { isCue: true, cueOffset: cuePoint });
    if (!state.isPlaying) void startPlayback(cuePoint);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onLoadFile?.(file);
    e.target.value = '';
  };

  const formatClock = (seconds: number): string => {
    const total = Math.max(0, Math.floor(seconds));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const duration = track?.duration ?? engine.getDuration(deckKey);
  const trackElapsed = Math.min(position, duration > 0 ? duration : position);
  const elapsed = recording ? recordSeconds : trackElapsed;
  const remaining = duration > 0 ? Math.max(0, duration - trackElapsed) : 0;
  const progress = duration > 0
    ? Math.min(1, Math.max(0, trackElapsed / duration))
    : (recording ? Math.min(1, recordSeconds / Math.max(recordSeconds, 300)) : 0);

  return (
    <div
      data-deck={deckKey}
      className={cn(
        'deck-slot flex flex-col min-h-0',
        shortDeck || compact ? 'gap-1 p-1.5' : 'gap-1.5 p-2',
        className,
      )}
      style={{ borderTopColor: accent }}
    >
      {/* Header unico: AGGIUNGI TRACCIA + REC a sinistra, barra luminosa e
          secondi a destra. Nessuna seconda riga e nessun elemento sovrapposto. */}
      <div className="flex items-center gap-1.5 min-w-0 shrink-0">
        <span
          className="px-1.5 py-1 rounded-md flex items-center justify-center text-[10px] font-extrabold text-black shrink-0 tracking-wider whitespace-nowrap"
          style={{ background: accent, boxShadow: `0 0 10px ${accent}88` }}
        >
          DECK {deckKey}
        </span>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            'inline-flex items-center shrink-0 rounded-lg border-2 border-cyan-300/70 bg-cyan-500/20 font-extrabold uppercase tracking-wider text-cyan-50 hover:bg-cyan-500/35 active:scale-95 transition-all whitespace-nowrap shadow-[0_0_14px_rgba(34,211,238,0.28)]',
            consoleMode || compact ? 'px-2 py-1 text-[10px]' : 'px-3 py-2 text-xs',
          )}
          title={`Aggiungi traccia al deck di NC CREATOR PRO`}
          aria-label={`Aggiungi traccia al deck di NC CREATOR PRO`}
        >
          {consoleMode || sidePads ? t('deck.addTrackShort') : t('deck.addTrack')}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.ogg,.flac,.aac,.m4a"
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          type="button"
          onClick={onToggleRecord}
          className={cn(
            'inline-flex items-center gap-1 rounded-lg border-2 font-extrabold uppercase tracking-wider transition-all active:scale-95 whitespace-nowrap shrink-0',
            consoleMode || compact ? 'px-2 py-1 text-[10px]' : 'px-3 py-2 text-xs',
            recording
              ? 'border-red-300 bg-red-500/45 text-red-50 shadow-[0_0_18px_rgba(239,68,68,0.75)] animate-pulse'
              : 'border-red-400/70 bg-red-500/20 text-red-100 hover:bg-red-500/35 shadow-[0_0_12px_rgba(239,68,68,0.2)]',
          )}
          title={recording ? 'Ferma registrazione ed esporta WAV' : 'Registra il mix in WAV'}
          aria-label={recording ? 'Ferma registrazione ed esporta WAV' : 'Registra il mix in WAV'}
        >
          <span aria-hidden="true" className={cn('text-sm leading-none', recording && 'animate-pulse')}>🔴</span>
          REC
        </button>

        <div className="flex-1 min-w-0 flex items-center gap-1.5">
          <div className={cn('relative flex-1 rounded-md border border-white/15 bg-black/55 overflow-hidden shadow-[inset_0_0_8px_rgba(0,0,0,0.6)]', consoleMode || compact ? 'h-4' : 'h-5')}>
            <div
              className="absolute inset-y-0 left-0 rounded-r-md transition-[width] duration-150"
              style={{
                width: `${progress * 100}%`,
                background: `linear-gradient(90deg, ${accent}cc, ${accent}, #ffffffcc)`,
                boxShadow: `0 0 14px ${accent}99`,
              }}
            />
            <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.25) 0 1px, transparent 1px 4px)' }} />
            <div className="absolute inset-0 flex items-center px-1.5">
              <span className="text-[10px] font-extrabold text-white/90 truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                {track?.title ?? (recording ? t('deck.recording') : consoleMode ? '—' : t('deck.noTrack'))}
              </span>
            </div>
          </div>
          <div className={cn('shrink-0 flex items-center gap-1 font-extrabold font-mono whitespace-nowrap', consoleMode || compact ? 'text-[9px]' : 'text-[10px]')}>
            <span className="text-cyan-100 bg-black/40 px-1 py-0.5 rounded border border-cyan-400/30">{formatClock(elapsed)}</span>
            <span className="text-white/60">/</span>
            <span className="text-amber-100 bg-black/40 px-1 py-0.5 rounded border border-amber-400/30">-{formatClock(remaining)}</span>
          </div>
        </div>
      </div>

      {!video ? (
        <div className="flex flex-col gap-1 min-h-0 flex-1 min-w-0">
          {!compact && !consoleMode && (
            <>
              <div className="grid grid-cols-3 gap-1 rounded-md border border-white/10 bg-black/40 py-0.5 shrink-0">
                {FX.map((fx, index) => (
                  <TouchLevel
                    key={fx.label}
                    label={fx.label}
                    value={state.fx[index]}
                    accent={fx.color}
                    size={tallDeck ? 26 : shortDeck ? 18 : 21}
                    onChange={(value) => setFx(index, value)}
                  />
                ))}
              </div>

              <div className={cn('grid gap-1 shrink-0', isCompactDevice ? 'grid-cols-3 sm:grid-cols-5 gap-2' : 'grid-cols-5')}>
                {STEMS.map((stem) => {
                  const active = stem.id === 'vocal' ? engine.isVocalIsolation(deckKey) : (state.stems[stem.id] ?? false);
                  return (
                    <button
                      key={stem.id}
                      type="button"
                      onClick={() => toggleStem(stem.id)}
                      className={cn(
                        'hw-press rounded text-xs font-extrabold border transition-all duration-150 active:scale-95 px-0.5 leading-none min-w-0',
                        isCompactDevice ? 'whitespace-nowrap truncate' : 'whitespace-normal break-words',
                        tallDeck ? 'h-8' : shortDeck ? 'h-6' : 'h-7',
                        active ? 'text-black border-transparent active-hardware-blink' : 'text-white/50 border-white/10 bg-white/5 hover:text-white/80',
                      )}
                      style={active ? ({ background: stem.color, boxShadow: `0 0 10px ${stem.color}88`, ['--blink-color' as string]: stem.color } as React.CSSProperties) : undefined}
                    >
                      {stem.label}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {sidePads ? (
            /* 4 Deck: piatto a sinistra (tutta altezza) + a destra Hot Cues sopra e CUE/PLAY/SYNC sotto. */
            <div className="flex flex-1 min-h-0 min-w-0 flex-row items-center gap-2">
              <div ref={jogAreaRef} className="relative flex h-full max-h-[390px] min-h-0 min-w-0 max-w-[390px] flex-[1.15] items-center justify-center self-stretch overflow-hidden">
                <JogWheel
                  isPlaying={state.isPlaying}
                  size={resolvedSidePadsJogSize}
                  accent={accent}
                  mode={state.jogMode}
                  position={position}
                  duration={track?.duration ?? engine.getDuration(deckKey)}
                  deckStatus={state.isPlaying ? 'playing' : position > 0.5 ? 'paused' : 'stopped'}
                  onJogStart={handleJogStart}
                  onJogMove={handleJogMove}
                  onJogEnd={handleJogEnd}
                  onCenterClick={() => void handlePlayPause()}
                  onCenterDoubleClick={handleStop}
                />
                <div className="absolute right-0 top-1/2 z-10 -translate-y-1/2">
                  <PitchSlider
                    value={state.pitch}
                    onChange={(value) => onStateChange(deckKey, { pitch: value })}
                    compact
                    scale={Math.min(jogZoom, 1.05)}
                  />
                </div>
              </div>
              <div className="flex min-h-0 min-w-0 flex-1 flex-col justify-between gap-1 self-stretch">
                <PadGrid
                  engine={engine}
                  deckKey={deckKey}
                  bpm={bpm}
                  state={state}
                  onStateChange={onStateChange}
                  columns={4}
                  hotCuesOnly
                  cueCount={4}
                  dense
                  className="w-full shrink-0"
                />
                <div className="grid w-full shrink-0 grid-cols-3 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCue}
                    className={cn(
                      'hw-press relative rounded-xl flex flex-col items-center justify-center gap-0.5 border-2 transition-all active:scale-95 text-xs font-extrabold uppercase tracking-wider',
                      'h-14 min-h-14',
                      state.isCue
                        ? 'text-amber-200 border-amber-300/70 bg-amber-500/20 shadow-[0_0_16px_rgba(245,158,11,0.45)] active-hardware-blink'
                        : 'text-white/90 border-white/25 bg-white/10 hover:bg-white/20 hover:text-white',
                    )}
                    style={state.isCue ? ({ ['--blink-color' as string]: 'rgba(245,158,11,0.95)' } as React.CSSProperties) : undefined}
                    aria-label="Cue"
                  >
                    <CircleDot size={20} />
                    <span className="leading-none">{t('deck.cue')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePlayPause}
                    className={cn(
                      'hw-press rounded-xl flex flex-col items-center justify-center gap-0.5 border-2 transition-all active:scale-95 text-xs font-extrabold uppercase tracking-wider',
                      'h-16 min-h-16',
                      state.isPlaying
                        ? 'bg-red-950/85 border-red-400/80 text-red-100 shadow-[0_0_20px_rgba(255,42,42,0.5)] active-hardware-blink'
                        : 'bg-slate-900 border-spatial-cyan/70 text-spatial-cyan shadow-[0_0_18px_rgba(0,243,255,0.35)] hover:bg-slate-800',
                    )}
                    style={state.isPlaying ? ({ ['--blink-color' as string]: 'rgba(239,68,68,0.95)' } as React.CSSProperties) : undefined}
                    aria-label={state.isPlaying ? 'Pause' : 'Play'}
                  >
                    {state.isPlaying ? <Pause size={24} /> : <Play size={24} />}
                    <span className="leading-none">{state.isPlaying ? t('deck.pause') : t('deck.play')}</span>
                  </button>

                                  <div className="flex flex-col gap-0.5 h-14 min-h-14">
                  <button
                    type="button"
                    onClick={() => onSync(deckKey)}
                    className="hw-press flex-1 min-h-0 rounded-lg flex items-center justify-center gap-1 border-2 border-cyan-300/35 bg-cyan-500/10 text-cyan-100 hover:bg-cyan-500/20 hover:text-white active:scale-95 transition-all text-[10px] font-extrabold uppercase tracking-wider px-1"
                    aria-label="Sync"
                    title="SYNC: allinea BPM"
                  >
                    <Zap size={14} />
                    <span className="leading-none">{t('deck.sync')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onPhraseSync?.(deckKey)}
                    className="hw-press flex-1 min-h-0 rounded-lg flex items-center justify-center gap-1 border border-fuchsia-300/35 bg-fuchsia-500/10 text-fuchsia-100 hover:bg-fuchsia-500/20 hover:text-white active:scale-95 transition-all text-[8px] font-extrabold uppercase tracking-wider px-1"
                    aria-label="Phrase Sync"
                    title="PHRASE SYNC: allinea BPM e fase frase (8 bar) tra i deck"
                  >
                    <span className="leading-none">{t('deck.phraseSync')}</span>
                  </button>
                </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Piatto centrato orizzontalmente e verticalmente su tutta la larghezza del deck. */}
              <div ref={jogAreaRef} className="relative flex max-h-[390px] max-w-[390px] flex-1 min-h-0 min-w-0 items-center justify-center overflow-hidden">
                <JogWheel
                  isPlaying={state.isPlaying}
                  size={fittedJogSize}
                  accent={accent}
                  mode={state.jogMode}
                  position={position}
                  duration={track?.duration ?? engine.getDuration(deckKey)}
                  deckStatus={state.isPlaying ? 'playing' : position > 0.5 ? 'paused' : 'stopped'}
                  onJogStart={handleJogStart}
                  onJogMove={handleJogMove}
                  onJogEnd={handleJogEnd}
                  onCenterClick={() => void handlePlayPause()}
                  onCenterDoubleClick={handleStop}
                />
                {!compact && (
                  <div className="absolute right-0 top-1/2 -translate-y-1/2">
                    <PitchSlider
                      value={state.pitch}
                      onChange={(value) => onStateChange(deckKey, { pitch: value })}
                      compact
                      scale={Math.max(0.85, Math.min(1.25, fittedJogSize / 420))}
                    />
                  </div>
                )}
              </div>

              <PadGrid
                engine={engine}
                deckKey={deckKey}
                bpm={bpm}
                state={state}
                onStateChange={onStateChange}
                columns={consoleMode ? hotCueColumns : 4}
                hotCuesOnly={consoleMode}
                dense={consoleMode}
                className="w-full shrink-0"
              />
            </>
          )}

          {!sidePads && !compact && !consoleMode && (
            <LoopBar
              engine={engine}
              deckKey={deckKey}
              bpm={bpm}
              state={state}
              onStateChange={onStateChange}
              className="w-full shrink-0"
            />
          )}

          {/* Plancia inferiore a tutta larghezza: CUE · PLAY/PAUSE · SYNC. */}
          {!sidePads && (
            <div className="grid grid-cols-3 gap-2 items-center w-full shrink-0">
              <button
                type="button"
                onClick={handleCue}
                className={cn(
                  'hw-press relative rounded-xl flex flex-col items-center justify-center gap-0.5 border-2 transition-all active:scale-95 text-xs font-extrabold uppercase tracking-wider',
                  compact ? 'h-12 min-h-12' : tallDeck ? 'h-14 min-h-14' : shortDeck ? 'h-11 min-h-11' : 'h-12 min-h-12',
                  state.isCue
                    ? 'text-amber-200 border-amber-300/70 bg-amber-500/20 shadow-[0_0_16px_rgba(245,158,11,0.45)] active-hardware-blink'
                    : 'text-white/90 border-white/25 bg-white/10 hover:bg-white/20 hover:text-white',
                )}
                style={state.isCue ? ({ ['--blink-color' as string]: 'rgba(245,158,11,0.95)' } as React.CSSProperties) : undefined}
                aria-label="Cue"
              >
                <CircleDot size={compact ? 18 : 20} />
                <span className="leading-none">{t('deck.cue')}</span>
              </button>

              <button
                type="button"
                onClick={handlePlayPause}
                className={cn(
                  'hw-press rounded-xl flex flex-col items-center justify-center gap-0.5 border-2 transition-all active:scale-95 text-xs font-extrabold uppercase tracking-wider',
                  compact ? 'h-14 min-h-14' : tallDeck ? 'h-16 min-h-16' : shortDeck ? 'h-12 min-h-12' : 'h-14 min-h-14',
                  state.isPlaying
                    ? 'bg-red-950/85 border-red-400/80 text-red-100 shadow-[0_0_20px_rgba(255,42,42,0.5)] active-hardware-blink'
                    : 'bg-slate-900 border-spatial-cyan/70 text-spatial-cyan shadow-[0_0_18px_rgba(0,243,255,0.35)] hover:bg-slate-800',
                )}
                style={state.isPlaying ? ({ ['--blink-color' as string]: 'rgba(239,68,68,0.95)' } as React.CSSProperties) : undefined}
                aria-label={state.isPlaying ? 'Pause' : 'Play'}
              >
                {state.isPlaying ? <Pause size={compact ? 20 : 24} /> : <Play size={compact ? 20 : 24} />}
                <span className="leading-none">{state.isPlaying ? t('deck.pause') : t('deck.play')}</span>
              </button>

                            <div className={cn('flex flex-col gap-0.5', compact ? 'h-12 min-h-12' : tallDeck ? 'h-14 min-h-14' : shortDeck ? 'h-11 min-h-11' : 'h-12 min-h-12')}>
                <button
                  type="button"
                  onClick={() => onSync(deckKey)}
                  className="hw-press flex-1 min-h-0 rounded-lg flex items-center justify-center gap-1 border-2 border-cyan-300/35 bg-cyan-500/10 text-cyan-100 hover:bg-cyan-500/20 hover:text-white active:scale-95 transition-all text-[10px] font-extrabold uppercase tracking-wider px-1"
                  aria-label="Sync"
                  title="SYNC: allinea BPM"
                >
                  <Zap size={compact ? 14 : 16} />
                  <span className="leading-none">{t('deck.sync')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPhraseSync?.(deckKey)}
                  className="hw-press flex-1 min-h-0 rounded-lg flex items-center justify-center gap-1 border border-fuchsia-300/35 bg-fuchsia-500/10 text-fuchsia-100 hover:bg-fuchsia-500/20 hover:text-white active:scale-95 transition-all text-[9px] font-extrabold uppercase tracking-wider px-1"
                  aria-label="Phrase Sync"
                  title="PHRASE SYNC: allinea BPM e fase frase (8 bar) tra i deck"
                >
                  <span className="leading-none">{t('deck.phraseSync')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Solo 4 Deck Desktop: barra compatta di SFX istantanei Web Audio
              nella fascia inferiore, senza ridurre CUE / PLAY / SYNC. */}
          {compact && (
            <InstantFxBar engine={engine} deckKey={deckKey} className="mt-0.5" />
          )}

          {/* Jog mode + pitch bend + monitor, a tutta larghezza. */}
          <div className={cn('grid grid-cols-[auto_1fr_1fr_auto] gap-1 items-center w-full shrink-0', (compact || consoleMode) && 'hidden')}>
            <button
              type="button"
              onClick={() => onStateChange(deckKey, { jogMode: state.jogMode === 'vinyl' ? 'cdj' : 'vinyl' })}
              className={cn(
                'px-1.5 py-0.5 rounded text-xs font-black uppercase tracking-wider border transition-all active:scale-95 whitespace-nowrap',
                state.jogMode === 'vinyl'
                  ? 'text-amber-300 border-amber-400/45 bg-amber-500/10'
                  : 'text-spatial-cyan border-spatial-cyan/45 bg-spatial-cyan/10',
              )}
              aria-label="Cambia fisica piatto"
            >
              {state.jogMode === 'vinyl' ? 'VINYL' : 'CDJ'}
            </button>
            <button
              type="button"
              onPointerDown={startBend(-0.04)}
              onPointerUp={endBend}
              onPointerCancel={endBend}
              onPointerLeave={endBend}
              className="min-h-6 rounded border border-white/10 bg-white/5 text-xs font-black text-white/60 hover:text-white active:scale-95 touch-none"
              aria-label="Pitch bend negativo"
            >
              −
            </button>
            <button
              type="button"
              onPointerDown={startBend(0.04)}
              onPointerUp={endBend}
              onPointerCancel={endBend}
              onPointerLeave={endBend}
              className="min-h-6 rounded border border-white/10 bg-white/5 text-xs font-black text-white/60 hover:text-white active:scale-95 touch-none"
              aria-label="Pitch bend positivo"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => onStateChange(deckKey, { monitor: !state.monitor })}
              className={cn(
                'min-h-6 px-1.5 rounded border text-xs font-black uppercase tracking-wider inline-flex items-center gap-1 transition-all active:scale-95 whitespace-nowrap',
                state.monitor
                  ? 'text-emerald-300 border-emerald-400/50 bg-emerald-500/15 shadow-[0_0_10px_rgba(16,185,129,0.3)] active-hardware-blink'
                  : 'text-white/50 border-white/10 bg-white/5',
              )}
              style={state.monitor ? ({ ['--blink-color' as string]: 'rgba(16,185,129,0.95)' } as React.CSSProperties) : undefined}
              aria-pressed={state.monitor}
              aria-label="Monitor cuffia pre-fader"
            >
              <Headphones size={12} />
              MON
            </button>
          </div>
        </div>
      ) : (
        <VideoPreview
          deckKey={deckKey}
          accent={accent}
          title={track?.title ?? null}
          bpm={bpm}
          onCuePad={handleVideoCuePad}
          className="mb-1 flex-1 min-h-0"
        />
      )}

      {!video && !compact && (
        <div className="flex items-center justify-between gap-2 px-0.5 text-[10px] font-extrabold font-mono text-white/30 leading-none min-w-0">
          <span className="flex items-center gap-1 shrink-0 whitespace-nowrap">
            <Repeat size={11} className={state.isLooping ? 'text-amber-400' : undefined} />
            {state.isLooping ? t('deck.loopActive') : t('deck.loopOff')}
          </span>
          <span className="flex items-center gap-1.5 min-w-0">
            <span className="truncate" style={{ color: accent }}>{bpm.toFixed(2)} BPM</span>
            {onOpenBpmPoi && (
              <button
                type="button"
                onClick={() => onOpenBpmPoi(deckKey)}
                className="shrink-0 px-1 py-0 rounded text-[8px] font-bold uppercase text-spatial-cyan border border-spatial-cyan/40 bg-spatial-cyan/10 hover:bg-spatial-cyan/20 active:scale-95 transition-all"
                aria-label={`Apri editor BPM e POI del Deck ${deckKey}`}
                title="BPM / POI"
              >
                POI
              </button>
            )}
            <span className="truncate text-right">
              {track?.key ?? '--'}
              {consoleMode || sidePads ? '' : ` • ${track ? track.bpm.toFixed(2) : '128.00'} base`}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
