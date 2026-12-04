import { useEffect, useRef, useState, type DragEvent } from 'react';
import JogWheel from './JogWheel';
import Waveform from './Waveform';
import DeckControls from './DeckControls';
import PitchSlider from './PitchSlider';
import AIStemsButtons from './AIStemsButtons';
import { Music, Upload } from 'lucide-react';
import { cn } from '@/utils/cn';
import { DJEngine } from '@/engine/DJEngine';
import type { TrackMeta } from '@/engine/DJEngine';
import type { DeckState } from '@/types';
import MechanicalFader from '@/components/common/MechanicalFader';

interface DeckProps {
  id: 'A' | 'B';
  label: string;
  accentColor: 'cyan' | 'purple';
  engine: DJEngine;
  state: DeckState;
  onStateChange: (deckId: 'A' | 'B', patch: Partial<DeckState>) => void;
  onTrackLoaded: (deckId: 'A' | 'B', meta: TrackMeta) => void;
  onStemToggle: (deckId: 'A' | 'B', stemId: string) => void;
  activeStems: Record<string, boolean>;
  className?: string;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function Deck({
  id,
  label,
  accentColor,
  engine,
  state,
  onStateChange,
  onTrackLoaded,
  onStemToggle,
  activeStems,
  className,
}: DeckProps) {
  const [track, setTrack] = useState<TrackMeta | null>(null);
  const [position, setPosition] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const accentDot =
    accentColor === 'cyan'
      ? 'bg-spatial-cyan shadow-[0_0_8px_rgba(0,243,255,0.8)]'
      : 'bg-spatial-purple shadow-[0_0_8px_rgba(188,19,254,0.8)]';

  const update = (patch: Partial<DeckState>) => onStateChange(id, patch);

  const startPlayback = async (seconds: number) => {
    if (engine.getDuration(id) <= 0) return false;
    engine.seek(id, seconds);
    const started = await engine.play(id);
    if (!started) return false;
    setPosition(seconds);
    update({ isPlaying: true, isCue: false });
    return true;
  };

  const handlePlayPause = () => {
    if (state.isPlaying) {
      engine.pause(id);
      update({ isPlaying: false });
    } else {
      void startPlayback(engine.getPosition(id));
    }
  };

  const handleStop = () => {
    engine.stop(id);
    setPosition(0);
    update({ isPlaying: false, isCue: false });
  };

  const handleCue = () => {
    if (!state.isCue) {
      const cuePoint = engine.getPosition(id);
      engine.setCuePoint(id, cuePoint);
      update({ isCue: true });
      if (!state.isPlaying) void startPlayback(cuePoint);
    } else {
      update({ isCue: false });
      if (state.isPlaying) void startPlayback(engine.getCuePoint(id));
    }
  };

  useEffect(() => {
    if (!state.isPlaying) return;
    let rafId = 0;
    const tick = () => {
      if (engine.isContextRunning()) setPosition(engine.getPosition(id));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [state.isPlaying, engine, id]);

  const handleScrub = (seconds: number) => {
    engine.seek(id, seconds);
    setPosition(seconds);
  };

  const handlePitchChange = (value: number) => {
    const rate = 1 + value / 100;
    engine.setRate(id, rate);
    update({ pitch: value, bpm: Math.round(128 * rate) });
  };

  const handleJogScrubMove = (multiplier: number) => {
    const baseRate = 1 + state.pitch / 100;
    const nextRate = baseRate * multiplier;
    engine.setRate(id, nextRate);
    update({ pitch: Math.round((nextRate / baseRate - 1) * 100 * 10) / 10 });
  };

  const handleJogScrubEnd = () => {
    engine.setRate(id, 1 + state.pitch / 100);
  };

  const handleVolumeChange = (value: number) => {
    engine.setVolume(id, value);
    update({ volume: value });
  };

  const handleLoadFiles = async (files: FileList | null | undefined) => {
    const file = files?.[0];
    if (!file) return;
    try {
      const meta = await engine.loadFile(id, file);
      setTrack(meta);
      setPosition(0);
      onTrackLoaded(id, meta);
    } catch {
      // Audio decoding can fail for unsupported formats
    }
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    void handleLoadFiles(e.dataTransfer.files);
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  return (
    <div
      className={cn('deck-slot flex flex-col h-full', className)}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onDragEnd={() => setIsDragging(false)}
    >
      {/* Header deck */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className={cn('w-2 h-2 rounded-full', accentDot)} />
          <span className="text-xs font-bold text-white/80 uppercase tracking-wider">{label}</span>
        </div>
        <div className="flex items-center gap-3">
          {track && (
            <span className="text-[10px] text-white/70 font-mono max-w-[140px] truncate">
              {track.title} • {formatTime(track.duration)}
            </span>
          )}
          <span className="text-[10px] text-white/50 font-mono">{state.bpm} BPM</span>
          <span className="text-[10px] text-white/50 font-mono">{state.volume}% VOL</span>
        </div>
      </div>

      {/* Track loader */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.flac,aac"
        className="hidden"
        onChange={(e) => {
          void handleLoadFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          'btn-spatial w-full mb-2 h-8 flex items-center justify-center gap-2 text-xs font-bold',
          isDragging ? 'border-spatial-cyan/70 bg-spatial-cyan/10' : 'border-dashed',
        )}
      >
        <Upload size={14} className="text-spatial-cyan" />
        <Music size={14} className={isDragging ? 'text-spatial-cyan' : 'text-white/60'} />
        <span>{isDragging ? 'Rilascia per caricare' : 'Carica Traccia'}</span>
      </button>

      {/* Jog wheel */}
      <div className="flex items-center justify-center mb-2">
        <JogWheel
          isPlaying={state.isPlaying}
          size={140}
          position={position}
          duration={engine.getDuration(id)}
          onScrubMove={handleJogScrubMove}
          onScrubEnd={handleJogScrubEnd}
        />
      </div>

      {/* Waveform */}
      <div className="mb-2">
        <Waveform
          peaks={engine.getPeaks(id)}
          duration={engine.getDuration(id)}
          isPlaying={state.isPlaying}
          position={position}
          onScrub={handleScrub}
          engine={engine}
          className="h-20"
        />
      </div>

      {/* Controls */}
      <DeckControls
        isPlaying={state.isPlaying}
        isCue={state.isCue}
        onPlayPause={handlePlayPause}
        onCue={handleCue}
        onStop={handleStop}
      />

      {/* Pitch slider */}
      <div className="mt-1">
        <PitchSlider value={state.pitch} onChange={handlePitchChange} />
      </div>

      {/* Volume */}
      <div className="mt-1 flex items-center justify-between px-2">
        <span className="text-[10px] text-white/50">Volume</span>
        <MechanicalFader value={state.volume} min={0} max={100} onChange={handleVolumeChange} className="h-28" />
      </div>

      {/* AI Stems */}
      <AIStemsButtons
        deckId={id}
        onStemToggle={onStemToggle}
        activeStems={activeStems}
      />
    </div>
  );
}
