import { useRef, useState, useEffect, useCallback } from 'react';
import { cn } from '@/utils/cn';

interface HardwareFaderProps {
  /** Valore 0-100 */
  value: number;
  /** Callback cambio valore */
  onChange: (value: number) => void;
  /** Minimo (default 0) */
  min?: number;
  /** Massimo (default 100) */
  max?: number;
  /** Colore accento (default ciano) */
  accent?: string;
  /** Altezza track in px (default 200) */
  trackHeight?: number;
  /** Larghezza totale componente (default 48) */
  width?: number;
  /** Etichetta canale (es. 'A', 'B', 'MASTER') */
  label?: string;
  /** Mostra valore numerico */
  showValue?: boolean;
  /** Scala graduata: 'yellow-cyan' | 'white' | 'custom' */
  scaleType?: 'yellow-cyan' | 'white' | 'custom';
  /** Step per click */
  step?: number;
  /** Disabilitato */
  disabled?: boolean;
  /** VU meter level 0-1 (opzionale) */
  vuLevel?: number;
  /** VU meter stereo (opzionale) */
  vuLevelRight?: number;
  /** Classe CSS aggiuntiva */
  className?: string;
}

const DEFAULT_ACCENT = '#00f3ff';

export default function HardwareFader({
  value,
  onChange,
  min = 0,
  max = 100,
  accent = DEFAULT_ACCENT,
  trackHeight = 200,
  width = 48,
  label,
  showValue = true,
  scaleType = 'yellow-cyan',
  step = 1,
  disabled = false,
  vuLevel,
  vuLevelRight,
  className,
}: HardwareFaderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const dragStartRef = useRef<{ y: number; value: number } | null>(null);
  const pointerIdRef = useRef<number | null>(null);

  // Normalizzato 0-1 (0 = bottom, 1 = top)
  const normalizedValue = (value - min) / (max - min);
  const thumbTop = (1 - normalizedValue) * (trackHeight - 24); // 24 = thumb height
  const displayValue = Math.round(value);

  const applyValueFromClientY = useCallback((clientY: number) => {
    const track = trackRef.current;
    if (!track || !dragStartRef.current) return;
    const rect = track.getBoundingClientRect();
    const deltaY = dragStartRef.current.y - clientY; // Up = increase
    const sensitivity = (max - min) / rect.height;
    let newValue = dragStartRef.current.value + deltaY * sensitivity;
    newValue = Math.max(min, Math.min(max, newValue));
    newValue = Math.round(newValue / step) * step;
    onChange(newValue);
  }, [max, min, onChange, step]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.pointerType === 'touch') return;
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
    const track = trackRef.current;
    if (!track || !touchStartRef.current) return;
    const rect = track.getBoundingClientRect();
    const deltaY = touchStartRef.current.y - touch.clientY;
    const sensitivity = (max - min) / rect.height;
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

  // Wheel event
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const onWheel = (e: WheelEvent) => {
      if (disabled) return;
      e.preventDefault();
      const wheelStep = e.shiftKey ? 0.5 : 1;
      const dir = e.deltaY < 0 ? 1 : -1;
      const newValue = Math.max(min, Math.min(max, value + dir * wheelStep));
      onChange(Math.round(newValue / wheelStep) * wheelStep);
    };
    track.addEventListener('wheel', onWheel, { passive: false });
    return () => track.removeEventListener('wheel', onWheel);
  }, [disabled, value, min, max, onChange, step]);

  // Click on track per jump
  const handleTrackClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled || isDragging) return;
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = 1 - Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 1);
    const newValue = min + ratio * (max - min);
    onChange(Math.round(newValue / step) * step);
  }, [disabled, isDragging, min, max, onChange, step]);

  // Scale graduata
  const scaleMarks = scaleType !== 'custom' ? Array.from({ length: 21 }, (_, i) => i * 5) : []; // 0,5,10...100

  return (
    <div
      className={cn(
        'hw-fader relative inline-flex flex-col items-center select-none touch-none',
        isDragging && 'dragging',
        isHovered && 'hovered',
        disabled && 'disabled',
        className
      )}
      style={{ width, touchAction: 'none', userSelect: 'none' }}
      onMouseEnter={() => !disabled && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Label canale in alto */}
      {label && (
        <div className="mb-1.5 text-[9px] font-black uppercase tracking-wider text-white/55 whitespace-nowrap" style={{ color: accent }}>
          {label}
        </div>
      )}

      <div
        ref={trackRef}
        className="relative"
        style={{ width: '100%', height: trackHeight }}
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
        aria-label={label ? `Fader ${label}` : 'Fader'}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
      >
        {/* Background track */}
        <div className="absolute left-1/2 top-0 -translate-x-1/2 w-full h-full" style={{
          background: `
            linear-gradient(180deg, #0a0a12 0%, #14141e 50%, #0a0a12 100%),
            repeating-linear-gradient(180deg, transparent, transparent 8px, rgba(255,255,255,0.015) 8px, rgba(255,255,255,0.015) 16px)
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

        {/* Scala graduata luminosa */}
        <div className="absolute left-1/2 top-0 -translate-x-1/2 w-full h-full pointer-events-none" style={{ overflow: 'hidden' }}>
          {scaleMarks.map((mark) => {
            const y = (1 - mark / 100) * trackHeight;
            const isMajor = mark % 10 === 0;
            let markColor: string;
            let markWidth: number;
            let markOpacity: number;

            if (scaleType === 'yellow-cyan') {
              // Giallo (basso) → Ciano (alto) - stile Pioneer
              const ratio = mark / 100;
              const r = Math.round(251 * (1 - ratio) + 0 * ratio);
              const g = Math.round(191 * (1 - ratio) + 243 * ratio);
              const b = Math.round(36 * (1 - ratio) + 255 * ratio);
              markColor = `rgb(${r}, ${g}, ${b})`;
            } else {
              markColor = '#ffffff';
            }

            if (isMajor) {
              markWidth = 16;
              markOpacity = 0.9;
            } else {
              markWidth = 8;
              markOpacity = 0.4;
            }

            // Highlight per valore corrente
            const isCurrent = mark <= value && mark > value - 5;
            if (isCurrent) {
              markOpacity = 1;
              markWidth = Math.max(markWidth, 20);
            }

            return (
              <div
                key={mark}
                className="absolute left-1/2 w-px pointer-events-none"
                style={{
                  top: `${y}px`,
                  height: '1px',
                  transform: 'translateX(-50%)',
                  background: markColor,
                  opacity: markOpacity,
                  width: markWidth,
                  marginLeft: -markWidth / 2,
                  boxShadow: isCurrent ? `0 0 8px ${markColor}, 0 0 16px ${markColor}88` : 'none',
                  transition: 'opacity 100ms, width 100ms, box-shadow 100ms',
                }}
              />
            );
          })}
        </div>

        {/* VU Meter integrato (se fornito) */}
        {(vuLevel !== undefined || vuLevelRight !== undefined) && (
          <div className="absolute right-0 top-0 h-full w-4 pointer-events-none" style={{ transform: 'translateX(100%)', marginRight: '4px' }}>
            {vuLevel !== undefined && (
              <div className="absolute left-1 bottom-0 w-full h-1.5 rounded" style={{
                height: `${vuLevel * 100}%`,
                background: `linear-gradient(0deg, ${accent} 0%, ${accent}88 50%, ${accent}44 100%)`,
                boxShadow: `0 0 6px ${accent}, 0 0 12px ${accent}88`,
                transition: 'height 30ms linear',
              }} />
            )}
            {vuLevelRight !== undefined && (
              <div className="absolute right-1 bottom-0 w-full h-1.5 rounded" style={{
                height: `${vuLevelRight * 100}%`,
                background: `linear-gradient(0deg, ${accent} 0%, ${accent}88 50%, ${accent}44 100%)`,
                boxShadow: `0 0 6px ${accent}, 0 0 12px ${accent}88`,
                transition: 'height 30ms linear',
              }} />
            )}
          </div>
        )}

        {/* Thumb (cursore) */}
        <div
          ref={thumbRef}
          className="absolute left-1/2 w-10 pointer-events-none transition-transform duration-50"
          style={{
            top: `${thumbTop}px`,
            transform: `translateX(-50%)`,
            zIndex: 10,
          }}
        >
          {/* Ombra thumb */}
          <div className="relative h-6 w-full" style={{
            filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.8))',
          }}>
            {/* Corpo cursore metallico */}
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
              {/* Righello indicatore */}
              <div className="absolute left-1/2 top-1/2 w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded" style={{
                background: accent,
                boxShadow: `0 0 6px ${accent}, 0 0 12px ${accent}88`,
              }} />

              {/* Riflesso speculare */}
              <div className="absolute inset-0 rounded-lg pointer-events-none" style={{
                background: `
                  radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.2) 0%, transparent 50%),
                  radial-gradient(ellipse at 70% 80%, rgba(0,0,0,0.3) 0%, transparent 50%)
                `,
              }} />
            </div>

            {/* Linea connessione track */}
            <div className="absolute left-1/2 top-full -translate-x-1/2 w-px h-4" style={{
              background: `linear-gradient(180deg, ${accent}88, transparent)`,
              marginTop: 2,
            }} />
          </div>
        </div>

        {/* Valore numerico sopra thumb (opzionale) */}
        {showValue && !isDragging && (
          <div className="absolute left-1/2 -translate-x-1/2 top-0 w-20 text-center pointer-events-none" style={{
            top: `${thumbTop - 22}px`,
            transition: 'top 50ms, opacity 150ms',
            opacity: isHovered || isDragging ? 1 : 0.7,
          }}>
            <span className="text-[10px] font-extrabold font-mono tabular-nums text-white/90" style={{ color: accent }}>
              {displayValue}
            </span>
          </div>
        )}
      </div>

      {/* Valore numerico fisso in basso */}
      {showValue && (
        <div className="mt-1.5 text-[11px] font-extrabold font-mono tabular-nums text-white/70 whitespace-nowrap" style={{ color: isDragging ? accent : 'inherit' }}>
          {displayValue}
        </div>
      )}
    </div>
  );
}