import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { cn } from '@/utils/cn';

interface VideoCrossfaderProps {
  value: number; // -1 (left/A) .. 1 (right/B)
  onChange: (value: number) => void;
  className?: string;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** Crossfader video dedicato per il MASTER VIDEO OUT. */
export default function VideoCrossfader({ value, onChange, className }: VideoCrossfaderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<number | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const [active, setActive] = useState(false);
  const hideRef = useRef<number | null>(null);

  const showBadge = useCallback(() => {
    setActive(true);
    if (hideRef.current !== null) window.clearTimeout(hideRef.current);
    hideRef.current = window.setTimeout(() => setActive(false), 900);
  }, []);

  useEffect(() => () => { if (hideRef.current !== null) window.clearTimeout(hideRef.current); }, []);

  const valueFromClientX = useCallback((clientX: number): number => {
    const el = trackRef.current;
    if (!el) return valueRef.current;
    const rect = el.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / Math.max(rect.width, 1), 0, 1);
    return Math.round((ratio * 2 - 1) * 100) / 100;
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const step = e.shiftKey ? 0.005 : 0.02;
      const dir = e.deltaY < 0 ? 1 : -1;
      onChange(clamp(Math.round((valueRef.current + dir * step) * 1000) / 1000, -1, 1));
      showBadge();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onChange, showBadge]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== null) return;
    pointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActive(true);
    onChange(valueFromClientX(e.clientX));
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    onChange(valueFromClientX(e.clientX));
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    pointerRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    showBadge();
  };

  const position = ((value + 1) / 2) * 100;
  const display = value === 0 ? 'CENTER' : value < 0 ? `L ${Math.round(Math.abs(value) * 100)}%` : `R ${Math.round(value * 100)}%`;

  return (
    <div className={cn('w-full', className)}>
      <div className="flex items-end justify-between gap-2 mb-1">
        <span className="text-xs text-white/50 font-extrabold">L (A)</span>
        <span className="text-xs text-white/50 font-extrabold">CROSS VIDEO</span>
        <span className="text-xs text-white/50 font-extrabold">R (B)</span>
      </div>

      <div
        ref={trackRef}
        className="relative h-12 rounded-lg bg-black/70 border border-white/15 overflow-visible touch-none select-none cursor-grab active:cursor-grabbing"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onLostPointerCapture={handlePointerUp}
        role="slider"
        aria-label="Crossfader video"
        aria-valuemin={-1}
        aria-valuemax={1}
        aria-valuenow={value}
        aria-valuetext={display}
        tabIndex={0}
      >
        <div className="absolute inset-0 rounded-lg overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-spatial-cyan/20 via-white/5 to-spatial-purple/20" />
          <div
            className="absolute top-0 bottom-0 bg-gradient-to-r from-spatial-cyan via-slate-300 to-spatial-purple"
            style={{ left: 0, width: `${position}%` }}
          />
          <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/25" />
        </div>
        <div
          className="absolute top-1/2 -translate-y-1/2 w-3 h-8 rounded bg-gradient-to-br from-slate-100 via-slate-400 to-slate-600 border border-white/80 shadow-[0_4px_14px_rgba(0,0,0,0.7)] pointer-events-none"
          style={{ left: `calc(${position}% - 6px)` }}
        />
        {active && (
          <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-6 z-20 px-1.5 py-0.5 rounded bg-black/90 border border-spatial-cyan/50 text-xs font-mono font-extrabold text-spatial-cyan whitespace-nowrap">
            {display}
          </div>
        )}
      </div>
    </div>
  );
}
