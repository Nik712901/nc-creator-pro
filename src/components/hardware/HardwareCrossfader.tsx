import { useRef, useState, useEffect, useCallback } from 'react';
import { cn } from '@/utils/cn';

interface HardwareCrossfaderProps {
  /** Valore -1 (A) a +1 (B), 0 = centro */
  value: number;
  /** Callback cambio valore */
  onChange: (value: number) => void;
  /** Colore accento Deck A */
  accentA?: string;
  /** Colore accento Deck B */
  accentB?: string;
  /** Larghezza track in px (default 320) */
  trackWidth?: number;
  /** Altezza componente (default 56) */
  height?: number;
  /** Mostra etichette A/B */
  showLabels?: boolean;
  /** Curva crossfader: 'linear' | 'dipped' | 'constant-power' */
  curve?: 'linear' | 'dipped' | 'constant-power';
  /** Disabilitato */
  disabled?: boolean;
  /** HD REC attivo */
  isRecording?: boolean;
  /** Tempo registrazione in secondi */
  recordTime?: number;
  /** Callback toggle REC */
  onRecordToggle?: () => void;
  /** Callback cambio curva */
  onCurveChange?: (curve: 'linear' | 'dipped' | 'constant-power') => void;
  /** Scala */
  scale?: number;
}

const DEFAULT_ACCENT_A = '#00f3ff';
const DEFAULT_ACCENT_B = '#bc13fe';

