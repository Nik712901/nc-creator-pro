import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';

interface XyPadProps {
  color: string;
  onApply: (x: number, y: number) => void;
  onReset: () => void;
  className?: string;
  ariaLabel?: string;
  hold?: boolean;
}

interface Point {
  x: number;
  y: number;
}

/** Superficie X/Y con trascinamento multi-touch e scia luminosa. */
export default function XyPad({
  color,
  onApply,
  onReset,
  className = '',
  ariaLabel = 'Pad X/Y FX',
  hold = false,
}: XyPadProps) {
  const [point, setPoint] = useState<Point>({ x: 0.5, y: 0.5 });
  const [trail, setTrail] = useState<Point[]>([]);
  const [active, setActive] = useState(false);
  const pointerRef = useRef<number | null>(null);

  const fromEvent = (event: ReactPointerEvent<HTMLDivElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.min(1, Math.max(0, 1 - (event.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const apply = (next: Point) => {
    setPoint(next);
    setTrail((prev) => [...prev.slice(-14), next]);
    onApply(next.x, next.y);
  };

  const release = () => {
    pointerRef.current = null;
    setActive(false);
    if (!hold) {
      setPoint({ x: 0.5, y: 0.5 });
      setTrail([]);
      onReset();
    }
  };

  const handleDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== null) return;
    event.preventDefault();
    pointerRef.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    setActive(true);
    apply(fromEvent(event));
  };

  const handleMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== event.pointerId) return;
    apply(fromEvent(event));
  };

  const handleUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    release();
  };

  const style: CSSProperties = {
    background: `
      radial-gradient(circle at ${point.x * 100}% ${(1 - point.y) * 100}%, ${color}66, transparent 44%),
      linear-gradient(155deg, rgba(255,255,255,0.06), rgba(0,0,0,0.42))
    `,
    boxShadow: active
      ? `inset 0 0 46px ${color}33, 0 0 22px ${color}30`
      : `inset 0 0 34px ${color}14`,
    ['--xy-color' as string]: color,
  };

  const posY = (1 - point.y) * 100;

  return (
    <div
      className={`xy-pad ${active ? 'is-active' : ''} ${className}`.trim()}
      style={style}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={(event) => {
        if (pointerRef.current === event.pointerId) release();
      }}
      role="application"
      aria-label={ariaLabel}
    >
      <div className="xy-grid" aria-hidden />
      <div className="xy-axis xy-axis--v" aria-hidden />
      <div className="xy-axis xy-axis--h" aria-hidden />
      <span className="xy-axis-tag xy-axis-tag--x">X</span>
      <span className="xy-axis-tag xy-axis-tag--y">Y</span>

      {trail.map((item, index) => (
        <span
          key={index}
          className="xy-dot"
          style={{
            left: `${item.x * 100}%`,
            top: `${(1 - item.y) * 100}%`,
            opacity: 0.15 + (index / Math.max(1, trail.length - 1)) * 0.6,
            background: color,
            boxShadow: `0 0 8px ${color}`,
          }}
        />
      ))}

      <span
        className="xy-cursor"
        style={{
          left: `${point.x * 100}%`,
          top: `${posY}%`,
          borderColor: color,
          boxShadow: `0 0 16px ${color}aa, inset 0 0 12px ${color}44`,
        }}
      >
        <span style={{ background: color }} />
      </span>

      <div className="xy-readout" aria-hidden>
        <span>X {Math.round(point.x * 100)}</span>
        <span>Y {Math.round(point.y * 100)}</span>
      </div>
      <div className="xy-hint" aria-hidden>
        Trascina per modulare l'effetto
      </div>
    </div>
  );
}
