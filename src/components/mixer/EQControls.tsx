import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { cn } from '@/utils/cn';

interface EQBandProps {
  label: string;
  value: number;
  color: string;
  onChange: (value: number) => void;
}

const COLOR_HEX: Record<string, string> = {
  cyan: '#00f3ff',
  purple: '#bc13fe',
};

function clamp(v: number) {
  return Math.max(0, Math.min(24, v));
}

function EQBand({ label, value, color, onChange }: EQBandProps) {
  const dragRef = useRef<{ startY: number; startValue: number } | null>(null);
  const elRef = useRef<HTMLDivElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const [active, setActive] = useState(false);
  const hideRef = useRef<number | null>(null);

  const showBadge = useCallback(() => {
    setActive(true);
    if (hideRef.current !== null) window.clearTimeout(hideRef.current);
    hideRef.current = window.setTimeout(() => setActive(false), 900);
  }, []);

  useEffect(() => () => { if (hideRef.current !== null) window.clearTimeout(hideRef.current); }, []);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const step = e.shiftKey ? 0.1 : 0.5;
      const dir = e.deltaY < 0 ? 1 : -1;
      onChange(clamp(Math.round((valueRef.current + dir * step) * 10) / 10));
      showBadge();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onChange, showBadge]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startY: e.clientY, startValue: valueRef.current };
    setActive(true);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const delta = drag.startY - e.clientY; // su = aumenta
    const sensitivity = e.shiftKey ? 0.03 : 0.125;
    const nextValue = clamp(drag.startValue + delta * sensitivity);
    onChange(Math.round(nextValue * 10) / 10);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    showBadge();
  };

  const hex = COLOR_HEX[color] || COLOR_HEX.cyan;
  const fraction = Math.max(value / 24, 0);
  const display = value === 12 ? '0' : `${value > 12 ? '+' : ''}${Math.round(value - 12)}`;

  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-xs text-white/60 font-extrabold uppercase">{label}</span>
      <div
        ref={elRef}
        className="relative rounded-full border-2 bg-slate-800/80 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none select-none"
        style={{ width: 34, height: 42, borderColor: `${hex}66` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onLostPointerCapture={handlePointerUp}
        role="slider"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={24}
        aria-valuenow={value}
        aria-valuetext={display}
        tabIndex={0}
      >
        {/* Tacca luminosa */}
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-full rounded-full pointer-events-none"
          style={{
            width: 2,
            height: `${Math.max(2, fraction * (42 - 16)) + 6}`,
            background: hex,
            boxShadow: `0 0 10px ${hex}`,
          }}
        />
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-slate-200 to-slate-600 border border-white/30 shadow-lg pointer-events-none"
          style={{ width: 16, height: 16, zIndex: 2 }}
        />
        {active && (
          <div
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-7 z-20 px-1.5 py-0.5 rounded bg-black/90 border text-xs font-mono font-extrabold whitespace-nowrap"
            style={{ borderColor: `${hex}88`, color: hex }}
          >
            {display}
          </div>
        )}
      </div>
      <span className="text-xs font-extrabold text-white font-mono">{display}</span>
    </div>
  );
}

interface EQControlsProps {
  eq: { low: number; mid: number; high: number };
  onChange: (eq: { low: number; mid: number; high: number }) => void;
  className?: string;
}

export default function EQControls({ eq, onChange, className }: EQControlsProps) {
  return (
    <div className={cn('pt-4 border-t border-white/10 grid grid-cols-3 gap-2', className)}>
      <EQBand
        label="Bassi"
        value={eq.low}
        color="cyan"
        onChange={(v) => onChange({ ...eq, low: v })}
      />
      <EQBand
        label="Medi"
        value={eq.mid}
        color="purple"
        onChange={(v) => onChange({ ...eq, mid: v })}
      />
      <EQBand
        label="Alti"
        value={eq.high}
        color="cyan"
        onChange={(v) => onChange({ ...eq, high: v })}
      />
    </div>
  );
}
