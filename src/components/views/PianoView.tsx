/**
 * Vista PIANO / ARRANGER ridisegnata come sintetizzatore hardware fisico
 * in un'unica schermata (100vw x 100vh, nessuna scrollbar verticale),
 * stile workstation Yamaha YAVA 5:
 *
 *  - Fianchetti laterali legno mogano / alluminio spazzolato con viti
 *  - Pannello frontale metallo scuro spazzolato
 *  - Display OLED incassato (oscilloscopio + accordi live)
 *  - Manopole 3D con ghiera zigrinata e tacca LED ruotante
 *  - Ruote fisiche PITCH BEND e MODULATION, Joystick X/Y
 *  - 16 Drum Pads in silicone retroilluminati stile MPC
 *  - Moduli in un'unica schermata: OSC 1/2/3, SUB·NOISE·RING, AMP ENV,
 *    FILTER ENV, FILTER NETWORK (F1-F4, CUTOFF, RES), FEEDBACK LOOPS,
 *    MACROS M1-M4, RIBBON, ARRANGER BAND (12 stili + PLAY/SYNC),
 *    REC LOOP -> DECK A/B
 *  - Tastiera fisica 3D sempre visibile in basso (tasti avorio lucido +
 *    neri ebano smussati, nessuna scroll)
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { useConsole } from '@/context/ConsoleContext';
import {
  usePiano,
  type ArpPattern,
  type ArpRate,
  type ChordType,
  type HarmonyMode,
  type LayerMode,
  type MultiPadId,
  type PianoMode,
  type ScaleType,
} from '@/context/PianoContext';
import { PianoKeyboard } from '@/components/rack/PianoKeyboard';
import { Knob } from '@/components/controls/Knob';
import { DECK_ACCENTS } from '@/components/deck/DeckPanel';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { useIsPhone } from '@/hooks/useMediaQuery';
import { ARRANGER_SECTIONS, ARRANGER_STYLES } from '@/engine/Arranger';
import type { DJEngine } from '@/engine/DJEngine';
import type { PianoTimbre } from '@/engine/PianoSynth';
import type { SamplerId } from '@/engine/Sampler';

const TIMBRES: Array<{ id: PianoTimbre; label: string }> = [
  { id: 'grand', label: 'Grand Piano' },
  { id: 'electric', label: 'Electric EP' },
  { id: 'bright', label: 'Bright Synth' },
  { id: 'organ', label: 'Organ' },
  { id: 'strings', label: 'Strings' },
  { id: 'bass', label: 'Synth Bass' },
];

const MODES: Array<{ id: PianoMode; label: string }> = [
  { id: 'keys', label: 'KEYS' },
  { id: 'chord', label: 'CHORD' },
  { id: 'arp', label: 'ARP' },
];

const LAYER_MODES: Array<{ id: LayerMode; label: string }> = [
  { id: 'single', label: 'SINGLE' },
  { id: 'dual', label: 'DUAL' },
  { id: 'split', label: 'SPLIT' },
];

interface DrumPadDef {
  id: SamplerId;
  label: string;
  color: string;
}

const DRUM_PADS: DrumPadDef[] = [
  { id: 'kick', label: 'KICK', color: '#ccff00' },
  { id: 'kickHard', label: 'KICK+', color: '#b4ff00' },
  { id: 'kickSnare', label: 'SNARE', color: '#00f5ff' },
  { id: 'kickClap', label: 'SNARE+', color: '#5eead4' },
  { id: 'clap', label: 'CLAP', color: '#22d3ee' },
  { id: 'hihat1', label: 'HAT', color: '#a3e635' },
  { id: 'hihat2', label: 'HAT 2', color: '#facc15' },
  { id: 'hihat3', label: 'HAT 3', color: '#fb923c' },
  { id: 'hihat4', label: 'OPEN HAT', color: '#f472b6' },
  { id: 'riser', label: 'RISER', color: '#c084fc' },
  { id: 'drop', label: 'DROP', color: '#ff1e56' },
  { id: 'spin', label: 'SPIN', color: '#60a5fa' },
  { id: 'laser', label: 'LASER', color: '#e879f9' },
  { id: 'voxHey', label: 'HEY', color: '#5eead4' },
  { id: 'voxYeah', label: 'YEAH', color: '#fde047' },
  { id: 'airhorn', label: 'AIRHORN', color: '#ff6a00' },
];

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

type PhonePianoPanel = 'display' | 'arranger' | 'controls' | 'pads' | 'loop';

const PHONE_PIANO_TABS: Array<{ id: PhonePianoPanel; label: string; accent: string }> = [
  { id: 'display', label: 'DISPLAY', accent: 'var(--deck-b)' },
  { id: 'arranger', label: 'ARRANGER', accent: 'var(--deck-a)' },
  { id: 'controls', label: 'CONTROLLI', accent: 'var(--deck-a)' },
  { id: 'pads', label: 'PADS', accent: 'var(--deck-b)' },
  { id: 'loop', label: 'LOOP', accent: 'rgb(var(--neon-red))' },
];

const HARMONY_MODES: Array<{ id: HarmonyMode; label: string }> = [
  { id: 'off', label: 'OFF' },
  { id: '2', label: '2 VOCI' },
  { id: '3', label: '3 VOCI' },
];

const ARP_PATTERN_LABELS: Array<{ id: ArpPattern; label: string }> = [
  { id: 'up', label: 'UP' },
  { id: 'down', label: 'DOWN' },
  { id: 'updown', label: 'UP/DOWN' },
  { id: 'random', label: 'RANDOM' },
];

const ARP_RATE_LABELS: ArpRate[] = ['1/8', '1/16', '1/32'];

const MULTI_PADS: Array<{ id: MultiPadId; label: string; desc: string; color: string }> = [
  { id: 'riff1', label: 'RIFF 1', desc: 'Riff melodico 8 step', color: '#39ff14' },
  { id: 'brassHit', label: 'BRASS HIT', desc: 'Stab accordale', color: '#ffb300' },
  { id: 'synthArp', label: 'SYNTH ARP', desc: 'Arpeggio 16 step', color: '#00f5ff' },
  { id: 'percGroove', label: 'PERC GROOVE', desc: 'Groove percussivo', color: '#ff3131' },
];

function midiName(midi: number): string {
  return `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}

/* ------------------------------------------------------------------ */
/* Riconoscimento accordi live                                        */
/* ------------------------------------------------------------------ */

interface ChordDef {
  name: string;
  intervals: number[];
  format: (root: string) => string;
}

const CHORD_DEFS: ChordDef[] = [
  { name: 'maj7', intervals: [0, 4, 7, 11], format: (r) => `${r}maj7` },
  { name: 'm7', intervals: [0, 3, 7, 10], format: (r) => `${r}m7` },
  { name: '7', intervals: [0, 4, 7, 10], format: (r) => `${r}7` },
  { name: 'm7b5', intervals: [0, 3, 6, 10], format: (r) => `${r}m7b5` },
  { name: 'dim7', intervals: [0, 3, 6, 9], format: (r) => `${r}dim7` },
  { name: '6', intervals: [0, 4, 7, 9], format: (r) => `${r}6` },
  { name: 'm6', intervals: [0, 3, 7, 9], format: (r) => `${r}m6` },
  { name: 'major', intervals: [0, 4, 7], format: (r) => `${r} Major` },
  { name: 'minor', intervals: [0, 3, 7], format: (r) => `${r}m` },
  { name: 'dim', intervals: [0, 3, 6], format: (r) => `${r}dim` },
  { name: 'aug', intervals: [0, 4, 8], format: (r) => `${r}aug` },
  { name: 'sus4', intervals: [0, 5, 7], format: (r) => `${r}sus4` },
  { name: 'sus2', intervals: [0, 2, 7], format: (r) => `${r}sus2` },
  { name: '5', intervals: [0, 7], format: (r) => `${r}5` },
];

