import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type TouchEvent as ReactTouchEvent } from 'react';
import { cn } from '@/utils/cn';

interface MechanicalFaderProps {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  className?: string;
  label?: string;
  format?: (value: number) => string;
  /** Altezza/larghezza fluida calcolata dal layout (consolle hardware). */
  style?: CSSProperties;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function quantize(value: number) {
  return Math.round(value * 100) / 100;
}

export default function MechanicalFader({
  value,
  min,
  max,
  onChange,
  className,
  label = 'Fader',
  format,
  style,
}: MechanicalFaderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<number | null>(null);
  const touchActiveRef = useRef(false);
  const [active, setActive] = useState(false);
  const hideTimerRef = useRef<number | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  const showBadge = useCallback(() => {
    setActive(true);
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => setActive(false), 900);
  }, []);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  const applyFromClientY = useCallback(
    (clientY: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = clamp((clientY - rect.top) / Math.max(rect.height, 1), 0, 1);
      // Verso l'alto (top, ratio 0) = valore massimo.
      const next = max - ratio * (max - min);
      onChange(quantize(next));
    },
    [max, min, onChange],
  );

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const range = max - min;
      const baseStep = range / 100;
      const step = e.shiftKey ? baseStep * 0.2 : baseStep * 2;
      const direction = e.deltaY < 0 ? 1 : -1;
      onChange(quantize(clamp(valueRef.current + direction * step, min, max)));
      showBadge();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [max, min, onChange, showBadge]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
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

  const handleTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    e.preventDefault();
    touchActiveRef.current = true;
    setActive(true);
    const touch = e.changedTouches[0];
    if (touch) applyFromClientY(touch.clientY);
  };

  const handleTouchMove = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (!touchActiveRef.current) return;
    e.preventDefault();
    const touch = e.changedTouches[0];
    if (touch) applyFromClientY(touch.clientY);
  };

  const handleTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (!touchActiveRef.current) return;
    e.preventDefault();
    touchActiveRef.current = false;
    showBadge();
  };

  const fillPercent = max > min ? ((clamp(value, min, max) - min) / (max - min)) * 100 : 0;
  const display = format ? format(value) : `${Math.round(value)}`;

  return (
    <div
      ref={trackRef}
      className={cn(
        'hw-fader relative w-9 h-36 rounded-full bg-black/70 border border-white/15 overflow-visible touch-none select-none cursor-grab active:cursor-grabbing',
        className,
      )}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onLostPointerCapture={handlePointerUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      role="slider"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={display}
      tabIndex={0}
      style={style}
    >
      <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none">
        {/* Fessura profonda con guida metallica */}
        <div className="absolute left-1/2 -translate-x-1/2 top-2 bottom-2 w-1.5 rounded-full bg-gradient-to-b from-zinc-900 via-zinc-400 to-zinc-900 shadow-[inset_0_2px_6px_rgba(0,0,0,0.95),0_0_1px_rgba(255,255,255,0.25)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/60" />
        <div
          className="absolute left-1/2 -translate-x-1/2 bottom-2 w-1 rounded-full bg-gradient-to-t from-spatial-cyan/80 to-spatial-purple/70"
          style={{ height: `calc(${fillPercent}% - 8px)` }}
        />
        {/* Tacche serigrafate in rilievo */}
        {[0, 25, 50, 75, 100].map((mark) => (
          <div key={mark} className="absolute left-0 right-0 flex items-center justify-between px-0.5" style={{ bottom: `${mark}%` }}>
            <span className="block w-1.5 h-px bg-white/35 shadow-[0_1px_0_rgba(0,0,0,0.8)]" />
            <span className="block w-1.5 h-px bg-white/35 shadow-[0_1px_0_rgba(0,0,0,0.8)]" />
          </div>
        ))}
      </div>

      <div
        className="hw-fader-cap absolute left-1/2 -translate-x-1/2 translate-y-1/2 w-7 h-4 rounded-[3px] border border-black/40 pointer-events-none"
        style={{ bottom: `${fillPercent}%` }}
      >
        <div className="absolute inset-x-1 top-1/2 -translate-y-1/2 h-px bg-black/70 shadow-[0_1px_0_rgba(255,255,255,0.35)]" />
        <div className="absolute inset-x-0 top-0 h-[2px] rounded-t-[3px] bg-white/45" />
      </div>

      {active && (
        <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-6 z-20 px-1.5 py-0.5 rounded bg-black/90 border border-spatial-cyan/50 text-[9px] font-mono font-bold text-spatial-cyan shadow-[0_0_10px_rgba(0,243,255,0.35)] whitespace-nowrap">
          {display}
        </div>
      )}
    </div>
  );
}
