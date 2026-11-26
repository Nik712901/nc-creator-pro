import { type ChangeEvent } from 'react';
import { cn } from '@/utils/cn';

interface EQBandProps {
  label: string;
  value: number;
  color: string;
  onChange: (value: number) => void;
}

const COLOR_HEX: Record<string, string> = {
  cyan: '#00f3ff',
  purple: '#bc13fe',
};

function EQBand({ label, value, color, onChange }: EQBandProps) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(parseInt(e.target.value, 10));
  };

  const hex = COLOR_HEX[color] || COLOR_HEX.cyan;

  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[10px] text-white/60 font-bold uppercase">{label}</span>
      <div className="relative w-12 h-24">
        <div className="absolute inset-0 bg-white/10 rounded-full" />
        <div
          className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-white via-white to-transparent rounded-full"
          style={{ height: `${Math.max(value / 24, 0.1) * 100}%` }}
        />
        <input
          type="range"
          min="0"
          max="24"
          value={value}
          onChange={handleChange}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10 accent-current"
          style={{ color: hex }}
        />
      </div>
      <span className="text-[10px] text-white font-mono">{value}</span>
    </div>
  );
}

interface EQControlsProps {
  eq: { low: number; mid: number; high: number };
  onChange: (eq: { low: number; mid: number; high: number }) => void;
  className?: string;
}

export default function EQControls({ eq, onChange, className }: EQControlsProps) {
  return (
    <div className={cn('pt-4 border-t border-white/10 grid grid-cols-3 gap-2', className)}>
      <EQBand
        label="Bassi"
        value={eq.low}
        color="cyan"
        onChange={(v) => onChange({ ...eq, low: v })}
      />
      <EQBand
        label="Medi"
        value={eq.mid}
        color="purple"
        onChange={(v) => onChange({ ...eq, mid: v })}
      />
      <EQBand
        label="Alti"
        value={eq.high}
        color="cyan"
        onChange={(v) => onChange({ ...eq, high: v })}
      />
    </div>
  );
}
