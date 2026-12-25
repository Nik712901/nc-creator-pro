/**
 * Crossfader orizzontale professionale: binario incassato nel pannello,
 * scala numerata 0..10 (0 = Deck A, 10 = Deck B), tacche graduate e pomello
 * metallico scanalato. Valore interno -1 (Deck A) .. +1 (Deck B).
 */
import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from 'react';

export interface CrossfaderProps {
  value: number; // -1..1
  onChange: (value: number) => void;
  accentA?: string;
  accentB?: string;
  disabled?: boolean;
}

const SCALE = Array.from({ length: 11 }, (_, index) => index);

export function Crossfader({
  value,
  onChange,
  accentA = 'var(--deck-a)',
  accentB = 'var(--deck-b)',
  disabled = false,
}: CrossfaderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const normalized = Math.max(0, Math.min(1, (value + 1) / 2)); // 0..1

  const setFromPointer = useCallback(
    (clientX: number) => {
      const track = trackRef.current;
      if (!track || disabled) return;
      const rect = track.getBoundingClientRect();
      const ratio = (clientX - rect.left) / rect.width;
      const clamped = Math.max(0, Math.min(1, ratio));
      onChange(clamped * 2 - 1);
    },
    [disabled, onChange],
  );

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      setFromPointer(event.clientX);
    },
    [disabled, setFromPointer],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      setFromPointer(event.clientX);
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
    if (!disabled) onChange(0);
  }, [disabled, onChange]);

  return (
    <div className={`hw-xfader no-select ${disabled ? 'opacity-40' : ''}`}>
      <div className="hw-xfader-head">
        <span style={{ color: accentA }}>A</span>
        <span>CROSSFADER</span>
        <span style={{ color: accentB }}>B</span>
      </div>

      {/* Scala numerata 0..10 */}
      <div className="hw-xfader-scale" aria-hidden="true">
        {SCALE.map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>

      {/* Binario incassato */}
      <div className="hw-xfader-shell">
        <div
          ref={trackRef}
          role="slider"
          aria-label="Crossfader"
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={10}
          aria-valuenow={Math.round(normalized * 100) / 10}
          aria-valuetext={value < -0.02 ? `Deck A ${Math.round(normalized * 10)}` : value > 0.02 ? `Deck B ${Math.round(normalized * 10)}` : 'Centro 5'}
          aria-disabled={disabled}
          tabIndex={disabled ? -1 : 0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={onDoubleClick}
          onKeyDown={(event) => {
            if (disabled) return;
            const step = 0.04;
            if (event.key === 'ArrowRight') {
              event.preventDefault();
              onChange(Math.min(1, value + step));
            }
            if (event.key === 'ArrowLeft') {
              event.preventDefault();
              onChange(Math.max(-1, value - step));
            }
          }}
          className="hw-xfader-track"
        >
          <div className="hw-xfader-rail" />
          <div
            className="hw-xfader-fill"
            style={{ background: `linear-gradient(90deg, ${accentA}, transparent 46%, transparent 54%, ${accentB})` }}
          />
          <div
            className="hw-xfader-cap"
            style={{
              left: `${normalized * 100}%`,
              transform: 'translate(-50%, -50%)',
              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.75), inset 0 -1px 1px rgba(0,0,0,0.5), 0 3px 7px -1px rgba(0,0,0,0.85), 0 0 0 1px rgba(0,0,0,0.55), 0 0 12px -3px ${value <= 0 ? accentA : accentB}`,
            }}
          />
        </div>
        {/* Tacche graduate */}
        <div className="hw-xfader-ticks" aria-hidden="true">
          {SCALE.map((n) => (
            <span key={n} />
          ))}
        </div>
      </div>
    </div>
  );
}
