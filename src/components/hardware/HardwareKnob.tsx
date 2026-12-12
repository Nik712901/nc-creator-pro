import { useRef, useState, useEffect, useCallback } from 'react';
import { cn } from '@/utils/cn';

interface HardwareKnobProps {
  /** Etichetta (es. 'FILTER', 'GAIN', 'HIGH', 'MID', 'LOW') */
  label: string;
  /** Valore 0-100 (o custom min/max) */
  value: number;
  /** Callback cambio valore */
  onChange: (value: number) => void;
  /** Minimo (default 0) */
  min?: number;
  /** Massimo (default 100) */
  max?: number;
  /** Colore accento per LED/anello */
  accent?: string;
  /** Formato visualizzazione valore */
  format?: (value: number) => string;
  /** Dimensione knob in px (default 56) */
  size?: number;
  /** Disabilitato */
  disabled?: boolean;
  /** Mostra valore numerico sotto */
  showValue?: boolean;
  /** Step per click (default 1) */
  step?: number;
}

const DEFAULT_ACCENT = '#00f3ff';

export default function HardwareKnob({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  accent = DEFAULT_ACCENT,
  format = (v) => Math.round(v).toString(),
  size = 56,
  disabled = false,
  showValue = true,
  step = 1,
}: HardwareKnobProps) {
  const knobRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const dragStartRef = useRef<{ y: number; value: number } | null>(null);
  const pointerIdRef = useRef<number | null>(null);

  // Normalizza valore 0-1
  const normalizedValue = (value - min) / (max - min);
  // Angolo: -135° a +135° (270° range), 0 at bottom-center
  const angle = -135 + normalizedValue * 270;
  const displayValue = format(value);

  const applyValueFromClientY = useCallback((clientY: number) => {
    const knob = knobRef.current;
    if (!knob || !dragStartRef.current) return;
    const deltaY = dragStartRef.current.y - clientY; // Up = increase
    const sensitivity = (max - min) / 300; // px per unit
    let newValue = dragStartRef.current.value + deltaY * sensitivity;
    newValue = Math.max(min, Math.min(max, newValue));
    // Snap to step
    newValue = Math.round(newValue / step) * step;
    onChange(newValue);
  }, [max, min, onChange, step]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.pointerType === 'touch') return; // Touch gestito separatamente
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;
    dragStartRef.current = { y: e.clientY, value };
    setIsDragging(true);
  }, [disabled, value]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId || !isDragging) return;
    applyValueFromClientY(e.clientY);
  }, [applyValueFromClientY, isDragging]);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    pointerIdRef.current = null;
    dragStartRef.current = null;
    setIsDragging(false);
  }, []);

  // Touch support
  const touchStartRef = useRef<{ y: number; value: number } | null>(null);
  const touchIdRef = useRef<number | null>(null);

  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.touches.length !== 1) return;
    const touch = e.changedTouches[0];
    e.preventDefault();
    touchIdRef.current = touch.identifier;
    touchStartRef.current = { y: touch.clientY, value };
    setIsDragging(true);
  }, [disabled, value]);

  const handleTouchMove = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (touchIdRef.current === null || !isDragging) return;
    const touch = Array.from(e.changedTouches).find(t => t.identifier === touchIdRef.current);
    if (!touch) return;
    e.preventDefault();
    const knob = knobRef.current;
    if (!knob || !touchStartRef.current) return;
    const deltaY = touchStartRef.current.y - touch.clientY;
    const sensitivity = (max - min) / 300;
    let newValue = touchStartRef.current.value + deltaY * sensitivity;
    newValue = Math.max(min, Math.min(max, newValue));
    newValue = Math.round(newValue / step) * step;
    onChange(newValue);
  }, [max, min, onChange, step, isDragging]);

  const handleTouchEnd = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (touchIdRef.current === null) return;
    const touch = Array.from(e.changedTouches).find(t => t.identifier === touchIdRef.current);
    if (!touch) return;
    e.preventDefault();
    touchIdRef.current = null;
    touchStartRef.current = null;
    setIsDragging(false);
  }, []);

  // Wheel event per fine tuning
  useEffect(() => {
    const knob = knobRef.current;
    if (!knob) return;
    const onWheel = (e: WheelEvent) => {
      if (disabled) return;
      e.preventDefault();
      const step = e.shiftKey ? 0.5 : 1;
      const dir = e.deltaY < 0 ? 1 : -1;
      const newValue = Math.max(min, Math.min(max, value + dir * step));
      onChange(Math.round(newValue / step) * step);
    };
    knob.addEventListener('wheel', onWheel, { passive: false });
    return () => knob.removeEventListener('wheel', onWheel);
  }, [disabled, value, min, max, onChange, step]);

  // Double click reset to center (50)
  const handleDoubleClick = useCallback(() => {
    if (disabled) return;
    onChange(50);
  }, [disabled, onChange]);

  // LED position calculation
  const ledRadius = size * 0.38;
  const ledAngle = (angle - 90) * (Math.PI / 180);
  const ledX = Math.cos(ledAngle) * ledRadius;
  const ledY = Math.sin(ledAngle) * ledRadius;

  return (
    <div
      ref={knobRef}
      className={cn(
        'hw-knob relative inline-flex flex-col items-center select-none touch-none',
        isDragging && 'dragging',
        isHovered && 'hovered',
        disabled && 'disabled'
      )}
      style={{
        width: size,
        height: size + (showValue ? 36 : 0),
        touchAction: 'none',
        userSelect: 'none',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onLostPointerCapture={handlePointerUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onMouseEnter={() => !disabled && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onDoubleClick={handleDoubleClick}
      role="slider"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
    >
      <div
        className="hw-knob-face relative"
        style={{ width: size, height: size }}
      >
        {/* Ombra portata knob */}
        <div className="absolute inset-0 rounded-full" style={{
          boxShadow: '0 4px 12px rgba(0,0,0,0.6), 0 1px 3px rgba(0,0,0,0.4)',
          transform: 'translateY(2px)',
          zIndex: -1,
        }} />

        {/* Base metallo spazzolato */}
        <div className="absolute inset-0 rounded-full" style={{
          background: `
            radial-gradient(ellipse at 30% 30%, #5a5a6a 0%, #3a3a4a 50%, #2a2a3a 100%),
            repeating-linear-gradient(45deg, transparent, transparent 1px, rgba(255,255,255,0.02) 1px, rgba(255,255,255,0.02) 3px)
          `,
          border: '1px solid #3a3a4a',
          boxShadow: `
            inset 0 1px 0 rgba(255,255,255,0.15),
            inset 0 -1px 0 rgba(0,0,0,0.3),
            0 0 0 1px rgba(255,255,255,0.05)
          `,
        }} />

        {/* Riflesso ambiente (specular highlight) */}
        <div className="absolute inset-0 rounded-full" style={{
          background: `
            radial-gradient(ellipse at 25% 25%, rgba(255,255,255,0.25) 0%, transparent 50%),
            radial-gradient(ellipse at 75% 75%, rgba(0,0,0,0.3) 0%, transparent 50%)
          `,
          pointerEvents: 'none',
          opacity: isDragging ? 0.8 : 1,
        }} />

        {/* Tacca indicatore posizione (bianca) */}
        <div className="absolute top-1/2 left-1/2 w-0.5 h-4 -translate-x-1/2 -translate-y-full" style={{
          transformOrigin: `center ${size / 2}px`,
          transform: `rotate(${angle}deg)`,
          background: 'linear-gradient(180deg, #ffffff, #cccccc)',
          borderRadius: '2px',
          boxShadow: '0 0 4px #ffffff, 0 0 8px #ffffff88',
          zIndex: 10,
        }} />

        {/* Anello LED accento attorno al knob */}
        <svg className="absolute inset-0 w-full h-full" viewBox={`0 0 ${size} ${size}`} style={{ pointerEvents: 'none' }}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={size * 0.42}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth={3}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={size * 0.42}
            fill="none"
            stroke={accent}
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={`${(size * 0.42 * Math.PI * 2 * 0.75).toFixed(1)} ${(size * 0.42 * Math.PI * 2 * 0.25).toFixed(1)}`}
            strokeDashoffset={-(size * 0.42 * Math.PI * 2 * normalizedValue * 0.75).toFixed(1)}
            transform={`rotate(-135 ${size / 2} ${size / 2})`}
            style={{
              filter: `drop-shadow(0 0 6px ${accent})`,
              opacity: isDragging || isHovered ? 1 : 0.6,
              transition: 'opacity 150ms, stroke-dashoffset 50ms',
            }}
          />
        </svg>

        {/* LED indicatore posizione (piccolo pallino) */}
        <div className="absolute" style={{
          left: `${size / 2 + ledX - 4}px`,
          top: `${size / 2 + ledY - 4}px`,
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: accent,
          boxShadow: `0 0 8px ${accent}, 0 0 16px ${accent}88`,
          pointerEvents: 'none',
          zIndex: 5,
          transition: 'transform 50ms',
        }} />

        {/* Centro knob (vite) */}
        <div className="absolute top-1/2 left-1/2 w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{
          background: 'radial-gradient(ellipse at 30% 30%, #4a4a5a, #2a2a3a)',
          border: '1px solid #3a3a4a',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.1), inset 0 -1px 0 rgba(0,0,0,0.4)',
          zIndex: 15,
        }} />
      </div>

      {/* Label */}
      <div className="mt-1.5 text-[9px] font-black uppercase tracking-wider text-white/60 whitespace-nowrap">
        {label}
      </div>

      {/* Valore numerico */}
      {showValue && (
        <div className="mt-0.5 text-[11px] font-extrabold font-mono tabular-nums text-white/90 whitespace-nowrap" style={{ color: isDragging ? accent : 'inherit' }}>
          {displayValue}
        </div>
      )}
    </div>
  );
}