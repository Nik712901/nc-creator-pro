/**
 * Riga 1 / Modulo 1 — OSC 1 & 2 WAVETABLE + AI STRINGS/VOCAL:
 * doppio display wavetable 3D luminoso affiancato, 8 manopole metalliche 3D
 * (WAVE, UNISON, DETUNE, SUB, NOISE, EXPRESSION, VIBRATO, GLIDE) con tasti
 * - / + e selettore timbri orchestrali / synth.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { Knob } from '@/components/controls/Knob';
import { OscWaveDisplay, TorxScrews, type OscWaveParams } from './Visuals';
import type { DJEngine } from '@/engine/DJEngine';
import type { PianoTimbre } from '@/engine/PianoSynth';
import type { ArpPattern, ArpRate, ChordType, HarmonyMode, LayerMode, PianoMode, ScaleType } from '@/context/PianoContext';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const TIMBRES: Array<{ id: PianoTimbre; label: string }> = [
  { id: 'grand', label: 'Grand Piano' },
  { id: 'electric', label: 'Electric EP' },
  { id: 'bright', label: 'Bright Synth' },
  { id: 'organ', label: 'Organ' },
  { id: 'strings', label: 'AI Strings' },
  { id: 'bass', label: 'Synth Bass' },
];
const MODES: Array<{ id: PianoMode; label: string }> = [
  { id: 'keys', label: 'KEYS' }, { id: 'chord', label: 'CHORD' }, { id: 'arp', label: 'ARP' },
];
const LAYER_MODES: Array<{ id: LayerMode; label: string }> = [
  { id: 'single', label: 'SINGLE' }, { id: 'dual', label: 'DUAL' }, { id: 'split', label: 'SPLIT' },
];
const CHORD_TYPES: Array<{ id: ChordType; label: string }> = [
  { id: 'major', label: 'MAGG' }, { id: 'minor', label: 'MIN' }, { id: 'dom7', label: '7ª' }, { id: 'sus4', label: 'SUS4' },
];
const ARP_PATTERNS: Array<{ id: ArpPattern; label: string }> = [
  { id: 'up', label: 'UP' }, { id: 'down', label: 'DOWN' }, { id: 'updown', label: 'U/D' }, { id: 'random', label: 'RND' },
];
const ARP_RATES: ArpRate[] = ['1/8', '1/16', '1/32'];

interface AiPreset {
  id: string;
  label: string;
  timbre: PianoTimbre;
  layerTimbre: PianoTimbre;
  layerMode: LayerMode;
  layerOctave: number;
  expr: number;
  wave: number;
  unison: number;
  detune: number;
  sub: number;
  noise: number;
}

const AI_PRESETS: AiPreset[] = [
  { id: 'violins', label: 'AI Violins', timbre: 'strings', layerTimbre: 'strings', layerMode: 'dual', layerOctave: 0, expr: 35, wave: 62, unison: 78, detune: 42, sub: 18, noise: 12 },
  { id: 'cello', label: 'Solo Cello', timbre: 'strings', layerTimbre: 'bass', layerMode: 'dual', layerOctave: -1, expr: 28, wave: 38, unison: 32, detune: 24, sub: 62, noise: 8 },
  { id: 'choir', label: 'Choir Vocal', timbre: 'strings', layerTimbre: 'organ', layerMode: 'dual', layerOctave: 0, expr: 22, wave: 52, unison: 90, detune: 65, sub: 30, noise: 26 },
  { id: 'lead', label: 'Synth Lead', timbre: 'bright', layerTimbre: 'electric', layerMode: 'single', layerOctave: 0, expr: 45, wave: 84, unison: 24, detune: 14, sub: 12, noise: 6 },
];

interface OscParams extends OscWaveParams {
  expr: number;
  vib: number;
  glide: number;
}

function MicroBtn({
  active, accent, children, onClick, title, className = '',
}: {
  active?: boolean;
  accent?: string;
  children: React.ReactNode;
  onClick: () => void;
  title?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`hw-ctl-btn ${className}`}
      style={active ? { background: accent, borderColor: accent, color: 'var(--on-accent)', boxShadow: `0 0 10px -4px ${accent}` } : undefined}
    >
      {children}
    </button>
  );
}

export interface OscModuleProps {
  engine: DJEngine;
  accent: string;
  octave: number;
  setOctave: (v: number) => void;
  timbre: PianoTimbre;
  setTimbre: (v: PianoTimbre) => void;
  layerTimbre: PianoTimbre;
  setLayerTimbre: (v: PianoTimbre) => void;
  layerMode: LayerMode;
  setLayerMode: (v: LayerMode) => void;
  layerOctave: number;
  setLayerOctave: (v: number) => void;
  splitPoint: number;
  setSplitPoint: (v: number) => void;
  mode: PianoMode;
  setMode: (v: PianoMode) => void;
  chordType: ChordType;
  setChordType: (v: ChordType) => void;
  transpose: number;
  setTranspose: (v: number) => void;
  scaleLock: boolean;
  setScaleLock: (v: boolean) => void;
  scaleRoot: number;
  setScaleRoot: (v: number) => void;
  scaleType: ScaleType;
  setScaleType: (v: ScaleType) => void;
  harmony: HarmonyMode;
  setHarmony: (v: HarmonyMode) => void;
  arpPattern: ArpPattern;
  setArpPattern: (v: ArpPattern) => void;
  arpRate: ArpRate;
  setArpRate: (v: ArpRate) => void;
  modulation: number;
  setModulation: (v: number) => void;
  sustain: boolean;
  setSustain: (v: boolean) => void;
  volume: number;
  setVolume: (v: number) => void;
  allOff: () => void;
}

export function OscModule(props: OscModuleProps) {
  const { engine, accent } = props;
  const [preset, setPreset] = useState<string>('violins');
  const [waveParams, setWaveParams] = useState<OscParams>({
    wave: 62, unison: 78, detune: 42, sub: 18, noise: 12, expr: 35, vib: 18, glide: 24,
  });
  const setParam = (key: keyof OscParams, value: number) =>
    setWaveParams((prev) => ({ ...prev, [key]: value }));

  // EXPRESSION + VIBRATO pilotano la modulazione reale del synth.
  useEffect(() => {
    props.setModulation(Math.min(1, (waveParams.expr + waveParams.vib) / 200));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waveParams.expr, waveParams.vib]);

  const applyPreset = (p: AiPreset) => {
    setPreset(p.id);
    props.setTimbre(p.timbre);
    props.setLayerTimbre(p.layerTimbre);
    props.setLayerMode(p.layerMode);
    props.setLayerOctave(p.layerOctave);
    setWaveParams((prev) => ({
      ...prev, wave: p.wave, unison: p.unison, detune: p.detune,
      sub: p.sub, noise: p.noise, expr: p.expr,
    }));
  };

  const oscA: OscWaveParams = waveParams;
  const oscB: OscWaveParams = {
    wave: Math.min(100, waveParams.wave * 0.78 + 14),
    unison: Math.min(100, waveParams.unison * 0.85),
    detune: Math.min(100, waveParams.detune * 1.15),
    sub: Math.max(0, waveParams.sub * 0.5),
    noise: Math.min(100, waveParams.noise * 1.25),
  };

  return (
    <section className="hw-module ws-module ws-osc-module min-h-0 min-w-0" aria-label="OSC 1 e 2 Wavetable AI Strings Vocal">
      <TorxScrews />
      <div className="hw-module-header min-h-0 min-w-0">
        <span className="hw-module-title">OSC 1 &amp; 2 WAVETABLE</span>
        <span className="ws-badge" style={{ color: accent, borderColor: `color-mix(in srgb, ${accent} 45%, transparent)` }}>
          AI STRINGS / VOCAL
        </span>
      </div>
      <div className="ws-osc-body min-h-0 min-w-0">
        {/* Doppio display wavetable 3D luminoso affiancato (compatto) */}
        <div className="ws-osc-screens min-h-0 min-w-0">
          <div className="ws-osc-screen"><OscWaveDisplay engine={engine} label="1" accent="#00f5ff" params={oscA} channel="A" /></div>
          <div className="ws-osc-screen"><OscWaveDisplay engine={engine} label="2" accent="#ccff00" params={oscB} channel="B" /></div>
        </div>

        {/* Selettore timbri orchestrali / synth + preset AI */}
        <div className="ws-osc-timbre-row">
          <div className="ws-osc-presets">
            {AI_PRESETS.map((p) => (
              <MicroBtn key={p.id} active={preset === p.id} accent={accent} onClick={() => applyPreset(p)}
                className="flex-1" title={`Carica preset ${p.label}`}>{p.label}</MicroBtn>
            ))}
          </div>
          <select value={props.timbre} onChange={(e) => props.setTimbre(e.target.value as PianoTimbre)} aria-label="Timbro OSC 1" className="hw-ctl-select ws-osc-select">
            {TIMBRES.map((t) => <option key={t.id} value={t.id} className="bg-ink-800">{t.label}</option>)}
          </select>
          <select value={props.layerTimbre} onChange={(e) => props.setLayerTimbre(e.target.value as PianoTimbre)} aria-label="Timbro OSC 2" className="hw-ctl-select ws-osc-select">
            {TIMBRES.map((t) => <option key={t.id} value={t.id} className="bg-ink-800">{t.label}</option>)}
          </select>
        </div>

        {/* 8 manopole metalliche 3D con tasti - / + */}
        <div className="ws-osc-knobs">
          <Knob label="WAVE" value={waveParams.wave} min={0} max={100} defaultValue={50} accent="#00f5ff" size={24} format={(v) => `${Math.round(v)}`} onChange={(v) => setParam('wave', v)} />
          <Knob label="UNISON" value={waveParams.unison} min={0} max={100} defaultValue={50} accent="#00f5ff" size={24} format={(v) => `${Math.round(v)}`} onChange={(v) => setParam('unison', v)} />
          <Knob label="DETUNE" value={waveParams.detune} min={0} max={100} defaultValue={35} accent="#ccff00" size={24} format={(v) => `${Math.round(v)}`} onChange={(v) => setParam('detune', v)} />
          <Knob label="SUB" value={waveParams.sub} min={0} max={100} defaultValue={20} accent="#ccff00" size={24} format={(v) => `${Math.round(v)}%`} onChange={(v) => setParam('sub', v)} />
          <Knob label="NOISE" value={waveParams.noise} min={0} max={100} defaultValue={10} accent="#ff4fa3" size={24} format={(v) => `${Math.round(v)}%`} onChange={(v) => setParam('noise', v)} />
          <Knob label="EXPRESSION" value={waveParams.expr} min={0} max={100} defaultValue={35} accent={accent} size={24} format={(v) => `${Math.round(v)}%`} onChange={(v) => setParam('expr', v)} />
          <Knob label="VIBRATO" value={waveParams.vib} min={0} max={100} defaultValue={18} accent="#c084fc" size={24} format={(v) => `${Math.round(v)}%`} onChange={(v) => setParam('vib', v)} />
          <Knob label="GLIDE" value={waveParams.glide} min={0} max={100} defaultValue={24} accent="#ffb300" size={24} format={(v) => `${Math.round(v)}`} onChange={(v) => setParam('glide', v)} />
        </div>

        {/* Micro-plancia controlli synth (tutto il motore esistente resta accessibile) */}
        <div className="ws-osc-rows min-h-0 min-w-0">
          <div className="hw-ctl-row">
            <span className="hw-ctl-label">OCT</span>
            <div className="hw-ctl-step">
              <button type="button" onClick={() => props.setOctave(Math.max(0, props.octave - 1))} className="hw-ctl-step-btn" aria-label="Ottava meno">−</button>
              <span className="hw-ctl-step-num">C{props.octave}</span>
              <button type="button" onClick={() => props.setOctave(Math.min(8, props.octave + 1))} className="hw-ctl-step-btn" aria-label="Ottava piu">+</button>
            </div>
            {LAYER_MODES.map((lm) => (
              <MicroBtn key={lm.id} active={props.layerMode === lm.id} accent="#00f5ff" onClick={() => props.setLayerMode(lm.id)}>{lm.label}</MicroBtn>
            ))}
            {props.layerMode !== 'single' && (
              <div className="hw-ctl-step" title="Ottava layer">
                <span className="hw-ctl-label">L-OCT</span>
                <button type="button" onClick={() => props.setLayerOctave(props.layerOctave - 1)} className="hw-ctl-step-btn" aria-label="Ottava layer meno">−</button>
                <span className="hw-ctl-step-num w-5">{props.layerOctave > 0 ? `+${props.layerOctave}` : props.layerOctave}</span>
                <button type="button" onClick={() => props.setLayerOctave(props.layerOctave + 1)} className="hw-ctl-step-btn" aria-label="Ottava layer piu">+</button>
              </div>
            )}
            {props.layerMode === 'split' && (
              <div className="hw-ctl-step" title="Punto split">
                <span className="hw-ctl-label">SPLIT</span>
                <button type="button" onClick={() => props.setSplitPoint(Math.max(24, props.splitPoint - 1))} className="hw-ctl-step-btn" aria-label="Split meno">−</button>
                <span className="hw-ctl-step-num w-7">{NOTE_NAMES[props.splitPoint % 12]}{Math.floor(props.splitPoint / 12) - 1}</span>
                <button type="button" onClick={() => props.setSplitPoint(Math.min(96, props.splitPoint + 1))} className="hw-ctl-step-btn" aria-label="Split piu">+</button>
              </div>
            )}
          </div>
          <div className="hw-ctl-row">
            {MODES.map((m) => (
              <MicroBtn key={m.id} active={props.mode === m.id} accent="var(--deck-a)" onClick={() => props.setMode(m.id)}>{m.label}</MicroBtn>
            ))}
            {props.mode === 'chord' && CHORD_TYPES.map((c) => (
              <MicroBtn key={c.id} active={props.chordType === c.id} accent="var(--deck-b)" onClick={() => props.setChordType(c.id)}>{c.label}</MicroBtn>
            ))}
            {props.mode === 'arp' && (
              <>
                {ARP_PATTERNS.map((p) => <MicroBtn key={p.id} active={props.arpPattern === p.id} accent={accent} onClick={() => props.setArpPattern(p.id)}>{p.label}</MicroBtn>)}
                {ARP_RATES.map((r) => <MicroBtn key={r} active={props.arpRate === r} accent="var(--deck-b)" onClick={() => props.setArpRate(r)}>{r}</MicroBtn>)}
              </>
            )}
            <span className="hw-ctl-sep" />
            <span className="hw-ctl-label">TRANS</span>
            <div className="hw-ctl-step">
              <button type="button" onClick={() => props.setTranspose(Math.max(-12, props.transpose - 1))} className="hw-ctl-step-btn" aria-label="Trasponi giu">−</button>
              <span className="hw-ctl-step-num w-6">{props.transpose > 0 ? `+${props.transpose}` : props.transpose}</span>
              <button type="button" onClick={() => props.setTranspose(Math.min(12, props.transpose + 1))} className="hw-ctl-step-btn" aria-label="Trasponi su">+</button>
            </div>
            <MicroBtn active={props.scaleLock} accent={accent} onClick={() => props.setScaleLock(!props.scaleLock)}>SCALE {props.scaleLock ? 'ON' : 'OFF'}</MicroBtn>
            {props.scaleLock && (
              <>
                <select value={props.scaleRoot} onChange={(e) => props.setScaleRoot(Number(e.target.value))} aria-label="Tonica" className="hw-ctl-select w-[44px]">
                  {NOTE_NAMES.map((n, pc) => <option key={n} value={pc} className="bg-ink-800">{n}</option>)}
                </select>
                <MicroBtn active={props.scaleType === 'minor'} accent={accent} onClick={() => props.setScaleType((props.scaleType === 'major' ? 'minor' : 'major') as ScaleType)}>
                  {props.scaleType === 'major' ? 'MAJ' : 'MIN'}
                </MicroBtn>
              </>
            )}
            <span className="hw-ctl-label">HARM</span>
            {(['off', '2', '3'] as HarmonyMode[]).map((h) => (
              <MicroBtn key={h} active={props.harmony === h} accent="var(--deck-b)" onClick={() => props.setHarmony(h)}>{h === 'off' ? 'OFF' : `${h}V`}</MicroBtn>
            ))}
            <MicroBtn active={props.sustain} accent={accent} onClick={() => props.setSustain(!props.sustain)}>SUSTAIN</MicroBtn>
            <MicroBtn accent="rgb(var(--neon-red))" onClick={props.allOff}>ALL OFF</MicroBtn>
          </div>
        </div>
      </div>
      <span className="ws-module-foot" style={{ ['--ws-accent' as string]: accent } as CSSProperties}>ACE WAVETABLE ENGINE</span>
    </section>
  );
}
