/**
 * Visualizzatori hardware per la workstation SHRUB / BENON / ARPLAB / ACE:
 *  - OscWaveDisplay: doppio display wavetable 3D luminoso (OSC A / OSC B)
 *  - CurveDisplay: griglia neon ENV 1–3 + LFO 1–4
 *  - AnalogVuMeter: VU meter analogico a lancetta (L / R)
 *  - LedStrip: colonna LED verde/rossa per i canali mixer
 *  - TorxScrews: 4 viti torx agli angoli di ogni modulo incassato
 */
import { useEffect, useRef } from 'react';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import type { DJEngine } from '@/engine/DJEngine';

function useCanvasDims(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  const dims = useRef({ w: 0, h: 0, dpr: 1 });
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      dims.current = { w, h, dpr };
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    resize();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resize);
      ro.observe(canvas);
    }
    window.addEventListener('resize', resize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [canvasRef]);
  return dims;
}

export function TorxScrews() {
  return (
    <>
      <span className="hw-torx tl" aria-hidden="true" />
      <span className="hw-torx tr" aria-hidden="true" />
      <span className="hw-torx bl" aria-hidden="true" />
      <span className="hw-torx br" aria-hidden="true" />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* OSC A / B: wavetable 3D luminosa                                    */
/* ------------------------------------------------------------------ */

export interface OscWaveParams {
  wave: number;
  unison: number;
  detune: number;
  sub: number;
  noise: number;
}

export function OscWaveDisplay({
  engine,
  label,
  accent,
  params,
  channel,
}: {
  engine: DJEngine;
  label: string;
  accent: string;
  params: OscWaveParams;
  channel: 'A' | 'B';
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dims = useCanvasDims(canvasRef);
  const bufRef = useRef(new Float32Array(160));
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const smoothRef = useRef(0);

  useAnimationFrame((delta, elapsed) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h, dpr } = dims.current;
    if (w <= 1 || h <= 1) return;

    const buf = bufRef.current;
    const peak = engine.getMasterWaveform(buf);
    smoothRef.current += (peak - smoothRef.current) * Math.min(1, Math.max(0.04, delta) / 90);
    const signal = smoothRef.current;
    const p = paramsRef.current;
    const t = elapsed / 1000;
    const phaseShift = channel === 'A' ? 0 : 1.7;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#04080c');
    bg.addColorStop(0.55, '#070d14');
    bg.addColorStop(1, '#020408');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Griglia prospettica 3D.
    const horizon = h * 0.18;
    ctx.strokeStyle = 'rgba(0,245,255,0.10)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 7; i += 1) {
      const y = horizon + Math.pow(i / 7, 1.7) * (h - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let i = -6; i <= 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + i * (w * 0.025), horizon);
      ctx.lineTo(w * 0.5 + i * (w * 0.13), h);
      ctx.stroke();
    }
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.6, 0, w * 0.5, h * 0.6, w * 0.6);
    glow.addColorStop(0, `rgba(0,245,255,${0.05 + signal * 0.22})`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Onde wavetable: principale + voci unison/detune + sub + noise.
    const baseFreq = 1.4 + (p.wave / 100) * 4.2;
    const amp = (h * 0.16) * (0.42 + signal * 1.25);
    const mid = h * 0.58;
    const layers = Math.min(5, 1 + Math.round((p.unison / 100) * 4));

    const drawWave = (
      stroke: string,
      width: number,
      blur: number,
      fn: (nx: number) => number,
    ) => {
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.shadowColor = stroke;
      ctx.shadowBlur = blur;
      for (let i = 0; i <= 100; i += 1) {
        const nx = i / 100;
        const x = nx * w;
        const y = mid + fn(nx);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    // Voci detune/unison in profondità.
    for (let v = layers - 1; v >= 1; v -= 1) {
      const spread = (v / layers) * (p.detune / 100) * 2.4;
      const alpha = 0.13 + (1 - v / layers) * 0.22;
      drawWave(`rgba(0,245,255,${alpha.toFixed(2)})`, 1, 4, (nx) => {
        const synth = Math.sin((nx * baseFreq + t * (0.55 + v * 0.09) + phaseShift) * Math.PI * 2 + spread);
        const live = buf[Math.min(buf.length - 1, Math.floor(nx * buf.length))] || 0;
        return synth * amp * (0.55 + (1 - v / layers) * 0.45) - live * amp * 0.55;
      });
    }

    // Onda principale (live waveform + wavetable).
    drawWave(accent, 2.1, 10, (nx) => {
      const live = buf[Math.min(buf.length - 1, Math.floor(nx * buf.length))] || 0;
      const synth = Math.sin((nx * baseFreq + t * 0.62 + phaseShift) * Math.PI * 2);
      const shape = Math.tanh((synth + live * 1.4) * (1 + p.wave / 80));
      return shape * amp;
    });

    // Sub oscillator.
    if (p.sub > 0.01) {
      drawWave(`rgba(180,120,255,${(0.2 + (p.sub / 100) * 0.45).toFixed(2)})`, 1.2, 5, (nx) =>
        Math.sin((nx * 0.9 + t * 0.25) * Math.PI * 2) * amp * (p.sub / 100),
      );
    }
    // Noise shimmer.
    if (p.noise > 0.01) {
      drawWave(`rgba(255,255,255,${(0.06 + (p.noise / 100) * 0.22).toFixed(2)})`, 0.8, 2, (nx) =>
        (Math.sin(nx * 437 + t * 29) * Math.cos(nx * 191 - t * 17)) * amp * (p.noise / 100),
      );
    }

    // Etichetta OLED.
    ctx.font = "bold 8px 'JetBrains Mono', monospace";
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.textAlign = 'left';
    ctx.fillText(`OSC ${label} · WAVE ${Math.round(p.wave)}%`, 6, 12);
    ctx.textAlign = 'right';
    ctx.fillStyle = accent;
    ctx.fillText(`U${Math.round(p.unison)} D${Math.round(p.detune)} S${Math.round(p.sub)} N${Math.round(p.noise)}`, w - 6, 12);
  });

  return <canvas ref={canvasRef} className="hw-oled-screen block h-full w-full" aria-label={`Display OSC ${label}`} />;
}

/* ------------------------------------------------------------------ */
/* ENV 1–3 + LFO 1–4 su griglia neon                                   */
/* ------------------------------------------------------------------ */

export function CurveDisplay({
  accent,
  cutoff,
  resonance,
  drive,
  envAmt = 100,
}: {
  accent: string;
  cutoff: number;
  resonance: number;
  drive: number;
  envAmt?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dims = useCanvasDims(canvasRef);
  const stateRef = useRef({ cutoff, resonance, drive, envAmt });
  stateRef.current = { cutoff, resonance, drive, envAmt };

  useAnimationFrame((_delta, elapsed) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h, dpr } = dims.current;
    if (w <= 1 || h <= 1) return;
    const t = elapsed / 1000;
    const s = stateRef.current;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#04080b';
    ctx.fillRect(0, 0, w, h);

    // Griglia neon.
    ctx.strokeStyle = 'rgba(0,245,255,0.12)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 12; i += 1) {
      const x = (w * i) / 12;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let i = 1; i < 6; i += 1) {
      const y = (h * i) / 6;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,245,255,0.25)';
    ctx.beginPath(); ctx.moveTo(0, h * 0.5); ctx.lineTo(w, h * 0.5); ctx.stroke();

    const half = h * 0.5;
    const padX = 8;
    const usable = w - padX * 2;
    const cutNorm = (Math.log(Math.max(300, s.cutoff)) - Math.log(300)) / (Math.log(14000) - Math.log(300));

    // ENV 1–3: ADSR con attacco/decay/sustain/release differenti.
    const envs = [
      { a: 0.10, d: 0.18, s: 0.62, r: 0.26, color: '#ccff00', label: 'ENV1' },
      { a: 0.22 + (1 - cutNorm) * 0.08, d: 0.24, s: 0.42 + s.drive * 0.2, r: 0.32, color: '#00f5ff', label: 'ENV2' },
      { a: 0.05, d: 0.12 + s.resonance / 200, s: 0.78, r: 0.16, color: '#ff4fa3', label: 'ENV3' },
    ];
    envs.forEach((env, idx) => {
      const amt = Math.max(0.05, s.envAmt / 100);
      const top = (half - 6) - (half - 14 - idx * 4) * amt;
      const bottom = half - 6;
      const yA = top + (bottom - top) * env.a;
      const yD = top + (bottom - top) * (env.a + env.d);
      const yS = top + (bottom - top) * (1 - env.s);
      const xHold = padX + usable * 0.62;
      const xEnd = padX + usable * (0.62 + env.r);
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = env.color;
      ctx.lineWidth = 1.6;
      ctx.shadowColor = env.color;
      ctx.shadowBlur = 7;
      ctx.moveTo(padX, bottom);
      ctx.lineTo(padX + usable * env.a, top);
      ctx.lineTo(padX + usable * (env.a + env.d), yD);
      ctx.lineTo(xHold, yS);
      ctx.lineTo(xEnd, bottom);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = env.color;
      ctx.font = "bold 6.5px 'JetBrains Mono', monospace";
      ctx.textAlign = 'left';
      ctx.fillText(env.label, padX + 2 + idx * 34, 9);
    });

    // LFO 1–4: sine / triangle / saw / square, fase animata.
    const lfos = [
      { color: '#00f5ff', label: 'LFO1', fn: (x: number) => Math.sin(x * Math.PI * 2 + t * 2.2) },
      { color: '#ccff00', label: 'LFO2', fn: (x: number) => (2 / Math.PI) * Math.asin(Math.sin(x * Math.PI * 2 + t * 1.4)) },
      { color: '#ffb300', label: 'LFO3', fn: (x: number) => 2 * ((x + t * 0.22) % 1) - 1 },
      { color: '#ff4fa3', label: 'LFO4', fn: (x: number) => (Math.sin(x * Math.PI * 2 + t * 3.1) >= 0 ? 1 : -1) },
    ];
    const bandH = half * 0.36;
    lfos.forEach((lfo, idx) => {
      const center = half + bandH * (idx + 0.5);
      const amp = bandH * 0.36;
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = lfo.color;
      ctx.lineWidth = 1.3;
      ctx.shadowColor = lfo.color;
      ctx.shadowBlur = 5;
      for (let i = 0; i <= 90; i += 1) {
        const nx = i / 90;
        const x = padX + nx * usable;
        const y = center - lfo.fn(nx * (1 + cutNorm * 2)) * amp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = lfo.color;
      ctx.font = "bold 6px 'JetBrains Mono', monospace";
      ctx.textAlign = 'left';
      ctx.fillText(lfo.label, padX + 2 + idx * 34, half + 8);
    });

    // Testina verticale animata.
    const headX = padX + ((t * 0.32) % 1) * usable;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(headX, 0); ctx.lineTo(headX, h); ctx.stroke();
    ctx.setLineDash([]);
  });

  return <canvas ref={canvasRef} className="block h-full w-full" aria-label="Curve ENV 1-3 e LFO 1-4" />;
}

/* ------------------------------------------------------------------ */
/* VU meter analogico a lancetta                                       */
/* ------------------------------------------------------------------ */

export function AnalogVuMeter({
  engine,
  channel,
  accent,
}: {
  engine: DJEngine;
  channel: 'left' | 'right';
  accent: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dims = useCanvasDims(canvasRef);
  const smoothRef = useRef(0);
  const peakRef = useRef(0);

  useAnimationFrame((delta, elapsed) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h, dpr } = dims.current;
    if (w <= 1 || h <= 1) return;
    const level = engine.getMasterStereoLevel()[channel];
    const k = Math.min(1, Math.max(0.05, delta) / 55);
    smoothRef.current += (level - smoothRef.current) * k;
    peakRef.current = Math.max(peakRef.current * 0.988, level);
    const val = smoothRef.current;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#e8d8b0');
    bg.addColorStop(0.55, '#f5e9c8');
    bg.addColorStop(1, '#cbb98e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Incasso vetro e cornice.
    ctx.strokeStyle = 'rgba(40,30,15,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);

    const cx = w * 0.5;
    const cy = h * 1.12;
    const r = Math.min(w * 0.49, h * 0.96);
    const start = -Math.PI * 0.78;
    const end = -Math.PI * 0.22;

    // Scala VU (-20 .. +3 dB).
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#252015';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.86, start, end);
    ctx.stroke();
    ctx.strokeStyle = '#d41c2c';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.86, start + (end - start) * 0.72, end);
    ctx.stroke();

    for (let i = 0; i <= 10; i += 1) {
      const a = start + ((end - start) * i) / 10;
      const major = i % 2 === 0;
      const r1 = r * (major ? 0.72 : 0.78);
      const r2 = r * 0.88;
      ctx.strokeStyle = i >= 8 ? '#d41c2c' : '#252015';
      ctx.lineWidth = major ? 1.3 : 0.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
      if (major) {
        const labels = ['-20', '-10', '-7', '-5', '-3', '0', '+3'];
        const li = i / 2;
        if (labels[li]) {
          ctx.fillStyle = i >= 8 ? '#d41c2c' : '#252015';
          ctx.font = `bold ${Math.max(5, Math.round(h * 0.09))}px 'JetBrains Mono', monospace`;
          ctx.textAlign = 'center';
          ctx.fillText(labels[li], cx + Math.cos(a) * r * 0.60, cy + Math.sin(a) * r * 0.60);
        }
      }
    }

    // Etichetta VU.
    ctx.fillStyle = '#241d12';
    ctx.font = `900 ${Math.max(7, Math.round(h * 0.16))}px 'JetBrains Mono', monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('VU', cx, cy - r * 0.30);
    ctx.font = `bold ${Math.max(5, Math.round(h * 0.08))}px 'JetBrains Mono', monospace`;
    ctx.fillText(channel === 'left' ? 'L' : 'R', cx, h - 4);

    // Lancetta con inerzia + LED di picco.
    const needleAngle = start + (end - start) * Math.min(1, Math.pow(val, 0.62));
    ctx.save();
    ctx.strokeStyle = '#1a1410';
    ctx.lineWidth = 1.8;
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needleAngle) * r * 0.88, cy + Math.sin(needleAngle) * r * 0.88);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#2a2218';
    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();

    if (peakRef.current > 0.82) {
      ctx.fillStyle = `rgba(255,40,60,${0.5 + 0.5 * Math.sin(elapsed / 60)})`;
      ctx.beginPath();
      ctx.arc(w - 7, 7, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.25;
      ctx.beginPath(); ctx.arc(w - 7, 7, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  });

  return <canvas ref={canvasRef} className="hw-vu-canvas block h-full w-full" aria-label={`VU meter ${channel}`} />;
}

/* ------------------------------------------------------------------ */
/* Colonna LED mixer (verde → giallo → rosso)                          */
/* ------------------------------------------------------------------ */

export function LedStrip({
  getLevel,
  accent,
}: {
  getLevel: () => number;
  accent?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dims = useCanvasDims(canvasRef);
  const levelRef = useRef(getLevel);
  levelRef.current = getLevel;
  const smoothRef = useRef(0);
  const holdRef = useRef(0);

  useAnimationFrame((delta, elapsed) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h, dpr } = dims.current;
    if (w <= 1 || h <= 1) return;
    const target = Math.max(0, Math.min(1, levelRef.current()));
    smoothRef.current += (target - smoothRef.current) * Math.min(1, Math.max(0.05, delta) / 45);
    holdRef.current = Math.max(smoothRef.current, holdRef.current - delta / 700);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#050708';
    ctx.fillRect(0, 0, w, h);

    const count = 16;
    const gap = 1.5;
    const segH = (h - gap * (count - 1)) / count;
    const lit = Math.round(smoothRef.current * count);
    const peak = Math.round(holdRef.current * count);
    for (let i = 0; i < count; i += 1) {
      const y = h - (i + 1) * segH - i * gap;
      const on = i < lit;
      const isPeak = i === peak - 1 && !on;
      const onColor = i >= 14 ? '#ff2d4a' : i >= 11 ? '#ffb300' : i >= 3 ? '#39ff14' : accent || '#39ff14';
      ctx.fillStyle = on || isPeak ? onColor : 'rgba(255,255,255,0.06)';
      ctx.globalAlpha = on ? 0.95 : isPeak ? 0.6 + 0.4 * Math.sin(elapsed / 40) : 1;
      ctx.fillRect(0, y, w, Math.max(1, segH));
    }
    ctx.globalAlpha = 1;
  });

  return <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />;
}
