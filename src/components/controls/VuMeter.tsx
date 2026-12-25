/**
 * VU meter a LED su canvas: campiona il livello dal motore a ogni frame e
 * accende i segmenti (verde -> ambra -> rosso) con peak-hold.
 */
import { useEffect, useRef } from 'react';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';

export interface VuMeterProps {
  /** Restituisce il livello corrente 0..1. */
  getLevel: () => number;
  /** Numero di segmenti LED. */
  segments?: number;
  /** Etichetta opzionale. */
  label?: string;
  className?: string;
}

// Soglie (fraz 0..1) a cui cambiano colore i segmenti, dal basso.
const GREEN_TOP = 0.62;
const AMBER_TOP = 0.85;

export function VuMeter({ getLevel, segments = 24, label, className }: VuMeterProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const levelRef = useRef(0);
  const peakRef = useRef(0);
  const peakHoldUntilRef = useRef(0);

  useAnimationFrame((delta, elapsed) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const target = Math.max(0, Math.min(1, getLevel()));
    // Attack rapido, release morbido.
    levelRef.current = target > levelRef.current ? target : levelRef.current + (target - levelRef.current) * Math.min(1, delta / 160);

    // Peak hold ~700ms.
    if (levelRef.current >= peakRef.current) {
      peakRef.current = levelRef.current;
      peakHoldUntilRef.current = elapsed + 700;
    } else if (elapsed > peakHoldUntilRef.current) {
      peakRef.current = Math.max(levelRef.current, peakRef.current - delta / 900);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width < 2 || height < 2) return;
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const gap = height > segments * 4 ? 2 : height > segments * 2.5 ? 1 : 0.5;
    const segHeight = Math.max(0.5, (height - gap * (segments - 1)) / segments);
    const litCount = Math.round(levelRef.current * segments);
    const peakSeg = Math.round(peakRef.current * segments);

    for (let i = 0; i < segments; i += 1) {
      // Il segmento 0 e in basso, segments-1 in alto.
      const fromTop = segments - 1 - i;
      const y = fromTop * (segHeight + gap);
      const frac = i / (segments - 1);
      let color: string;
      if (frac >= AMBER_TOP) color = '#f87171';
      else if (frac >= GREEN_TOP) color = '#fbbf24';
      else color = '#34d399';

      const isLit = i < litCount;
      const isPeak = i === peakSeg - 1 && peakRef.current > 0.02;

      ctx.beginPath();
      const radius = Math.max(0, Math.min(2, segHeight / 2, width / 2));
      roundRect(ctx, 0, y, width, segHeight, radius);
      if (isLit || isPeak) {
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = isPeak ? 6 : 3;
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.shadowBlur = 0;
      }
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  });

  return (
    <div className={`flex flex-col items-center gap-1 ${className ?? ''}`}>
      <canvas ref={canvasRef} className="h-full w-2.5" />
      {label && <span className="label-micro">{label}</span>}
    </div>
  );
}

/** Rounded rectangle helper (fallback per ctx.roundRect). */
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
