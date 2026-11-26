import { type ChangeEvent } from 'react';
import { Volume2 } from 'lucide-react';
import { cn } from '@/utils/cn';

interface MasterVolumeProps {
  value: number;
  onChange: (value: number) => void;
  className?: string;
}

export default function MasterVolume({ value, onChange, className }: MasterVolumeProps) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(parseInt(e.target.value, 10));
  };

  return (
    <div className={cn('w-full', className)}>
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-2">
          <Volume2 size={16} className="text-white/50" />
          <span className="text-[10px] text-white/50 font-bold">MASTER</span>
        </div>
        <span className="text-[10px] text-white font-mono">{value}%</span>
      </div>

      <div className="relative h-2 bg-white/10 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-spatial-cyan to-spatial-purple shadow-[0_0_20px_rgba(0,243,255,0.5)]"
          style={{ width: `${value}%` }}
        />
      </div>

      <input
        type="range"
        min="0"
        max="100"
        value={value}
        onChange={handleChange}
        className="w-full h-4 accent-spatial-cyan cursor-pointer"
      />
    </div>
  );
}
