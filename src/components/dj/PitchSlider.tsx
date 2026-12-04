import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { cn } from '@/utils/cn';

interface PitchSliderProps {
  value: number;
  onChange: (value: number) => void;
  className?: string;
  compact?: boolean;
  /** Fattore di scala (collegato allo zoom PIATTI): 1 = 100%. */
  scale?: number;
}

const MIN = -16;
const MAX = 16;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export default function PitchSlider({ value, onChange, className, compact = false, scale = 1 }: PitchSliderProps) {
  const faderRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<number | null>(null);
  const [active, setActive] = useState(false);
  const hideTimerRef = useRef<number | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  const showBadge = useCallback(() => {
    setActive(true);
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => setActive(false), 900);
  }, []);

  useEffect(() => () => { if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current); }, []);

  const applyFromClientY = useCallback((clientY: number) => {
    const el = faderRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = clamp((clientY - rect.top) / Math.max(rect.height, 1), 0, 1);
    // Verso l'alto = valore maggiore (MAX in alto).
    onChange(Math.round((MAX - ratio * (MAX - MIN)) * 10) / 10);
  }, [onChange]);

  useEffect(() => {
    const el = faderRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const step = e.shiftKey ? 0.02 : 0.1;
      const direction = e.deltaY < 0 ? 1 : -1;
      onChange(Math.round(clamp(valueRef.current + direction * step, MIN, MAX) * 10) / 10);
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
    applyFromClientY(e.clientY);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    applyFromClientY(e.clientY);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    pointerRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    showBadge();
  };

  const fillPercent = ((value - MIN) / (MAX - MIN)) * 100;
  const clampedScale = Math.max(0.5, Math.min(2, scale));
  const trackWidth = (compact ? 30 : 40) * clampedScale;
  const trackHeight = compact
    ? `calc(clamp(84px, 14vh, 112px) * ${clampedScale})`
    : 280 * clampedScale;
  const labelSize = (compact ? 8 : 10) * clampedScale;
  const valueSize = (compact ? 10 : 14) * clampedScale;
  const thumbSize = 16 * clampedScale;
  const display = `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;

  return (
    <div
      className={cn('flex flex-col items-center', className)}
      style={{ gap: 4 * clampedScale }}
    >
      <div className="flex flex-col items-center" style={{ gap: 2 * clampedScale }}>
        <span className="text-white/60 uppercase tracking-wider" style={{ fontSize: labelSize }}>Pitch</span>
        <span className="text-white font-mono" style={{ fontSize: valueSize }}>
          {display}
        </span>
      </div>

      <div
        className="relative rounded-full bg-black/70 border border-white/15 overflow-visible"
        style={{ width: trackWidth, height: trackHeight }}
      >
        <div className="absolute inset-0 rounded-full overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-t from-slate-800 via-slate-700/60 to-slate-800" />
          <div
            className="absolute left-0 right-0 top-0 bg-gradient-to-b from-spatial-cyan to-spatial-purple rounded-full"
            style={{ height: `${fillPercent}%` }}
          />
          <div className="absolute left-0 right-0 top-0 h-px bg-white/20" />
          <div className="absolute left-0 right-0 top-1/2 h-px bg-white/20" />
          <div className="absolute left-0 right-0 bottom-0 h-px bg-white/20" />
        </div>

        <div
          className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-slate-200 via-slate-400 to-slate-600 border border-white/70 shadow-[0_4px_12px_rgba(0,0,0,0.6)] pointer-events-none"
          style={{
            top: `calc(${fillPercent}% - ${8 * clampedScale}px)`,
            width: thumbSize,
            height: thumbSize,
          }}
        />

        <div
          ref={faderRef}
          className="absolute inset-0 cursor-grab active:cursor-grabbing touch-none rounded-full"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onLostPointerCapture={handlePointerUp}
          role="slider"
          aria-label="Pitch"
          aria-valuemin={MIN}
          aria-valuemax={MAX}
          aria-valuenow={value}
          aria-valuetext={display}
          tabIndex={0}
        />

        {active && (
          <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-6 z-20 px-1.5 py-0.5 rounded bg-black/90 border border-spatial-cyan/50 text-xs font-mono font-extrabold text-spatial-cyan shadow-[0_0_10px_rgba(0,243,255,0.35)] whitespace-nowrap">
            {display}
          </div>
        )}
      </div>
    </div>
  );
}
