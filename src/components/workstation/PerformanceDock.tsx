/**
 * Dock performance inferiore (36%): Ribbon Pro "Pink Floyd" a tutta larghezza
 * con tacche note, scia laser e 3 modalità (FUZZ / THEREMIN / KAOSS),
 * ruote PITCH BEND + MODULATION, Joystick X/Y e tastiera fisica 3D.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { StudioKeyboard } from './StudioKeyboard';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import type { DJEngine } from '@/engine/DJEngine';
import type { PianoSynth, PianoTimbre } from '@/engine/PianoSynth';

export type RibbonMode = 'fuzz' | 'theremin' | 'kaoss';

const RIBBON_MODES: Array<{ id: RibbonMode; label: string; color: string }> = [
  { id: 'fuzz', label: 'PINK FLOYD FUZZ', color: '#ff4fa3' },
  { id: 'theremin', label: 'THEREMIN GLIDE', color: '#00f5ff' },
  { id: 'kaoss', label: 'KAOSS FILTER', color: '#ccff00' },
];

const NOTE_TICKS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const TICK_COUNT = 25;

function ProRibbon({
  engine,
  synth,
  timbre,
  octave,
  accent,
  pitchBend,
  modulation,
  distortion,
  cutoff,
  resonance,
  onPitch,
  onModulation,
  onDistortion,
  onCutoff,
  onResonance,
}: {
  engine: DJEngine;
  synth: PianoSynth;
  timbre: PianoTimbre;
  octave: number;
  accent: string;
  pitchBend: number;
  modulation: number;
  distortion: number;
  cutoff: number;
  resonance: number;
  onPitch: (v: number) => void;
  onModulation: (v: number) => void;
  onDistortion: (v: number) => void;
  onCutoff: (hz: number) => void;
  onResonance: (q: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dimsRef = useRef({ w: 0, h: 0, dpr: 1 });
  const pointerIdRef = useRef<number | null>(null);
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const hoverRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const trailRef = useRef<Array<{ x: number; y: number; t: number }>>([]);
  const beforeRef = useRef({ cutoff, resonance, distortion, modulation });
  const glideRef = useRef({ current: 0, target: 0, active: false });
  const thereminNoteRef = useRef<number | null>(null);
  const [mode, setMode] = useState<RibbonMode>('fuzz');
  const modeRef = useRef(mode);
  modeRef.current = mode;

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

  // Glissando fluido del theremin e scia laser.
  useAnimationFrame((delta, elapsed) => {
    if (glideRef.current.active) {
      const g = glideRef.current;
      g.current += (g.target - g.current) * Math.min(1, Math.max(0.02, delta) / 70);
      synth.setPitchBend(g.current * 200);
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h, dpr } = dimsRef.current;
    if (w <= 1 || h <= 1) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Tacche delle note lungo la corsia (2 ottave).
    for (let i = 0; i < TICK_COUNT; i += 1) {
      const x = (i / (TICK_COUNT - 1)) * w;
      const isBlack = NOTE_TICKS[i % 12].includes('#');
      const major = i % 12 === 0;
      ctx.strokeStyle = major ? 'rgba(255,255,255,0.42)' : isBlack ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = major ? 1.4 : 1;
      ctx.beginPath();
      ctx.moveTo(x, isBlack ? h - 7 : h - 13);
      ctx.lineTo(x, h - 1);
      ctx.stroke();
      if (major) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.font = "bold 7px 'JetBrains Mono', monospace";
        ctx.textAlign = 'center';
        ctx.fillText(`C${octave + Math.floor(i / 12)}`, x, h - 15);
      }
    }

    const now = performance.now();
    // Onda laser animata al passaggio di mouse / dito (Pink Floyd laser).
    const pointer = touchRef.current ?? (hoverRef.current && now - hoverRef.current.t < 1400 ? hoverRef.current : null);
    const activeColor = modeRef.current === 'fuzz' ? '#ff4fa3' : modeRef.current === 'theremin' ? '#00f5ff' : '#ccff00';
    const focusX = pointer ? pointer.x * w : w * (0.5 + 0.28 * Math.sin(elapsed / 1700));
    const focusY = pointer ? pointer.y * h : h * 0.56;
    const activeGlow = touchRef.current ? 1 : pointer ? 0.65 : 0.26;

    ctx.save();
    ctx.strokeStyle = activeColor;
    ctx.globalAlpha = activeGlow * 0.9;
    ctx.lineWidth = touchRef.current ? 2.4 : 1.6;
    ctx.shadowColor = activeColor;
    ctx.shadowBlur = 12 * activeGlow;
    ctx.beginPath();
    for (let i = 0; i <= 120; i += 1) {
      const x = (i / 120) * w;
      const dist = Math.abs(x - focusX) / (w * 0.24);
      const envelope = Math.exp(-dist * dist * 1.6);
      const wave = Math.sin(x * 0.032 - elapsed / 95) * 3.2 + Math.sin(x * 0.075 + elapsed / 140) * 1.4;
      const y = h * 0.52 + (focusY - h * 0.52) * envelope + wave * (0.35 + envelope * (touchRef.current ? 1.5 : 0.9));
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // Scia laser con dissolvenza.
    const trail = trailRef.current;
    trailRef.current = trail.filter((p) => now - p.t < 900);
    if (trail.length > 1) {
      for (let i = 1; i < trail.length; i += 1) {
        const a = trail[i - 1];
        const b = trail[i];
        const age = (now - b.t) / 900;
        const alpha = Math.max(0, 1 - age);
        ctx.save();
        ctx.strokeStyle = activeColor;
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 1 + alpha * 4;
        ctx.shadowColor = activeColor;
        ctx.shadowBlur = 10 * alpha;
        ctx.beginPath();
        ctx.moveTo(a.x * w, a.y * h);
        ctx.lineTo(b.x * w, b.y * h);
        ctx.stroke();
        ctx.restore();
      }
    }
  });

  const releaseTheremin = useCallback(() => {
    if (thereminNoteRef.current !== null) {
      synth.releaseNote(thereminNoteRef.current);
      thereminNoteRef.current = null;
    }
    glideRef.current.active = false;
  }, [synth]);

  const applyPointer = (clientX: number, clientY: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const drive = 1 - ny;
    touchRef.current = { x: nx, y: ny };
    trailRef.current.push({ x: nx, y: ny, t: performance.now() });
    if (trailRef.current.length > 140) trailRef.current.splice(0, trailRef.current.length - 140);

    if (modeRef.current === 'fuzz') {
      // X → pitch bend; Y → overdrive WaveShaper + filtro lowpass.
      onPitch(nx * 2 - 1);
      onDistortion(drive);
      onCutoff(800 + Math.pow(drive, 1.35) * 12200);
    } else if (modeRef.current === 'theremin') {
      // Glissando continuo: pitch bend interpolato, vibrato/apertura da Y.
      glideRef.current.target = nx * 2 - 1;
      onModulation(drive * 0.9);
      onCutoff(1800 + drive * 11000);
      onResonance(1 + drive * 7);
    } else {
      // Kaoss: X = cutoff logaritmico, Y = risonanza + drive.
      const cut = 300 * Math.pow(14000 / 300, nx);
      onCutoff(cut);
      onResonance(0.5 + drive * 17);
      onDistortion(drive * 0.6);
    }
  };

  const resetRibbon = () => {
    releaseTheremin();
    pointerIdRef.current = null;
    touchRef.current = null;
    onPitch(0);
    onDistortion(beforeRef.current.distortion);
    onCutoff(beforeRef.current.cutoff);
    onResonance(beforeRef.current.resonance);
    onModulation(beforeRef.current.modulation);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.target instanceof HTMLElement && event.target.closest('[data-ribbon-mode]')) return;
    event.preventDefault();
    void engine.unlock();
    beforeRef.current = { cutoff, resonance, distortion, modulation };
    pointerIdRef.current = event.pointerId;
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* noop */ }
    if (modeRef.current === 'theremin') {
      const midi = Math.max(24, Math.min(96, 60 + (octave - 4) * 12));
      thereminNoteRef.current = midi;
      synth.noteOn(midi, 0.55, timbre);
      glideRef.current = { current: pitchBend, target: pitchBend, active: true };
    }
    applyPointer(event.clientX, event.clientY);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      hoverRef.current = {
        x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
        y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
        t: performance.now(),
      };
    }
    if (pointerIdRef.current !== event.pointerId) return;
    applyPointer(event.clientX, event.clientY);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    resetRibbon();
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
  };

  const activeMode = RIBBON_MODES.find((m) => m.id === mode) ?? RIBBON_MODES[0];
  const dotX = touchRef.current ? touchRef.current.x : (pitchBend + 1) / 2;
  const dotY = touchRef.current ? touchRef.current.y : 1 - distortion;

  return (
    <div
      ref={trackRef}
      className={`hw-pro-ribbon${touchRef.current ? ' active' : ''}`}
      style={{ '--ribbon-accent': activeMode.color, '--ribbon-base': accent } as CSSProperties}
      role="slider"
      aria-label="Ribbon Pro Pink Floyd: pitch bend, WaveShaper, filtro risonante"
      aria-valuemin={-1}
      aria-valuemax={1}
      aria-valuenow={Math.round(pitchBend * 100) / 100}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onLostPointerCapture={(event) => {
        if (pointerIdRef.current === event.pointerId) resetRibbon();
      }}
    >
      <div className="hw-pro-ribbon-sheen" />
      <canvas ref={canvasRef} className="hw-pro-ribbon-canvas" />
      <div className="hw-pro-ribbon-top">
        <span className="hw-pro-ribbon-title">
          RIBBON PRO
          <span className="hw-pro-ribbon-mode" style={{ color: activeMode.color }}>{activeMode.label}</span>
          <span className="hw-pro-ribbon-readout readout">
            BEND {pitchBend >= 0 ? '+' : ''}{Math.round(pitchBend * 200)}c · DRIVE {Math.round(distortion * 100)}% · CUT{' '}
            {cutoff >= 1000 ? `${(cutoff / 1000).toFixed(1)}k` : Math.round(cutoff)}Hz · Q {resonance.toFixed(1)}
          </span>
        </span>
        <div className="hw-pro-ribbon-modes">
          {RIBBON_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              data-ribbon-mode="true"
              onClick={() => {
                releaseTheremin();
                setMode(m.id);
              }}
              className="hw-ribbon-mode-btn"
              style={
                mode === m.id
                  ? { color: m.color, borderColor: m.color, background: `color-mix(in srgb, ${m.color} 18%, transparent)`, boxShadow: `0 0 10px -3px ${m.color}` }
                  : undefined
              }
              title={m.label}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      <span
        className="hw-pro-ribbon-dot"
        style={{
          left: `calc(${dotX * 100}% + ${(0.5 - dotX) * 18}px)`,
          top: `calc(${dotY * 100}% + ${(0.5 - dotY) * 18}px)`,
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ruota fisica (PITCH BEND / MODULATION) + Joystick X/Y                */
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
    const clamped = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    onChange(min + clamped * (max - min));
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
    if (springBack) onChange(defaultValue);
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-col items-center gap-0.5 no-select">
      <div
        ref={trackRef}
        role="slider"
        aria-label={label}
        aria-orientation="vertical"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Math.round(value * 100) / 100}
        tabIndex={0}
        onPointerDown={(event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          draggingRef.current = true;
          setFromPointer(event.clientY);
        }}
        onPointerMove={(event) => { if (draggingRef.current) setFromPointer(event.clientY); }}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => onChange(defaultValue)}
        className="hw-wheel"
        style={{ ['--wheel-accent' as string]: accent }}
      >
        <div className="hw-wheel-slot">
          <div
            className="hw-wheel-fill"
            style={{ height: `${normalized * 100}%`, background: `linear-gradient(0deg, ${accent}, transparent)` }}
          />
          <div className="hw-wheel-thumb" style={{ bottom: `calc(${normalized * 100}% - 8px)` }} />
        </div>
      </div>
      <span className="hw-knob-label">{label}</span>
      {format && <span className="hw-knob-readout readout">{format(value)}</span>}
    </div>
  );
}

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
  onPitch: (v: number) => void;
  onCutoff: (hz: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const x = (pitchBend + 1) / 2;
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

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-col items-center gap-0.5">
      <div className="hw-joy-readout text-center leading-tight">
        <div className="hw-knob-label">JOYSTICK X/Y</div>
        <div className="readout text-[8px] text-white/60">PITCH {pitchBend >= 0 ? '+' : ''}{Math.round(pitchBend * 200)}c</div>
        <div className="readout text-[8px] text-white/60">CUT {cutoff >= 1000 ? `${(cutoff / 1000).toFixed(1)}k` : Math.round(cutoff)}Hz</div>
      </div>
      <div
        ref={trackRef}
        role="slider"
        aria-label="Joystick X/Y pitch bend e cutoff"
        aria-valuemin={-1}
        aria-valuemax={1}
        aria-valuenow={Math.round(pitchBend * 100) / 100}
        tabIndex={0}
        className="hw-joystick"
        onPointerDown={(event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          draggingRef.current = true;
          setFromPointer(event.clientX, event.clientY);
        }}
        onPointerMove={(event) => { if (draggingRef.current) setFromPointer(event.clientX, event.clientY); }}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => { onPitch(0); onCutoff(6500); }}
      >
        <div className="hw-grid-cross" />
        <div
          className="hw-joystick-stick absolute"
          style={{
            left: `calc(${x * 100}% - 11px)`,
            top: `calc(${(1 - y) * 100}% - 11px)`,
            boxShadow: `0 0 12px -2px ${accent}, inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -3px 6px rgba(0,0,0,0.8), 0 4px 10px -2px rgba(0,0,0,0.85)`,
          }}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dock                                                                */
