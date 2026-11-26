import { type ChangeEvent } from 'react';
import { cn } from '@/utils/cn';

interface CrossfaderProps {
  value: number; // -1 to 1
  onChange: (value: number) => void;
  className?: string;
}

export default function Crossfader({ value, onChange, className }: CrossfaderProps) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(parseFloat(e.target.value));
  };

  const position = ((value + 1) / 2) * 100;

  return (
    <div className={cn('w-full', className)}>
      <div className="flex items-end justify-between gap-2 mb-1">
        <span className="text-[10px] text-white/50 font-bold">A</span>
        <span className="text-[10px] text-white/50 font-bold">CROSS</span>
        <span className="text-[10px] text-white/50 font-bold">B</span>
      </div>

      <div className="relative h-12 rounded-lg bg-white/10 border border-white/10 overflow-hidden">
        {/* Track gradient */}
        <div className="absolute inset-0 h-full bg-gradient-to-r from-spatial-cyan/30 via-white/5 to-spatial-purple/30" />

        {/* Fill based on position */}
        <div className="absolute left-0 top-0 bottom-0 w-[calc(50%-2px)] bg-gradient-to-r from-spatial-cyan via-white to-spatial-purple mix-blend-overlay" />

        {/* Thumb */}
        <div
          className="absolute top-1/2 -translate-y-1/2 w-3 h-8 rounded bg-white shadow-lg shadow-black/50"
          style={{ left: `calc(${position}% - 6px)` }}
        />
      </div>

      <input
        type="range"
        min="-1"
        max="1"
        step="0.01"
        value={value}
        onChange={handleChange}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
      />
    </div>
  );
}