function detectChord(notes: Iterable<number>): string | null {
  const pcs = new Set<number>();
  for (const n of notes) pcs.add(((n % 12) + 12) % 12);
  if (pcs.size === 0) return null;
  if (pcs.size === 1) {
    const only = Array.from(pcs)[0];
    return NOTE_NAMES[only];
  }
  let best: { score: number; label: string; size: number } | null = null;
  for (let root = 0; root < 12; root += 1) {
    for (const def of CHORD_DEFS) {
      const chordPcs = new Set(def.intervals.map((iv) => (root + iv) % 12));
      if (!pcs.has(root)) continue;
      let matched = 0;
      let missing = 0;
      for (const pc of chordPcs) {
        if (pcs.has(pc)) matched += 1;
        else missing += 1;
      }
      let extras = 0;
      for (const pc of pcs) if (!chordPcs.has(pc)) extras += 1;
      const required = Math.min(2, chordPcs.size);
      if (matched < required) continue;
      const score = matched * 10 - missing * 7 - extras * 5 + (missing === 0 && extras === 0 ? 6 : 0);
      if (!best || score > best.score || (score === best.score && chordPcs.size > best.size)) {
        best = { score, label: def.format(NOTE_NAMES[root]), size: chordPcs.size };
      }
    }
  }
  return best && best.score > 0 ? best.label : null;
}

/* ------------------------------------------------------------------ */
/* Display OLED: oscilloscopio neon real-time + accordo live          */
/* ------------------------------------------------------------------ */

