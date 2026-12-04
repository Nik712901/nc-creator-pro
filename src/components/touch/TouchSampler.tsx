import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useDJEngine } from '@/context/DJEngineContext';
import { SamplerEngine, type SamplerId } from '@/engine/Sampler';
import { cn } from '@/utils/cn';

const PADS: { id: SamplerId; label: string; color: string }[] = [
  { id: 'kick', label: 'KICK', color: '#ef4444' },
  { id: 'kickHard', label: 'KICK HARD', color: '#f97316' },
  { id: 'kickSnare', label: 'SNARE', color: '#f59e0b' },
  { id: 'kickClap', label: 'CLAP', color: '#eab308' },
  { id: 'hihat1', label: 'HI-HAT', color: '#22d3ee' },
  { id: 'hihat3', label: 'OPEN HAT', color: '#38bdf8' },
  { id: 'synth1', label: 'SYNTH 1', color: '#a78bfa' },
  { id: 'synthMelo', label: 'MELODY', color: '#e879f9' },
  { id: 'riser', label: 'RISER', color: '#34d399' },
];

export default function TouchSampler({ className }: { className?: string }) {
  const engine = useDJEngine();
  const samplerRef = useRef<SamplerEngine | null>(null);
  if (!samplerRef.current) samplerRef.current = new SamplerEngine(engine);
  const sampler = samplerRef.current;

  const [active, setActive] = useState<number | null>(null);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const trigger = (index: number) => {
    sampler.play(PADS[index].id);
    setActive(index);
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => setActive(null), 160);
  };

  return (
    <div className={cn('flex flex-col gap-2 min-h-0', className)}>
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="text-xs font-black uppercase tracking-widest text-white/65 truncate">🎹 SAMPLER 3×3</span>
        <span className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap text-[10px] font-mono text-emerald-300/80">
          <Sparkles size={11} />
          9 PAD
        </span>
      </div>
      <div className="grid grid-cols-3 grid-rows-3 gap-2 flex-1 min-h-[clamp(320px,56vh,620px)]">
        {PADS.map((pad, index) => {
          const isActive = active === index;
          return (
            <button
              key={pad.id}
              type="button"
              onPointerDown={() => trigger(index)}
              className={cn(
                'relative rounded-2xl border-2 flex flex-col items-center justify-center gap-2 font-black uppercase tracking-wider select-none touch-manipulation transition-all duration-75 overflow-hidden',
                isActive ? 'text-black scale-[0.98]' : 'text-white/80',
              )}
              style={{
                borderColor: isActive ? pad.color : `${pad.color}66`,
                background: isActive
                  ? `radial-gradient(circle at 50% 30%, ${pad.color}, ${pad.color}cc)`
                  : `radial-gradient(circle at 50% 20%, ${pad.color}2e, rgba(0,0,0,0.72))`,
                boxShadow: isActive
                  ? `0 0 34px ${pad.color}cc, inset 0 0 18px rgba(255,255,255,0.45)`
                  : `inset 0 2px 0 rgba(255,255,255,0.08), 0 8px 20px rgba(0,0,0,0.45)`,
              }}
              aria-label={`Pad ${pad.label}`}
            >
              <span
                className="w-3 h-3 rounded-full"
                style={{
                  background: isActive ? 'rgba(0,0,0,0.6)' : pad.color,
                  boxShadow: isActive ? 'none' : `0 0 12px ${pad.color}`,
                }}
              />
              <span className="text-[clamp(11px,2.4vw,18px)] leading-none text-center px-1">{pad.label}</span>
              <span className="text-[9px] font-mono opacity-55">{String(index + 1).padStart(2, '0')}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
