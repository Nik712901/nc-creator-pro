/**
 * Modulo 2 — ENV / LFO CURVES + ANALOG VU METERS (stile BENON):
 * curve ADSR ENV 1–3 e LFO 1–4 su griglia neon, doppio VU analogico
 * a lancetta e manopole CUTOFF / RESO / DRIVE / REVERB / DELAY.
 */
import type { CSSProperties } from 'react';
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
  reverb: number;
  setReverb: (v: number) => void;
  delay: number;
  setDelay: (v: number) => void;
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
  reverb,
  setReverb,
  delay,
  setDelay,
}: EnvLfoModuleProps) {
  return (
    <section className="hw-module ws-module min-h-0 min-w-0" aria-label="ENV LFO Curves e Analog VU Meters">
      <TorxScrews />
      <div className="hw-module-header min-h-0 min-w-0">
        <span className="hw-module-title">ENV / LFO CURVES</span>
        <span className="ws-badge" style={{ color: '#ccff00', borderColor: 'rgba(204,255,0,0.4)' }}>
          ANALOG VU METERS
        </span>
      </div>
      <div className="ws-env-body min-h-0 min-w-0">
        {/* Griglia neon ADSR + LFO */}
        <div className="ws-curve-frame min-h-0 min-w-0">
          <CurveDisplay accent={accent} cutoff={cutoff} resonance={resonance} drive={distortion} />
          <div className="ws-curve-legend">
            <span style={{ color: '#ccff00' }}>ENV 1–3</span>
            <span style={{ color: '#00f5ff' }}>LFO 1–4</span>
            <span className="text-white/35">SYNC {Math.round(cutoff)}Hz / Q{resonance.toFixed(1)}</span>
          </div>
        </div>

        {/* Doppio VU analogico a lancetta */}
        <div className="ws-vu-pair min-h-0 min-w-0">
          <div className="ws-vu-frame"><AnalogVuMeter engine={engine} channel="left" accent={accent} /></div>
          <div className="ws-vu-frame"><AnalogVuMeter engine={engine} channel="right" accent={accent} /></div>
        </div>

        {/* Manopole filtro + effetti */}
        <div className="ws-env-knobs">
          <Knob label="CUTOFF" value={cutoff} min={300} max={14000} defaultValue={6500} accent="#00f5ff" size={27} format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`)} onChange={setCutoff} />
          <Knob label="RESO" value={resonance} min={0.1} max={18} defaultValue={1.2} accent="#00f5ff" size={27} format={(v) => v.toFixed(1)} onChange={setResonance} />
          <Knob label="DRIVE" value={distortion * 100} min={0} max={100} defaultValue={0} accent="#ff4fa3" size={27} format={(v) => `${Math.round(v)}%`} onChange={(v) => setDistortion(v / 100)} />
          <Knob label="REVERB" value={reverb * 100} min={0} max={100} defaultValue={22} accent="#ccff00" size={27} format={(v) => `${Math.round(v)}%`} onChange={(v) => setReverb(v / 100)} />
          <Knob label="DELAY" value={delay * 100} min={0} max={100} defaultValue={12} accent="#ccff00" size={27} format={(v) => `${Math.round(v)}%`} onChange={(v) => setDelay(v / 100)} />
        </div>
      </div>
      <span className="ws-module-foot" style={{ ['--ws-accent' as string]: accent } as CSSProperties}>BENON ANALOG CURVE BANK</span>
    </section>
  );
}
