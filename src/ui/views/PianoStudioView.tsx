import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowLeft, Maximize, Mic, MicOff, Minimize, Play, Square, X, Zap, Radio, Circle, GitBranch } from 'lucide-react';
import { SYNTH_PRESETS, PianoEngine, type PianoFxName } from '@/ui/audio/pianoEngine';
import { closeDetachedModuleWindow, isDetachedModuleWindow } from '@/utils/detachedWindows';
import { toggleAppFullscreen } from '@/utils/fullscreen';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const WHITE_PCS = new Set([0, 2, 4, 5, 7, 9, 11]);
const BLACK_PCS = new Set([1, 3, 6, 8, 10]);
const KEY_BOARD_MAP: Record<string, number> = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16, "'": 17,
};
const SEQ_OFFSETS = [0, 3, 5, 7, 10, 12, 15];

/** Pattern arpeggiatore disponibili */
const ARP_PATTERNS = [
  { id: 'up', label: 'UP', icon: '↑' },
  { id: 'down', label: 'DOWN', icon: '↓' },
  { id: 'updown', label: 'UP/DOWN', icon: '↕' },
  { id: 'random', label: 'RANDOM', icon: '⊙' },
  { id: 'trancegate', label: 'TRANCE GATE', icon: '◼◻' },
] as const;

/** Modalità oscilloscopio */
const SCOPE_MODES = [
  { id: 'neon', label: 'ONDA NEON', icon: Radio },
  { id: 'bars', label: 'SPETTRO BARRE LED', icon: Zap },
  { id: 'lissajous', label: 'RADAR LISSAJOUS', icon: Circle },
  { id: 'stereo', label: 'DOPPIA ONDA STEREO', icon: GitBranch },
] as const;

/** I 10 banchi strumentali della workstation (mappati sui preset del motore). */
const INSTRUMENT_BANKS: Array<{ id: string; label: string }> = [
  { id: 'trance-lead', label: 'Trance Supersaw' },
  { id: 'angelic-female-choir', label: 'Angelic Female Choir' },
  { id: 'trance-diva-vocal', label: 'Trance Diva' },
  { id: 'ethereal-heavenly-pad', label: 'Ethereal Pad' },
  { id: 'eurodance', label: 'Eurodance' },
  { id: 'house-organ', label: 'House Organ' },
  { id: 'tech-sub', label: 'Tech Bass' },
  { id: 'acid-303', label: 'Acid 303' },
  { id: 'rock-guitar', label: 'Rock Guitar' },
  { id: 'grand-piano', label: 'Grand Piano' },
];

const HARDWARE_PADS = [
  { id: 1, label: 'KICK', note: 36 },
  { id: 2, label: 'SNARE', note: 38 },
  { id: 3, label: 'CLAP', note: 39 },
  { id: 4, label: 'HAT', note: 42 },
  { id: 5, label: 'TOM', note: 45 },
  { id: 6, label: 'PERC', note: 48 },
  { id: 7, label: 'FX 1', note: 51 },
  { id: 8, label: 'FX 2', note: 54 },
];

