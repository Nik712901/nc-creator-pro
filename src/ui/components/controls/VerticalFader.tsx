import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';

interface VerticalFaderProps {
  value: number;
  min?: number;
  max?: number;
  defaultValue?: number;
  onChange: (value: number) => void;
  label?: string;
  sublabel?: string;
  color?: string;
  format?: (value: number) => string;
  className?: string;
  bipolar?: boolean;
  step?: number;
  disabled?: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export default function VerticalFader({
  value,
  min = 0,
  max = 100,
  defaultValue,
  onChange,
  label,
  sublabel,
  color = 'var(--accent)',
  format,
  className = '',
  bipolar = false,
  step,
  disabled = false,
}: VerticalFaderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [active, setActive] = useState(false);
  const range = max - min || 1;
  const pct = clamp((value - min) / range, 0, 1) * 100;
  const stepValue = step ?? range / 100;

  const updateFromClientY = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = clamp(1 - (clientY - rect.top) / Math.max(1, rect.height), 0, 1);
    onChange(min + ratio * range);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.preventDefault();
    draggingRef.current = true;
    setActive(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    updateFromClientY(event.clientY);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientY(event.clientY);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    setActive(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
      event.preventDefault();
      onChange(clamp(value + stepValue, min, max));
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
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

  const resetToDefault = () => {
    if (disabled) return;
    onChange(defaultValue ?? (min + max) / 2);
  };

  const fillStyle: CSSProperties = bipolar
    ? {
        bottom: `${Math.min(50, pct)}%`,
        height: `${Math.abs(pct - 50)}%`,
        background: color,
      }
    : {
        bottom: 0,
        height: `${pct}%`,
        background: color,
      };

  return (
    <div className={`vf ${disabled ? 'is-disabled' : ''} ${className}`.trim()}>
      {label && (
        <div className="vf-head">
          <span className="vf-label">{label}</span>
          {sublabel && <span className="vf-sublabel">{sublabel}</span>}
        </div>
      )}
      <div className="vf-body">
        <div
          ref={trackRef}
          className={`vf-track ${active ? 'is-active' : ''}`}
          style={{ ['--fader-color' as string]: color }}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={label ?? 'Fader'}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={Math.round(value * 10) / 10}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={resetToDefault}
          onKeyDown={onKeyDown}
        >
          {bipolar && <div className="vf-center-mark" />}
          <div className="vf-fill" style={fillStyle} />
          <div className="vf-thumb" style={{ bottom: `${pct}%` }}>
            <span />
          </div>
        </div>
      </div>
      <div className="vf-value">{format ? format(value) : Math.round(value * 10) / 10}</div>
    </div>
  );
}
