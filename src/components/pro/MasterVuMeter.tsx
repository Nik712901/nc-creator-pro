import { useEffect, useState } from 'react';
import { useDJEngine } from '@/context/DJEngineContext';

const SEGMENTS = 14;

function meterColor(index: number): string {
  if (index >= 12) return '#ff3b30';
  if (index >= 9) return '#ffb000';
  return '#22c55e';
}

export default function MasterVuMeter() {
  const engine = useDJEngine();
  const [level, setLevel] = useState(0);

  useEffect(() => {
    let rafId = 0;
    let last = 0;
    let wasActive = false;
    const tick = (time: number) => {
      const active = engine.isAnyPlaying();
      if (time - last > 50) {
        last = time;
        if (active) {
          wasActive = true;
          setLevel(engine.getMasterLevel());
        } else if (wasActive) {
          // Un solo reset quando l'audio passa da attivo a fermo.
          wasActive = false;
          setLevel(0);
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [engine]);

  return (
    <div className="flex flex-col gap-[3px]" aria-label="Master VU meter">
      <span className="text-xs font-extrabold uppercase tracking-wider text-white/40 leading-none">Master</span>
      {[0, 1].map((channel) => (
        <div key={channel} className="flex items-center gap-[3px]">
          <span className="text-xs font-extrabold font-mono text-white/30 w-2">{channel === 0 ? 'L' : 'R'}</span>
          {Array.from({ length: SEGMENTS }, (_, index) => {
            const threshold = (index + 1) / SEGMENTS;
            const channelLevel = channel === 0 ? level : level * 0.92;
            const lit = channelLevel >= threshold * 0.9;
            return (
              <span
                key={index}
                className="w-[3px] h-[5px] rounded-[1px] transition-opacity duration-75"
                style={{
                  background: meterColor(index),
                  opacity: lit ? 1 : 0.15,
                  boxShadow: lit ? `0 0 4px ${meterColor(index)}` : 'none',
                }}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
