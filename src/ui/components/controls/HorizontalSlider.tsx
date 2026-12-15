import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';

interface HorizontalSliderProps {
  value: number;
  min?: number;
  max?: number;
  defaultValue?: number;
  onChange: (value: number) => void;
  color?: string;
  className?: string;
  bipolar?: boolean;
  step?: number;
  ariaLabel?: string;
  leftLabel?: string;
  rightLabel?: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export default function HorizontalSlider({
  value,
  min = 0,
  max = 100,
  defaultValue,
  onChange,
  color = 'var(--accent)',
  className = '',
  bipolar = false,
  step,
  ariaLabel = 'Slider',
  leftLabel,
  rightLabel,
}: HorizontalSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [active, setActive] = useState(false);
  const range = max - min || 1;
  const pct = clamp((value - min) / range, 0, 1) * 100;
  const stepValue = step ?? range / 100;

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    onChange(min + ratio * range);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    draggingRef.current = true;
    setActive(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    updateFromClientX(event.clientX);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(event.clientX);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    setActive(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      onChange(clamp(value + stepValue, min, max));
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      onChange(clamp(value - stepValue, min, max));
    } else if (event.key === 'Home') {
      event.preventDefault();
      onChange(min);
    } else if (event.key === 'End') {
      event.preventDefault();
      onChange(max);
    }
  };

  const fillStyle: CSSProperties = bipolar
    ? {
        left: `${Math.min(50, pct)}%`,
        width: `${Math.abs(pct - 50)}%`,
        background: color,
      }
    : {
        left: 0,
        width: `${pct}%`,
        background: color,
      };

  return (
    <div className={`hs ${className}`.trim()}>
      {leftLabel && <span className="hs-side">{leftLabel}</span>}
      <div
        ref={trackRef}
        className={`hs-track ${active ? 'is-active' : ''}`}
        style={{ ['--fader-color' as string]: color }}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Math.round(value * 100) / 100}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => onChange(defaultValue ?? (min + max) / 2)}
        onKeyDown={onKeyDown}
      >
        {bipolar && <div className="hs-center-mark" />}
        <div className="hs-fill" style={fillStyle} />
        <div className="hs-thumb" style={{ left: `${pct}%` }}>
          <span />
        </div>
      </div>
      {rightLabel && <span className="hs-side">{rightLabel}</span>}
    </div>
  );
}
