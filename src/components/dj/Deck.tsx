import { useState } from 'react';
import JogWheel from './JogWheel';
import Waveform from './Waveform';
import DeckControls from './DeckControls';
import PitchSlider from './PitchSlider';
import AIStemsButtons from './AIStemsButtons';
import { cn } from '@/utils/cn';

interface DeckProps {
  id: 'A' | 'B';
  label: string;
  accentColor: 'cyan' | 'purple';
  onStemToggle: (deckId: 'A' | 'B', stemId: string) => void;
  activeStems: Record<string, boolean>;
  className?: string;
}

export default function Deck({
  id,
  label,
  accentColor,
  onStemToggle,
  activeStems,
  className,
}: DeckProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isCue, setIsCue] = useState(false);
  const [pitch, setPitch] = useState(0);
  const bpm = 128;
  const [volume, setVolume] = useState(100);

  const accentDot =
    accentColor === 'cyan'
      ? 'bg-spatial-cyan shadow-[0_0_8px_rgba(0,243,255,0.8)]'
      : 'bg-spatial-purple shadow-[0_0_8px_rgba(188,19,254,0.8)]';
  return (
    <div className={cn('deck-slot flex flex-col h-full', className)}>
      {/* Header deck */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={cn('w-2 h-2 rounded-full', accentDot)} />
          <span className="text-xs font-bold text-white/80 uppercase tracking-wider">{label}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[10px] text-white/50 font-mono">{bpm} BPM</span>
          <span className="text-[10px] text-white/50 font-mono">{volume}% VOL</span>
        </div>
      </div>

      {/* Jog wheel */}
      <div className="flex items-center justify-center mb-3">
        <JogWheel isPlaying={isPlaying} size={140} />
      </div>

      {/* Waveform */}
      <div className="mb-3">
        <Waveform />
      </div>

      {/* Controls */}
      <DeckControls
        isPlaying={isPlaying}
        isCue={isCue}
        onPlayPause={() => setIsPlaying(!isPlaying)}
        onCue={() => setIsCue(!isCue)}
        onStop={() => {
          setIsPlaying(false);
          setIsCue(false);
        }}
      />

      {/* Pitch slider */}
      <div className="mt-2">
        <PitchSlider value={pitch} onChange={setPitch} />
      </div>

      {/* Volume */}
      <div className="mt-2 flex items-center justify-between px-2">
        <span className="text-[10px] text-white/50">Volume</span>
        <input
          type="range"
          min="0"
          max="100"
          value={volume}
          onChange={(e) => setVolume(parseInt(e.target.value, 10))}
          className="w-24 accent-spatial-cyan cursor-pointer"
        />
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
