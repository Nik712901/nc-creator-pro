import { useRef, useState, useEffect, useCallback } from 'react';
import { cn } from '@/utils/cn';

interface HardwarePitchSliderProps {
  /** Valore pitch in % (-100 a +100, default -16 a +16 per range DJ) */
  value: number;
  /** Callback cambio valore */
  onChange: (value: number) => void;
  /** Minimo (default -16) */
  min?: number;
  /** Massimo (default 16) */
  max?: number;
  /** Colore accento */
  accent?: string;
  /** Larghezza track in px (default 160) */
  trackWidth?: number;
  /** Altezza componente (default 48) */
  height?: number;
  /** Etichetta */
  label?: string;
  /** Mostra valore numerico */
  showValue?: boolean;
  /** Step */
  step?: number;
  /** Disabilitato */
  disabled?: boolean;
  /** Scala (per compattezza) */
  scale?: number;
  /** Callback click RESET (centra a 0) */
  onReset?: () => void;
  /** Mostra tasto RESET centrale */
  showReset?: boolean;
}

const DEFAULT_ACCENT = '#10b981'; // Verde per pitch

export default function HardwarePitchSlider({
  value,
  onChange,
  min = -16,
  max = 16,
  accent = DEFAULT_ACCENT,
  trackWidth = 160,
  height = 48,
  label = 'PITCH',
  showValue = true,
  step = 0.1,
  disabled = false,
  scale = 1,
  onReset,
  showReset = true,
}: HardwarePitchSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [hoverReset, setHoverReset] = useState(false);
  const dragStartRef = useRef<{ x: number; value: number } | null>(null);
  const pointerIdRef = useRef<number | null>(null);

  // Normalizzato 0-1 (0 = left/min, 1 = right/max)
  const normalizedValue = (value - min) / (max - min);
  const thumbLeft = normalizedValue * (trackWidth - 20); // 20 = thumb width
  const displayValue = value >= 0 ? `+${value.toFixed(1)}%` : `${value.toFixed(1)}%`;
  const isZero = Math.abs(value) < 0.05;

  const applyValueFromClientX = useCallback((clientX: number) => {
    const track = trackRef.current;
    if (!track || !dragStartRef.current) return;
    const rect = track.getBoundingClientRect();
    const deltaX = clientX - dragStartRef.current.x; // Right = increase
    const sensitivity = (max - min) / rect.width;
    let newValue = dragStartRef.current.value + deltaX * sensitivity;
    newValue = Math.max(min, Math.min(max, newValue));
    newValue = Math.round(newValue / step) * step;
    onChange(newValue);
  }, [max, min, onChange, step]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.pointerType === 'touch') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;
    dragStartRef.current = { x: e.clientX, value };
    setIsDragging(true);
  }, [disabled, value]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId || !isDragging) return;
    applyValueFromClientX(e.clientX);
  }, [applyValueFromClientX, isDragging]);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    pointerIdRef.current = null;
    dragStartRef.current = null;
    setIsDragging(false);
  }, []);

  // Touch support
  const touchStartRef = useRef<{ x: number; value: number } | null>(null);
  const touchIdRef = useRef<number | null>(null);

  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.touches.length !== 1) return;
    const touch = e.changedTouches[0];
    e.preventDefault();
    touchIdRef.current = touch.identifier;
    touchStartRef.current = { x: touch.clientX, value };
    setIsDragging(true);
  }, [disabled, value]);

  const handleTouchMove = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (touchIdRef.current === null || !isDragging) return;
    const touch = Array.from(e.changedTouches).find(t => t.identifier === touchIdRef.current);
    if (!touch) return;
    e.preventDefault();
    const track = trackRef.current;
    if (!track || !touchStartRef.current) return;
    const rect = track.getBoundingClientRect();
    const deltaX = touch.clientX - touchStartRef.current.x;
    const sensitivity = (max - min) / rect.width;
    let newValue = touchStartRef.current.value + deltaX * sensitivity;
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

  // Wheel event
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const onWheel = (e: WheelEvent) => {
      if (disabled) return;
      e.preventDefault();
      const wheelStep = e.shiftKey ? 0.05 : 0.1;
      const dir = e.deltaY < 0 ? 1 : -1;
      const newValue = Math.max(min, Math.min(max, value + dir * wheelStep));
      onChange(Math.round(newValue / wheelStep) * wheelStep);
    };
    track.addEventListener('wheel', onWheel, { passive: false });
    return () => track.removeEventListener('wheel', onWheel);
  }, [disabled, value, min, max, onChange, step]);

  // Click on track
  const handleTrackClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled || isDragging) return;
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    const newValue = min + ratio * (max - min);
    onChange(Math.round(newValue / step) * step);
  }, [disabled, isDragging, min, max, onChange, step]);

  // Reset button click
  const handleResetClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    onReset?.();
    onChange(0);
  }, [onReset, onChange]);

  // Scale marks: -16, -12, -8, -4, 0, +4, +8, +12, +16
  const scaleMarks = Array.from({ length: 9 }, (_, i) => -16 + i * 4);

  const scaledWidth = trackWidth * scale;
  const scaledHeight = height * scale;

  return (
    <div
      className={cn('hw-pitch-slider relative inline-flex flex-col items-center select-none touch-none', disabled && 'disabled')}
      style={{ width: scaledWidth + 16, height: scaledHeight + (showValue ? 24 : 0), transform: `scale(${scale})`, transformOrigin: 'center top' }}
      onMouseEnter={() => !disabled && setIsHovered(true)}
      onMouseLeave={() => { setIsHovered(false); setHoverReset(false); }}
    >
      {/* Label */}
      <div className="mb-1 text-[9px] font-black uppercase tracking-wider text-white/55 whitespace-nowrap" style={{ color: accent }}>
        {label}
      </div>

      <div className="relative flex items-center gap-2">
        {/* Track principale */}
        <div
          ref={trackRef}
          className="relative flex-1"
          style={{
            width: scaledWidth,
            height: scaledHeight * 0.6,
            minWidth: scaledWidth,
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
          onClick={handleTrackClick}
          role="slider"
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-disabled={disabled}
          tabIndex={disabled ? -1 : 0}
        >
          {/* Background track */}
          <div className="absolute inset-0" style={{
            background: `
              linear-gradient(90deg, #0a0a12 0%, #14141e 50%, #0a0a12 100%),
              repeating-linear-gradient(90deg, transparent, transparent 8px, rgba(255,255,255,0.015) 8px, rgba(255,255,255,0.015) 16px)
            `,
            borderRadius: '4px',
            border: '1px solid #2a2a3a',
            boxShadow: `
              inset 0 1px 0 rgba(255,255,255,0.05),
              inset 0 -1px 0 rgba(0,0,0,0.3),
              0 0 0 1px rgba(255,255,255,0.03),
              inset 0 0 20px rgba(0,0,0,0.5)
            `,
          }} />

          {/* Scala graduata */}
          <div className="absolute inset-0 pointer-events-none" style={{ overflow: 'hidden' }}>
            {scaleMarks.map((mark) => {
              const ratio = (mark - min) / (max - min);
              const x = ratio * scaledWidth;
              const isZeroMark = mark === 0;
              const isCurrent = (mark <= value && mark > value - 4) || (mark >= value && mark < value + 4);

              return (
                <div
                  key={mark}
                  className="absolute top-0 bottom-0 w-px pointer-events-none"
                  style={{
                    left: `${x}px`,
                    transform: 'translateX(-50%)',
                    background: isZeroMark ? '#fbbf24' : isCurrent ? accent : 'rgba(255,255,255,0.15)',
                    opacity: isZeroMark ? 1 : isCurrent ? 1 : 0.4,
                    width: isZeroMark ? 2 : isCurrent ? 2 : 1,
                    boxShadow: isCurrent ? `0 0 8px ${accent}, 0 0 16px ${accent}88` : isZeroMark ? '0 0 6px #fbbf24, 0 0 12px #fbbf2488' : 'none',
                    transition: 'opacity 100ms, width 100ms, box-shadow 100ms',
                    zIndex: isCurrent || isZeroMark ? 5 : 1,
                  }}
                />
              );
            })}

            {/* Indicatore zero centrale fisso */}
            <div className="absolute top-0 bottom-0 w-px pointer-events-none" style={{
              left: `${normalizedValue * scaledWidth}px`,
              transform: 'translateX(-50%)',
              background: '#fbbf24',
              opacity: 0.6,
              width: 1,
              boxShadow: '0 0 4px #fbbf24',
              zIndex: 3,
            }} />
          </div>

          {/* Thumb */}
          <div
            ref={thumbRef}
            className="absolute top-1/2 w-10 pointer-events-none transition-transform duration-50"
            style={{
              top: '50%',
              transform: `translate(-50%, -50%) translateX(${thumbLeft}px)`,
              zIndex: 10,
            }}
          >
            {/* Ombra thumb */}
            <div className="relative h-full w-full" style={{
              filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.7))',
              height: scaledHeight * 0.6,
            }}>
              {/* Corpo cursore */}
              <div className="relative h-full w-full rounded-lg" style={{
                background: `
                  linear-gradient(180deg, #5a5a6a 0%, #4a4a5a 30%, #3a3a4a 60%, #2a2a3a 100%),
                  repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(255,255,255,0.02) 2px, rgba(255,255,255,0.02) 6px)
                `,
                border: '1px solid #3a3a4a',
                boxShadow: `
                  inset 0 1px 0 rgba(255,255,255,0.15),
                  inset 0 -1px 0 rgba(0,0,0,0.4),
                  0 0 0 1px rgba(255,255,255,0.05),
                  0 0 12px ${isDragging || isHovered ? accent + '44' : 'transparent'}
                `,
                transition: 'box-shadow 150ms',
              }}>
                {/* Tacca centrale */}
                <div className="absolute left-1/2 top-1/2 w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded" style={{
                  background: isZero ? '#fbbf24' : accent,
                  boxShadow: `0 0 8px ${isZero ? '#fbbf24' : accent}, 0 0 16px ${isZero ? '#fbbf2488' : accent + '88'}`,
                  transition: 'background 150ms, box-shadow 150ms',
                }} />

                {/* Riflesso */}
                <div className="absolute inset-0 rounded-lg pointer-events-none" style={{
                  background: `
                    radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.2) 0%, transparent 50%),
                    radial-gradient(ellipse at 70% 80%, rgba(0,0,0,0.3) 0%, transparent 50%)
                  `,
                }} />
              </div>
            </div>
          </div>
        </div>

        {/* Tasto RESET centrale */}
        {showReset && (
          <button
            type="button"
            onClick={handleResetClick}
            onMouseEnter={() => setHoverReset(true)}
            onMouseLeave={() => setHoverReset(false)}
            className="relative flex-shrink-0 flex items-center justify-center rounded-lg transition-all duration-150 active:scale-95"
            style={{
              width: scaledHeight * 0.7,
              height: scaledHeight * 0.7,
              minWidth: scaledHeight * 0.7,
              background: hoverReset || isZero
                ? `linear-gradient(135deg, ${accent} 0%, ${accent}cc 100%)`
                : 'linear-gradient(135deg, #2a2a3a 0%, #1a1a2a 100%)',
              border: `1px solid ${hoverReset || isZero ? accent : '#3a3a4a'}`,
              boxShadow: hoverReset || isZero
                ? `0 0 12px ${accent}88, inset 0 1px 0 rgba(255,255,255,0.1)`
                : 'inset 0 1px 0 rgba(255,255,255,0.05), inset 0 -1px 0 rgba(0,0,0,0.3)',
            }}
            disabled={disabled}
            aria-label="Reset pitch to 0%"
            title="RESET (0%)"
          >
            <span className="text-[9px] font-black uppercase tracking-wider" style={{
              color: hoverReset || isZero ? '#0a0a0a' : 'rgba(255,255,255,0.7)',
              textShadow: hoverReset || isZero ? 'none' : 'none',
            }}>
              RST
            </span>
            {/* LED zero */}
            <div className="absolute bottom-1 right-1 w-2 h-2 rounded-full" style={{
              background: isZero ? '#fbbf24' : 'rgba(255,255,255,0.15)',
              boxShadow: isZero ? '0 0 6px #fbbf24, 0 0 12px #fbbf2488' : 'none',
              transition: 'background 150ms, box-shadow 150ms',
            }} />
          </button>
        )}
      </div>

      {/* Valore numerico */}
      {showValue && (
        <div className="mt-1.5 text-[11px] font-extrabold font-mono tabular-nums text-white/80 whitespace-nowrap" style={{ color: isDragging || isZero ? accent : 'inherit' }}>
          {displayValue}
        </div>
      )}
    </div>
  );
}