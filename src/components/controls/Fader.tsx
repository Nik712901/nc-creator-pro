/**
 * Fader verticale professionale: binario incassato nel pannello con scala
 * numerata 0..10, tacche graduate e pomello metallico scanalato.
 * Drag del cursore o click sulla corsia; supporta tastiera e doppio click
 * per il reset.
 */
import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from 'react';

export interface FaderProps {
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  onChange: (value: number) => void;
  label?: string;
  accent?: string;
  format?: (value: number) => string;
  /** Altezza della corsia in pixel (0 = riempie il contenitore). */
  height?: number;
  disabled?: boolean;
}

/** Tacche della scala (dall'alto 10 fino a 0). */
const SCALE = Array.from({ length: 11 }, (_, index) => 10 - index);

export function Fader({
  value,
  min,
  max,
  defaultValue,
  onChange,
  label,
  accent = 'var(--deck-a)',
  format,
  height = 0,
  disabled = false,
}: FaderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const reset = defaultValue ?? (min + max) / 2;
  const normalized = Math.max(0, Math.min(1, (value - min) / (max - min)));

  const setFromPointer = useCallback(
    (clientY: number) => {
      const track = trackRef.current;
      if (!track || disabled) return;
      const rect = track.getBoundingClientRect();
      const ratio = 1 - (clientY - rect.top) / rect.height;
      const clamped = Math.max(0, Math.min(1, ratio));
      onChange(min + clamped * (max - min));
    },
    [disabled, max, min, onChange],
  );

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      setFromPointer(event.clientY);
    },
    [disabled, setFromPointer],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      setFromPointer(event.clientY);
    },
    [setFromPointer],
  );

  const onPointerUp = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // già rilasciato
    }
  }, []);

  const onDoubleClick = useCallback(() => {
    if (!disabled) onChange(reset);
  }, [disabled, onChange, reset]);

  const readout = format ? format(value) : String(Math.round(value));

  return (
    <div
      className={`hw-fader no-select ${disabled ? 'opacity-40' : ''}`}
      style={height ? { height } : undefined}
    >
      {label && <span className="hw-knob-label shrink-0">{label}</span>}
      <div className="hw-fader-shell">
        {/* Scala numerata 0..10 */}
        <div className="hw-fader-scale" aria-hidden="true">
          {SCALE.map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
        {/* Binario incassato */}
        <div
          ref={trackRef}
          role="slider"
          aria-label={label ?? 'fader'}
          aria-orientation="vertical"
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={Math.round(value)}
          aria-valuetext={readout}
          aria-disabled={disabled}
          tabIndex={disabled ? -1 : 0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={onDoubleClick}
          onKeyDown={(event) => {
            if (disabled) return;
            const step = (max - min) / 50;
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              onChange(Math.min(max, value + step));
            }
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              onChange(Math.max(min, value - step));
            }
          }}
          className="hw-fader-track"
        >
          <div className="hw-fader-rail" />
          <div
            className="hw-fader-fill"
            style={{
              height: `${normalized * 100}%`,
              background: `linear-gradient(180deg, ${accent}, color-mix(in srgb, ${accent} 30%, transparent))`,
            }}
          />
          <div
            className="hw-fader-cap"
            style={{
              bottom: `calc(${normalized * 100}% - 10px)`,
              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.75), inset 0 -1px 1px rgba(0,0,0,0.5), 0 3px 7px -1px rgba(0,0,0,0.85), 0 0 0 1px rgba(0,0,0,0.55), 0 0 10px -3px ${accent}`,
            }}
          />
        </div>
        {/* Tacche graduate */}
        <div className="hw-fader-ticks" aria-hidden="true">
          {SCALE.map((n) => (
            <span key={n} />
          ))}
        </div>
      </div>
      <span className="readout shrink-0 text-[10px] text-white/80">{readout}</span>
    </div>
  );
}
