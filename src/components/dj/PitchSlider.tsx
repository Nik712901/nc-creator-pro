import { type ChangeEvent } from 'react';
import { cn } from '@/utils/cn';

interface PitchSliderProps {
  value: number;
  onChange: (value: number) => void;
  className?: string;
}

export default function PitchSlider({ value, onChange, className }: PitchSliderProps) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(parseFloat(e.target.value));
  };

  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <div className="flex flex-col items-center gap-1 text-xs">
        <span className="text-white/60">PITCH</span>
        <span className="text-white font-mono text-sm">{value >= 0 ? '+' : ''}{value.toFixed(1)}%</span>
      </div>

      <div className="relative w-20 h-40">
        <input
          type="range"
          min="-16"
          max="16"
          step="0.1"
          value={value}
          onChange={handleChange}
          className="absolute left-1/2 -translate-x-1/2 w-full h-full -rotate-90 accent-spatial-cyan cursor-pointer"
        />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 text-[10px] text-white/40">+16%</div>
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 text-[10px] text-white/40">-16%</div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-px h-4 bg-white/20" />
      </div>
    </div>
  );
}
