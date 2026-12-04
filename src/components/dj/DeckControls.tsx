import { Play, Pause, CircleDot, OctagonX } from 'lucide-react';
import { cn } from '@/utils/cn';

interface DeckControlsProps {
  isPlaying: boolean;
  isCue: boolean;
  onPlayPause: () => void;
  onCue: () => void;
  onStop: () => void;
  className?: string;
}

function LedRing({ active, color, className }: { active: boolean; color: string; className?: string }) {
  return (
    <span
      className={cn(
        'absolute inset-0 rounded-full pointer-events-none transition-all duration-200',
        active ? 'opacity-100' : 'opacity-40',
        className,
      )}
      style={{
        background: `radial-gradient(circle, ${color} 0%, transparent 70%)`,
        boxShadow: active ? `0 0 14px 2px ${color}` : 'none',
      }}
    />
  );
}

export default function DeckControls({
  isPlaying,
  isCue,
  onPlayPause,
  onCue,
  onStop,
  className,
}: DeckControlsProps) {
  const ledCyan = 'rgba(0, 243, 255, 0.9)';
  const ledAmber = 'rgba(255, 176, 0, 0.95)';
  const ledRed = 'rgba(255, 42, 42, 0.95)';

  return (
    <div className={cn('grid grid-cols-3 gap-3 items-center', className)}>
      {/* CUE */}
      <button
        onClick={onCue}
        className={cn(
          'btn-spatial h-11 w-11 rounded-full flex items-center justify-center relative transition-all duration-200',
          'active:scale-90',
          isCue ? 'text-spatial-cyan border-spatial-cyan/50 bg-white/10' : 'text-white/60',
        )}
        aria-label="Cue"
      >
        <LedRing active={isCue} color={ledAmber} className="inset-0" />
        <CircleDot size={18} />
        <span className="absolute -bottom-5 text-[9px] font-bold mt-0.5 text-white/60">CUE</span>
      </button>

      {/* PLAY/PAUSE */}
      <button
        onClick={onPlayPause}
        className={cn(
          'relative h-14 w-14 rounded-full flex items-center justify-center transition-all duration-200',
          'active:scale-90',
          'border-2',
          isPlaying
            ? 'bg-red-950/80 border-red-500/70 shadow-[0_0_24px_rgba(255,42,42,0.45)]'
            : 'bg-slate-900 border-spatial-cyan/60 shadow-[0_0_18px_rgba(0,243,255,0.35)]',
        )}
        aria-label={isPlaying ? 'Pause' : 'Play'}
      >
        <LedRing active={isPlaying} color={isPlaying ? ledRed : ledCyan} className="inset-0" />
        <span
          className={cn(
            'flex items-center justify-center rounded-full transition-all duration-200',
            isPlaying ? 'bg-red-600 text-white' : 'bg-spatial-cyan text-spatial-dark',
          )}
        >
          {isPlaying ? <Pause size={20} /> : <Play size={20} />}
        </span>
      </button>

      {/* STOP */}
      <button
        onClick={onStop}
        className={cn(
          'btn-spatial h-11 w-11 rounded-full flex items-center justify-center transition-all duration-200',
          'active:scale-90 text-white/50 hover:text-white/90',
        )}
        aria-label="Stop"
      >
        <LedRing active={false} color={ledRed} className="inset-0" />
        <OctagonX size={18} />
        <span className="absolute -bottom-5 text-[9px] font-bold mt-0.5 text-white/60">STOP</span>
      </button>
    </div>
  );
}
