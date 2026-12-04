import { useEffect, useRef, useState } from 'react';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';

const SEGMENTS = 16;

function levelToDb(level: number): number {
  if (level <= 0.0001) return -60;
  return Math.max(-60, 20 * Math.log10(level));
}

function levelToSegments(level: number): number {
  if (level <= 0.0001) return 0;
  const db = levelToDb(level);
  return Math.round(((db + 60) / 60) * SEGMENTS);
}

function segmentColor(index: number): string {
  if (index >= 14) return '#ef4444';
  if (index >= 11) return '#f59e0b';
  return '#22c55e';
}

function MeterColumn({ label, level, peak }: { label: 'L' | 'R'; level: number; peak: number }) {
  const lit = levelToSegments(level);
  const peakIndex = Math.max(0, Math.min(SEGMENTS - 1, levelToSegments(peak) - 1));
  const db = levelToDb(level);
  return (
    <div className="flex flex-col items-center gap-0.5 min-w-0 flex-1 min-h-0">
      <div className="flex-1 min-h-0 w-full flex flex-col-reverse gap-[1px]">
        {Array.from({ length: SEGMENTS }, (_, index) => {
          const on = index < lit;
          const isPeak = index === peakIndex && peak > 0.02;
          const color = segmentColor(index);
          return (
            <span
              key={index}
              className="w-full flex-1 rounded-[1px]"
              style={{
                background: on || isPeak ? color : 'rgba(255,255,255,0.07)',
                boxShadow: on || isPeak ? `0 0 5px ${color}, 0 0 9px ${color}88` : 'none',
                opacity: on || isPeak ? 1 : 0.6,
              }}
            />
          );
        })}
      </div>
      <span className="text-[6px] font-mono text-white/60 leading-none tabular-nums">
        {db <= -60 ? '-∞' : db.toFixed(1)}
      </span>
      <span className="text-[6px] font-black tracking-widest leading-none text-white/40">{label}</span>
    </div>
  );
}

interface MasterStereoMeterProps {
  engine: DJEngine;
  /** Volume master 0..100, applicato al livello letto. */
  volume?: number;
  className?: string;
}

/**
 * Doppio VU-Meter LED stereo L | R a 16 segmenti per il MASTER.
 * Verde / Giallo / Rosso picco, con lettura digitale dB per canale.
 * Si anima con qualsiasi suono del master (deck, SFX club, synth).
 */
export default function MasterStereoMeter({
  engine,
  volume = 100,
  className,
}: MasterStereoMeterProps) {
  const [levels, setLevels] = useState({ l: 0, r: 0, peakL: 0, peakR: 0 });
  const peakHoldRef = useRef({ l: 0, r: 0, tL: 0, tR: 0 });
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const tick = (time: number) => {
      // Prima del primo gesto l'AudioContext è sospeso: nessuna lettura,
      // nessun setState e nessun frame vuoto.
      if (engine.isContextRunning() && time - last > 50) {
        last = time;
        const gain = Math.max(0, Math.min(1, volumeRef.current / 100));
        const stereo = engine.getMasterStereoLevel();
        const rawL = Math.max(0, Math.min(1, stereo.left * gain));
        const rawR = Math.max(0, Math.min(1, stereo.right * gain));
        const now = performance.now();
        const ph = peakHoldRef.current;
        if (rawL >= ph.l) { ph.l = rawL; ph.tL = now; }
        else if (now - ph.tL > 800) ph.l = Math.max(0, ph.l - 0.02);
        if (rawR >= ph.r) { ph.r = rawR; ph.tR = now; }
        else if (now - ph.tR > 800) ph.r = Math.max(0, ph.r - 0.02);
        setLevels((prev) => {
          if (
            Math.abs(prev.l - rawL) < 0.004 &&
            Math.abs(prev.r - rawR) < 0.004 &&
            Math.abs(prev.peakL - ph.l) < 0.004 &&
            Math.abs(prev.peakR - ph.r) < 0.004
          ) {
            return prev;
          }
          return { l: rawL, r: rawR, peakL: ph.l, peakR: ph.r };
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  return (
    <div
      className={cn(
        'flex items-stretch justify-center gap-1.5 min-w-0 min-h-0 rounded border border-white/10 bg-black/50 p-1',
        className,
      )}
      aria-label="Master VU meter stereo L R a 16 segmenti"
    >
      <MeterColumn label="L" level={levels.l} peak={levels.peakL} />
      <MeterColumn label="R" level={levels.r} peak={levels.peakR} />
    </div>
  );
}
