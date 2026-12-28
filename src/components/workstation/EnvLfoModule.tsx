/**
 * Riga 1 / Modulo 2 — FILTER & ENV / LFO:
 * grafici ADSR + LFO compatti su griglia neon, doppio VU-Meter analogico
 * ad ago e manopole 3D CUTOFF / RESO / DRIVE / ENV AMT con tasti - / +.
 */
import { useState, type CSSProperties } from 'react';
import { Knob } from '@/components/controls/Knob';
import { AnalogVuMeter, CurveDisplay, TorxScrews } from './Visuals';
import type { DJEngine } from '@/engine/DJEngine';

export interface EnvLfoModuleProps {
  engine: DJEngine;
  accent: string;
  cutoff: number;
  setCutoff: (hz: number) => void;
  resonance: number;
  setResonance: (q: number) => void;
  distortion: number;
  setDistortion: (v: number) => void;
}

export function EnvLfoModule({
  engine,
  accent,
  cutoff,
  setCutoff,
  resonance,
  setResonance,
  distortion,
  setDistortion,
}: EnvLfoModuleProps) {
  const [envAmt, setEnvAmt] = useState(78);

  return (
    <section className="hw-module ws-module ws-env-module min-h-0 min-w-0" aria-label="Filter e ENV LFO con VU Meter analogici">
      <TorxScrews />
      <div className="hw-module-header min-h-0 min-w-0">
        <span className="hw-module-title">FILTER &amp; ENV / LFO</span>
        <span className="ws-badge" style={{ color: '#ccff00', borderColor: 'rgba(204,255,0,0.4)' }}>
          DUAL ANALOG VU
        </span>
      </div>
      <div className="ws-env-body min-h-0 min-w-0">
        {/* Grafici ADSR + LFO compatti */}
        <div className="ws-curve-frame min-h-0 min-w-0">
          <CurveDisplay accent={accent} cutoff={cutoff} resonance={resonance} drive={distortion} envAmt={envAmt} />
          <div className="ws-curve-legend">
            <span style={{ color: '#ccff00' }}>ADSR ENV 1–3</span>
            <span style={{ color: '#00f5ff' }}>LFO 1–4</span>
            <span className="text-white/35">{Math.round(cutoff)}Hz / Q{resonance.toFixed(1)}</span>
          </div>
        </div>

        {/* Doppio VU analogico a lancetta */}
        <div className="ws-vu-pair min-h-0 min-w-0">
          <div className="ws-vu-frame"><AnalogVuMeter engine={engine} channel="left" accent={accent} /></div>
          <div className="ws-vu-frame"><AnalogVuMeter engine={engine} channel="right" accent={accent} /></div>
        </div>

        {/* Manopole FILTER + ENV AMT */}
        <div className="ws-env-knobs">
          <Knob label="CUTOFF" value={cutoff} min={300} max={14000} defaultValue={6500} accent="#00f5ff" size={26} format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`)} onChange={setCutoff} />
          <Knob label="RESO" value={resonance} min={0.1} max={18} defaultValue={1.2} accent="#00f5ff" size={26} format={(v) => v.toFixed(1)} onChange={setResonance} />
          <Knob label="DRIVE" value={distortion * 100} min={0} max={100} defaultValue={0} accent="#ff4fa3" size={26} format={(v) => `${Math.round(v)}%`} onChange={(v) => setDistortion(v / 100)} />
          <Knob label="ENV AMT" value={envAmt} min={0} max={100} defaultValue={78} accent="#ccff00" size={26} format={(v) => `${Math.round(v)}%`} onChange={setEnvAmt} />
        </div>
      </div>
      <span className="ws-module-foot" style={{ ['--ws-accent' as string]: accent } as CSSProperties}>BENON ANALOG CURVE BANK</span>
    </section>
  );
}
