import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey } from '@/types';

type FxType = 'filter' | 'echo' | 'reverb' | 'drive';

const FX_OPTIONS: { id: FxType; label: string; color: string }[] = [
  { id: 'filter', label: 'FILTER', color: '#00f3ff' },
  { id: 'echo', label: 'ECHO', color: '#bc13fe' },
  { id: 'reverb', label: 'REVERB', color: '#38bdf8' },
  { id: 'drive', label: 'DRIVE', color: '#f59e0b' },
];

interface FxXYPadProps {
  engine: DJEngine;
  deckKey: DeckKey;
  className?: string;
}

export default function FxXYPad({ engine, deckKey, className }: FxXYPadProps) {
  const [fx, setFx] = useState<FxType>('filter');
  const [hold, setHold] = useState(false);
  const [point, setPoint] = useState({ x: 0.5, y: 0.5 });
  const [trail, setTrail] = useState<{ x: number; y: number }[]>([]);
  const pointerRef = useRef<number | null>(null);
  const padRef = useRef<HTMLDivElement>(null);

  const activeFx = FX_OPTIONS.find((option) => option.id === fx) ?? FX_OPTIONS[0];

  const apply = (x: number, y: number) => {
    setPoint({ x, y });
    setTrail((current) => [...current.slice(-14), { x, y }]);
    if (fx === 'filter') {
      engine.setFilter(deckKey, x * 100);
      engine.setFX(deckKey, 2, y * 100);
    } else if (fx === 'echo') {
      engine.setEchoStrength(deckKey, x * 100);
      engine.setReverb(deckKey, y * 80, 50, false);
    } else if (fx === 'reverb') {
      engine.setReverb(deckKey, x * 100, y * 100, false);
    } else {
      engine.setFX(deckKey, 2, x * 100);
      engine.setFilter(deckKey, y * 100);
    }
  };

  const reset = () => {
    setPoint({ x: 0.5, y: 0.5 });
    setTrail([]);
    engine.setFilter(deckKey, 0);
    engine.setFX(deckKey, 2, 0);
    engine.setEchoStrength(deckKey, 0);
    engine.setReverb(deckKey, 0, 50, false);
  };

  const fromEvent = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height)));
    return { x, y };
  };

  const handleDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== null) return;
    pointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = fromEvent(e);
    apply(x, y);
  };

  const handleMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    const { x, y } = fromEvent(e);
    apply(x, y);
  };

  const handleUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    pointerRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!hold) reset();
  };

  return (
    <div className={cn('flex flex-col gap-2 min-h-0', className)}>
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="text-xs font-black uppercase tracking-widest text-white/65 truncate">✨ FX X/Y PAD</span>
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
          {FX_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                setFx(option.id);
                reset();
              }}
              className={cn(
                'shrink-0 whitespace-nowrap rounded-md border font-black uppercase tracking-wide transition-all active:scale-95',
                'min-h-9 px-2.5 text-[10px]',
                fx === option.id
                  ? 'text-black border-transparent'
                  : 'text-white/50 border-white/10 bg-white/5 hover:text-white/85',
              )}
              style={fx === option.id ? { background: option.color, boxShadow: `0 0 12px ${option.color}88` } : undefined}
              aria-pressed={fx === option.id}
            >
              {option.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setHold((current) => !current)}
            className={cn(
              'shrink-0 inline-flex items-center gap-1 rounded-md border font-black uppercase tracking-wide transition-all active:scale-95 min-h-9 px-2.5 text-[10px]',
              hold
                ? 'bg-amber-400/20 text-amber-200 border-amber-400/55 shadow-[0_0_12px_rgba(245,158,11,0.35)] active-hardware-blink'
                : 'text-white/50 border-white/10 bg-white/5',
            )}
            style={hold ? ({ ['--blink-color' as string]: 'rgba(245,158,11,0.95)' } as React.CSSProperties) : undefined}
            aria-pressed={hold}
            aria-label="Hold effetto"
          >
            {hold ? <Lock size={12} /> : <Unlock size={12} />}
            HOLD
          </button>
        </div>
      </div>

      <div
        ref={padRef}
        className="relative flex-1 min-h-[clamp(150px,26vh,360px)] rounded-2xl border border-white/15 overflow-hidden touch-none select-none"
        style={{
          background: `
            radial-gradient(circle at ${point.x * 100}% ${point.y * 100}%, ${activeFx.color}55, transparent 42%),
            linear-gradient(145deg, rgba(255,255,255,0.04), rgba(0,0,0,0.65))
          `,
          touchAction: 'none',
          boxShadow: `inset 0 0 40px ${activeFx.color}18`,
        }}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        onLostPointerCapture={handleUp}
        aria-label="FX XY pad"
      >
        <div className="absolute inset-0 opacity-30" style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.15) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.15) 1px, transparent 1px)',
          backgroundSize: '12.5% 12.5%',
        }} />
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/15" />
        <div className="absolute top-1/2 left-0 right-0 h-px bg-white/15" />
        {trail.map((item, index) => (
          <span
            key={index}
            className="absolute w-2.5 h-2.5 rounded-full pointer-events-none"
            style={{
              left: `calc(${item.x * 100}% - 5px)`,
              top: `calc(${item.y * 100}% - 5px)`,
              background: activeFx.color,
              opacity: (index + 1) / trail.length * 0.5,
              filter: 'blur(1px)',
            }}
          />
        ))}
        <span
          className="absolute w-12 h-12 rounded-full pointer-events-none -translate-x-1/2 -translate-y-1/2 border-2"
          style={{
            left: `${point.x * 100}%`,
            top: `${point.y * 100}%`,
            borderColor: activeFx.color,
            background: `${activeFx.color}22`,
            boxShadow: `0 0 26px ${activeFx.color}aa`,
          }}
        />
        <div className="absolute bottom-2 left-2 text-[9px] font-mono text-white/45">
          X {Math.round(point.x * 100)} · Y {Math.round(point.y * 100)}
        </div>
        <div className="absolute top-2 left-2 flex items-center gap-1.5">
          <span
            className={cn('w-2 h-2 rounded-full', hold ? 'bg-amber-300' : 'bg-white/30')}
            style={hold ? { boxShadow: '0 0 8px #fbbf24' } : undefined}
          />
          <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: activeFx.color }}>
            {activeFx.label}
          </span>
        </div>
        <div className="absolute top-2 right-2 text-[9px] font-mono text-white/40">
          {hold ? 'HOLD 🔒' : 'TOUCH'}
        </div>
      </div>
      <p className="hidden [@media(min-height:900px)]:block text-[9px] text-white/35 leading-snug">
        Muovi un dito sul pad: X = intensità, Y = carattere dell'effetto. Con HOLD 🔒 il valore resta fissato al rilascio.
      </p>
    </div>
  );
}
