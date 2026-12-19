import { useCallback, useEffect, useRef, useState } from 'react';

interface TouchCrossfaderProps {
  value: number;
  onChange: (value: number) => void;
  className?: string;
}

function TouchCrossfaderInner({ value, onChange, className }: TouchCrossfaderProps) {
  const ref = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<number | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const [active, setActive] = useState(false);
  const hideRef = useRef<number | null>(null);
  const percent = ((value + 1) / 2) * 100;

  const showBadge = useCallback(() => {
    setActive(true);
    if (hideRef.current !== null) window.clearTimeout(hideRef.current);
    hideRef.current = window.setTimeout(() => setActive(false), 900);
  }, []);

  useEffect(() => () => {
    if (hideRef.current !== null) window.clearTimeout(hideRef.current);
  }, []);

  const apply = useCallback(
    (clientX: number) => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.min(Math.max((clientX - rect.left) / Math.max(rect.width, 1), 0), 1);
      onChange(Math.round((ratio * 2 - 1) * 100) / 100);
    },
    [onChange],
  );

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const step = e.shiftKey ? 0.005 : 0.02;
      const dir = e.deltaY < 0 ? 1 : -1;
      onChange(Math.max(-1, Math.min(1, Math.round((valueRef.current + dir * step) * 1000) / 1000)));
      showBadge();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onChange, showBadge]);

  return (
    <div className={`flex flex-col gap-1 ${className ?? ''}`}>
      <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-white/45">
        <span>A</span>
        <span className="text-white/60">CROSSFADER</span>
        <span>B</span>
      </div>
      <div
        ref={ref}
        className="relative h-14 rounded-xl border border-white/15 bg-black/60 flex items-center touch-none select-none cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          if (pointerRef.current !== null) return;
          pointerRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          setActive(true);
          apply(e.clientX);
        }}
        onPointerMove={(e) => {
          if (pointerRef.current !== e.pointerId) return;
          apply(e.clientX);
        }}
        onPointerUp={(e) => {
          if (pointerRef.current !== e.pointerId) return;
          pointerRef.current = null;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
          showBadge();
        }}
        onPointerCancel={(e) => {
          if (pointerRef.current !== e.pointerId) return;
          pointerRef.current = null;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
          showBadge();
        }}
        role="slider"
        aria-label="Crossfader"
        aria-valuemin={-1}
        aria-valuemax={1}
        aria-valuenow={value}
        tabIndex={0}
      >
        <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-3 rounded-full bg-black/80 border border-white/15 shadow-inner" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-px h-8 bg-white/20" />
        <div
          className="absolute top-1/2 -translate-y-1/2 w-16 h-11 rounded-lg bg-gradient-to-b from-slate-100 via-slate-400 to-slate-700 border border-white/70 shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
          style={{ left: `calc(${percent}% - 32px)` }}
        >
          <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-px bg-black/55" />
        </div>
        {active && (
          <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-6 z-20 px-1.5 py-0.5 rounded bg-black/90 border border-spatial-cyan/50 text-[9px] font-mono font-bold text-spatial-cyan whitespace-nowrap">
            {value === 0 ? 'CENTER' : value < 0 ? `A ${Math.round(Math.abs(value) * 100)}%` : `B ${Math.round(value * 100)}%`}
          </div>
        )}
      </div>
    </div>
  );
}

export default function TouchCrossfader({ value, onChange }: TouchCrossfaderProps) {
  return <TouchCrossfaderInner value={value} onChange={onChange} />;
}
