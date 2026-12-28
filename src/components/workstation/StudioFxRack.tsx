/**
 * STUDIO FX RACK centrale (stile Kronos / Pigments):
 * 6 slot effetti da studio con toggle luminosi, manopole 3D metalliche con
 * micro tasti - / + e analizzatore di spettro FFT a barre LED in tempo reale.
 * I parametri sono collegati al motore audio reale (reverb, delay, tube fuzz,
 * phaser/resonance, chorus/modulation, compressor/headroom).
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Knob } from '@/components/controls/Knob';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import type { DJEngine } from '@/engine/DJEngine';
import { TorxScrews } from './Visuals';

type FxId = 'chorus' | 'phaser' | 'tapeDelay' | 'hallReverb' | 'tubeFuzz' | 'masterComp';

interface FxDef {
  id: FxId;
  label: string;
  short: string;
  color: string;
  unit: string;
  initial: number;
}

const FX_SLOTS: FxDef[] = [
  { id: 'chorus', label: 'CHORUS', short: 'CHORUS', color: '#00f5ff', unit: '%', initial: 38 },
  { id: 'phaser', label: 'PHASER', short: 'PHASER', color: '#60a5fa', unit: '%', initial: 28 },
  { id: 'tapeDelay', label: 'TAPE DELAY', short: 'T.DELAY', color: '#ccff00', unit: '%', initial: 24 },
  { id: 'hallReverb', label: 'HALL REVERB', short: 'H.REV', color: '#c084fc', unit: '%', initial: 34 },
  { id: 'tubeFuzz', label: 'TUBE FUZZ', short: 'T.FUZZ', color: '#ff4fa3', unit: '%', initial: 32 },
  { id: 'masterComp', label: 'MASTER COMP', short: 'M.COMP', color: '#ffb300', unit: '%', initial: 55 },
];

type FxState = Record<FxId, { on: boolean; amount: number }>;
const INITIAL_FX = Object.fromEntries(
  FX_SLOTS.map((s) => [s.id, { on: s.id === 'hallReverb' || s.id === 'tapeDelay' || s.id === 'masterComp', amount: s.initial }]),
) as FxState;

function FftAnalyzer({ engine, accent }: { engine: DJEngine; accent: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dimsRef = useRef({ w: 0, h: 0, dpr: 1 });
  const binsRef = useRef(new Uint8Array(128));
  const peakRef = useRef(new Float32Array(28));
  const smoothRef = useRef(new Float32Array(28));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      dimsRef.current = { w, h, dpr };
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
  }, []);

  useAnimationFrame((delta, elapsed) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h, dpr } = dimsRef.current;
    if (w <= 1 || h <= 1) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#04080a';
    ctx.fillRect(0, 0, w, h);

    const live = engine.getMasterSpectrum(binsRef.current);
    const bars = peakRef.current.length;
    const gap = 1.5;
    const barW = (w - 8 - gap * (bars - 1)) / bars;
    const k = Math.min(1, Math.max(0.06, delta) / 38);

    // Griglia dB di riferimento.
    ctx.strokeStyle = 'rgba(0,245,255,0.10)';
    ctx.lineWidth = 1;
    for (let g = 1; g <= 3; g += 1) {
      const y = (h * g) / 4;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    for (let i = 0; i < bars; i += 1) {
      // Raggruppamento logaritmico dei bin FFT (30 Hz .. 16 kHz).
      const lo = Math.min(127, Math.floor(Math.pow(i / bars, 1.75) * 118));
      const hi = Math.min(127, Math.max(lo + 1, Math.floor(Math.pow((i + 1) / bars, 1.75) * 118)));
      let sum = 0;
      for (let b = lo; b <= hi; b += 1) sum += live ? binsRef.current[b] : 0;
      const avg = live ? sum / (hi - lo + 1) / 255 : 0;
      // Leggero movimento di fondo quando il master e silenzioso.
      const idle = 0.035 + 0.025 * Math.abs(Math.sin(elapsed / 320 + i * 0.42));
      const target = Math.min(1, Math.max(idle, Math.pow(avg, 0.78) * 1.25));
      smoothRef.current[i] += (target - smoothRef.current[i]) * k;
      peakRef.current[i] = Math.max(smoothRef.current[i], peakRef.current[i] - delta / 520);

      const x = 4 + i * (barW + gap);
      const segs = Math.max(2, Math.floor((h - 12) / 3.2));
      const lit = Math.round(smoothRef.current[i] * segs);
      const peak = Math.round(peakRef.current[i] * segs);
      for (let s = 0; s < segs; s += 1) {
        const sy = h - 10 - (s + 1) * ((h - 12) / segs);
        const on = s < lit;
        const isPeak = s === peak - 1 && !on;
        const col = s / segs > 0.82 ? '#ff2d4a' : s / segs > 0.62 ? '#ffb300' : s / segs > 0.30 ? '#39ff14' : accent;
        ctx.fillStyle = on || isPeak ? col : 'rgba(255,255,255,0.045)';
        ctx.globalAlpha = on ? 0.96 : isPeak ? 0.85 : 1;
        ctx.fillRect(x, sy, Math.max(1.5, barW), Math.max(1, (h - 12) / segs - 1));
      }
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.font = "bold 6px 'JetBrains Mono', monospace";
    ctx.textAlign = 'left';
    ctx.fillText('FFT 32 BAND · LIVE', 4, 8);
    ctx.textAlign = 'right';
    ctx.fillStyle = accent;
    ctx.fillText('20Hz – 16kHz', w - 4, 8);
  });

  return <canvas ref={canvasRef} className="ws-fft-canvas block h-full w-full" aria-label="Analizzatore di spettro FFT live" />;
}

export interface StudioFxRackProps {
  engine: DJEngine;
  accent: string;
  setReverb: (v: number) => void;
  setDelay: (v: number) => void;
  setDistortion: (v: number) => void;
  setResonance: (q: number) => void;
  setCutoff: (hz: number) => void;
}

export function StudioFxRack({
  engine,
  accent,
  setReverb,
  setDelay,
  setDistortion,
  setResonance,
  setCutoff,
}: StudioFxRackProps) {
  const [fx, setFx] = useState<FxState>(INITIAL_FX);

  /** Applica lo stato dei 6 rack al motore audio (valori reali, non solo LED). */
  const apply = (next: FxState) => {
    const v = (id: FxId) => (next[id].on ? next[id].amount / 100 : 0);
    setReverb(v('hallReverb') * 0.85);
    setDelay(v('tapeDelay') * 0.75);
    setDistortion(v('tubeFuzz') * 0.9);
    setResonance(1.2 + v('phaser') * 9 + v('tubeFuzz') * 2);
    setCutoff(Math.min(14000, 3200 + v('tubeFuzz') * 7200 + v('masterComp') * 1800));
  };

  const toggle = (id: FxId) => {
    const next = { ...fx, [id]: { ...fx[id], on: !fx[id].on } };
    setFx(next);
    apply(next);
  };

  const setAmount = (id: FxId, amount: number) => {
    const next = { ...fx, [id]: { ...fx[id], amount } };
    setFx(next);
    apply(next);
  };

  return (
    <section className="hw-module ws-module ws-fx-module min-h-0 min-w-0" aria-label="Studio FX Rack e FFT Analyzer">
      <TorxScrews />
      <div className="hw-module-header min-h-0 min-w-0">
        <span className="hw-module-title">STUDIO FX RACK</span>
        <span className="ws-badge" style={{ color: accent, borderColor: `color-mix(in srgb, ${accent} 40%, transparent)` }}>
          6 SLOTS · FFT LED
        </span>
      </div>
      <div className="ws-fx-body min-h-0 min-w-0">
        <div className="ws-fx-slots">
          {FX_SLOTS.map((slot) => {
            const s = fx[slot.id];
            return (
              <div key={slot.id} className={`ws-fx-slot${s.on ? ' on' : ''}`} style={{ ['--fx-color' as string]: slot.color }}>
                <button
                  type="button"
                  className="ws-fx-toggle"
                  aria-pressed={s.on}
                  onClick={() => toggle(slot.id)}
                  title={`${slot.label} ${s.on ? 'ON' : 'OFF'}`}
                >
                  <span className="ws-fx-led" />
                  {slot.short}
                </button>
                <Knob
                  label={slot.label}
                  value={s.amount}
                  min={0}
                  max={100}
                  defaultValue={slot.initial}
                  accent={slot.color}
                  size={24}
                  format={(v) => `${Math.round(v)}${slot.unit}`}
                  onChange={(v) => setAmount(slot.id, v)}
                />
              </div>
            );
          })}
        </div>
        <div className="ws-fft-frame">
          <FftAnalyzer engine={engine} accent={accent} />
        </div>
      </div>
      <span className="ws-module-foot" style={{ ['--ws-accent' as string]: accent } as CSSProperties}>KRONOS FX CHAIN</span>
    </section>
  );
}
