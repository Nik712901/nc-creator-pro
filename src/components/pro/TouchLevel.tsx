import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/utils/cn';

interface TouchLevelProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  size?: number;
  accent?: string;
  dense?: boolean;
  /** Valore ripristinato con un tap/double-tap sulla barra LED. Default: min. */
  defaultValue?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  className?: string;
}

const SEGMENTS = 12;
const HOLD_DELAY = 380;
const HOLD_INTERVAL = 70;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Controllo touch al posto della manopola rotante:
 * tasto −, barra LED a segmenti (tap per reset, trascinamento per regolare)
 * e tasto +, con auto-repeat tenendo premuto.
 */
export default function TouchLevel({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  size = 30,
  accent = '#00f3ff',
  dense = false,
  defaultValue,
  onChange,
  format,
  className,
}: TouchLevelProps) {
  const valueRef = useRef(value);
  valueRef.current = value;
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  const holdRef = useRef<{ timeout: number | null; interval: number | null }>({
    timeout: null,
    interval: null,
  });
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startValue: number;
    moved: boolean;
    axis: 'x' | 'y' | null;
  } | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const showBadge = useCallback(() => {
    setActive(true);
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => setActive(false), 900);
  }, []);

  const quantize = useCallback((raw: number) => {
    const snapped = Math.round((clamp(raw, min, max) - min) / step) * step + min;
    return Math.round(snapped * 1000) / 1000;
  }, [min, max, step]);

  const commit = useCallback((raw: number) => {
    const next = quantize(raw);
    valueRef.current = next;
    changeRef.current(next);
  }, [quantize]);

  const nudge = useCallback((direction: 1 | -1, multiplier = 1) => {
    commit(valueRef.current + direction * step * multiplier);
  }, [commit, step]);

  const stopHold = useCallback(() => {
    if (holdRef.current.timeout !== null) {
      window.clearTimeout(holdRef.current.timeout);
      holdRef.current.timeout = null;
    }
    if (holdRef.current.interval !== null) {
      window.clearInterval(holdRef.current.interval);
      holdRef.current.interval = null;
    }
  }, []);

  useEffect(() => () => {
    stopHold();
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
  }, [stopHold]);

  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const multiplier = e.shiftKey ? 0.2 : 1;
      const direction: 1 | -1 = e.deltaY < 0 ? 1 : -1;
      nudge(direction, multiplier);
      showBadge();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [nudge, showBadge]);

  const startHold = (direction: 1 | -1) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    nudge(direction);
    setActive(true);
    stopHold();
    holdRef.current.timeout = window.setTimeout(() => {
      holdRef.current.interval = window.setInterval(() => nudge(direction), HOLD_INTERVAL);
    }, HOLD_DELAY);
  };

  const reset = useCallback(() => {
    commit(defaultValue ?? min);
    showBadge();
  }, [commit, defaultValue, min, showBadge]);

  const handleBarPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startValue: valueRef.current,
      moved: false,
      axis: null,
    };
    setActive(true);
  };

  const handleBarPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 3) {
      drag.moved = true;
      drag.axis = Math.abs(dy) >= Math.abs(dx) ? 'y' : 'x';
    }
    if (!drag.moved) return;

    if (drag.axis === 'y') {
      // Trascinamento verticale: su = aumenta.
      const el = barRef.current;
      const height = Math.max(el?.getBoundingClientRect().height ?? 100, 40);
      const sensitivity = (max - min) / (height * 3);
      commit(drag.startValue + (drag.startY - e.clientY) * sensitivity);
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = clamp((e.clientX - rect.left) / Math.max(rect.width, 1), 0, 1);
      commit(min + ratio * (max - min));
    }
  };

  const handleBarPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!drag.moved) {
      reset();
    } else {
      showBadge();
    }
  };

  const fraction = max > min ? clamp((value - min) / (max - min), 0, 1) : 0;
  const litSegments = Math.round(fraction * SEGMENTS);
  const display = format ? format(value) : `${Math.round(value)}`;

  const controlWidth = Math.round(Math.max(44, Math.min(104, size * 2)));
  const buttonSize = Math.round(Math.max(14, Math.min(28, size * 0.72)));
  const barHeight = Math.round(Math.max(7, Math.min(16, size * 0.42)));
  const iconSize = Math.round(Math.max(9, Math.min(16, size * 0.5)));

  return (
    <div className={cn('flex flex-col items-center gap-0.5 select-none', className)}>
      <span
        className={cn(
          'w-full overflow-hidden text-ellipsis whitespace-nowrap text-center uppercase text-white/55 font-extrabold leading-none tracking-wide',
          dense ? 'text-[7px]' : 'text-xs',
        )}
      >
        {label}
      </span>

      <div className="relative flex items-center justify-center gap-1" style={{ width: controlWidth }}>
        <button
          type="button"
          onPointerDown={startHold(-1)}
          onPointerUp={() => { stopHold(); showBadge(); }}
          onPointerCancel={() => { stopHold(); showBadge(); }}
          onPointerLeave={stopHold}
          onContextMenu={(e) => e.preventDefault()}
          className="hw-press shrink-0 flex items-center justify-center rounded-md border border-white/15 bg-white/[0.06] hover:bg-white/10 active:scale-90 touch-none transition-colors"
          style={{ width: buttonSize, height: buttonSize, color: accent }}
          aria-label={`${label} decrease`}
        >
          <Minus size={iconSize} strokeWidth={3} />
        </button>

        <div
          ref={barRef}
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={Math.round(value)}
          aria-valuetext={display}
          onPointerDown={handleBarPointerDown}
          onPointerMove={handleBarPointerMove}
          onPointerUp={handleBarPointerUp}
          onPointerCancel={handleBarPointerUp}
          onLostPointerCapture={handleBarPointerUp}
          onDoubleClick={reset}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              nudge(-1);
            } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              nudge(1);
            } else if (e.key === 'Home') {
              e.preventDefault();
              reset();
            }
          }}
          className="hw-touch-level flex-1 min-w-0 flex items-center gap-[1px] rounded-[4px] border border-white/15 bg-black/70 px-[2px] cursor-grab active:cursor-grabbing touch-none shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)] focus:outline-none focus:border-white/40"
          style={{ height: barHeight }}
          title={`${label}: trascina su/giù, rotellina, Shift per micro-precisione, tap per reset`}
        >
          {Array.from({ length: SEGMENTS }, (_, index) => {
            const lit = index < litSegments;
            return (
              <span
                key={index}
                className="flex-1 h-full rounded-[1px] transition-all duration-100"
                style={{
                  background: lit ? accent : 'rgba(255,255,255,0.08)',
                  boxShadow: lit ? `0 0 6px ${accent}, 0 0 12px ${accent}66` : 'none',
                  opacity: lit ? 1 : 0.7,
                }}
              />
            );
          })}
        </div>

        <button
          type="button"
          onPointerDown={startHold(1)}
          onPointerUp={() => { stopHold(); showBadge(); }}
          onPointerCancel={() => { stopHold(); showBadge(); }}
          onPointerLeave={stopHold}
          onContextMenu={(e) => e.preventDefault()}
          className="hw-press shrink-0 flex items-center justify-center rounded-md border border-white/15 bg-white/[0.06] hover:bg-white/10 active:scale-90 touch-none transition-colors"
          style={{ width: buttonSize, height: buttonSize, color: accent }}
          aria-label={`${label} increase`}
        >
          <Plus size={iconSize} strokeWidth={3} />
        </button>

        {active && (
          <div
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-5 z-20 px-1.5 py-0.5 rounded bg-black/90 border text-xs font-mono font-extrabold shadow-lg whitespace-nowrap"
            style={{ borderColor: `${accent}88`, color: accent }}
          >
            {display}
          </div>
        )}
      </div>

      <span className={cn('font-mono text-white/60 leading-none', dense ? 'text-xs font-extrabold' : 'text-xs font-extrabold')}>
        {display}
      </span>
    </div>
  );
}
