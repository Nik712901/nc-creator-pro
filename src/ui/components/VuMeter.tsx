import { useEffect, useRef } from 'react';
import type { DJEngine } from '@/engine/DJEngine';

interface VuMeterProps {
  engine: DJEngine;
  className?: string;
  label?: boolean;
}

function levelToNorm(level: number): number {
  if (level <= 0.0002) return 0;
  const db = 20 * Math.log10(level);
  return Math.max(0, Math.min(1, (db + 46) / 46));
}

/** VU meter stereo verticale con picco e decadimento morbido. */
export default function VuMeter({ engine, className = '', label = true }: VuMeterProps) {
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const peakLRef = useRef<HTMLDivElement>(null);
  const peakRRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    let smoothL = 0;
    let smoothR = 0;
    let peakL = 0;
    let peakR = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      const running = engine.isContextRunning();
      const stereo = running ? engine.getMasterStereoLevel() : { left: 0, right: 0 };
      const targetL = levelToNorm(stereo.left);
      const targetR = levelToNorm(stereo.right);

      smoothL = targetL > smoothL ? targetL : Math.max(targetL, smoothL - dt * 1.5);
      smoothR = targetR > smoothR ? targetR : Math.max(targetR, smoothR - dt * 1.5);

      if (smoothL >= peakL) peakL = smoothL;
      else peakL = Math.max(smoothL, peakL - dt * 0.55);
      if (smoothR >= peakR) peakR = smoothR;
      else peakR = Math.max(smoothR, peakR - dt * 0.55);

      if (leftRef.current) {
        leftRef.current.style.clipPath = `inset(${(100 - smoothL * 100).toFixed(1)}% 0 0 0)`;
      }
      if (rightRef.current) {
        rightRef.current.style.clipPath = `inset(${(100 - smoothR * 100).toFixed(1)}% 0 0 0)`;
      }
      if (peakLRef.current) peakLRef.current.style.bottom = `${(peakL * 100).toFixed(1)}%`;
      if (peakRRef.current) peakRRef.current.style.bottom = `${(peakR * 100).toFixed(1)}%`;
      if (rootRef.current) {
        rootRef.current.style.setProperty('--vu-level', Math.max(smoothL, smoothR).toFixed(3));
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  return (
    <div ref={rootRef} className={`vu ${className}`.trim()} role="meter" aria-label="VU meter master stereo">
      <div className="vu-channel">
        <div className="vu-bar">
          <div className="vu-fill" ref={leftRef} />
          <div className="vu-peak" ref={peakLRef} />
          <div className="vu-segments" />
        </div>
        {label && <span className="vu-tag">L</span>}
      </div>
      <div className="vu-channel">
        <div className="vu-bar">
          <div className="vu-fill" ref={rightRef} />
          <div className="vu-peak" ref={peakRRef} />
          <div className="vu-segments" />
        </div>
        {label && <span className="vu-tag">R</span>}
      </div>
    </div>
  );
}
