import { useEffect, useRef, useState } from 'react';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';

interface VuMeterProps {
  /** Restituisce livello 0..1 (già modulato dal fader se necessario). */
  getLevel: () => number;
  segments?: number;
  stereo?: boolean;
  getLevelRight?: () => number;
  height?: number | string;
  className?: string;
  showDb?: boolean;
  /** Se false il meter resta a zero: nessun re-render con dati vuoti. */
  active?: boolean;
  /** Motore audio: blocca gli aggiornamenti quando il contesto è sospeso. */
  engine?: DJEngine;
}

function levelToDb(level: number): number {
  if (level <= 0.0001) return -60;
  return Math.max(-60, 20 * Math.log10(level));
}

function SegmentBar({
  level,
  peak,
  segments,
  thin,
}: {
  level: number;
  peak: number;
  segments: number;
  thin?: boolean;
}) {
  const lit = Math.round(level * segments);
  const peakIdx = Math.min(segments - 1, Math.round(peak * segments) - 1);
  return (
    <div className={cn('flex flex-col-reverse gap-[2px] h-full', thin ? 'w-[5px]' : 'w-[7px]')}>
      {Array.from({ length: segments }, (_, i) => {
        const ratio = (i + 1) / segments;
        const on = i < lit;
        const isPeak = i === peakIdx && peak > 0.02;
        const color =
          ratio > 0.9 ? '#ef4444' : ratio > 0.7 ? '#f59e0b' : '#22c55e';
        const bg = on || isPeak ? color : 'rgba(255,255,255,0.08)';
        return (
          <span
            key={i}
            className="flex-1 rounded-[1px]"
            style={{
              background: bg,
              boxShadow: on || isPeak ? `0 0 6px ${color}, 0 0 10px ${color}66` : 'none',
              opacity: on || isPeak ? 1 : 0.55,
            }}
          />
        );
      })}
    </div>
  );
}

export default function VuMeter({
  getLevel,
  segments = 14,
  stereo = false,
  getLevelRight,
  height,
  className,
  showDb = false,
  active = true,
  engine,
}: VuMeterProps) {
  const [levels, setLevels] = useState({ l: 0, r: 0, peakL: 0, peakR: 0 });
  const peakHoldRef = useRef({ l: 0, r: 0, tL: 0, tR: 0 });

  // Callback e stato sempre aggiornati senza riavviare il loop a ogni render.
  const getLevelRef = useRef(getLevel);
  const getLevelRightRef = useRef(getLevelRight);
  const engineRef = useRef(engine);
  getLevelRef.current = getLevel;
  getLevelRightRef.current = getLevelRight;
  engineRef.current = engine;

  useEffect(() => {
    if (!active) {
      // Nessun loop e nessun re-render quando il deck non sta suonando.
      peakHoldRef.current = { l: 0, r: 0, tL: 0, tR: 0 };
      setLevels((prev) =>
        prev.l === 0 && prev.r === 0 && prev.peakL === 0 && prev.peakR === 0
          ? prev
          : { l: 0, r: 0, peakL: 0, peakR: 0 },
      );
      return;
    }

    let raf = 0;
    const tick = () => {
      const running = !engineRef.current || engineRef.current.isContextRunning();
      if (running) {
        const now = performance.now();
        const rawL = Math.max(0, Math.min(1, getLevelRef.current()));
        const rawR = Math.max(0, Math.min(1, (getLevelRightRef.current ?? getLevelRef.current)()));
        const ph = peakHoldRef.current;
        if (rawL >= ph.l) { ph.l = rawL; ph.tL = now; }
        else if (now - ph.tL > 900) ph.l = Math.max(0, ph.l - 0.015);
        if (rawR >= ph.r) { ph.r = rawR; ph.tR = now; }
        else if (now - ph.tR > 900) ph.r = Math.max(0, ph.r - 0.015);
        setLevels({ l: rawL, r: rawR, peakL: ph.l, peakR: ph.r });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  const db = levelToDb(Math.max(levels.l, levels.r));

  return (
    <div className={cn('flex flex-col items-center gap-0.5 min-h-0', className)} style={height ? { height } : undefined}>
      <div className={cn('flex-1 min-h-0 flex items-end gap-[2px]', stereo ? '' : '')}>
        <SegmentBar level={levels.l} peak={levels.peakL} segments={segments} thin={stereo} />
        {stereo && <SegmentBar level={levels.r} peak={levels.peakR} segments={segments} thin />}
      </div>
      {stereo && (
        <div className="flex gap-1 text-[6px] font-black text-white/40 leading-none">
          <span>L</span><span>R</span>
        </div>
      )}
      {showDb && (
        <span className="text-[7px] font-mono text-white/55 leading-none tabular-nums">
          {db <= -60 ? '-∞' : db.toFixed(1)}dB
        </span>
      )}
    </div>
  );
}
