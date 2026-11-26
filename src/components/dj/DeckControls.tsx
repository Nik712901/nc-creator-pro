import { Play, Pause, CircleDot, StopCircle } from 'lucide-react';
import { cn } from '@/utils/cn';

interface DeckControlsProps {
  isPlaying: boolean;
  isCue: boolean;
  onPlayPause: () => void;
  onCue: () => void;
  onStop: () => void;
  className?: string;
}

export default function DeckControls({
  isPlaying,
  isCue,
  onPlayPause,
  onCue,
  onStop,
  className,
}: DeckControlsProps) {
  return (
    <div className={cn('grid grid-cols-3 gap-3 items-center', className)}>
      <button
        onClick={onCue}
        className={cn(
          'btn-spatial h-10 aspect-square rounded-lg flex items-center justify-center',
          isCue ? 'text-spatial-cyan border-spatial-cyan/50 bg-white/10' : undefined,
        )}
        aria-label="Cue"
      >
        <CircleDot size={20} />
        <span className="text-[10px] font-bold mt-0.5">CUE</span>
      </button>

      <button
        onClick={onPlayPause}
        className={cn(
          'h-12 w-12 rounded-full flex items-center justify-center transition-all duration-200',
          isPlaying
            ? 'bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/30'
            : 'bg-spatial-cyan hover:bg-white/20 text-spatial-cyan border border-spatial-cyan/30 shadow-lg shadow-cyan/20',
        )}
        aria-label={isPlaying ? 'Pause' : 'Play'}
      >
        {isPlaying ? <Pause size={20} /> : <Play size={20} />}
      </button>

      <button
        onClick={onStop}
        className={cn(
          'btn-spatial h-10 aspect-square rounded-lg flex items-center justify-center',
          'text-white/50 hover:text-white/90',
        )}
        aria-label="Stop"
      >
        <StopCircle size={20} />
        <span className="text-[10px] font-bold mt-0.5">STOP</span>
      </button>
    </div>
  );
}
