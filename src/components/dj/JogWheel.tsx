import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type TouchEvent as ReactTouchEvent } from 'react';
import { cn } from '@/utils/cn';
import type { JogMode } from '@/types';

export type DeckVisualStatus = 'playing' | 'paused' | 'stopped';

interface JogWheelProps {
  isPlaying?: boolean;
  size?: number;
  position?: number;
  duration?: number;
  accent?: string;
  mode?: JogMode;
  /** Stato visivo per LED centrale a 3 colori. */
  deckStatus?: DeckVisualStatus;
  className?: string;
  /** Chiamato quando un dito appoggia sul piatto (pointerId già catturato). */
  onJogStart?: (mode: JogMode) => void;
  /** Delta angolare in radianti: positivo = orario. */
  onJogMove?: (deltaRadians: number, mode: JogMode) => void;
  onJogEnd?: (mode: JogMode) => void;
  /** Compatibilità con il vecchio scrub a moltiplicatore. */
  onScrubStart?: () => void;
  onScrubMove?: (multiplier: number) => void;
  onScrubEnd?: () => void;
  /** Clic/tocco singolo al centro: Play/Pausa. */
  onCenterClick?: () => void;
  /** Doppio clic/tocco al centro: Stop e ritorno a 00:00. */
  onCenterDoubleClick?: () => void;
}

interface DragState {
  pointerId: number;
  lastAngle: number;
}

const MIN_MULTIPLIER = 0.25;
const MAX_MULTIPLIER = 4;

