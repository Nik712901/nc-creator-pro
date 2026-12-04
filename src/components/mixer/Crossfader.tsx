import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { cn } from '@/utils/cn';

interface CrossfaderProps {
  value: number; // -1 to 1
  onChange: (value: number) => void;
  className?: string;
}

export default function Crossfader({ value, onChange, className }: CrossfaderProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const valueFromClientX = (clientX: number): number => {
    const el = trackRef.current;
    if (!el) return value;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    return Math.round((ratio * 2 - 1) * 100) / 100;
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    onChange(valueFromClientX(e.clientX));
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.nativeEvent as PointerEvent).buttons === 0) return;
    onChange(valueFromClientX(e.clientX));
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const position = ((value + 1) / 2) * 100;

  return (
    <div className={cn('w-full', className)}>
      <div className="flex items-end justify-between gap-2 mb-1">
        <span className="text-xs text-white/50 font-extrabold">A</span>
        <span className="text-xs text-white/50 font-extrabold">CROSS</span>
        <span className="text-xs text-white/50 font-extrabold">B</span>
      </div>

      <div
        ref={trackRef}
        className="relative h-12 rounded-lg bg-black/70 border border-white/15 overflow-hidden touch-none select-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="slider"
        aria-label="Crossfader"
        aria-valuemin={-1}
        aria-valuemax={1}
        aria-valuenum={value}
      >
        {/* Traccia */}
        <div className="absolute inset-0 bg-gradient-to-r from-spatial-cyan/20 via-white/5 to-spatial-purple/20" />
        {/* Fill */}
        <div
          className="absolute top-0 bottom-0 bg-gradient-to-r from-spatial-cyan via-slate-300 to-spatial-purple"
          style={{ left: 0, width: `${position}%` }}
        />
        {/* Tacche graduate */}
        <div className="absolute top-0 bottom-0 w-px bg-white/25" />
        <div className="absolute top-0 bottom-0 w-1/2 bg-white/30" />

        {/* Thumb metallico */}
        <div
          className="absolute top-1/2 -translate-y-1/2 w-3 h-8 rounded bg-gradient-to-br from-slate-100 via-slate-400 to-slate-600 border border-white/80 shadow-[0_4px_14px_rgba(0,0,0,0.7)]"
          style={{ left: `calc(${position}% - 6px)` }}
        />
      </div>
    </div>
  );
}
