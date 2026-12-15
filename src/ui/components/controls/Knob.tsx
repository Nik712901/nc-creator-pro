import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

interface KnobProps {
  value: number;
  min?: number;
  max?: number;
  defaultValue?: number;
  onChange: (value: number) => void;
  label?: string;
  color?: string;
  format?: (value: number) => string;
  size?: number;
  className?: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export default function Knob({
  value,
  min = 0,
  max = 100,
  defaultValue,
  onChange,
  label,
  color = 'var(--accent)',
  format,
  size = 48,
  className = '',
}: KnobProps) {
  const dragRef = useRef<{ y: number; value: number } | null>(null);
  const [active, setActive] = useState(false);
  const range = max - min || 1;
  const pct = clamp((value - min) / range, 0, 1);
  // Sweep da -135deg a +135deg
  const angle = -135 + pct * 270;

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragRef.current = { y: event.clientY, value };
    setActive(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const delta = (drag.y - event.clientY) / 130;
    onChange(clamp(drag.value + delta * range, min, max));
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    setActive(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = range / 100;
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
      event.preventDefault();
      onChange(clamp(value + step, min, max));
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
      event.preventDefault();
      onChange(clamp(value - step, min, max));
    }
  };

  return (
    <div className={`knob-wrap ${className}`.trim()}>
      <div
        className={`knob ${active ? 'is-active' : ''}`}
        style={{ width: size, height: size, ['--knob-color' as string]: color }}
        role="slider"
        tabIndex={0}
        aria-label={label ?? 'Manopola'}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Math.round(value * 10) / 10}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => onChange(defaultValue ?? (min + max) / 2)}
        onKeyDown={onKeyDown}
      >
        <div className="knob-dial" style={{ transform: `rotate(${angle}deg)` }}>
          <span className="knob-indicator" />
        </div>
      </div>
      {label && <span className="knob-label">{label}</span>}
      <span className="knob-value">{format ? format(value) : Math.round(value * 10) / 10}</span>
    </div>
  );
}