function LiveDisplay({
  engine,
  activeNotes,
  transpose,
  accent,
}: {
  engine: DJEngine;
  activeNotes: Set<number>;
  transpose: number;
  accent: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dimsRef = useRef({ w: 0, h: 0, dpr: 1 });
  const colorRef = useRef({ a: '#ccff00', b: '#00f5ff' });
  const peakSmoothRef = useRef(0);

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
      const style = getComputedStyle(canvas);
      const a = style.getPropertyValue('--deck-a').trim();
      const b = style.getPropertyValue('--deck-b').trim();
      if (a) colorRef.current.a = a;
      if (b) colorRef.current.b = b;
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

  const waveRef = useRef<Float32Array>(new Float32Array(128));

  useAnimationFrame((delta, elapsed) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h, dpr } = dimsRef.current;
    if (w <= 1 || h <= 1) return;

    const buf = waveRef.current;
    const peak = engine.getMasterWaveform(buf);
    const dt = Math.min(64, Math.max(4, delta));
    peakSmoothRef.current += (peak - peakSmoothRef.current) * Math.min(1, dt / 120);
    const smooth = peakSmoothRef.current;
    const neonA = colorRef.current.a;
    const neonB = colorRef.current.b;
    const t = elapsed / 1000;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#04070a');
    bg.addColorStop(0.5, '#070b12');
    bg.addColorStop(1, '#020407');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
    glow.addColorStop(0, `rgba(0,245,255,${0.05 + smooth * 0.18})`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.055)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i += 1) {
      const x = (w * i) / 6;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let i = 1; i < 4; i += 1) {
      const y = (h * i) / 4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Waveform.
    ctx.beginPath();
    ctx.strokeStyle = neonA;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    const slice = w / buf.length;
    let started = false;
    for (let i = 0; i < buf.length; i += 1) {
      const x = i * slice;
      const y = h / 2 + buf[i] * (h * 0.35) * smooth;
      if (!started) { ctx.moveTo(x, y); started = true; }
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Accordo live.
    const active = Array.from(activeNotes);
    const chord = detectChord(active);
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.max(10, Math.round(h * 0.16))}px 'JetBrains Mono', monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(chord ?? '-', w - 8, h * 0.62);
    ctx.font = `${Math.max(8, Math.round(h * 0.09))}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillText(`TRANSPOSE ${transpose > 0 ? '+' : ''}${transpose}`, w - 8, h * 0.82);
  });

  return (
    <div className="hw-oled flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center p-2">
      <div className="flex min-h-0 w-full min-w-0 items-center justify-between gap-2 px-2">
        <span className="text-[8px] font-bold tracking-wider text-white/55">OSCILLOSCOPIO</span>
        <span className="text-[8px] font-bold tracking-wider text-white/55">LIVE</span>
      </div>
      <canvas ref={canvasRef} className="flex-1 w-full" />
      <div className="mt-1 flex min-h-0 min-w-0 items-center justify-center gap-2 px-2">
        <span className={`text-[9px] font-bold text-white/80 ${chordColor(accent)}`}>
          {Array.from(activeNotes).length} VOCI
        </span>
      </div>
    </div>
  );
}

function chordColor(accent: string): string {
  return `color: ${accent};`;
}

/* ------------------------------------------------------------------ */
/* Joystick X/Y fisico metallico                                       */
/* ------------------------------------------------------------------ */

function Joystick({
  pitchBend,
  cutoff,
  accent,
  onPitch,
  onCutoff,
}: {
  pitchBend: number;
  cutoff: number;
  accent: string;
  onPitch: (value: number) => void;
  onCutoff: (value: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const x = (pitchBend + 1) / 2; // 0..1
  const y = Math.max(0, Math.min(1, (cutoff - 300) / (14000 - 300)));

  const setFromPointer = (clientX: number, clientY: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (rect.bottom - clientY) / rect.height));
    onPitch(nx * 2 - 1);
    onCutoff(300 + ny * (14000 - 300));
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingRef.current = true;
    setFromPointer(event.clientX, event.clientY);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    setFromPointer(event.clientX, event.clientY);
  };
  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // capture gia rilasciata
    }
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-col items-center gap-1.5">
      <div className="hw-joy-readout text-center leading-tight">
        <div className="hw-knob-label">JOYSTICK X/Y</div>
        <div className="readout text-[9px] text-white/65">
          PITCH {pitchBend >= 0 ? '+' : ''}
          {Math.round(pitchBend * 200)}c
        </div>
        <div className="readout text-[9px] text-white/65">
          CUT {cutoff >= 1000 ? `${(cutoff / 1000).toFixed(1)}k` : Math.round(cutoff)} Hz
        </div>
      </div>
      <div
        ref={trackRef}
        role="slider"
        aria-label="Joystick X/Y - pitch bend e cutoff"
        aria-valuemin={-1}
        aria-valuemax={1}
        aria-valuenow={Math.round(pitchBend * 100) / 100}
        tabIndex={0}
        title="Joystick X/Y: trascina per pitch bend (X) e cutoff (Y), doppio click per reset"
        className="hw-joystick"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => {
          onPitch(0);
          onCutoff(6500);
        }}
      >
        <div className="hw-grid-cross" />
        <div
          className="hw-joystick-stick absolute"
          style={{
            left: `calc(${x * 100}% - 17px)`,
            top: `calc(${(1 - y) * 100}% - 17px)`,
            boxShadow: `0 0 12px -2px ${accent}, inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -3px 6px rgba(0,0,0,0.8), 0 4px 10px -2px rgba(0,0,0,0.85)`,
          }}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ribbon "Pink Floyd": X = pitch bend, Y = overdrive + filtro          */
/* ------------------------------------------------------------------ */

function FuzzRibbon({
  pitchBend,
  distortion,
  cutoff,
  accent,
  onPitch,
  onDistortion,
  onCutoff,
}: {
  pitchBend: number;
  distortion: number;
  cutoff: number;
  accent: string;
  onPitch: (value: number) => void;
  onDistortion: (amount: number) => void;
  onCutoff: (hz: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const cutoffBeforeRef = useRef(cutoff);
  const [touch, setTouch] = useState<{ x: number; y: number } | null>(null);

  const resetRibbon = () => {
    pointerIdRef.current = null;
    setTouch(null);
    // Rilascio: pitch torna al centro, fuzz spento, cutoff ripristinato.
    onPitch(0);
    onDistortion(0);
    onCutoff(cutoffBeforeRef.current);
  };

  const applyFromPointer = (clientX: number, clientY: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)); // 0 = alto
    setTouch({ x: nx, y: ny });
    // X → pitch bend (±200 cents).
    onPitch(nx * 2 - 1);
    // Y → overdrive WaveShaper (alto = massimo) + apertura del filtro lowpass.
    const drive = 1 - ny;
    onDistortion(drive);
    onCutoff(800 + Math.pow(drive, 1.35) * 12200);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    cutoffBeforeRef.current = cutoff;
    pointerIdRef.current = event.pointerId;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // capture non disponibile
    }
    applyFromPointer(event.clientX, event.clientY);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    applyFromPointer(event.clientX, event.clientY);
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    const id = event.pointerId;
    resetRibbon();
    try {
      event.currentTarget.releasePointerCapture(id);
    } catch {
      // capture gia rilasciata
    }
  };

  const dotX = touch ? touch.x : (pitchBend + 1) / 2;
  const dotY = touch ? touch.y : 1 - distortion;

  return (
    <div
      ref={trackRef}
      className={`hw-fuzz-ribbon${touch ? ' active' : ''}`}
      style={{ '--fuzz-accent': accent } as CSSProperties}
      role="slider"
      aria-label="Ribbon Pink Floyd: X pitch bend, Y overdrive e filtro"
      aria-valuemin={-1}
      aria-valuemax={1}
      aria-valuenow={Math.round(pitchBend * 100) / 100}
      tabIndex={0}
      title="Ribbon Pink Floyd: trascina in orizzontale per il pitch bend, in verticale per overdrive (WaveShaper) e filtro. Rilascia per tornare pulito."
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={(event) => {
        if (pointerIdRef.current === event.pointerId) resetRibbon();
      }}
    >
      <div className="hw-fuzz-ribbon-glow" />
      <span className="hw-fuzz-ribbon-label">
        PINK FLOYD FUZZ
        <span className="hw-fuzz-ribbon-hint">X BEND · Y DRIVE/FILTER</span>
      </span>
      <span className="hw-fuzz-ribbon-readout readout">
        DRIVE {Math.round(distortion * 100)}% · CUT{' '}
        {cutoff >= 1000 ? `${(cutoff / 1000).toFixed(1)}k` : Math.round(cutoff)} · BEND{' '}
        {pitchBend >= 0 ? '+' : ''}
        {Math.round(pitchBend * 200)}c
      </span>
      <span
        className="hw-fuzz-ribbon-dot"
        style={{
          left: `calc(${dotX * 100}% + ${(0.5 - dotX) * 16}px)`,
          top: `calc(${dotY * 100}% + ${(0.5 - dotY) * 16}px)`,
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Wheel: pitch bend (a molla) e modulation                            */
/* ------------------------------------------------------------------ */

function Wheel({
  label,
  value,
  min,
  max,
  defaultValue,
  accent,
  onChange,
  format,
  springBack = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue: number;
  accent: string;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  springBack?: boolean;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const normalized = Math.max(0, Math.min(1, (value - min) / (max - min)));

  const setFromPointer = (clientY: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = 1 - (clientY - rect.top) / rect.height;
    const clamped = Math.max(0, Math.min(1, ratio));
    onChange(min + clamped * (max - min));
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingRef.current = true;
    setFromPointer(event.clientY);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    setFromPointer(event.clientY);
  };
  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // capture gia rilasciata
    }
    if (springBack) onChange(defaultValue);
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-col items-center gap-1 no-select">
      <div
        ref={trackRef}
        role="slider"
        aria-label={label}
        aria-orientation="vertical"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Math.round(value * 100) / 100}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => onChange(defaultValue)}
        onKeyDown={(event) => {
          const step = (max - min) / 20;
          if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
            event.preventDefault();
            onChange(Math.min(max, value + step));
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
            event.preventDefault();
            onChange(Math.max(min, value - step));
          }
        }}
        className="hw-wheel"
        style={{ ['--wheel-accent' as string]: accent }}
      >
        <div className="hw-wheel-slot">
          <div
            className="hw-wheel-fill"
            style={{
              height: `${normalized * 100}%`,
              background: springBack
                ? `linear-gradient(0deg, ${accent}, transparent)`
                : `linear-gradient(0deg, ${accent}, color-mix(in srgb, ${accent} 35%, transparent))`,
            }}
          />
          <div className="hw-wheel-thumb" style={{ bottom: `calc(${normalized * 100}% - 8px)` }} />
        </div>
      </div>
      <span className="hw-knob-label">{label}</span>
      {format && <span className="hw-knob-readout readout">{format(value)}</span>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Vista principale                                                    */
/* ------------------------------------------------------------------ */

export function PianoView() {
  const { setView, engine } = useConsole();
  const {
    octave,
    setOctave,
    timbre,
    setTimbre,
    layerTimbre,
    setLayerTimbre,
    volume,
    setVolume,
    sustain,
    setSustain,
    mode,
    setMode,
    chordType,
    setChordType,
    layerMode,
    setLayerMode,
    layerOctave,
    setLayerOctave,
    splitPoint,
    setSplitPoint,
    cutoff,
    setCutoff,
    resonance,
    setResonance,
    reverb,
    setReverb,
    delay,
    setDelay,
    pitchBend,
    setPitchBend,
    modulation,
    setModulation,
    distortion,
    setDistortion,
    activeNotes,
    transpose,
    setTranspose,
    scaleLock,
    setScaleLock,
    scaleRoot,
    setScaleRoot,
    scaleType,
    setScaleType,
    harmony,
    setHarmony,
    arpPattern,
    setArpPattern,
    arpRate,
    setArpRate,
    triggerMultiPad,
    allOff,
    arrangerStyle,
    setArrangerStyle,
    arrangerSection,
    setArrangerSection,
    arrangerBpm,
    setArrangerBpm,
    arrangerPlaying,
    toggleArranger,
    arrangerSyncStart,
    setArrangerSyncStart,
    arrangerStep,
    arrangerSteps,
    toggleArrangerStep,
    trackMix,
    setTrackMix,
    syncArrangerToDeck,
    loopRecording,
    loopEventsCount,
    loopPreviewing,
    loopStatus,
    includeArranger,
    setIncludeArranger,
    toggleLoopRecording,
    toggleLoopPreview,
    clearLoop,
    sendLoopToDeck,
    playDrum,
  } = usePiano();

  const style = ARRANGER_STYLES.find((s) => s.id === arrangerStyle) ?? ARRANGER_STYLES[0];
  const accent = style.accent;

  // Smartphone: layout a scheda singola con pannello superiore compatto e
  // tastiera 100% visibile; tablet/desktop restano sulla griglia completa.
  const isPhone = useIsPhone();
  const [phonePanel, setPhonePanel] = useState<PhonePianoPanel>('arranger');
  const phoneCellStyle = (id: PhonePianoPanel): CSSProperties | undefined =>
    isPhone && phonePanel !== id ? { display: 'none' } : undefined;

  // Flash dei drum pad.
  const [activePad, setActivePad] = useState<SamplerId | null>(null);
  const padTimerRef = useRef<number | null>(null);
  const triggerPad = useCallback(
    (pad: DrumPadDef) => {
      playDrum(pad.id);
      setActivePad(pad.id);
      if (padTimerRef.current !== null) window.clearTimeout(padTimerRef.current);
      padTimerRef.current = window.setTimeout(() => {
        setActivePad((current) => (current === pad.id ? null : current));
      }, 150);
    },
    [playDrum],
  );

  // Flash dei Multi-Pad.
  const [activeMultiPad, setActiveMultiPad] = useState<MultiPadId | null>(null);
  const multiPadTimerRef = useRef<number | null>(null);
  const fireMultiPad = useCallback(
    (id: MultiPadId) => {
      triggerMultiPad(id);
      setActiveMultiPad(id);
      if (multiPadTimerRef.current !== null) window.clearTimeout(multiPadTimerRef.current);
      multiPadTimerRef.current = window.setTimeout(() => {
        setActiveMultiPad((current) => (current === id ? null : current));
      }, 220);
    },
    [triggerMultiPad],
  );
  useEffect(
    () => () => {
      if (padTimerRef.current !== null) window.clearTimeout(padTimerRef.current);
      if (multiPadTimerRef.current !== null) window.clearTimeout(multiPadTimerRef.current);
    },
    [],
  );

  const activeAccent = (on: boolean): CSSProperties | undefined =>
    on
      ? {
          background: accent,
          borderColor: accent,
          color: 'var(--on-accent)',
          boxShadow: `0 0 12px -4px ${accent}`,
        }
      : undefined;

  return (
    <div
      className={`hw-workstation flex h-full max-h-[100dvh] min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-ink-950 text-white ${
        isPhone ? 'phone-piano' : ''
      }`}
    >
      {/* Fianchetti laterali in mogano lucido con viti */}
      <aside className="hw-cheek left" aria-hidden="true">
        <span className="hw-cheek-screw" style={{ top: 16 }} />
        <span className="hw-cheek-screw" style={{ top: '50%', marginTop: -6 }} />
        <span className="hw-cheek-screw" style={{ bottom: 16 }} />
      </aside>
      <aside className="hw-cheek right" aria-hidden="true">
        <span className="hw-cheek-screw" style={{ top: 16 }} />
        <span className="hw-cheek-screw" style={{ top: '50%', marginTop: -6 }} />
        <span className="hw-cheek-screw" style={{ bottom: 16 }} />
      </aside>

      <div className="hw-workstation-inner flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Header hardware */}
        <header
          className={`hw-mainbar relative z-10 flex min-h-0 min-w-0 shrink-0 items-center border-b border-black/70 bg-gradient-to-b from-[#1e2022] to-[#111214] shadow-[0_1px_0_rgba(255,255,255,0.06)] ${
            isPhone ? 'h-8 gap-1.5 px-1.5' : 'gap-3 px-3'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              allOff();
              setView('decks');
            }}
            className={`hw-pad3d hw-piano-back flex items-center gap-1.5 font-bold tracking-wider text-white/70 hover:text-white ${
              isPhone ? 'px-1.5 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[11px]'
            }`}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="m15 18-6-6 6-6" />
            </svg>
            {isPhone ? '2-DECK' : '2-DECK PRO'}
          </button>
          <div className="flex min-h-0 min-w-0 items-center gap-2">
            <span className={`font-display font-bold tracking-wide text-white ${isPhone ? 'text-[11px] whitespace-nowrap' : 'text-[14px]'}`}>
              PIANO <span className="text-decka">/ ARRANGER</span>
            </span>
            {!isPhone && (
              <span className="hidden rounded border border-decka/30 bg-decka/10 px-1.5 py-0.5 text-[8px] font-extrabold tracking-widest text-decka md:inline">
                HARDWARE WORKSTATION
              </span>
            )}
          </div>
          <div className="min-h-0 min-w-0 flex-1" />
          {isPhone ? (
            /* Smartphone: stepper ottava compatto sempre a portata di pollice */
            <div className="flex shrink-0 items-center gap-1 rounded border border-white/10 bg-black/35 px-0.5">
              <button
                type="button"
                onClick={() => setOctave(Math.max(0, octave - 1))}
                className="flex h-6 w-6 items-center justify-center text-[13px] font-extrabold leading-none text-white/80 active:bg-white/10"
                aria-label="Ottava precedente"
              >
                −
              </button>
              <span className="readout w-6 text-center text-[9px] font-bold text-white/85">C{octave}</span>
              <button
                type="button"
                onClick={() => setOctave(Math.min(8, octave + 1))}
                className="flex h-6 w-6 items-center justify-center text-[13px] font-extrabold leading-none text-white/80 active:bg-white/10"
                aria-label="Ottava successiva"
              >
                +
              </button>
            </div>
          ) : (
            <div className="hw-piano-volume flex min-h-0 min-w-0 items-center gap-2">
              <span className="hw-ctl-label">VOL</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                onChange={(event) => setVolume(Number(event.target.value) / 100)}
                className="h-1 w-24 cursor-pointer accent-decka"
                aria-label="Volume piano"
              />
              <span className="readout w-7 text-right text-[10px] text-white/70">{Math.round(volume * 100)}</span>
            </div>
          )}
        </header>

        {/* Smartphone: barra moduli a schede (un solo modulo visibile per volta) */}
        {isPhone && (
          <div
            className="phone-piano-tabs grid min-h-0 min-w-0 shrink-0 grid-cols-5 gap-1 border-b border-white/10 bg-[#0e0f11] px-1 py-1"
            role="tablist"
            aria-label="Moduli piano"
          >
            {PHONE_PIANO_TABS.map((tab) => {
              const active = phonePanel === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPhonePanel(tab.id)}
                  className={`flex h-6 min-w-0 items-center justify-center truncate rounded border px-0.5 text-[8px] font-extrabold tracking-wider transition ${
                    active ? '' : 'border-white/10 bg-white/5 text-white/50'
                  }`}
                  style={
                    active
                      ? {
                          background: `color-mix(in srgb, ${tab.accent} 18%, transparent)`,
                          borderColor: tab.accent,
                          color: tab.accent,
                          boxShadow: `0 0 10px -4px ${tab.accent}`,
                        }
                      : undefined
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Moduli superiori in griglia fisica 12 colonne */}
        <div className={`hw-top-grid min-h-0 min-w-0 flex-1 ${isPhone ? 'phone-piano-grid' : ''}`}>
          {/* 1) Display OLED live */}
          <section className="hw-module hw-cell-display min-h-0 min-w-0" style={phoneCellStyle('display')} aria-label="Display centrale live">
            <div className="hw-module-header min-h-0 min-w-0">
              <span className="hw-module-title">DISPLAY LIVE</span>
              <span className="hw-knob-readout text-white/35">OLED / OSC + CHORD</span>
            </div>
            <div className="hw-module-body min-h-0 min-w-0 p-1.5">
              <LiveDisplay engine={engine} activeNotes={activeNotes} transpose={transpose} accent={accent} />
            </div>
          </section>

          {/* 2) Arranger Band */}
          <section className="hw-module hw-cell-arranger min-h-0 min-w-0" style={phoneCellStyle('arranger')} aria-label="Arranger Band">
            <div className="hw-module-header min-h-0 min-w-0">
              <span className="hw-module-title">ARRANGER BAND</span>
              <div className="flex min-h-0 min-w-0 items-center gap-1.5">
                <div className="hw-ctl-step" title="Tempo arranger">
                  <span className="hw-ctl-label">BPM</span>
                  <button type="button" onClick={() => setArrangerBpm(arrangerBpm - 1)} className="hw-ctl-step-btn" aria-label="BPM meno">-</button>
                  <span className="readout w-8 text-center text-[11px] font-bold text-white">{arrangerBpm}</span>
                  <button type="button" onClick={() => setArrangerBpm(arrangerBpm + 1)} className="hw-ctl-step-btn" aria-label="BPM piu">+</button>
                </div>
                <button
                  type="button"
                  onClick={syncArrangerToDeck}
                  className="hw-ctl-btn"
                  style={{ borderColor: 'color-mix(in srgb, var(--deck-b) 45%, transparent)', color: 'var(--deck-b)', background: 'color-mix(in srgb, var(--deck-b) 8%, transparent)' }}
                  title="Allinea il BPM al deck caricato"
                >
                  SYNC DECK
                </button>
                <button
                  type="button"
                  onClick={toggleArranger}
                  className="hw-ctl-btn"
                  style={
                    arrangerPlaying
                      ? {
                          background: 'rgb(var(--neon-red))',
                          borderColor: 'rgb(var(--neon-red))',
                          color: '#fff',
                          boxShadow: '0 0 14px -3px rgb(var(--neon-red))',
                        }
                      : { background: accent, borderColor: accent, color: 'var(--on-accent)', boxShadow: `0 0 14px -4px ${accent}` }
                  }
                >
                  {arrangerPlaying ? (
                    <>
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2" /></svg>
                      STOP
                    </>
                  ) : (
                    <>
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z" /></svg>
                      PLAY
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setArrangerSyncStart(!arrangerSyncStart)}
                  className={`hw-ctl-btn ${arrangerSyncStart ? 'fluo-pulse' : ''}`}
                  style={
                    arrangerSyncStart
                      ? { background: 'var(--deck-b)', borderColor: 'var(--deck-b)', color: 'var(--on-accent)', boxShadow: '0 0 14px -4px var(--deck-b)' }
                      : { background: 'color-mix(in srgb, var(--deck-b) 8%, transparent)', borderColor: 'color-mix(in srgb, var(--deck-b) 30%, transparent)', color: 'var(--deck-b)' }
                  }
                  title="SYNC START"
                >
                  SYNC START {arrangerSyncStart ? 'ARMED' : ''}
                </button>
              </div>
            </div>
            <div className="hw-module-body hw-arranger-body min-h-0 min-w-0 gap-1.5 p-1.5">
              {/* Stili */}
              <div className="hw-ctl-row">
                <span className="hw-ctl-label w-9">STYLE</span>
                {ARRANGER_STYLES.map((s) => {
                  const active = s.id === arrangerStyle;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setArrangerStyle(s.id)}
                      className={`hw-ctl-btn ${active ? '' : ''}`}
                      style={active ? { background: s.accent, borderColor: s.accent, color: 'var(--on-accent)', boxShadow: `0 0 12px -4px ${s.accent}` } : undefined}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>

              {/* Parti */}
              <div className="hw-ctl-row">
                <span className="hw-ctl-label w-9">PART</span>
                {ARRANGER_SECTIONS.map((sec) => {
                  const active = arrangerSection === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setArrangerSection(sec.id)}
                      className="hw-ctl-btn"
                      style={
                        active
                          ? { background: `color-mix(in srgb, ${accent} 18%, transparent)`, borderColor: accent, color: accent, boxShadow: `0 0 12px -4px ${accent}` }
                          : undefined
                      }
                    >
                      {sec.label}
                    </button>
                  );
                })}
                <span className="ml-auto hidden text-[7.5px] tracking-wider text-white/30 lg:inline">
                  {arrangerSteps.filter(Boolean).length}/16 STEP ATTIVI
                </span>
              </div>

              {/* Mixer tracce + sequencer 16 step */}
              <div className="hw-arranger-adv flex min-h-0 min-w-0 flex-1 flex-wrap items-stretch gap-1.5">
                <div className="flex min-h-0 min-w-0 flex-1 basis-[170px] items-center gap-1.5 rounded-md border border-white/10 bg-black/25 px-1.5 py-0.5">
                  <div className="flex min-h-0 min-w-0 shrink-0 flex-col gap-0.5 leading-tight">
                    <span className="hw-ctl-label">MIXER TRACCE</span>
                    <span className="text-[7px] tracking-wider text-white/30">DRUMS / BASS / CHORD / LEAD / FX</span>
                  </div>
                  <div className="grid min-h-0 min-w-0 flex-1 grid-cols-5 items-start justify-items-center gap-x-0.5">
                    {(
                      [
                        { id: 'drums', label: 'DRUMS' },
                        { id: 'bass', label: 'BASS' },
                        { id: 'chord', label: 'CHORD' },
                        { id: 'lead', label: 'LEAD' },
                        { id: 'fx', label: 'FX' },
                      ] as const
                    ).map((track) => (
                      <Knob
                        key={track.id}
                        label={track.label}
                        value={trackMix[track.id]}
                        min={0}
                        max={100}
                        defaultValue={80}
                        accent={accent}
                        size={26}
                        format={(v) => (v < 1 ? 'MUTE' : `${Math.round(v)}`)}
                        onChange={(v) => setTrackMix(track.id, v)}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex min-h-0 min-w-0 flex-[1.5] basis-[190px] flex-col justify-center gap-1">
                  <div className="flex min-h-0 min-w-0 items-center justify-between gap-2">
                    <span className="hw-ctl-label">16-STEP SEQUENCER / CLICCA GLI STEP</span>
                    <span className="text-[7.5px] tracking-wider text-white/30">
                      {arrangerSteps.filter(Boolean).length}/16
                    </span>
                  </div>
                  <div className="grid min-h-0 min-w-0 gap-1" style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}>
                    {arrangerSteps.map((enabled, index) => {
                      const current = arrangerPlaying && arrangerStep === index;
                      const beat = index % 4 === 0;
                      return (
                        <button
                          key={index}
                          type="button"
                          onClick={() => toggleArrangerStep(index)}
                          aria-pressed={enabled}
                          aria-label={`Step ${index + 1}`}
                          className="relative flex h-6 flex-col items-center justify-center rounded-md border text-[8px] font-bold transition"
                          style={
                            current
                              ? { background: accent, borderColor: accent, color: 'var(--on-accent)', boxShadow: `0 0 16px -2px ${accent}`, transform: 'translateY(-1px)' }
                              : enabled
                                ? { background: `color-mix(in srgb, ${accent} 16%, transparent)`, borderColor: `color-mix(in srgb, ${accent} ${beat ? '55%' : '35%'}, transparent)`, color: accent }
                                : { background: beat ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.28)' }
                          }
                        >
                          <span className="text-[9px] leading-none">{index + 1}</span>
                          <span
                            className="mt-1 h-1 w-1 rounded-full"
                            style={{ background: current ? 'var(--on-accent)' : enabled ? accent : 'rgba(255,255,255,0.12)' }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3) Controlli fisici */}
          <section className="hw-module hw-cell-controls min-h-0 min-w-0" style={phoneCellStyle('controls')} aria-label="Controlli fisici">
            <div className="hw-module-header min-h-0 min-w-0">
              <span className="hw-module-title">CONTROLLI FISICI</span>
              <span className="hw-ctl-label truncate text-white/35">
                {layerMode === 'dual' ? 'DUAL LAYER' : layerMode === 'split' ? `SPLIT ${midiName(splitPoint)}` : 'SINGLE'}
                {scaleLock ? ` / SCALE ${NOTE_NAMES[scaleRoot]} ${scaleType === 'major' ? 'MAJ' : 'MIN'}` : ' / CHROMATIC'}
                {harmony !== 'off' ? ` / HARMONY ${harmony} VOCI` : ''}
                {transpose !== 0 ? ` / TRANSPOSE ${transpose > 0 ? '+' : ''}${transpose}` : ''}
              </span>
            </div>
            <div className="hw-module-body hw-controls-body min-h-0 min-w-0">
              {/* Riga 1: ottava, timbri, layer mode */}
              <div className="hw-ctl-row">
                <span className="hw-ctl-label">OCTAVE</span>
                <div className="hw-ctl-step">
                  <button type="button" onClick={() => setOctave(Math.max(0, octave - 1))} className="hw-ctl-step-btn" aria-label="Ottava precedente">-</button>
                  <span className="hw-ctl-step-num">C{octave}</span>
                  <button type="button" onClick={() => setOctave(Math.min(8, octave + 1))} className="hw-ctl-step-btn" aria-label="Ottava successiva">+</button>
                </div>
                <span className="hw-ctl-label">MAIN</span>
                <select
                  value={timbre}
                  onChange={(event) => setTimbre(event.target.value as PianoTimbre)}
                  aria-label="Timbro principale"
                  className="hw-ctl-select w-[82px]"
                >
                  {TIMBRES.map((t) => (
                    <option key={t.id} value={t.id} className="bg-ink-800">{t.label}</option>
                  ))}
                </select>
                <span className="hw-ctl-label">LAYER</span>
                <select
                  value={layerTimbre}
                  onChange={(event) => setLayerTimbre(event.target.value as PianoTimbre)}
                  aria-label="Timbro layer"
                  className="hw-ctl-select w-[82px]"
                >
                  {TIMBRES.map((t) => (
                    <option key={t.id} value={t.id} className="bg-ink-800">{t.label}</option>
                  ))}
                </select>
                <span className="hw-ctl-sep" />
                {LAYER_MODES.map((lm) => (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => setLayerMode(lm.id)}
                    className="hw-ctl-btn"
                    style={layerMode === lm.id ? activeAccent(true) : undefined}
                    title={`Layer: ${lm.label}`}
                  >
                    {lm.label}
                  </button>
                ))}
              </div>

              {/* Riga 2: mode, accordi/arp, transpose */}
              <div className="hw-ctl-row">
                <span className="hw-ctl-label">MODE</span>
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className="hw-ctl-btn"
                    style={mode === m.id ? { background: 'var(--deck-a)', borderColor: 'var(--deck-a)', color: 'var(--on-accent)', boxShadow: '0 0 12px -4px var(--deck-a)' } : undefined}
                  >
                    {m.label}
                  </button>
                ))}
                {mode === 'chord' && (
                  <>
                    <span className="hw-ctl-sep" />
                    <span className="hw-ctl-label">CHORD</span>
                    {(
                      [
                        { id: 'major', label: 'MAGG' },
                        { id: 'minor', label: 'MIN' },
                        { id: 'dom7', label: '7\u00aa' },
                        { id: 'sus4', label: 'SUS4' },
                      ] as Array<{ id: ChordType; label: string }>
                    ).map((type) => (
                      <button
                        key={type.id}
                        type="button"
                        onClick={() => setChordType(type.id)}
                        className="hw-ctl-btn"
                        style={chordType === type.id ? { background: 'var(--deck-b)', borderColor: 'var(--deck-b)', color: 'var(--on-accent)', boxShadow: '0 0 12px -4px var(--deck-b)' } : undefined}
                      >
                        {type.label}
                      </button>
                    ))}
                  </>
                )}
                {mode === 'arp' && (
                  <>
                    <span className="hw-ctl-sep" />
                    <span className="hw-ctl-label">ARP</span>
                    {ARP_PATTERN_LABELS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setArpPattern(p.id)}
                        className="hw-ctl-btn"
                        style={arpPattern === p.id ? activeAccent(true) : undefined}
                      >
                        {p.label}
                      </button>
                    ))}
                  </>
                )}
                <span className="hw-ctl-sep" />
                <span className="hw-ctl-label">TRANSP.</span>
                <div className="hw-ctl-step">
                  <button type="button" onClick={() => setTranspose(Math.max(-12, transpose - 1))} className="hw-ctl-step-btn" aria-label="Trasponi di un semitono in basso">-</button>
                  <span className="hw-ctl-step-num w-7" style={{ color: transpose !== 0 ? accent : undefined }}>
                    {transpose > 0 ? `+${transpose}` : transpose}
                  </span>
                  <button type="button" onClick={() => setTranspose(Math.min(12, transpose + 1))} className="hw-ctl-step-btn" aria-label="Trasponi di un semitono in alto">+</button>
                </div>
              </div>

              {/* Riga 3: scala, armonia, arp pro / rate */}
              <div className="hw-ctl-row">
                <button
                  type="button"
                  onClick={() => setScaleLock(!scaleLock)}
                  aria-pressed={scaleLock}
                  className="hw-ctl-btn"
                  style={
                    scaleLock
                      ? { background: accent, borderColor: accent, color: 'var(--on-accent)', boxShadow: `0 0 12px -4px ${accent}` }
                      : undefined
                  }
                  title="Scale Lock"
                >
                  SCALE LOCK {scaleLock ? 'ON' : 'OFF'}
                </button>
                <select
                  value={scaleRoot}
                  onChange={(event) => setScaleRoot(Number(event.target.value))}
                  aria-label="Tonica scala"
                  className="hw-ctl-select"
                >
                  {NOTE_NAMES.map((name, pc) => (
                    <option key={name} value={pc} className="bg-ink-800">{name}</option>
                  ))}
                </select>
                <select
                  value={scaleType}
                  onChange={(event) => setScaleType(event.target.value as ScaleType)}
                  aria-label="Tipo scala"
                  className="hw-ctl-select"
                >
                  <option value="major" className="bg-ink-800">Maggiore</option>
                  <option value="minor" className="bg-ink-800">Minore</option>
                </select>
                <span className="hw-ctl-sep" />
                <span className="hw-ctl-label">HARMONY</span>
                {HARMONY_MODES.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setHarmony(h.id)}
                    className="hw-ctl-btn"
                    style={harmony === h.id ? { background: 'var(--deck-b)', borderColor: 'var(--deck-b)', color: 'var(--on-accent)', boxShadow: '0 0 12px -4px var(--deck-b)' } : undefined}
                  >
                    {h.label}
                  </button>
                ))}
                <span className="hw-ctl-sep" />
                {mode === 'arp' ? (
                  <>
                    <span className="hw-ctl-label">RATE</span>
                    {ARP_RATE_LABELS.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => setArpRate(rate)}
                        className="hw-ctl-btn"
                        style={arpRate === rate ? { background: 'var(--deck-b)', borderColor: 'var(--deck-b)', color: 'var(--on-accent)', boxShadow: '0 0 12px -4px var(--deck-b)' } : undefined}
                      >
                        {rate}
                      </button>
                    ))}
                  </>
                ) : (
                  <>
                    <span className="hw-ctl-label">ARP PRO</span>
                    {ARP_PATTERN_LABELS.slice(0, 2).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setArpPattern(p.id)}
                        className="hw-ctl-btn"
                        style={arpPattern === p.id ? activeAccent(true) : undefined}
                      >
                        {p.label}
                      </button>
                    ))}
                  </>
                )}
              </div>

              {/* Riga 4: manopole 3D CUTOFF / RESO / REVERB / DELAY + layer ottava/split + SUSTAIN / ALL OFF */}
              <div className="hw-ctl-row hw-ctl-knobs min-h-0 min-w-0">
                <div className="flex min-h-0 min-w-0 shrink-0 items-center gap-2.5">
                  <Knob label="CUTOFF" value={cutoff} min={300} max={14000} defaultValue={6500} accent="var(--deck-a)" size={28} format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`)} onChange={setCutoff} />
                  <Knob label="RESO" value={resonance} min={0.1} max={18} defaultValue={1.2} accent="var(--deck-a)" size={28} format={(v) => `${v.toFixed(1)}`} onChange={setResonance} />
                  <Knob label="REVERB" value={reverb} min={0} max={1} defaultValue={0.22} accent="var(--deck-b)" size={28} format={(v) => `${Math.round(v * 100)}%`} onChange={setReverb} />
                  <Knob label="DELAY" value={delay} min={0} max={1} defaultValue={0.12} accent="var(--deck-b)" size={28} format={(v) => `${Math.round(v * 100)}%`} onChange={setDelay} />
                </div>
                <div className="ml-auto flex min-h-0 min-w-0 flex-wrap items-center justify-end gap-1">
                  {layerMode !== 'single' && (
                    <div className="hw-ctl-step" title="Trasposizione ottava layer">
                      <span className="hw-ctl-label">LAYER</span>
                      <button type="button" onClick={() => setLayerOctave(layerOctave - 1)} className="hw-ctl-step-btn" aria-label="Ottava layer meno">-</button>
                      <span className="hw-ctl-step-num w-5">{layerOctave > 0 ? `+${layerOctave}` : layerOctave}</span>
                      <button type="button" onClick={() => setLayerOctave(layerOctave + 1)} className="hw-ctl-step-btn" aria-label="Ottava layer piu">+</button>
                    </div>
                  )}
                  {layerMode === 'split' && (
                    <div className="hw-ctl-step" title="Punto di split">
                      <span className="hw-ctl-label">SPLIT</span>
                      <button type="button" onClick={() => setSplitPoint(splitPoint - 1)} className="hw-ctl-step-btn" aria-label="Split precedente">-</button>
                      <span className="hw-ctl-step-num w-7">{midiName(splitPoint)}</span>
                      <button type="button" onClick={() => setSplitPoint(splitPoint + 1)} className="hw-ctl-step-btn" aria-label="Split successivo">+</button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setSustain(!sustain)}
                    className="hw-ctl-btn"
                    style={sustain ? activeAccent(true) : undefined}
                    title="Pedale sustain"
                    aria-pressed={sustain}
                  >
                    SUSTAIN
                  </button>
                  <button
                    type="button"
                    onClick={allOff}
                    className="hw-ctl-btn hover:!text-neon-red"
                    title="Spegni tutte le note"
                  >
                    ALL OFF
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 4) Multi-Pads + 16 Drum Pads */}
          <div className="hw-cell-pads min-h-0 min-w-0" style={phoneCellStyle('pads')}>
            <section className="hw-module min-h-0 min-w-0 flex-[0.9]" aria-label="Multi-Pads sincronizzati al BPM">
              <div className="hw-module-header min-h-0 min-w-0">
                <span className="hw-module-title">MULTI-PADS / BPM SYNC {arrangerBpm}</span>
                <span className="hw-knob-readout text-white/30">1 SHOT</span>
              </div>
              <div className="hw-module-body min-h-0 min-w-0 p-1.5">
                <div className="grid h-full min-h-0 min-w-0 grid-cols-4 gap-1.5">
                  {MULTI_PADS.map((pad) => {
                    const active = activeMultiPad === pad.id;
                    return (
                      <button
                        key={pad.id}
                        type="button"
                        onPointerDown={(event) => {
                          event.preventDefault();
                          fireMultiPad(pad.id);
                        }}
                        className="hw-multipad flex min-h-0 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-1 py-1 text-[9px] font-extrabold tracking-wider transition active:scale-[0.97]"
                        style={
                          active
                            ? { background: pad.color, borderColor: pad.color, color: 'var(--on-accent)', boxShadow: `0 0 20px -2px ${pad.color}` }
                            : {
                                color: pad.color,
                                borderColor: `color-mix(in srgb, ${pad.color} 35%, transparent)`,
                                background: `linear-gradient(180deg, color-mix(in srgb, ${pad.color} 12%, transparent), rgba(0,0,0,0.3))`,
                                boxShadow: `inset 0 0 22px -14px ${pad.color}`,
                              }
                        }
                      >
                        <span className="truncate">{pad.label}</span>
                        <span className="hidden truncate text-[7px] font-semibold tracking-wide opacity-70 sm:block">{pad.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="hw-module min-h-0 min-w-0 flex-[1.1]" aria-label="16 Drum Pads">
              <div className="hw-module-header min-h-0 min-w-0">
                <span className="hw-module-title">DRUM PADS / 16</span>
                <span className="hw-knob-readout text-white/30">TAP / CLICK</span>
              </div>
              <div className="hw-module-body min-h-0 min-w-0 p-1.5">
                <div className="grid h-full min-h-0 min-w-0 grid-cols-8 grid-rows-2 gap-1">
                  {DRUM_PADS.map((pad) => {
                    const active = activePad === pad.id;
                    return (
                      <button
                        key={pad.id}
                        type="button"
                        onPointerDown={(event) => {
                          event.preventDefault();
                          triggerPad(pad);
                        }}
                        className={`hw-mpc-pad transition active:scale-[0.97] ${active ? 'lit' : ''}`}
                        style={
                          active
                            ? { background: pad.color, borderColor: pad.color, color: 'var(--on-accent)', boxShadow: `0 0 16px -2px ${pad.color}` }
                            : {
                                color: pad.color,
                                borderColor: `color-mix(in srgb, ${pad.color} 30%, transparent)`,
                                background: `linear-gradient(180deg, color-mix(in srgb, ${pad.color} 9%, transparent), rgba(0,0,0,0.25))`,
                              }
                        }
                      >
                        <div className="hw-pad-light" style={{ background: active ? pad.color : 'transparent' }} />
                        {pad.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* 5) Live Loop / Recorder */}
          <section className="hw-module hw-cell-loop min-h-0 min-w-0" style={phoneCellStyle('loop')} aria-label="Live Loop Recorder">
            <div className="hw-module-header min-h-0 min-w-0">
              <span className="hw-module-title flex items-center gap-1.5">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M21 12a9 9 0 1 1-3-6.7" /><path d="M21 3v6h-6" /></svg>
                LIVE LOOP / REC
              </span>
              <span
                className={`rounded border px-1 py-[1px] text-[7px] font-extrabold tracking-widest ${loopRecording ? 'fluo-pulse' : ''}`}
                style={{
                  color: loopRecording ? 'rgb(var(--neon-red))' : 'rgba(255,255,255,0.45)',
                  borderColor: loopRecording ? 'rgb(var(--neon-red))' : 'rgba(255,255,255,0.12)',
                  background: loopRecording ? 'color-mix(in srgb, rgb(var(--neon-red)) 14%, transparent)' : 'transparent',
                }}
              >
                {loopRecording ? 'REC' : `${loopEventsCount} NOTE`}
              </span>
            </div>
            <div className="hw-module-body min-h-0 min-w-0 gap-1.5 p-1.5">
              <div className="hw-ctl-row">
                <button
                  type="button"
                  onClick={toggleLoopRecording}
                  className={`hw-ctl-btn flex items-center gap-1 ${loopRecording ? 'fluo-pulse' : ''}`}
                  style={
                    loopRecording
                      ? { background: 'rgb(var(--neon-red))', borderColor: 'rgb(var(--neon-red))', color: '#fff', boxShadow: '0 0 14px -3px rgb(var(--neon-red))' }
                      : { background: 'color-mix(in srgb, rgb(var(--neon-red)) 10%, transparent)', borderColor: 'color-mix(in srgb, rgb(var(--neon-red)) 45%, transparent)', color: 'rgb(var(--neon-red))' }
                  }
                >
                  <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: 'currentColor' }} />
                  {loopRecording ? 'STOP REC' : 'REC'}
                </button>
                <button
                  type="button"
                  onClick={toggleLoopPreview}
                  className="hw-ctl-btn"
                  style={
                    loopPreviewing
                      ? { background: 'var(--deck-b)', borderColor: 'var(--deck-b)', color: 'var(--on-accent)', boxShadow: '0 0 12px -4px var(--deck-b)' }
                      : undefined
                  }
                >
                  {loopPreviewing ? 'STOP' : 'PREVIEW'}
                </button>
                <button type="button" onClick={clearLoop} className="hw-ctl-btn ml-auto">
                  CLEAR
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIncludeArranger(!includeArranger)}
                aria-pressed={includeArranger}
                className="hw-ctl-btn w-full"
                style={includeArranger ? activeAccent(true) : undefined}
                title="Includi pattern arranger nella registrazione loop"
              >
                + ARRANGER {includeArranger ? 'ON' : 'OFF'}
              </button>

              <div className="grid min-h-0 min-w-0 grid-cols-2 gap-1.5">
                {(['A', 'B'] as const).map((deckId) => (
                  <button
                    key={deckId}
                    type="button"
                    onClick={() => void sendLoopToDeck(deckId)}
                    className="flex items-center justify-center gap-1 rounded-md border py-1.5 text-[8px] font-extrabold tracking-wider transition hover:brightness-125 active:scale-[0.98]"
                    style={{
                      color: DECK_ACCENTS[deckId],
                      borderColor: `color-mix(in srgb, ${DECK_ACCENTS[deckId]} 45%, transparent)`,
                      background: `color-mix(in srgb, ${DECK_ACCENTS[deckId]} 9%, transparent)`,
                      boxShadow: `0 0 12px -5px ${DECK_ACCENTS[deckId]}`,
                    }}
                  >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 3v12M7 10l5 5 5-5M4 20h16" /></svg>
                    DECK {deckId}
                  </button>
                ))}
              </div>

              <div className="hw-loop-status mt-auto min-h-0 overflow-hidden text-[8px] leading-tight text-white/45">
                <p className="truncate" title={loopStatus}>{loopStatus}</p>
                <p className="truncate text-white/30">1 battuta / 16 step / {arrangerBpm} BPM / WAV STEREO</p>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Dock tastiera fisica 3D da bordo a bordo (h 32%: -30%) + ribbon Pink Floyd */}
      <div className="hw-keyboard-dock relative z-20 w-full min-h-0 min-w-0">
        <div className="hw-wheel-bay min-h-0 min-w-0">
          <div className="hw-dock-title w-full justify-center">
            <span>PERFORMANCE</span>
          </div>
          <div className="flex min-h-0 min-w-0 items-end justify-center gap-4">
            <div className="flex min-h-0 min-w-0 items-end gap-3">
              <Wheel
                label="PITCH BEND"
                value={pitchBend}
                min={-1}
                max={1}
                defaultValue={0}
                accent="var(--deck-a)"
                springBack
                onChange={setPitchBend}
                format={(v) => `${v >= 0 ? '+' : ''}${Math.round(v * 200)}c`}
              />
              <Wheel
                label="MODULATION"
                value={modulation}
                min={0}
                max={1}
                defaultValue={0}
                accent="var(--deck-b)"
                onChange={setModulation}
                format={(v) => `${Math.round(v * 100)}%`}
              />
            </div>
            <Joystick pitchBend={pitchBend} cutoff={cutoff} accent={accent} onPitch={setPitchBend} onCutoff={setCutoff} />
          </div>
        </div>
        <div className="hw-keybed min-h-0 min-w-0">
          <div className="hw-dock-title min-h-0 min-w-0">
            <span>TASTIERA FISICA 3D / AVORIO + EBANO</span>
            <span className="hidden text-white/30 md:inline">TRASCINA PER GLISSANDO / TASTIERA COMPUTER Z-M E Q-U</span>
          </div>
          <FuzzRibbon
            pitchBend={pitchBend}
            distortion={distortion}
            cutoff={cutoff}
            accent={accent}
            onPitch={setPitchBend}
            onDistortion={setDistortion}
            onCutoff={setCutoff}
          />
          <div className="hw-keyboard-scroll relative min-h-0 min-w-0 flex-1">
            <PianoKeyboard
              key={isPhone ? 'phone' : 'full'}
              startOctave={octave}
              octaves={isPhone ? 2 : 3}
              accent="var(--deck-a)"
              heightClass="h-full"
              enableComputerKeyboard
              showLabels
            />
          </div>
        </div>
      </div>
    </div>
  );
}