/* ------------------------------------------------------------------ */

export function PerformanceDock({
  engine,
  synth,
  timbre,
  octave,
  accent,
  isPhone,
  pitchBend,
  setPitchBend,
  modulation,
  setModulation,
  distortion,
  setDistortion,
  cutoff,
  setCutoff,
  resonance,
  setResonance,
}: {
  engine: DJEngine;
  synth: PianoSynth;
  timbre: PianoTimbre;
  octave: number;
  accent: string;
  isPhone: boolean;
  pitchBend: number;
  setPitchBend: (v: number) => void;
  modulation: number;
  setModulation: (v: number) => void;
  distortion: number;
  setDistortion: (v: number) => void;
  cutoff: number;
  setCutoff: (hz: number) => void;
  resonance: number;
  setResonance: (q: number) => void;
}) {
  return (
    <div className="hw-keyboard-dock ws-keyboard-dock relative z-20 flex h-full min-h-0 w-full min-w-0 flex-col">
      {/* Ribbon Touch Pink Floyd Laser: h-11 w-full continua */}
      <div className="hw-ribbon-slot min-h-0 min-w-0 shrink-0">
        <ProRibbon
          engine={engine}
          synth={synth}
          timbre={timbre}
          octave={octave}
          accent={accent}
          pitchBend={pitchBend}
          modulation={modulation}
          distortion={distortion}
          cutoff={cutoff}
          resonance={resonance}
          onPitch={setPitchBend}
          onModulation={setModulation}
          onDistortion={setDistortion}
          onCutoff={setCutoff}
          onResonance={setResonance}
        />
      </div>
      <div className="hw-dock-lower flex min-h-0 min-w-0 flex-1">
        {/* Blocco ruote compatto w-36 */}
        <div className="hw-wheel-bay min-h-0 min-w-0">
          <div className="hw-dock-title w-full justify-center"><span>PERFORMANCE</span></div>
          <div className="ws-wheel-row flex min-h-0 min-w-0 items-center justify-center gap-1">
            <Wheel
              label="PITCH"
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
              label="MOD"
              value={modulation}
              min={0}
              max={1}
              defaultValue={0}
              accent="var(--deck-b)"
              onChange={setModulation}
              format={(v) => `${Math.round(v * 100)}%`}
            />
            <Joystick pitchBend={pitchBend} cutoff={cutoff} accent={accent} onPitch={setPitchBend} onCutoff={setCutoff} />
          </div>
        </div>
        {/* Tastiera professionale 3.5 ottave C2–F5 + barra LED RGB */}
        <div className="hw-keybed min-h-0 min-w-0 flex-1">
          <div className="hw-dock-title min-h-0 min-w-0">
            <span>TASTIERA PRO 3.5 OCT · C2–F5 · LED RGB</span>
            <span className="hidden text-white/30 md:inline">GLISSANDO MULTI-TOUCH · TASTIERA PC Z-M / Q-U</span>
          </div>
          <div className="hw-keyboard-scroll relative min-h-0 min-w-0 flex-1">
            <StudioKeyboard enableComputerKeyboard={!isPhone} />
          </div>
        </div>
      </div>
    </div>
  );
}