function noteName(midi: number): string {
  return `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const EMPTY_STEPS: Array<{ on: boolean; offsetIndex: number }> = Array.from({ length: 16 }, () => ({
  on: false,
  offsetIndex: 0,
}));

interface KnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  compact?: boolean;
  onChange: (value: number) => void;
}

/** Manopola 3D trascinabile verticalmente (mouse / touch). */
function PnoKnob({ label, value, min, max, step, unit = '', compact = false, onChange }: KnobProps) {
  const dragRef = useRef<{ startY: number; startVal: number } | null>(null);
  const pct = clamp((value - min) / (max - min), 0, 1);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startY: event.clientY, startVal: value };
    const onMove = (ev: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const delta = drag.startY - ev.clientY;
      const range = max - min;
      const raw = drag.startVal + delta * (range / 150);
      const next = clamp(Math.round(raw / step) * step, min, max);
      onChange(next);
    };
    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  return (
    <div className={`pno-knob ${compact ? 'pno-knob--compact' : ''}`}>
      <div className="pno-knob__label">{label}</div>
      <div
        className="pno-knob__dial"
        role="slider"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onPointerDown={onPointerDown}
      >
        <div
          className="pno-knob__ring"
          style={{
            background: `conic-gradient(from 225deg, var(--accent) 0deg ${pct * 270}deg, rgba(255,255,255,0.12) ${pct * 270}deg 270deg, transparent 270deg 360deg)`,
          }}
        />
        <div className="pno-knob__cap">
          <div className="pno-knob__marker" style={{ transform: `rotate(${pct * 270 - 135}deg)` }} />
        </div>
      </div>
      <div className="pno-knob__value">
        {value}
        {unit}
      </div>
    </div>
  );
}

interface PianoStudioViewProps {
  embedded?: boolean;
  onBack?: () => void;
}

export default function PianoStudioView({ embedded = false, onBack }: PianoStudioViewProps) {
  const engine = useMemo(() => new PianoEngine(), []);
  const [presetId, setPresetId] = useState(INSTRUMENT_BANKS[0].id);
  const [octave, setOctave] = useState(3);
  const [cutoff, setCutoff] = useState(55);
  const [resonance, setResonance] = useState(20);
  const [adsr, setAdsr] = useState({ attack: 0.012, decay: 0.18, sustain: 0.82, release: 0.28 });
  const [volume, setVolume] = useState(75);
  const [velocity, setVelocity] = useState(100);
  const [eq, setEq] = useState({ low: 0, mid: 0, high: 0 });
  const [fx, setFx] = useState<Record<PianoFxName, number>>({
    reverb: 0.25,
    delay: 0.18,
    phaser: 0,
    flanger: 0,
    bitcrush: 0,
    formant: 0,
  });
  const [sustain, setSustain] = useState(false);
  const [bend, setBend] = useState(0);
  const [mod, setMod] = useState(0);
  const [downKeys, setDownKeys] = useState<Set<number>>(new Set());
  const [arpOn, setArpOn] = useState(false);
  const [arpDivision, setArpDivision] = useState<'8' | '16' | '32'>('16');
  const [arpPattern, setArpPattern] = useState<typeof ARP_PATTERNS[number]['id']>('up');
  const [bpm] = useState(128);
  const [seqOn, setSeqOn] = useState(false);
  const [seqSteps, setSeqSteps] = useState(EMPTY_STEPS);
  const [seqRoot] = useState(60);
  const [currentStep, setCurrentStep] = useState(-1);
  const [showPadMode, setShowPadMode] = useState<'seq' | 'drum'>('seq');
  const [activePad, setActivePad] = useState<number | null>(null);
  const [micReady, setMicReady] = useState(false);
  const [vocoder, setVocoder] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [jogAngle, setJogAngle] = useState(0);
  const [jogLoop, setJogLoop] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [glide, setGlide] = useState(0);
  const [unison, setUnison] = useState(0);
  const [scopeMode, setScopeMode] = useState<typeof SCOPE_MODES[number]['id']>('neon');

  const heldRef = useRef<Set<number>>(new Set());
  const arpIndexRef = useRef(0);
  const seqIndexRef = useRef(0);
  const kbNotesRef = useRef<Map<string, number>>(new Map());
  const padPressRef = useRef<Map<number, number>>(new Map());
  const lastNoteRef = useRef<number | null>(null);
  const jogAngleRef = useRef(0);
  const scopeCanvasRef = useRef<HTMLCanvasElement>(null);
  const isPointerDownRef = useRef(false);
  const lastHoveredKeyRef = useRef<number | null>(null);

  const preset = SYNTH_PRESETS.find((p) => p.id === presetId) ?? SYNTH_PRESETS[0];
  const baseMidi = (octave + 1) * 12;
  const rangeEnd = baseMidi + 24;

  useEffect(() => () => engine.dispose(), [engine]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    engine.setFx('reverb', fx.reverb);
    engine.setFx('delay', fx.delay);
    engine.setFx('phaser', fx.phaser);
    engine.setFx('flanger', fx.flanger);
    engine.setFx('bitcrush', fx.bitcrush);
    engine.setFx('formant', fx.formant);
  }, [engine, fx]);

  useEffect(() => engine.setVolume(volume / 100), [engine, volume]);
  useEffect(() => engine.setVelocity(velocity / 100), [engine, velocity]);
  useEffect(() => {
    engine.setEq('low', eq.low);
    engine.setEq('mid', eq.mid);
    engine.setEq('high', eq.high);
  }, [engine, eq]);

  const pressNote = useCallback((midi: number, vel = 0.85) => {
    heldRef.current.add(midi);
    lastNoteRef.current = midi;
    engine.noteOn(midi, vel);
    setDownKeys(new Set(heldRef.current));
  }, [engine]);

  const releaseNote = useCallback((midi: number) => {
    heldRef.current.delete(midi);
    engine.noteOff(midi);
    setDownKeys(new Set(heldRef.current));
  }, [engine]);

  const selectPreset = (id: string) => {
    const found = SYNTH_PRESETS.find((p) => p.id === id);
    if (!found) return;
    engine.setPreset(id);
    setPresetId(id);
    if (found.celestial) {
      setFx((prev) => ({
        ...prev,
        reverb: Math.max(prev.reverb, 0.62),
        delay: Math.max(prev.delay, 0.24),
        formant: Math.max(prev.formant, 0.22),
      }));
    }
    setOctave((prev) => (found.id === 'tech-sub' ? 2 : found.id === 'trance-lead' ? 4 : prev));
  };

  useEffect(() => {
    engine.setPreset(presetId);
    const p = SYNTH_PRESETS.find((item) => item.id === presetId) ?? SYNTH_PRESETS[0];
    const c = Math.round(clamp((Math.log2(p.cutoff / 120) / Math.log2(14000 / 120)) * 100, 0, 100));
    const r = Math.round(clamp((p.q / 20) * 100, 0, 100));
    setCutoff(c);
    setResonance(r);
    setAdsr({ attack: p.attack, decay: p.decay, sustain: p.sustain, release: p.release });
  }, [engine, presetId]);

  useEffect(() => engine.setCutoff(cutoff), [engine, cutoff]);
  useEffect(() => engine.setResonance(resonance), [engine, resonance]);
  useEffect(() => engine.setAdsr(adsr), [engine, adsr]);
  useEffect(() => engine.setSustain(sustain), [engine, sustain]);
  useEffect(() => engine.setPitchBend(bend), [engine, bend]);
  useEffect(() => engine.setModulation(mod), [engine, mod]);
  useEffect(() => engine.setGlide(glide), [engine, glide]);
  useEffect(() => engine.setUnison(unison), [engine, unison]);

  /* ---------- Oscilloscopio real-time 4 modalità a 60 FPS ---------- */
  useEffect(() => {
    const canvas = scopeCanvasRef.current;
    if (!canvas) return;
    const drawCtx = canvas.getContext('2d');
    if (!drawCtx) return;
    let raf = 0;
    const timeData = new Uint8Array(1024);
    const freqData = new Uint8Array(1024);
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };
    resize();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    observer?.observe(canvas);
    let phase = 0;
    const render = () => {
      raf = requestAnimationFrame(render);
      const w = canvas.width;
      const h = canvas.height;
      if (w < 2 || h < 2) return;
      phase += 0.04;
      drawCtx.clearRect(0, 0, w, h);

      const accent = getComputedStyle(canvas).getPropertyValue('--accent').trim() || '#00ff9d';
      const accent2 = getComputedStyle(canvas).getPropertyValue('--accent-2').trim() || '#00ff66';
      const stereo = engine.getStereoAnalysers();
      let hasSignal = false;

      if (stereo) {
        stereo.left.getByteTimeDomainData(timeData);
        stereo.left.getByteFrequencyData(freqData);
        hasSignal = true;
      }

      // Griglia sottile
      drawCtx.strokeStyle = 'rgba(120, 255, 190, 0.06)';
      drawCtx.lineWidth = 1;
      drawCtx.beginPath();
      drawCtx.moveTo(0, h / 2);
      drawCtx.lineTo(w, h / 2);
      for (let i = 1; i < 4; i += 1) {
        const x = (w / 4) * i;
        drawCtx.moveTo(x, 0);
        drawCtx.lineTo(x, h);
      }
      drawCtx.stroke();

      switch (scopeMode) {
        case 'neon': {
          // 1. ONDA NEON - Waveform classica neon glow
          if (!hasSignal) {
            for (let i = 0; i < timeData.length; i += 1) {
              timeData[i] = 128 + Math.sin(phase + i * 0.08) * 4;
            }
          }
          drawCtx.beginPath();
          const slice = w / timeData.length;
          for (let i = 0; i < timeData.length; i += 1) {
            const v = (timeData[i] - 128) / 128;
            const x = i * slice;
            const y = h / 2 + v * h * 0.44;
            if (i === 0) drawCtx.moveTo(x, y);
            else drawCtx.lineTo(x, y);
          }
          drawCtx.lineWidth = Math.max(1.5, h * 0.04);
          drawCtx.strokeStyle = accent;
          drawCtx.shadowColor = accent;
          drawCtx.shadowBlur = Math.max(6, h * 0.25);
          drawCtx.stroke();
          drawCtx.shadowBlur = 0;
          break;
        }
        case 'bars': {
          // 2. SPETTRO BARRE LED - Barre spettrali stile LED meter
          if (stereo) {
            stereo.left.getByteFrequencyData(freqData);
          } else {
            for (let i = 0; i < freqData.length; i += 1) freqData[i] = Math.random() * 64;
          }
          const bars = 64;
          const barW = w / bars;
          for (let i = 0; i < bars; i += 1) {
            const idx = Math.floor(i * (freqData.length / bars));
            const value = freqData[idx] / 255;
            const barH = Math.max(2, value * h * 0.7);
            const x = i * barW + barW * 0.1;
            const y = h - barH;
            const grad = drawCtx.createLinearGradient(0, h, 0, y);
            grad.addColorStop(0, accent);
            grad.addColorStop(1, accent2);
            drawCtx.fillStyle = grad;
            drawCtx.fillRect(x, y, barW * 0.75, barH);
            // Riflesso
            drawCtx.globalAlpha = 0.15;
            drawCtx.fillRect(x, h - barH * 0.3, barW * 0.75, barH * 0.25);
            drawCtx.globalAlpha = 1;
          }
          break;
        }
        case 'lissajous': {
          // 3. RADAR LISSAJOUS - Figura di Lissajous L/R
          if (stereo) {
            stereo.left.getByteTimeDomainData(timeData);
            const timeDataR = new Uint8Array(1024);
            stereo.right.getByteTimeDomainData(timeDataR);
            drawCtx.beginPath();
            for (let i = 0; i < timeData.length; i += 4) {
              const x = w / 2 + ((timeData[i] - 128) / 128) * w * 0.4;
              const y = h / 2 + ((timeDataR[i] - 128) / 128) * h * 0.4;
              if (i === 0) drawCtx.moveTo(x, y);
              else drawCtx.lineTo(x, y);
            }
            drawCtx.closePath();
            drawCtx.lineWidth = 2;
            drawCtx.strokeStyle = accent;
            drawCtx.shadowColor = accent;
            drawCtx.shadowBlur = 8;
            drawCtx.stroke();
            drawCtx.shadowBlur = 0;
          }
          break;
        }
        case 'stereo': {
          // 4. DOPPIA ONDA STEREO - L e R sovrapposte
          if (stereo) {
            stereo.left.getByteTimeDomainData(timeData);
            const timeDataR = new Uint8Array(1024);
            stereo.right.getByteTimeDomainData(timeDataR);
            // Canale L
            drawCtx.beginPath();
            let slice = w / timeData.length;
            for (let i = 0; i < timeData.length; i += 1) {
              const v = (timeData[i] - 128) / 128;
              const x = i * slice;
              const y = h * 0.35 + v * h * 0.25;
              if (i === 0) drawCtx.moveTo(x, y);
              else drawCtx.lineTo(x, y);
            }
            drawCtx.lineWidth = 2;
            drawCtx.strokeStyle = accent;
            drawCtx.shadowColor = accent;
            drawCtx.shadowBlur = 6;
            drawCtx.stroke();
            drawCtx.shadowBlur = 0;
            // Canale R
            drawCtx.beginPath();
            for (let i = 0; i < timeDataR.length; i += 1) {
              const v = (timeDataR[i] - 128) / 128;
              const x = i * slice;
              const y = h * 0.65 + v * h * 0.25;
              if (i === 0) drawCtx.moveTo(x, y);
              else drawCtx.lineTo(x, y);
            }
            drawCtx.strokeStyle = accent2;
            drawCtx.shadowColor = accent2;
            drawCtx.shadowBlur = 6;
            drawCtx.stroke();
            drawCtx.shadowBlur = 0;
            // Labels
            drawCtx.font = '10px Orbitron';
            drawCtx.fillStyle = accent;
            drawCtx.fillText('L', 10, h * 0.3);
            drawCtx.fillStyle = accent2;
            drawCtx.fillText('R', 10, h * 0.6);
          }
          break;
        }
      }
    };
    render();
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
    };
  }, [engine, scopeMode]);

  /* ---------- Tastiera fisica ---------- */
  useEffect(() => {
    const isTyping = (target: EventTarget | null) =>
      target instanceof HTMLElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName);
    const onDown = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'z') { setOctave((v) => clamp(v - 1, 1, 6)); return; }
      if (key === 'x') { setOctave((v) => clamp(v + 1, 1, 6)); return; }
      if (key === ' ') { setSustain((v) => !v); event.preventDefault(); return; }
      if (key in KEY_BOARD_MAP) {
        event.preventDefault();
        const midi = baseMidi + KEY_BOARD_MAP[key];
        if (kbNotesRef.current.has(key)) return;
        kbNotesRef.current.set(key, midi);
        pressNote(midi);
      }
    };
    const onUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const midi = kbNotesRef.current.get(key);
      if (midi !== undefined) {
        kbNotesRef.current.delete(key);
        releaseNote(midi);
      }
    };
    const onBlur = () => {
      kbNotesRef.current.forEach((midi) => releaseNote(midi));
      kbNotesRef.current.clear();
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [baseMidi, pressNote, releaseNote]);

  /* ---------- MIDI ---------- */
  useEffect(() => {
    let cancelled = false;
    const attach = (access: MIDIAccess) => {
      access.inputs.forEach((input) => {
        input.onmidimessage = (event: MIDIMessageEvent) => {
          const data = event.data;
          if (!data || data.length < 2) return;
          const status = data[0] & 0xf0;
          if (status === 0x90 && data[2] > 0) pressNote(data[1], data[2] / 127);
          else if (status === 0x80 || (status === 0x90 && data[2] === 0)) releaseNote(data[1]);
          else if (status === 0xe0) {
            const value = ((data[2] << 7) + data[1] - 8192) / 8192;
            setBend(value * 2);
          }
        };
      });
    };
    if (typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator) {
      navigator.requestMIDIAccess().then((access) => {
        if (cancelled) return;
        attach(access);
        access.onstatechange = () => attach(access);
      }).catch(() => undefined);
    }
    return () => { cancelled = true; };
  }, [pressNote, releaseNote]);

  /* ---------- Arp / Step Sequencer con Pattern ---------- */
  useEffect(() => {
    if (!arpOn && !seqOn) return;
    const intervalMs = arpOn
      ? (60000 / clamp(bpm, 50, 220)) * (arpDivision === '8' ? 0.5 : arpDivision === '16' ? 0.25 : 0.125)
      : (60000 / clamp(bpm, 50, 220)) / 4;
    const timer = window.setInterval(() => {
      if (arpOn) {
        const held = Array.from(heldRef.current).sort((a, b) => a - b);
        if (held.length > 0) {
          let midi = held[0];
          switch (arpPattern) {
            case 'up':
              midi = held[arpIndexRef.current % held.length];
              break;
            case 'down':
              midi = held[(held.length - 1 - (arpIndexRef.current % held.length))];
              break;
            case 'updown': {
              const cycle = held.length * 2 - 2;
              const idx = arpIndexRef.current % cycle;
              midi = idx < held.length ? held[idx] : held[cycle - idx];
              break;
            }
            case 'random':
              midi = held[Math.floor(Math.random() * held.length)];
              break;
            case 'trancegate': {
              // Trance gate: suona note corte con pattern ritmico
              const gatePattern = [1, 0, 1, 0, 1, 1, 0, 1];
              const gateIdx = arpIndexRef.current % gatePattern.length;
              if (gatePattern[gateIdx]) {
                midi = held[arpIndexRef.current % held.length];
                engine.noteOn(midi, 0.8);
                window.setTimeout(() => engine.noteOff(midi), Math.max(30, intervalMs * 0.4));
              }
              arpIndexRef.current++;
              break;
            }
            default:
              midi = held[arpIndexRef.current % held.length];
          }
          if (arpPattern !== 'trancegate') {
            arpIndexRef.current++;
            engine.noteOn(midi, 0.8);
            window.setTimeout(() => engine.noteOff(midi), Math.max(50, intervalMs * 0.8));
          }
        }
      }
      if (seqOn) {
        const step = seqIndexRef.current % 16;
        seqIndexRef.current += 1;
        setCurrentStep(step);
        setSeqSteps((current) => {
          const item = current[step];
          if (item?.on) {
            const midi = seqRoot + SEQ_OFFSETS[item.offsetIndex % SEQ_OFFSETS.length];
            engine.noteOn(midi, 0.85);
            window.setTimeout(() => engine.noteOff(midi), Math.max(60, intervalMs * 0.75));
          }
          return current;
        });
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [arpOn, seqOn, bpm, arpDivision, arpPattern, seqRoot, engine]);

  useEffect(() => {
    if (!seqOn) { setCurrentStep(-1); seqIndexRef.current = 0; }
  }, [seqOn]);

  /* ---------- Loop mini-jog ---------- */
  useEffect(() => {
    if (!jogLoop) return;
    const timer = window.setInterval(() => {
      const note = lastNoteRef.current;
      if (note == null) return;
      engine.noteOn(note, 0.7);
      window.setTimeout(() => engine.noteOff(note), 130);
    }, 220);
    return () => window.clearInterval(timer);
  }, [jogLoop, engine]);

  const toggleMic = async () => {
    if (micReady) { engine.stopMic(); setMicReady(false); setVocoder(false); setMicError(null); return; }
    const ok = await engine.startMic();
    if (!ok) { setMicError(engine.micError ?? 'Microfono non disponibile.'); return; }
    setMicError(null); setMicReady(true); engine.setVocoder(vocoder);
  };

  const toggleVocoder = async () => {
    if (!micReady) {
      const ok = await engine.startMic();
      if (!ok) { setMicError(engine.micError ?? 'Microfono non disponibile.'); return; }
      setMicReady(true);
    }
    const next = !vocoder; setVocoder(next); engine.setVocoder(next);
  };

  /* ---------- Tasti ---------- */
  const whiteKeys: number[] = [];
  for (let midi = baseMidi; midi <= rangeEnd; midi += 1) {
    if (WHITE_PCS.has(((midi % 12) + 12) % 12)) whiteKeys.push(midi);
  }
  const blackKeys: Array<{ midi: number; leftPct: number }> = [];
  whiteKeys.forEach((whiteMidi, index) => {
    const upper = whiteMidi + 1;
    if (upper <= rangeEnd && BLACK_PCS.has(((upper % 12) + 12) % 12)) {
      blackKeys.push({ midi: upper, leftPct: ((index + 1) / whiteKeys.length) * 100 });
    }
  });

  // Ruota MOD fissa: NON torna al centro al rilascio
  const updateWheel = (kind: 'bend' | 'mod', clientY: number, rect: DOMRect) => {
    const ratio = 1 - clamp((clientY - rect.top) / rect.height, 0, 1);
    if (kind === 'bend') setBend(Math.round((ratio * 2 - 1) * 2 * 10) / 10);
    else setMod(Math.round(ratio * 100) / 100);
  };

  const toggleFullscreen = useCallback(async () => {
    const next = await toggleAppFullscreen();
    setIsFullscreen(next);
  }, []);

  const goBack = useCallback(() => {
    if (onBack) {
      onBack();
      return;
    }
    if (typeof window !== 'undefined' && isDetachedModuleWindow()) {
      closeDetachedModuleWindow();
      return;
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('module');
      window.location.href = url.toString();
    }
  }, [onBack]);

  const handlePadPress = (padNote: number, padIndex: number) => {
    setActivePad(padIndex);
    padPressRef.current.set(padIndex, padNote);
    pressNote(padNote, 0.95);
  };
  const handlePadRelease = (padIndex: number) => {
    const note = padPressRef.current.get(padIndex);
    if (note !== undefined) {
      padPressRef.current.delete(padIndex);
      releaseNote(note);
    }
    setActivePad(null);
  };

  /* ---------- Mini-Jog drag ---------- */
  const jogPointerAngle = (event: ReactPointerEvent<HTMLDivElement>): number => {
    const rect = event.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(event.clientY - cy, event.clientX - cx) * 180) / Math.PI;
  };
  const jogDragRef = useRef<number | null>(null);
  const onJogDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    jogDragRef.current = jogPointerAngle(event);
  };
  const onJogMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (jogDragRef.current === null) return;
    let delta = jogPointerAngle(event) - jogDragRef.current;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    jogDragRef.current = jogPointerAngle(event);
    if (Math.abs(delta) < 0.05) return;
    jogAngleRef.current = (jogAngleRef.current + delta) % 360;
    setJogAngle(jogAngleRef.current);
    setBend(clamp(jogAngleRef.current / 70, -2, 2));
  };
  const onJogUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (jogDragRef.current === null) return;
    jogDragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setBend(0);
  };

  const fxControls: Array<{ id: string; label: string; value: number; onChange: (v: number) => void }> = [
    {
      id: 'reverb', label: 'REVERB', value: Math.round(fx.reverb * 100),
      onChange: (v) => setFx((p) => ({ ...p, reverb: v / 100 })),
    },
    {
      id: 'delay', label: 'DELAY', value: Math.round(fx.delay * 100),
      onChange: (v) => setFx((p) => ({ ...p, delay: v / 100 })),
    },
    {
      id: 'phaser', label: 'CHORUS/PHASER', value: Math.round(Math.max(fx.phaser, fx.flanger) * 100),
      onChange: (v) => setFx((p) => ({ ...p, phaser: v / 100, flanger: v / 100 })),
    },
    {
      id: 'micfx', label: 'VOICE/MIC FX', value: Math.round(fx.formant * 100),
      onChange: (v) => setFx((p) => ({ ...p, formant: v / 100 })),
    },
  ];

  /* ---------- Handler per tastiera con glissando ---------- */
  const handleKeyPointerDown = (e: ReactPointerEvent<HTMLDivElement>, midi: number) => {
    e.preventDefault();
    isPointerDownRef.current = true;
    lastHoveredKeyRef.current = midi;
    pressNote(midi, 0.9);
  };

  const handleKeyPointerUp = (midi: number) => {
    isPointerDownRef.current = false;
    lastHoveredKeyRef.current = null;
    releaseNote(midi);
  };

  const handleKeyPointerEnter = (e: ReactPointerEvent<HTMLDivElement>, midi: number) => {
    if (!isPointerDownRef.current) return;
    if (lastHoveredKeyRef.current === midi) return;
    if (lastHoveredKeyRef.current !== null) {
      releaseNote(lastHoveredKeyRef.current);
    }
    lastHoveredKeyRef.current = midi;
    pressNote(midi, 0.9);
  };

  const handleKeyPointerLeave = () => {
    if (isPointerDownRef.current && lastHoveredKeyRef.current !== null) {
      releaseNote(lastHoveredKeyRef.current);
      lastHoveredKeyRef.current = null;
    }
  };

  const handleKeyPointerCancel = (midi: number) => {
    isPointerDownRef.current = false;
    lastHoveredKeyRef.current = null;
    releaseNote(midi);
  };

  return (
    <div className={`module-view piano-view pno-workstation ${embedded ? 'module-view--embedded' : ''}`}>
      {/* Azioni overlay */}
      <div className="pno-actions">
        <button
          type="button"
          className="pno-action-btn pno-action-btn--full"
          onClick={() => void toggleFullscreen()}
          title={isFullscreen ? 'Riduci finestra' : 'Schermo intero'}
        >
          {isFullscreen ? <Minimize size={11} /> : <Maximize size={11} />}
          {isFullscreen ? 'RIDUCI' : 'SCHERMO INTERO'}
        </button>
        <button type="button" className="pno-action-btn pno-action-btn--back" onClick={goBack}>
          <ArrowLeft size={11} /> Torna alla Consolle DJ
        </button>
        <button type="button" className="pno-action-btn pno-action-btn--close" onClick={goBack}>
          <X size={11} /> Chiudi
        </button>
      </div>

      {/* ===== PLANCIA SUPERIORE HARDWARE (~48%) ===== */}
      <header className="pno-hardware">
        {/* SINISTRA: Pad RGB / Step Sequencer + Wheels + OCT/SUSTAIN/ARP + GLIDE/UNISON/ARP PATTERN */}
        <section className="pno-section pno-left" aria-label="Pad, ruote e controlli">
          <div className="pno-wheels">
            <div
              className="pno-wheel"
              role="slider"
              aria-label="Pitch Bend"
              aria-valuemin={-2}
              aria-valuemax={2}
              aria-valuenow={bend}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                updateWheel('bend', e.clientY, e.currentTarget.getBoundingClientRect());
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  updateWheel('bend', e.clientY, e.currentTarget.getBoundingClientRect());
                }
              }}
              onPointerUp={(e) => {
                e.currentTarget.releasePointerCapture(e.pointerId);
                setBend(0);
              }}
              onPointerCancel={() => setBend(0)}
            >
              <div className="pno-wheel__label">PITCH</div>
              <div className="pno-wheel__track">
                <div className="pno-wheel__fill" style={{ height: `${((bend + 2) / 4) * 100}%` }} />
                <div className="pno-wheel__cap" style={{ bottom: `calc(${((bend + 2) / 4) * 100}% - 4px)` }} />
              </div>
              <div className="pno-wheel__value">{bend >= 0 ? '+' : ''}{bend.toFixed(1)}</div>
            </div>
            <div
              className="pno-wheel"
              role="slider"
              aria-label="Modulation"
              aria-valuemin={0}
              aria-valuemax={1}
              aria-valuenow={mod}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                updateWheel('mod', e.clientY, e.currentTarget.getBoundingClientRect());
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  updateWheel('mod', e.clientY, e.currentTarget.getBoundingClientRect());
                }
              }}
              onPointerUp={() => { /* MOD FISSA: non torna a 0 */ }}
              onPointerCancel={() => { /* MOD FISSA: non torna a 0 */ }}
            >
              <div className="pno-wheel__label">MOD</div>
              <div className="pno-wheel__track">
                <div className="pno-wheel__fill" style={{ height: `${mod * 100}%` }} />
                <div className="pno-wheel__cap" style={{ bottom: `calc(${mod * 100}% - 4px)` }} />
              </div>
              <div className="pno-wheel__value">{Math.round(mod * 100)}%</div>
            </div>
          </div>

          <div className="pno-left-right">
            <div className="pno-pad-head">
              <div className="pno-pad-mode" role="group" aria-label="Pad Mode">
                <button
                  type="button"
                  className={`pno-pad-mode__btn ${showPadMode === 'seq' ? 'is-active' : ''}`}
                  onClick={() => setShowPadMode('seq')}
                >
                  SEQ
                </button>
                <button
                  type="button"
                  className={`pno-pad-mode__btn ${showPadMode === 'drum' ? 'is-active' : ''}`}
                  onClick={() => setShowPadMode('drum')}
                >
                  DRUM
                </button>
              </div>
              <button
                type="button"
                className={`pno-seq-run ${seqOn ? 'is-on' : ''}`}
                onClick={() => setSeqOn((v) => !v)}
                title={seqOn ? 'Ferma sequencer' : 'Avvia sequencer'}
                aria-label={seqOn ? 'Ferma sequencer' : 'Avvia sequencer'}
              >
                {seqOn ? <Square size={9} /> : <Play size={9} />}
                16 STEP
              </button>
            </div>

            <div
              className={`pno-pad-grid ${showPadMode === 'drum' ? 'is-drum' : ''}`}
              role="group"
              aria-label={showPadMode === 'seq' ? 'Step Sequencer 16 step' : 'Drum Pads RGB'}
            >
              {showPadMode === 'seq' ? (
                seqSteps.map((step, index) => (
                  <button
                    key={index}
                    type="button"
                    className={`pno-pad ${step.on ? 'is-on' : ''} ${currentStep === index ? 'is-current' : ''}`}
                    style={{ ['--pad-hue' as string]: `${(index * 22.5) % 360}` }}
                    onClick={() => setSeqSteps((prev) => prev.map((item, i) => (i === index ? { ...item, on: !item.on } : item)))}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setSeqSteps((prev) => prev.map((item, i) => (
                        i === index ? { ...item, offsetIndex: (item.offsetIndex + 1) % SEQ_OFFSETS.length } : item
                      )));
                    }}
                    aria-pressed={step.on}
                    title={`Step ${index + 1} · ${noteName(seqRoot + SEQ_OFFSETS[step.offsetIndex])}`}
                  >
                    <span className="pno-pad__num">{index + 1}</span>
                  </button>
                ))
              ) : (
                HARDWARE_PADS.map((pad) => (
                  <button
                    key={pad.id}
                    type="button"
                    className={`pno-pad pno-pad--drum ${activePad === pad.id - 1 ? 'is-hit' : ''}`}
                    style={{ ['--pad-hue' as string]: `${(pad.id - 1) * 38}` }}
                    onPointerDown={(e) => { e.preventDefault(); handlePadPress(pad.note, pad.id - 1); }}
                    onPointerUp={() => handlePadRelease(pad.id - 1)}
                    onPointerLeave={() => handlePadRelease(pad.id - 1)}
                    onPointerCancel={() => handlePadRelease(pad.id - 1)}
                    aria-label={`Drum Pad ${pad.label}`}
                  >
                    <span className="pno-pad__label">{pad.label}</span>
                  </button>
                ))
              )}
            </div>

            <div className="pno-btns">
              <button type="button" className="pno-btn" onClick={() => setOctave((v) => clamp(v - 1, 1, 6))} aria-label="Octave Down">OCT −</button>
              <button type="button" className="pno-btn" onClick={() => setOctave((v) => clamp(v + 1, 1, 6))} aria-label="Octave Up">OCT +</button>
              <button
                type="button"
                className={`pno-btn ${sustain ? 'is-active' : ''}`}
                onClick={() => setSustain((v) => !v)}
                aria-label="Sustain"
              >
                SUSTAIN
              </button>
              <button
                type="button"
                className={`pno-btn ${arpOn ? 'is-active' : ''}`}
                onClick={() => setArpOn((v) => !v)}
                aria-label="Arpeggiator"
              >
                ARP
              </button>
            </div>

            {/* Nuove manopole: GLIDE, UNISON, ARP DIVISION, ARP PATTERN */}
            <div className="pno-knobs pno-knobs--extra">
              <PnoKnob
                label="GLIDE"
                value={Math.round(glide * 100)}
                min={0}
                max={100}
                step={1}
                unit="%"
                onChange={(v) => setGlide(v / 100)}
                compact
              />
              <PnoKnob
                label="UNISON"
                value={Math.round(unison * 100)}
                min={0}
                max={100}
                step={1}
                unit="%"
                onChange={(v) => setUnison(v / 100)}
                compact
              />
              <div className="pno-knob pno-knob--select" role="group" aria-label="Arpeggiator Division">
                <div className="pno-knob__label">ARP DIV</div>
                <select
                  className="pno-select"
                  value={arpDivision}
                  onChange={(e) => setArpDivision(e.target.value as '8' | '16' | '32')}
                  aria-label="Arpeggiator division"
                >
                  <option value="8">1/8</option>
                  <option value="16">1/16</option>
                  <option value="32">1/32</option>
                </select>
              </div>
              <div className="pno-knob pno-knob--select" role="group" aria-label="Arpeggiator Pattern">
                <div className="pno-knob__label">ARP MODE</div>
                <select
                  className="pno-select"
                  value={arpPattern}
                  onChange={(e) => setArpPattern(e.target.value as typeof ARP_PATTERNS[number]['id'])}
                  aria-label="Arpeggiator pattern"
                >
                  {ARP_PATTERNS.map((p) => (
                    <option key={p.id} value={p.id}>{p.icon} {p.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* CENTRO: Oscilloscopio 4 modalità + Banchi strumentali + 4 Manopole + Mini-EQ */}
        <section className="pno-section pno-center" aria-label="Display e banchi strumentali">
          <div className="pno-scope">
            <div className="pno-scope__head">
              <span className="pno-scope__title">OSCILLOSCOPIO</span>
              <span className="pno-scope__preset">{preset.label}</span>
              <span className="pno-scope__group">{preset.group}</span>
              <div className="pno-scope__mode-select" role="group" aria-label="Oscilloscope Mode">
                {SCOPE_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    className={`pno-scope-mode-btn ${scopeMode === mode.id ? 'is-active' : ''}`}
                    onClick={() => setScopeMode(mode.id)}
                    title={mode.label}
                    aria-pressed={scopeMode === mode.id}
                  >
                    <mode.icon size={11} />
                    <span className="pno-scope-mode-text">{mode.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <canvas ref={scopeCanvasRef} className="pno-scope__canvas" aria-hidden />
          </div>

          <div className="pno-banks" role="group" aria-label="Instrument Banks">
            {INSTRUMENT_BANKS.map((bank, index) => (
              <button
                key={bank.id}
                type="button"
                className={`pno-bank ${presetId === bank.id ? 'is-active' : ''}`}
                onClick={() => selectPreset(bank.id)}
                aria-pressed={presetId === bank.id}
                title={bank.label}
              >
                <span className="pno-bank__num">{String(index + 1).padStart(2, '0')}</span>
                <span className="pno-bank__label">{bank.label}</span>
              </button>
            ))}
          </div>

          <div className="pno-center-bottom">
            <div className="pno-knobs">
              <PnoKnob label="VOLUME" value={volume} min={0} max={100} step={1} unit="%" onChange={setVolume} />
              <PnoKnob
                label="SUSTAIN"
                value={Math.round(adsr.sustain * 100)}
                min={0}
                max={100}
                step={1}
                unit="%"
                onChange={(v) => setAdsr((p) => ({ ...p, sustain: v / 100 }))}
              />
              <PnoKnob label="VELOCITY" value={velocity} min={0} max={100} step={1} unit="%" onChange={setVelocity} />
              <PnoKnob label="CUTOFF" value={cutoff} min={0} max={100} step={1} unit="%" onChange={setCutoff} />
            </div>

            <div className="pno-eq" aria-label="Mini EQ 3 bande">
              {(['high', 'mid', 'low'] as const).map((band) => (
                <label key={band} className="pno-eq__band">
                  <span className="pno-eq__label">{band === 'low' ? 'LOW' : band === 'mid' ? 'MID' : 'HIGH'}</span>
                  <input
                    type="range"
                    className="pno-eq__slider"
                    min={-12}
                    max={12}
                    step={1}
                    value={eq[band]}
                    onChange={(e) => setEq((prev) => ({ ...prev, [band]: Number(e.target.value) }))}
                    aria-label={`EQ ${band}`}
                  />
                  <span className="pno-eq__value">{eq[band] > 0 ? `+${eq[band]}` : eq[band]}</span>
                </label>
              ))}
            </div>
          </div>
        </section>

        {/* DESTRA: Mini-Jog 3D + FX controlli */}
        <section className="pno-section pno-right" aria-label="Mini jog e effetti">
          <div className="pno-jog-col">
            <div
              className={`pno-mini-jog ${jogLoop ? 'is-looping' : ''}`}
              onPointerDown={onJogDown}
              onPointerMove={onJogMove}
              onPointerUp={onJogUp}
              onPointerCancel={onJogUp}
              role="application"
              aria-label="Mini jog wheel loop e scratch"
            >
              <div className="pno-mini-jog__housing" aria-hidden />
              <div className="pno-mini-jog__rim" aria-hidden />
              <div className="pno-mini-jog__rotor" style={{ transform: `rotate(${jogAngle}deg)` }}>
                <div className="pno-mini-jog__grooves" aria-hidden />
                <div className="pno-mini-jog__notch" aria-hidden />
              </div>
              <div className="pno-mini-jog__led" aria-hidden />
              <button
                type="button"
                className="pno-mini-jog__hit"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setJogLoop((v) => !v);
                }}
                aria-label={jogLoop ? 'Ferma loop' : 'Avvia loop'}
                title={jogLoop ? 'Ferma loop' : 'Loop / Scratch'}
              />
            </div>
            <div className="pno-jog-meta">
              <span>MINI-JOG</span>
              <strong>{jogLoop ? 'LOOP ON' : 'SCRATCH'}</strong>
            </div>
            <div className="pno-mic-row">
              <button
                type="button"
                className={`pno-mini-btn ${micReady ? 'is-active' : ''}`}
                onClick={() => void toggleMic()}
                title={micReady ? 'Disattiva microfono' : 'Attiva microfono'}
              >
                {micReady ? <Mic size={9} /> : <MicOff size={9} />} MIC
              </button>
              <button
                type="button"
                className={`pno-mini-btn ${vocoder ? 'is-active' : ''}`}
                onClick={() => void toggleVocoder()}
                title="Vocoder / Voice FX"
              >
                VOCODER
              </button>
            </div>
            {micError && <div className="pno-mic-error">{micError}</div>}
          </div>

          <div className="pno-fx-grid">
            {fxControls.map((control) => (
              <PnoKnob
                key={control.id}
                label={control.label}
                value={control.value}
                min={0}
                max={100}
                step={1}
                unit="%"
                compact
                onChange={control.onChange}
              />
            ))}
          </div>
        </section>
      </header>

      {/* ===== TASTIERA MUSICALE 3D FOTOREALISTICA (~52%) ===== */}
      <main className="pno-keyboard-section" role="region" aria-label="Musical Keyboard">
        <div className="pno-keys-3d" aria-label="Multi-octave touch keyboard">
          {/* Cornice display in vetro scuro incassato */}
          <div className="pno-display-frame" aria-hidden>
            <div className="pno-status-leds" aria-hidden />
          </div>
          {whiteKeys.map((midi) => (
            <div
              key={midi}
              className={`pno-key-white-3d ${downKeys.has(midi) ? 'is-down' : ''}`}
              role="button"
              aria-label={noteName(midi)}
              onPointerDown={(e) => handleKeyPointerDown(e, midi)}
              onPointerUp={() => handleKeyPointerUp(midi)}
              onPointerEnter={(e) => handleKeyPointerEnter(e, midi)}
              onPointerLeave={handleKeyPointerLeave}
              onPointerCancel={() => handleKeyPointerCancel(midi)}
              style={{ cursor: 'grab' }}
            >
              <div className="pno-key-white-3d__top">
                <span className="pno-key-note">{noteName(midi)}</span>
              </div>
              <div className="pno-key-white-3d__front" />
              <div className="pno-key-white-3d__side" />
            </div>
          ))}
          {blackKeys.map(({ midi, leftPct }) => (
            <div
              key={midi}
              className={`pno-key-black-3d ${downKeys.has(midi) ? 'is-down' : ''}`}
              style={{ left: `${leftPct}%`, cursor: 'grab' }}
              role="button"
              aria-label={noteName(midi)}
              onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); handleKeyPointerDown(e, midi); }}
              onPointerUp={(e) => { e.stopPropagation(); handleKeyPointerUp(midi); }}
              onPointerEnter={(e) => { e.stopPropagation(); handleKeyPointerEnter(e, midi); }}
              onPointerLeave={(e) => { e.stopPropagation(); handleKeyPointerLeave(); }}
              onPointerCancel={() => handleKeyPointerCancel(midi)}
            >
              <div className="pno-key-black-3d__top">
                <span className="pno-key-note">{noteName(midi)}</span>
              </div>
              <div className="pno-key-black-3d__front" />
              <div className="pno-key-black-3d__side" />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
