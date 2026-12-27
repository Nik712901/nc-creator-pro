/**
 * Manopola rotativa professionale 3D: corpo cilindrico metallico zigrinato,
 * ghiera scanalata, tacca LED ruotante e scala graduata con arco valore.
 * Interazione: drag verticale, rotellina, doppio click (reset), tastiera.
 * Usata per GAIN, HIGH, MID, LOW, COLOR FILTER ed effetti.
 */
import { useCallback, useRef, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react';

export interface KnobProps {
  value: number;
  min: number;
  max: number;
  /** Valore di reset (doppio click). Default: centro. */
  defaultValue?: number;
  onChange: (value: number) => void;
  label: string;
  /** Colore accento (CSS color). */
  accent?: string;
  /** Formatta il readout testuale. */
  format?: (value: number) => string;
  /** Grandezza in pixel. */
  size?: number;
  /** Risoluzione (step) della rotellina. */
  wheelStep?: number;
  disabled?: boolean;
}

const ANGLE_RANGE = 135; // gradi per lato (arco totale 270°)

/** Punto su una circonferenza: 0° = ora 12, positivo in senso orario. */
function polar(cx: number, cy: number, r: number, angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.sin(rad), y: cy - r * Math.cos(rad) };
}

/** Arco SVG da angle1 a angle2 (senso orario). */
function arcPath(cx: number, cy: number, r: number, angle1: number, angle2: number): string {
  const start = polar(cx, cy, r, angle1);
  const end = polar(cx, cy, r, angle2);
  const largeArc = Math.abs(angle2 - angle1) > 180 ? 1 : 0;
  const sweep = angle2 >= angle1 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} ${sweep} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/** 11 tacche della scala graduata lungo l'arco -135° .. +135°. */
const SCALE_TICKS = Array.from({ length: 11 }, (_, index) => -ANGLE_RANGE + (index * ANGLE_RANGE * 2) / 10);

export function Knob({
  value,
  min,
  max,
  defaultValue,
  onChange,
  label,
  accent = 'var(--deck-a)',
  format,
  size = 44,
  wheelStep,
  disabled = false,
}: KnobProps) {
  const dragRef = useRef<{ startY: number; startValue: number } | null>(null);
  const reset = defaultValue ?? (min + max) / 2;

  const normalized = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const angle = -ANGLE_RANGE + normalized * ANGLE_RANGE * 2;

  const commit = useCallback(
    (next: number) => {
      const clamped = Math.max(min, Math.min(max, next));
      onChange(Math.round(clamped * 100) / 100);
    },
    [min, max, onChange],
  );

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      dragRef.current = { startY: event.clientY, startValue: value };
    },
    [disabled, value],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || disabled) return;
      // 150px di drag = range completo.
      const delta = (drag.startY - event.clientY) / 150;
      commit(drag.startValue + delta * (max - min));
    },
    [commit, disabled, max, min],
  );

  const onPointerUp = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // capture già rilasciata
    }
  }, []);

  const onWheel = useCallback(
    (event: ReactWheelEvent<HTMLDivElement>) => {
      if (disabled) return;
      const step = wheelStep ?? (max - min) / 50;
      const direction = event.deltaY > 0 ? -1 : 1;
      commit(value + direction * step);
    },
    [commit, disabled, max, min, value, wheelStep],
  );

  const onDoubleClick = useCallback(() => {
    if (disabled) return;
    commit(reset);
  }, [commit, disabled, reset]);

  const stepperStep = wheelStep ?? (max - min) / 20;
  const canDecrease = !disabled && value > min + 1e-9;
  const canIncrease = !disabled && value < max - 1e-9;
  const stepDown = useCallback(() => {
    if (!canDecrease) return;
    commit(value - stepperStep);
  }, [canDecrease, commit, stepperStep, value]);
  const stepUp = useCallback(() => {
    if (!canIncrease) return;
    commit(value + stepperStep);
  }, [canIncrease, commit, stepperStep, value]);

  const readout = format ? format(value) : String(Math.round(value));

  return (
    <div className="hw-knob3d no-select" style={{ ['--knob-size' as string]: `${size}px` }}>
      <div
        role="slider"
        aria-label={label}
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
        onWheel={onWheel}
        onDoubleClick={onDoubleClick}
        onKeyDown={(event) => {
          if (disabled) return;
          const step = (max - min) / 50;
          if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
            event.preventDefault();
            commit(value + step);
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
            event.preventDefault();
            commit(value - step);
          }
        }}
        className={`hw-knob-face ${disabled ? 'opacity-40' : ''}`}
        style={{ width: size, height: size, cursor: disabled ? 'default' : undefined }}
      >
        {/* Scala graduata + arco valore */}
        <svg className="hw-knob-scale" viewBox="0 0 100 100" aria-hidden="true">
          {SCALE_TICKS.map((deg, index) => {
            const major = index % 5 === 0;
            const outer = polar(50, 50, 50, deg);
            const inner = polar(50, 50, major ? 42 : 45.5, deg);
            return (
              <line
                key={deg}
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
                stroke={major ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.30)'}
                strokeWidth={major ? 2.4 : 1.4}
                strokeLinecap="round"
              />
            );
          })}
          <path
            d={arcPath(50, 50, 38, -ANGLE_RANGE, ANGLE_RANGE)}
            fill="none"
            stroke="rgba(255,255,255,0.10)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {normalized > 0.005 && (
            <path
              d={arcPath(50, 50, 38, -ANGLE_RANGE, angle)}
              fill="none"
              stroke={accent}
              strokeWidth="2.6"
              strokeLinecap="round"
              style={{ filter: `drop-shadow(0 0 2px ${accent})` }}
            />
          )}
        </svg>

        {/* Corpo metallico zigrinato */}
        <div className="hw-knob-body" style={{ inset: '17%' }}>
          <div className="hw-knob-knurl" />
          <div className="hw-knob-grip" />
          <div className="hw-knob-cap" />
          {/* Tacca LED ruotante */}
          <div className="hw-knob-pointer" style={{ transform: `rotate(${angle}deg)` }}>
            <span
              className="hw-knob-led"
              style={{ background: accent, boxShadow: `0 0 5px ${accent}, 0 0 10px ${accent}` }}
            />
          </div>
        </div>
      </div>
      {/* Micro tasti tattili - / + (oltre a drag, rotellina e tastiera) */}
      <div
        className="hw-knob-stepper"
        role="group"
        aria-label={`${label}: regolazione fine`}
        onPointerDown={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onWheel={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="hw-knob-step"
          onClick={stepDown}
          disabled={!canDecrease}
          aria-label={`Diminuisci ${label}`}
          title={`${label} −`}
        >
          −
        </button>
        <button
          type="button"
          className="hw-knob-step"
          onClick={stepUp}
          disabled={!canIncrease}
          aria-label={`Aumenta ${label}`}
          title={`${label} +`}
        >
          +
        </button>
      </div>
      <span className="hw-knob-label">{label}</span>
      <span className="hw-knob-readout readout">{readout}</span>
    </div>
  );
}