export default function HardwareCrossfader({
  value,
  onChange,
  accentA = DEFAULT_ACCENT_A,
  accentB = DEFAULT_ACCENT_B,
  trackWidth = 320,
  height = 56,
  showLabels = true,
  curve = 'constant-power',
  disabled = false,
  isRecording = false,
  recordTime = 0,
  onRecordToggle,
  onCurveChange,
  scale = 1,
}: HardwareCrossfaderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [_isHovered, setIsHovered] = useState(false);
  const [hoverRec, setHoverRec] = useState(false);
  const dragStartRef = useRef<{ x: number; value: number } | null>(null);
  const pointerIdRef = useRef<number | null>(null);

  // Normalizzato 0-1 (0 = left/A, 1 = right/B)
  const normalizedValue = (value + 1) / 2;
  const thumbLeft = normalizedValue * (trackWidth - 28); // 28 = thumb width
  const crossfaderPercent = Math.round(Math.abs(value) * 100);
  const sideLabel = value === 0 ? 'CENTER' : value < 0 ? `A ${crossfaderPercent}%` : `B ${crossfaderPercent}%`;

  const formatRecTime = (seconds: number): string => {
    const total = Math.max(0, Math.floor(seconds));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const applyValueFromClientX = useCallback((clientX: number) => {
    const track = trackRef.current;
    if (!track || !dragStartRef.current) return;
    const rect = track.getBoundingClientRect();
    const deltaX = clientX - dragStartRef.current.x;
    const sensitivity = 2 / rect.width; // Range -1 to 1 = 2
    let newValue = dragStartRef.current.value + deltaX * sensitivity;
    newValue = Math.max(-1, Math.min(1, newValue));
    // Snap to center
    if (Math.abs(newValue) < 0.02) newValue = 0;
    onChange(Math.round(newValue * 1000) / 1000);
  }, [onChange]);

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
    const sensitivity = 2 / rect.width;
    let newValue = touchStartRef.current.value + deltaX * sensitivity;
    newValue = Math.max(-1, Math.min(1, newValue));
    if (Math.abs(newValue) < 0.02) newValue = 0;
    onChange(Math.round(newValue * 1000) / 1000);
  }, [onChange, isDragging]);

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
    const track = trackRef.current;
    if (!track) return;
    const onWheel = (e: WheelEvent) => {
      if (disabled) return;
      e.preventDefault();
      const step = e.shiftKey ? 0.005 : 0.02;
      const dir = e.deltaY < 0 ? 1 : -1; // Scroll up = verso B (right)
      const newValue = Math.max(-1, Math.min(1, value + dir * step));
      onChange(Math.round(newValue * 1000) / 1000);
    };
    track.addEventListener('wheel', onWheel, { passive: false });
    return () => track.removeEventListener('wheel', onWheel);
  }, [disabled, value, onChange]);

  // Click on track
  const handleTrackClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled || isDragging) return;
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    const newValue = ratio * 2 - 1;
    onChange(Math.round(newValue * 1000) / 1000);
  }, [disabled, isDragging, onChange]);

  // Record toggle
  const handleRecClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    onRecordToggle?.();
  }, [onRecordToggle]);

  // Curve selector
  const handleCurveClick = useCallback((newCurve: 'linear' | 'dipped' | 'constant-power') => {
    onCurveChange?.(newCurve);
  }, [onCurveChange]);

  const scaledWidth = trackWidth * scale;
  const scaledHeight = height * scale;

  // Colore thumb basato su posizione
  const thumbColor = value < -0.1 ? accentA : value > 0.1 ? accentB : '#fbbf24';
  const thumbGlow = value < -0.1 ? accentA : value > 0.1 ? accentB : '#fbbf24';

  return (
    <div
      className={cn('hw-crossfader relative inline-flex flex-col items-center select-none touch-none', disabled && 'disabled', isRecording && 'recording')}
      style={{ width: scaledWidth + 32, height: scaledHeight + 60, transform: `scale(${scale})`, transformOrigin: 'center top' }}
      onMouseEnter={() => !disabled && setIsHovered(true)}
      onMouseLeave={() => { setIsHovered(false); setHoverRec(false); }}
    >
      {/* HD REC Button + Timer in alto */}
      <div className="mb-2 flex items-center justify-between w-full">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleRecClick}
            onMouseEnter={() => setHoverRec(true)}
            onMouseLeave={() => setHoverRec(false)}
            className="relative flex-shrink-0 flex items-center justify-center gap-1 rounded-lg transition-all duration-150 active:scale-95"
            style={{
              padding: '6px 12px',
              background: isRecording
                ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
                : hoverRec
                ? 'linear-gradient(135deg, #3a1a1a 0%, #2a1010 100%)'
                : 'linear-gradient(135deg, #2a2a3a 0%, #1a1a2a 100%)',
              border: `1px solid ${isRecording ? '#ef4444' : hoverRec ? '#ef444466' : '#3a3a4a'}`,
              boxShadow: isRecording
                ? '0 0 16px #ef444488, inset 0 1px 0 rgba(255,255,255,0.1)'
                : hoverRec
                ? '0 0 12px #ef444444, inset 0 1px 0 rgba(255,255,255,0.05)'
                : 'inset 0 1px 0 rgba(255,255,255,0.05), inset 0 -1px 0 rgba(0,0,0,0.3)',
            }}
            disabled={disabled}
            aria-label={isRecording ? 'Stop recording' : 'Start recording'}
            title={isRecording ? 'FERMA REC' : 'HD REC'}
          >
            <span className="relative flex items-center gap-1" style={{ color: isRecording ? '#fff' : hoverRec ? '#ef4444' : 'rgba(255,255,255,0.7)' }}>
              <span className="text-[9px] font-black uppercase tracking-wider">HD REC</span>
              {/* LED registrazione */}
              <span className="relative w-2 h-2 rounded-full" style={{
                background: isRecording ? '#ef4444' : 'rgba(255,255,255,0.15)',
                boxShadow: isRecording ? '0 0 8px #ef4444, 0 0 16px #ef4444aa' : 'none',
                animation: isRecording ? 'blink 1s ease-in-out infinite' : 'none',
              }} />
            </span>
          </button>

          {/* Timer registrazione */}
          {isRecording && (
            <span className="font-mono tabular-nums text-red-300 text-[11px] font-extrabold" style={{ textShadow: '0 0 8px #ef4444, 0 0 16px #ef444488' }}>
              {formatRecTime(recordTime)}
            </span>
          )}
        </div>

        {/* Curve selector */}
        <div className="flex items-center gap-1">
          {(['linear', 'dipped', 'constant-power'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => handleCurveClick(c)}
              className="px-2 py-1 rounded text-[7px] font-black uppercase tracking-wider border transition-all active:scale-95"
              style={{
                background: curve === c ? 'linear-gradient(135deg, #3a3a4a 0%, #2a2a3a 100%)' : 'linear-gradient(135deg, #1a1a2a 0%, #0a0a12 100%)',
                borderColor: curve === c ? '#fbbf24' : '#3a3a4a',
                color: curve === c ? '#fbbf24' : 'rgba(255,255,255,0.5)',
                boxShadow: curve === c ? '0 0 8px #fbbf2444, inset 0 1px 0 rgba(255,255,255,0.05)' : 'inset 0 1px 0 rgba(255,255,255,0.03)',
              }}
              disabled={disabled}
              aria-pressed={curve === c}
              title={`Curva: ${c}`}
            >
              {c === 'linear' ? 'LIN' : c === 'dipped' ? 'DIP' : 'POW'}
            </button>
          ))}
        </div>
      </div>

      {/* Crossfader Track */}
      <div
        ref={trackRef}
        className="relative flex items-center"
        style={{ width: scaledWidth, height: scaledHeight }}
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
        aria-label="Crossfader"
        aria-valuemin={-1}
        aria-valuemax={1}
        aria-valuenow={value}
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
      >
        {/* Background track */}
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-3 rounded-full" style={{
          background: `
            linear-gradient(90deg, #0a0a12 0%, #14141e 50%, #0a0a12 100%),
            repeating-linear-gradient(90deg, transparent, transparent 12px, rgba(255,255,255,0.02) 12px, rgba(255,255,255,0.02) 24px)
          `,
          border: '1px solid #2a2a3a',
          boxShadow: `
            inset 0 1px 0 rgba(255,255,255,0.05),
            inset 0 -1px 0 rgba(0,0,0,0.4),
            0 0 0 1px rgba(255,255,255,0.03),
            inset 0 0 15px rgba(0,0,0,0.6)
          `,
        }} />

        {/* Gradient fill A→B */}
        <div className="absolute left-0 top-1/2 -translate-y-1/2 h-3 rounded-full pointer-events-none" style={{
          width: `${normalizedValue * 100}%`,
          background: `linear-gradient(90deg, ${accentA}44 0%, ${accentA}22 50%, ${accentB}22 50%, ${accentB}44 100%)`,
          opacity: 0.6,
          borderRadius: '9999px 0 0 9999px',
        }} />

        {/* Center notch */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-px h-5 pointer-events-none" style={{
          background: 'linear-gradient(180deg, transparent, #fbbf24, transparent)',
          boxShadow: '0 0 4px #fbbf24',
        }} />

        {/* Scale marks: < A | 25% | 50% | 75% | B > */}
        <div className="absolute inset-x-0 bottom-0 h-6 pointer-events-none" style={{ transform: 'translateY(100%)' }}>
          {[-1, -0.5, 0, 0.5, 1].map((mark) => {
            const ratio = (mark + 1) / 2;
            const x = ratio * scaledWidth;
            const isCenter = mark === 0;
            let label = '';
            if (mark === -1) label = 'A';
            else if (mark === -0.5) label = '25%';
            else if (mark === 0) label = 'CENTER';
            else if (mark === 0.5) label = '75%';
            else if (mark === 1) label = 'B';

            return (
              <div
                key={mark}
                className="absolute top-0 h-3 w-px pointer-events-none flex items-end justify-center px-1"
                style={{
                  left: `${x}px`,
                  transform: 'translateX(-50%)',
                  background: isCenter ? '#fbbf24' : 'rgba(255,255,255,0.2)',
                  opacity: isCenter ? 1 : 0.5,
                  width: isCenter ? 2 : 1,
                  fontSize: '7px',
                  fontWeight: 900,
                  color: isCenter ? '#fbbf24' : 'rgba(255,255,255,0.6)',
                  fontFamily: '"JetBrains Mono", monospace',
                }}
              >
                <span style={{ transform: 'translateX(50%) translateY(2px)', whiteSpace: 'nowrap' }}>{label}</span>
              </div>
            );
          })}
        </div>

        {/* Thumb (cursore crossfader) */}
        <div
          ref={thumbRef}
          className="absolute top-1/2 -translate-y-1/2 w-7 h-10 pointer-events-none transition-transform duration-50 z-10"
          style={{
            left: `${thumbLeft}px`,
            transform: `translateX(-50%) translateY(-50%)`,
            filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.8))',
            zIndex: 10,
          }}
        >
          {/* Corpo cursore metallico */}
          <div className="relative h-full w-full rounded-lg" style={{
            background: `
              linear-gradient(180deg, #5a5a6a 0%, #4a4a5a 20%, #3a3a4a 50%, #2a2a3a 100%),
              repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(255,255,255,0.02) 2px, rgba(255,255,255,0.02) 6px)
            `,
            border: `1px solid ${thumbColor}88`,
            boxShadow: `
              inset 0 1px 0 rgba(255,255,255,0.15),
              inset 0 -1px 0 rgba(0,0,0,0.4),
              0 0 0 1px rgba(255,255,255,0.05),
              0 0 16px ${thumbGlow}66,
              0 0 32px ${thumbGlow}33
            `,
            transition: 'box-shadow 150ms, border-color 150ms',
          }}>
            {/* Indicatore direzione */}
            <div className="absolute left-1/2 top-1/2 w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded" style={{
              background: thumbColor,
              boxShadow: `0 0 8px ${thumbGlow}, 0 0 16px ${thumbGlow}88`,
            }} />

            {/* Riflesso speculare */}
            <div className="absolute inset-0 rounded-lg pointer-events-none" style={{
              background: `
                radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.25) 0%, transparent 50%),
                radial-gradient(ellipse at 70% 80%, rgba(0,0,0,0.4) 0%, transparent 50%)
              `,
            }} />

            {/* Linee grip laterali */}
            <div className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-px" style={{
              background: 'linear-gradient(180deg, transparent, rgba(255,255,255,0.3), transparent)',
            }} />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-px" style={{
              background: 'linear-gradient(180deg, transparent, rgba(255,255,255,0.3), transparent)',
            }} />
          </div>
        </div>

        {/* Position badge sopra thumb */}
        <div className="absolute top-0 w-24 text-center pointer-events-none" style={{
          left: `${thumbLeft - 12}px`,
          transform: 'translateX(-50%) translateY(-120%)',
          transition: 'left 50ms',
          zIndex: 5,
        }}>
          <span className="relative px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider font-mono text-white/90" style={{
            background: 'rgba(10,10,18,0.95)',
            border: `1px solid ${thumbColor}66`,
            boxShadow: `0 0 12px ${thumbGlow}44`,
          }}>
            {sideLabel}
          </span>
        </div>
      </div>

      {/* Labels A / B sotto */}
      {showLabels && (
        <div className="mt-2 flex w-full items-center justify-between px-2">
          <span className="text-[9px] font-black uppercase tracking-wider" style={{ color: accentA }}>
            DECK A
          </span>
          <span className="text-[9px] font-black uppercase tracking-wider" style={{ color: accentB }}>
            DECK B
          </span>
        </div>
      )}
    </div>
  );
}