function formatDisplay(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function normalizeAngle(delta: number): number {
  let value = delta;
  while (value > Math.PI) value -= Math.PI * 2;
  while (value < -Math.PI) value += Math.PI * 2;
  return value;
}

export default function JogWheel({
  isPlaying = false,
  size = 160,
  position = 0,
  duration = 0,
  accent = '#00f3ff',
  mode = 'vinyl',
  deckStatus,
  className,
  onJogStart,
  onJogMove,
  onJogEnd,
  onScrubStart,
  onScrubMove,
  onScrubEnd,
  onCenterClick,
  onCenterDoubleClick,
}: JogWheelProps) {
  const [rotation, setRotation] = useState(0);
  const [activePointers, setActivePointers] = useState(0);
  const dragsRef = useRef<Map<number, DragState>>(new Map());
  const wheelRef = useRef<HTMLDivElement>(null);
  const lastTapRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);
  const jogMoveRef = useRef(onJogMove);
  jogMoveRef.current = onJogMove;
  const jogStartRef = useRef(onJogStart);
  jogStartRef.current = onJogStart;
  const jogEndRef = useRef(onJogEnd);
  jogEndRef.current = onJogEnd;
  const scrubMoveRef = useRef(onScrubMove);
  scrubMoveRef.current = onScrubMove;
  const scrubStartRef = useRef(onScrubStart);
  scrubStartRef.current = onScrubStart;
  const scrubEndRef = useRef(onScrubEnd);
  scrubEndRef.current = onScrubEnd;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const status: DeckVisualStatus =
    deckStatus ?? (isPlaying ? 'playing' : position > 0.5 ? 'paused' : 'stopped');
  const statusStyle =
    status === 'playing'
      ? {
          ring: 'rgba(16,185,129,0.95)',
          glow: '0 0 14px rgba(16,185,129,0.95), 0 0 28px rgba(0,243,255,0.55)',
          text: '#34d399',
          anim: 'jog-center-play 0.9s ease-in-out infinite',
        }
      : status === 'paused'
        ? {
            ring: 'rgba(245,158,11,0.95)',
            glow: '0 0 14px rgba(245,158,11,0.9), 0 0 26px rgba(251,191,36,0.45)',
            text: '#fbbf24',
            anim: 'jog-center-pause 0.7s ease-in-out infinite',
          }
        : {
            ring: 'rgba(239,68,68,0.95)',
            glow: '0 0 14px rgba(239,68,68,0.9), 0 0 26px rgba(248,113,113,0.45)',
            text: '#f87171',
            anim: 'jog-center-stop 1.1s ease-in-out infinite',
          };

  const angleFromClient = (el: HTMLElement, clientX: number, clientY: number): number => {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return Math.atan2(clientY - cy, clientX - cx);
  };

  const angleFromEvent = (e: ReactPointerEvent<HTMLDivElement>): number =>
    angleFromClient(e.currentTarget, e.clientX, e.clientY);

  const centerTapRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);

  // Stato tocco nativo: evita l'evento doppio rispetto ai pointer events.
  const touchDragRef = useRef<{ id: number; lastAngle: number } | null>(null);
  const touchCenterRef = useRef<{ id: number; x: number; y: number } | null>(null);

  const isCenterClient = (el: HTMLElement, clientX: number, clientY: number): boolean => {
    const rect = el.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    return Math.sqrt(dx * dx + dy * dy) < rect.width * 0.23;
  };

  const isCenterHit = (e: ReactPointerEvent<HTMLDivElement>) =>
    isCenterClient(e.currentTarget, e.clientX, e.clientY);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Il tocco è gestito dai touch events nativi: i pointer events del touch
    // vengono ignorati per non applicare il movimento due volte.
    if (e.pointerType === 'touch') return;
    // Un solo dito per piatto: l'altro dito resta libero per pinch/scroll.
    if (dragsRef.current.size > 0) return;
    if (isCenterHit(e)) {
      e.currentTarget.setPointerCapture(e.pointerId);
      centerTapRef.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY };
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    dragsRef.current.set(e.pointerId, { pointerId: e.pointerId, lastAngle: angleFromEvent(e) });
    setActivePointers(dragsRef.current.size);
    onJogStart?.(mode);
    onScrubStart?.();
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragsRef.current.get(e.pointerId);
    if (!drag) return;
    const angle = angleFromEvent(e);
    const delta = normalizeAngle(angle - drag.lastAngle);
    drag.lastAngle = angle;
    setRotation((current) => current + (delta * 180) / Math.PI);
    onJogMove?.(delta, mode);
    if (onScrubMove) {
      const deltaDeg = Math.abs((delta * 180) / Math.PI);
      const multiplier = Math.min(MAX_MULTIPLIER, Math.max(MIN_MULTIPLIER, 1 + deltaDeg * 0.02));
      onScrubMove(multiplier);
    }
  };

  const fireCenterClick = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 320) {
      lastTapRef.current = 0;
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
      onCenterDoubleClick?.();
      return;
    }
    lastTapRef.current = now;
    if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
    tapTimerRef.current = window.setTimeout(() => {
      tapTimerRef.current = null;
      onCenterClick?.();
    }, 280);
  };

  const endPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    const centerTap = centerTapRef.current;
    if (centerTap && centerTap.pointerId === e.pointerId) {
      centerTapRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      const moved = Math.hypot(e.clientX - centerTap.x, e.clientY - centerTap.y);
      if (moved < 10) fireCenterClick();
      return;
    }
    if (!dragsRef.current.has(e.pointerId)) return;
    dragsRef.current.delete(e.pointerId);
    setActivePointers(dragsRef.current.size);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    onJogEnd?.(mode);
    onScrubEnd?.();
  };

  const applyTouchDelta = (el: HTMLElement, drag: { id: number; lastAngle: number }, touch: { clientX: number; clientY: number }) => {
    const angle = angleFromClient(el, touch.clientX, touch.clientY);
    const delta = normalizeAngle(angle - drag.lastAngle);
    drag.lastAngle = angle;
    setRotation((current) => current + (delta * 180) / Math.PI);
    onJogMove?.(delta, mode);
    if (onScrubMove) {
      const deltaDeg = Math.abs((delta * 180) / Math.PI);
      const multiplier = Math.min(MAX_MULTIPLIER, Math.max(MIN_MULTIPLIER, 1 + deltaDeg * 0.02));
      onScrubMove(multiplier);
    }
  };

  const handleTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1 || e.changedTouches.length !== 1) return;
    const touch = e.changedTouches[0];
    const el = e.currentTarget;
    e.preventDefault();
    if (touchDragRef.current || dragsRef.current.size > 0) return;
    if (isCenterClient(el, touch.clientX, touch.clientY)) {
      touchCenterRef.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
      return;
    }
    touchDragRef.current = {
      id: touch.identifier,
      lastAngle: angleFromClient(el, touch.clientX, touch.clientY),
    };
    setActivePointers(1);
    onJogStart?.(mode);
    onScrubStart?.();
  };

  const handleTouchMove = (e: ReactTouchEvent<HTMLDivElement>) => {
    const drag = touchDragRef.current;
    if (!drag) return;
    const touch = Array.from(e.touches).find((item) => item.identifier === drag.id);
    if (!touch) return;
    e.preventDefault();
    applyTouchDelta(e.currentTarget, drag, touch);
  };

  const finishTouch = (e: ReactTouchEvent<HTMLDivElement>, allowClick: boolean) => {
    const center = touchCenterRef.current;
    if (center) {
      const touch = Array.from(e.changedTouches).find((item) => item.identifier === center.id);
      if (touch) {
        touchCenterRef.current = null;
        if (allowClick) {
          const moved = Math.hypot(touch.clientX - center.x, touch.clientY - center.y);
          if (moved < 10) fireCenterClick();
        }
      }
    }
    const drag = touchDragRef.current;
    if (drag && Array.from(e.changedTouches).some((item) => item.identifier === drag.id)) {
      touchDragRef.current = null;
      setActivePointers(0);
      onJogEnd?.(mode);
      onScrubEnd?.();
    }
  };

  const handleTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    e.preventDefault();
    finishTouch(e, true);
  };

  const handleTouchCancel = (e: ReactTouchEvent<HTMLDivElement>) => {
    finishTouch(e, false);
  };

  useEffect(() => {
    const el = wheelRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const base = e.shiftKey ? 0.008 : 0.035;
      const deltaRadians = e.deltaY < 0 ? base : -base;
      jogStartRef.current?.(modeRef.current);
      scrubStartRef.current?.();
      setRotation((current) => current + (deltaRadians * 180) / Math.PI);
      jogMoveRef.current?.(deltaRadians, modeRef.current);
      if (scrubMoveRef.current) {
        const deltaDeg = Math.abs((deltaRadians * 180) / Math.PI);
        const multiplier = Math.min(MAX_MULTIPLIER, Math.max(MIN_MULTIPLIER, 1 + deltaDeg * 0.02));
        scrubMoveRef.current(multiplier);
      }
      jogEndRef.current?.(modeRef.current);
      scrubEndRef.current?.();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const radius = size / 2 - 8;
  const circumference = 2 * Math.PI * radius;
  const progress = duration > 0 ? Math.min(Math.max(position / duration, 0), 1) : 0;
  const ledOffset = circumference * (1 - progress);
  const display = formatDisplay(duration > 0 ? position : 0);
  const vinyl = mode === 'vinyl';

  return (
    <div
      ref={wheelRef}
      className={cn(
        'hw-jog relative shrink-0 max-w-none rounded-full border-2 border-white/10 select-none touch-none cursor-grab',
        activePointers > 0 ? 'cursor-grabbing' : 'cursor-grab',
        (isPlaying || activePointers > 0) && 'jog-wheel-active',
        className,
      )}
      style={{ width: size, height: size, minWidth: size, minHeight: size, flexShrink: 0, touchAction: 'none' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onLostPointerCapture={endPointer}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      aria-label={`Jog wheel ${mode === 'vinyl' ? 'VINYL' : 'CDJ'}`}
    >
      {/* Zigrinato esterno (bordo pitch bend) */}
      <div
        className="absolute inset-0 rounded-full opacity-80"
        style={{
          background:
            'repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0.22) 0deg 2deg, rgba(20,20,28,0.9) 2deg 8deg)',
        }}
      />
      {/* Groove concentrici */}
      <div className="absolute inset-[11%] rounded-full border border-white/15" />
      <div className="absolute inset-[22%] rounded-full border border-white/10" />
      <div className="absolute inset-[33%] rounded-full border border-white/10" />

      {/* Anello LED di avanzamento */}
      <svg className="absolute inset-0 w-full h-full" viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={3}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isPlaying ? accent : 'rgba(255,255,255,0.25)'}
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={ledOffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{
            filter: isPlaying ? `drop-shadow(0 0 6px ${accent})` : undefined,
            transition: 'stroke-dashoffset 80ms linear',
          }}
        />
      </svg>

      {/* Marker che ruota durante lo scrub */}
      <div
        className="absolute inset-[14%] rounded-full pointer-events-none"
        style={{ transform: `rotate(${rotation}deg)` }}
      >
        <span
          className="absolute left-1/2 top-0 -translate-x-1/2 w-1 h-2.5 rounded-full"
          style={{ background: accent, boxShadow: `0 0 6px ${accent}` }}
        />
      </div>

      {/* Piastra centrale in metallo + display (click = play/pause, doppio click = stop) */}
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[46%] h-[46%] rounded-full bg-gradient-to-br from-slate-300/90 via-slate-500 to-slate-800 border border-white/30 shadow-[0_6px_18px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.4)] flex items-center justify-center cursor-pointer"
        style={{ animation: statusStyle.anim, borderColor: statusStyle.ring, boxShadow: `${statusStyle.glow}, inset 0 1px 0 rgba(255,255,255,0.4)` }}
        aria-label="Play/Pausa (tap), Stop (doppio tap)"
      >
        <div className="hw-glass w-[78%] h-[78%] rounded-full bg-black/90 border flex flex-col items-center justify-center gap-0.5" style={{ borderColor: statusStyle.ring }}>
          <span className="font-mono font-bold tracking-wider" style={{ color: statusStyle.text, fontSize: Math.max(8, size * 0.075) }}>
            {display}
          </span>
          <span
            className="font-black uppercase leading-none tracking-[0.12em]"
            style={{ color: accent, fontSize: Math.max(6, size * 0.05), textShadow: `0 0 6px ${accent}88` }}
          >
            DJ.NC.AY
          </span>
          <span className="text-[6px] uppercase tracking-[0.14em] leading-none" style={{ color: statusStyle.text, opacity: 0.85 }}>
            {status === 'playing' ? 'PLAY' : status === 'paused' ? 'PAUSA' : 'STOP'}
          </span>
          <span className="text-[6px] font-black uppercase tracking-[0.16em] leading-none" style={{ color: vinyl ? '#fbbf24' : '#00f3ff' }}>
            {vinyl ? 'VINYL' : 'CDJ'}
          </span>
        </div>
      </div>
    </div>
  );
}
