import { useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { CircleDot, Headphones, Pause, Play, Upload, Zap } from 'lucide-react';
import JogWheel from '@/components/dj/JogWheel';
import PitchSlider from '@/components/dj/PitchSlider';
import MechanicalFader from '@/components/common/MechanicalFader';
import LoopBar from '@/components/pro/LoopBar';
import PadGrid from '@/components/pro/PadGrid';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, DeckTrack, JogMode, ProDeckState } from '@/types';

interface TouchDeckProps {
  deckKey: DeckKey;
  accent: string;
  engine: DJEngine;
  state: ProDeckState;
  track: DeckTrack | null;
  bpm: number;
  loading?: boolean;
  compact?: boolean;
  onStateChange: (deckKey: DeckKey, patch: Partial<ProDeckState>) => void;
  onSync: (deckKey: DeckKey) => void;
  onPhraseSync?: (deckKey: DeckKey) => void;
  onLoadFile: (file: File) => void;
  className?: string;
}

export default function TouchDeck({
  deckKey,
  accent,
  engine,
  state,
  track,
  bpm,
  loading = false,
  compact = false,
  onStateChange,
  onSync,
  onPhraseSync,
  onLoadFile,
  className,
}: TouchDeckProps) {
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bendRef = useRef(0);
  const [padsOpen, setPadsOpen] = useState(false);
  const jogSize = compact ? 145 : 210;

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
      engine.pause(deckKey);
      onStateChange(deckKey, { isPlaying: false });
      return;
    }
    if (engine.getDuration(deckKey) <= 0) return;
    const started = await engine.play(deckKey);
    if (started) onStateChange(deckKey, { isPlaying: true, isCue: false });
  };

  const handleStop = () => {
    engine.pause(deckKey);
    engine.seek(deckKey, 0);
    engine.setCuePoint(deckKey, 0);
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

  const handleJogStart = (mode: JogMode) => {
    bendRef.current = 0;
    if (mode === 'vinyl') {
      engine.beginScratch(deckKey);
    } else {
      engine.setPitchBend(deckKey, 0);
    }
  };

  const handleJogMove = (delta: number, mode: JogMode) => {
    if (mode === 'vinyl') {
      const beatSeconds = 60 / Math.max(1, bpm);
      const next = engine.getPosition(deckKey) + delta * beatSeconds * 0.55;
      engine.scratchTo(deckKey, next, delta > 0 ? 1 : -1);
    } else {
      bendRef.current = Math.max(-0.24, Math.min(0.24, bendRef.current + delta * 1.4));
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

  const handleBend = (amount: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    engine.setPitchBend(deckKey, amount);
  };

  const endBend = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    engine.setPitchBend(deckKey, 0);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onLoadFile(file);
    e.target.value = '';
  };

  const bigButton = compact
    ? 'min-h-10 rounded-lg border flex flex-col items-center justify-center gap-0.5 text-[9px] font-black uppercase tracking-wider transition-all active:scale-95'
    : 'min-h-14 rounded-xl border flex flex-col items-center justify-center gap-1 text-[10px] font-black uppercase tracking-wider transition-all active:scale-95';

  return (
    <section
      data-deck={deckKey}
      className={cn('deck-slot flex flex-col min-w-0', compact ? 'gap-2 p-2' : 'gap-3 p-3', className)}
      style={{ borderTopColor: accent }}
      aria-label={`Deck ${deckKey}`}
    >
      {/* Header traccia: badge e pulsanti shrink-0 whitespace-nowrap, titolo truncate */}
      <div className="flex items-center gap-3 min-w-0">
        <span
          className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-sm font-black text-black"
          style={{ background: accent, boxShadow: `0 0 12px ${accent}77` }}
        >
          {deckKey}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-base font-bold text-white/90 truncate leading-tight">
            {track?.title ?? t('deck.noTrackFull')}
          </p>
          <p className="text-[11px] text-white/40 truncate leading-tight">
            {loading ? t('deck.loading') : state.isPlaying ? t('deck.playing') : t('deck.ready')}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
          <span className="text-sm font-mono font-black" style={{ color: accent }}>
            {bpm.toFixed(2)}
          </span>
          <span className="text-xs font-mono text-white/65">{track?.key ?? '--'}</span>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 min-h-10 px-2.5 rounded-lg border border-white/15 bg-white/5 text-[10px] font-bold uppercase text-white/70 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
            aria-label={`${t('deck.loadTrackAria')} ${deckKey}`}
          >
            <Upload size={13} />
            {t('deck.load')}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.flac,.aac"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
      </div>

      {/* Modalità piatto + pitch bend */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="inline-flex rounded-lg border border-white/12 bg-black/45 p-0.5 shrink-0">
          {(['vinyl', 'cdj'] as JogMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onStateChange(deckKey, { jogMode: mode })}
              className={cn(
                'min-h-9 px-3 rounded-md text-[10px] font-black uppercase tracking-widest transition-all',
                state.jogMode === mode
                  ? mode === 'vinyl'
                    ? 'bg-amber-400/25 text-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.3)]'
                    : 'bg-spatial-cyan/20 text-spatial-cyan shadow-[0_0_10px_rgba(0,243,255,0.3)]'
                  : 'text-white/40',
              )}
              aria-pressed={state.jogMode === mode}
            >
              {mode === 'vinyl' ? 'VINYL' : 'CDJ'}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[9px] font-bold uppercase tracking-widest text-white/35">{t('deck.pitchBend')}</span>
          <button
            type="button"
            onPointerDown={handleBend(-0.06)}
            onPointerUp={endBend}
            onPointerCancel={endBend}
            onPointerLeave={endBend}
            className="w-11 h-10 rounded-lg border border-white/15 bg-white/5 text-lg font-black text-white/75 active:scale-90 touch-none"
            aria-label="Pitch bend negativo"
          >
            −
          </button>
          <button
            type="button"
            onPointerDown={handleBend(0.06)}
            onPointerUp={endBend}
            onPointerCancel={endBend}
            onPointerLeave={endBend}
            className="w-11 h-10 rounded-lg border border-white/15 bg-white/5 text-lg font-black text-white/75 active:scale-90 touch-none"
            aria-label="Pitch bend positivo"
          >
            +
          </button>
        </div>
      </div>

      {/* Piatto gigante + pitch + volume */}
      <div className="flex items-center justify-center gap-3 min-w-0">
        <div className="flex flex-col items-center gap-2 shrink-0">
          <PitchSlider
            value={state.pitch}
            onChange={(value) => onStateChange(deckKey, { pitch: value })}
            compact={false}
          />
        </div>
        <JogWheel
          size={jogSize}
          mode={state.jogMode}
          accent={accent}
          isPlaying={state.isPlaying}
          position={engine.getPosition(deckKey)}
          duration={track?.duration ?? engine.getDuration(deckKey)}
          deckStatus={state.isPlaying ? 'playing' : engine.getPosition(deckKey) > 0.5 ? 'paused' : 'stopped'}
          onJogStart={handleJogStart}
          onJogMove={handleJogMove}
          onJogEnd={handleJogEnd}
          onCenterClick={() => void handlePlayPause()}
          onCenterDoubleClick={handleStop}
        />
        <div className="flex flex-col items-center gap-2 shrink-0">
          <span className="text-[9px] font-bold uppercase tracking-widest text-white/35">{t('deck.volume')}</span>
          <MechanicalFader
            value={state.volume}
            min={0}
            max={100}
            onChange={(value) => onStateChange(deckKey, { volume: value })}
            className="w-10 h-[clamp(140px,26vh,220px)]"
          />
          <span className="text-xs font-mono text-spatial-cyan">{Math.round(state.volume)}</span>
        </div>
      </div>

      {/* Transport grande */}
      <div className="grid grid-cols-4 gap-2">
        <button
          type="button"
          onClick={handleCue}
          aria-label="Cue"
          className={cn(
            bigButton,
            state.isCue
              ? 'text-amber-200 border-amber-400/55 bg-amber-500/15 shadow-[0_0_14px_rgba(245,158,11,0.3)]'
              : 'text-white/65 border-white/12 bg-white/5',
          )}
        >
          <CircleDot size={20} />
          {t('deck.cue')}
        </button>
        <button
          type="button"
          onClick={handlePlayPause}
          className={cn(
            bigButton,
            'col-span-2 border-2',
            state.isPlaying
              ? 'bg-red-950/80 border-red-500/70 text-red-200 shadow-[0_0_24px_rgba(255,42,42,0.4)]'
              : 'bg-slate-900 border-spatial-cyan/65 text-spatial-cyan shadow-[0_0_20px_rgba(0,243,255,0.28)]',
          )}
          aria-label={state.isPlaying ? 'Pause' : 'Play'}
        >
          {state.isPlaying ? <Pause size={26} /> : <Play size={26} />}
          {state.isPlaying ? t('deck.pause') : t('deck.play')}
        </button>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => onSync(deckKey)}
            aria-label="Sync"
            className={cn(bigButton, 'text-cyan-100 border-cyan-400/35 bg-cyan-500/10')}
          >
            <Zap size={20} />
            {t('deck.sync')}
          </button>
          <button
            type="button"
            onClick={() => onPhraseSync?.(deckKey)}
            aria-label="Phrase Sync"
            title={t('deck.phraseSyncTitle')}
            className={cn(
              'min-h-9 rounded-xl border flex items-center justify-center gap-1.5 text-[9px] font-black uppercase tracking-wider transition-all active:scale-95',
              'text-fuchsia-100 border-fuchsia-400/35 bg-fuchsia-500/10',
            )}
          >
            {t('deck.phraseSync')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onStateChange(deckKey, { monitor: !state.monitor })}
          className={cn(
            compact
              ? 'min-h-9 rounded-lg border flex items-center justify-center gap-1.5 text-[9px] font-black uppercase tracking-wider transition-all active:scale-95'
              : 'min-h-12 rounded-xl border flex items-center justify-center gap-2 text-[11px] font-black uppercase tracking-wider transition-all active:scale-95',
            state.monitor
              ? 'text-emerald-200 border-emerald-400/55 bg-emerald-500/15 shadow-[0_0_16px_rgba(16,185,129,0.3)]'
              : 'text-white/55 border-white/12 bg-white/5',
          )}
          aria-pressed={state.monitor}
          aria-label={t('deck.monitorAria')}
        >
          <Headphones size={17} />
          🎧 {t('deck.monitor')} {state.monitor ? 'ON' : ''}
        </button>
        <button
          type="button"
          onClick={() => onStateChange(deckKey, { isLooping: false })}
          className={cn(
            'rounded-lg border border-white/12 bg-white/5 font-black uppercase tracking-wider text-white/55 hover:text-white/85 active:scale-95 transition-all',
            compact ? 'min-h-9 text-[9px]' : 'min-h-12 text-[11px]',
          )}
        >
          {t('deck.loopOff')}
        </button>
      </div>

      <button
        type="button"
        onClick={() => onStateChange(deckKey, { preTrig: !state.preTrig })}
        className={cn(
          'rounded-lg border font-black uppercase tracking-wider transition-all active:scale-95',
          compact ? 'min-h-9 text-[9px] px-2' : 'min-h-11 text-[10px] px-3',
          state.preTrig
            ? 'text-amber-200 border-amber-400/60 bg-amber-500/15 shadow-[0_0_12px_rgba(245,158,11,0.25)]'
            : 'text-white/55 border-white/12 bg-white/5',
        )}
        aria-pressed={!!state.preTrig}
        aria-label="Pre-Trig"
        title={t('deck.preTrigTitle')}
      >
        {t('deck.preTrig')} {state.preTrig ? 'ON' : 'OFF'}
      </button>

      {compact ? (
        <>
          <button
            type="button"
            onClick={() => setPadsOpen((current) => !current)}
            className="min-h-10 w-full rounded-xl border border-spatial-cyan/35 bg-spatial-cyan/10 text-[11px] font-black uppercase tracking-wider text-spatial-cyan active:scale-95 transition-all inline-flex items-center justify-center gap-2"
            aria-expanded={padsOpen}
          >
            🎯 {t('deck.cuesLoop')} {padsOpen ? '▲' : '▼'}
          </button>
          {padsOpen && (
            <>
              <LoopBar
                engine={engine}
                deckKey={deckKey}
                bpm={bpm}
                state={state}
                onStateChange={onStateChange}
                touch
              />
              <PadGrid
                engine={engine}
                deckKey={deckKey}
                bpm={bpm}
                state={state}
                onStateChange={onStateChange}
                touch
              />
            </>
          )}
        </>
      ) : (
        <>
          <LoopBar
            engine={engine}
            deckKey={deckKey}
            bpm={bpm}
            state={state}
            onStateChange={onStateChange}
            touch
          />

          <PadGrid
            engine={engine}
            deckKey={deckKey}
            bpm={bpm}
            state={state}
            onStateChange={onStateChange}
            touch
          />
        </>
      )}
    </section>
  );
}
