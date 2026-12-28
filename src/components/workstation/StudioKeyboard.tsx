/**
 * TASTIERA PROFESSIONALE 3.5 OTTAVE (C2–F5, 42 tasti) con BARRA LED RGB
 * stile Komplete Kontrol sopra ogni singolo tasto.
 * I LED si illuminano in tempo reale quando:
 *  - suoni una nota (mouse / touch / glissando / tastiera PC)
 *  - attivi Scale Lock o Chord Mode (evidenzia i gradi della scala/accordo)
 *  - il Piano Roll o l'Arranger Band riproducono gli step
 */
import { useCallback, useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { usePiano, SCALE_INTERVALS } from '@/context/PianoContext';
import { getStepEvents } from '@/engine/Arranger';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { getRollSnapshot, rollMidiAtStep } from './rollBus';
import { KEY_MAP } from '@/components/rack/PianoKeyboard';

const START_MIDI = 36; // C2
const END_MIDI = 77;   // F5 → 42 semitoni = 3.5 ottave
const BLACK_SEMITONES = [1, 3, 6, 8, 10];
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Palette RGB per grado cromatico (light guide stile Komplete Kontrol). */
const RGB_PITCH: string[] = [
  '#ff3b6b', '#ff6b35', '#ffb300', '#ccff00', '#39ff14', '#00f5d4',
  '#00d9ff', '#00a8ff', '#4d7cff', '#8b5cf6', '#d946ef', '#ff4fa3',
];

interface KeyLayout {
  midi: number;
  black: boolean;
  left: number;
  width: number;
  label: string;
}

export function StudioKeyboard({ enableComputerKeyboard = true }: { enableComputerKeyboard?: boolean }) {
  const {
    activeNotes, noteOn, noteOff, octave,
    scaleLock, scaleRoot, scaleType, mode, chordType,
    arrangerPlaying, arrangerStep, arrangerStyle, arrangerSection, arrangerSteps,
  } = usePiano();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dimsRef = useRef({ w: 0, h: 0, dpr: 1 });
  const pointersRef = useRef<Map<number, number | null>>(new Map());
  const activePointersRef = useRef<Set<number>>(new Set());
  /** Decadimento dei LED dopo il rilascio / fine step. */
  const glowRef = useRef<Map<number, { until: number; color: string }>>(new Map());

  const stateRef = useRef({
    activeNotes, scaleLock, scaleRoot, scaleType, mode, chordType,
    arrangerPlaying, arrangerStep, arrangerStyle, arrangerSection, arrangerSteps,
  });
  stateRef.current = {
    activeNotes, scaleLock, scaleRoot, scaleType, mode, chordType,
    arrangerPlaying, arrangerStep, arrangerStyle, arrangerSection, arrangerSteps,
  };

  const keys = useMemo<KeyLayout[]>(() => {
    const whites: number[] = [];
    const blacks: number[] = [];
    for (let midi = START_MIDI; midi <= END_MIDI; midi += 1) {
      if (BLACK_SEMITONES.includes(midi % 12)) blacks.push(midi);
      else whites.push(midi);
    }
    const whiteWidth = 100 / whites.length;
    const blackWidth = whiteWidth * 0.62;
    const layout: KeyLayout[] = whites.map((midi) => ({
      midi,
      black: false,
      left: 0,
      width: whiteWidth,
      label: `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`,
    }));
    for (const midi of blacks) {
      const whitesBefore = whites.filter((w) => w < midi).length;
      layout.push({
        midi,
        black: true,
        left: whitesBefore * whiteWidth - blackWidth / 2,
        width: blackWidth,
        label: `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`,
      });
    }
    return layout;
  }, []);

  const whites = useMemo(() => keys.filter((k) => !k.black), [keys]);
  const blacks = useMemo(() => keys.filter((k) => k.black), [keys]);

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

  const midiAtPoint = useCallback((clientX: number, clientY: number): number | null => {
    const el = document.elementFromPoint(clientX, clientY);
    const keyEl = el?.closest('[data-midi]') as HTMLElement | null;
    if (!keyEl || !containerRef.current?.contains(keyEl)) return null;
    const midi = Number(keyEl.dataset.midi);
    return Number.isFinite(midi) ? midi : null;
  }, []);

  const updatePointer = useCallback(
    (pointerId: number, next: number | null) => {
      const prev = pointersRef.current.get(pointerId) ?? null;
      if (prev === next) return;
      if (prev !== null) noteOff(prev);
      if (next !== null) noteOn(next);
      pointersRef.current.set(pointerId, next);
    },
    [noteOn, noteOff],
  );

  const releasePointer = useCallback(
    (pointerId: number) => {
      if (!activePointersRef.current.has(pointerId)) return;
      activePointersRef.current.delete(pointerId);
      const prev = pointersRef.current.get(pointerId) ?? null;
      pointersRef.current.delete(pointerId);
      if (prev !== null) noteOff(prev);
    },
    [noteOff],
  );

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      const midi = midiAtPoint(event.clientX, event.clientY);
      if (midi === null) return;
      try { containerRef.current?.setPointerCapture(event.pointerId); } catch { /* noop */ }
      activePointersRef.current.add(event.pointerId);
      pointersRef.current.set(event.pointerId, null);
      updatePointer(event.pointerId, midi);
    },
    [midiAtPoint, updatePointer],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!activePointersRef.current.has(event.pointerId)) return;
      event.preventDefault();
      updatePointer(event.pointerId, midiAtPoint(event.clientX, event.clientY));
    },
    [midiAtPoint, updatePointer],
  );

  const onPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      releasePointer(event.pointerId);
      try { containerRef.current?.releasePointerCapture(event.pointerId); } catch { /* noop */ }
    },
    [releasePointer],
  );

  useEffect(() => () => {
    for (const id of Array.from(activePointersRef.current)) releasePointer(id);
  }, [releasePointer]);

  // Tastiera computer (mappa Z–M / Q–U sull'ottava del selettore principale).
  useEffect(() => {
    if (!enableComputerKeyboard) return;
    const baseMidi = (octave + 1) * 12;
    const held = new Set<number>();
    const down = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const semi = KEY_MAP[key];
      if (semi === undefined) return;
      event.preventDefault();
      const midi = baseMidi + semi;
      if (held.has(midi)) return;
      held.add(midi);
      noteOn(midi);
    };
    const up = (event: KeyboardEvent) => {
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const semi = KEY_MAP[key];
      if (semi === undefined) return;
      const midi = baseMidi + semi;
      if (!held.has(midi)) return;
      held.delete(midi);
      noteOff(midi);
    };
    const blur = () => {
      for (const midi of Array.from(held)) { held.delete(midi); noteOff(midi); }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      blur();
    };
  }, [enableComputerKeyboard, octave, noteOn, noteOff]);

  // Loop LED RGB: note suonate + scala/accordo + Piano Roll + Arranger.
  useAnimationFrame((_delta, elapsed) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h, dpr } = dimsRef.current;
    if (w <= 1 || h <= 1) return;
    const s = stateRef.current;

    // 1) Note attive (tastiera fisica / PC)
    const live = new Set<number>(s.activeNotes);
    for (const midi of live) {
      glowRef.current.set(midi, { until: elapsed + 240, color: RGB_PITCH[((midi % 12) + 12) % 12] });
    }

    // 2) Piano Roll in riproduzione
    const roll = getRollSnapshot();
    const now = performance.now();
    if (roll.playing && now - roll.at < 420) {
      for (const key of roll.notes) {
        const [rowStr, stepStr] = key.split(':');
        if (Number(stepStr) !== roll.step) continue;
        const midi = rollMidiAtStep(Number(rowStr), roll.step);
        if (midi >= START_MIDI && midi <= END_MIDI) {
          live.add(midi);
          glowRef.current.set(midi, { until: elapsed + 320, color: RGB_PITCH[((midi % 12) + 12) % 12] });
        }
      }
    }

    // 3) Arranger Band in riproduzione (basso, accordo, lead)
    if (s.arrangerPlaying && s.arrangerStep >= 0) {
      const ev = getStepEvents(s.arrangerStyle, s.arrangerSection, s.arrangerStep, s.arrangerSteps[s.arrangerStep] ?? true);
      const band: number[] = [];
      if (ev.bassMidi !== null) band.push(ev.bassMidi);
      if (ev.leadMidi !== null) band.push(ev.leadMidi);
      if (ev.compChord) band.push(...ev.compChord);
      for (const midi of band) {
        if (midi >= START_MIDI && midi <= END_MIDI) {
          live.add(midi);
          glowRef.current.set(midi, { until: elapsed + 280, color: RGB_PITCH[((midi % 12) + 12) % 12] });
        }
      }
    }

    // 4) Scala attiva / accordo selezionato: light guide persistente
    const scalePcs = new Set(SCALE_INTERVALS[s.scaleType].map((i) => (i + s.scaleRoot) % 12));
    const chordPcs = new Set(
      s.mode === 'chord'
        ? (s.chordType === 'major' ? [0, 4, 7] : s.chordType === 'minor' ? [0, 3, 7] : s.chordType === 'dom7' ? [0, 4, 7, 10] : [0, 5, 7]).map((i) => (i + s.scaleRoot) % 12)
        : [],
    );
    const guidePcs = chordPcs.size > 0 ? chordPcs : s.scaleLock ? scalePcs : new Set<number>();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#080a0c';
    ctx.fillRect(0, 0, w, h);
    // Riflesso metallico della barra LED.
    const sheen = ctx.createLinearGradient(0, 0, 0, h);
    sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.02)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.75)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    const drawLed = (leftPct: number, widthPct: number, top: number, height: number, color: string, intensity: number) => {
      const x = (leftPct / 100) * w + 1;
      const bw = Math.max(2, (widthPct / 100) * w - 2);
      if (intensity <= 0.01) {
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        ctx.fillRect(x, top, bw, height);
        return;
      }
      ctx.save();
      ctx.globalAlpha = Math.min(1, intensity);
      ctx.shadowColor = color;
      ctx.shadowBlur = 7 * intensity;
      ctx.fillStyle = color;
      ctx.fillRect(x, top, bw, height);
      if (intensity > 0.6) {
        ctx.globalAlpha = (intensity - 0.6) * 1.6;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 1, top + 0.5, Math.max(1, bw - 2), Math.max(1, height - 1));
      }
      ctx.restore();
    };

    // LED sopra i tasti bianchi (light guide principale)
    const whiteWidth = 100 / whites.length;
    whites.forEach((key, i) => {
      const pc = ((key.midi % 12) + 12) % 12;
      const color = RGB_PITCH[pc];
      const liveOn = live.has(key.midi);
      const decay = glowRef.current.get(key.midi);
      const tail = decay && elapsed < decay.until ? (decay.until - elapsed) / 240 : 0;
      const guide = guidePcs.has(pc) ? 0.34 : 0;
      const intensity = liveOn ? 1 : Math.max(tail, guide);
      drawLed(i * whiteWidth, whiteWidth, 2, h * 0.42, color, intensity);
    });

    // LED sopra i tasti neri (light guide anteriore, più sottile)
    blacks.forEach((key) => {
      const pc = ((key.midi % 12) + 12) % 12;
      const color = RGB_PITCH[pc];
      const liveOn = live.has(key.midi);
      const decay = glowRef.current.get(key.midi);
      const tail = decay && elapsed < decay.until ? (decay.until - elapsed) / 240 : 0;
      const guide = guidePcs.has(pc) ? 0.30 : 0;
      const intensity = liveOn ? 1 : Math.max(tail, guide);
      drawLed(key.left, key.width, h * 0.50, h * 0.42, color, intensity);
    });

    // Riflesso di stato sulla striscia (rosso REC / viola SYNC)
    ctx.fillStyle = s.arrangerPlaying ? '#ff2d6b' : 'rgba(0,245,255,0.35)';
    ctx.fillRect(0, h - 1.5, w, 1.5);
  });

  return (
    <div ref={containerRef} className="ws-kb-shell" onContextMenu={(e) => e.preventDefault()}>
      {/* Barra LED RGB sopra ogni singolo tasto */}
      <div className="ws-kb-led-rail" aria-hidden="true">
        <canvas ref={canvasRef} className="ws-kb-led-canvas block h-full w-full" />
      </div>
      {/* Tasti fisici 3D C2–F5 */}
      <div
        className="ws-kb-keys"
        role="group"
        aria-label="Tastiera professionale 3.5 ottave C2-F5 con barra LED RGB"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onLostPointerCapture={onPointerUp}
      >
        <div className="flex h-full w-full">
          {whites.map((key) => {
            const active = activeNotes.has(key.midi);
            const pc = ((key.midi % 12) + 12) % 12;
            return (
              <div
                key={key.midi}
                data-midi={key.midi}
                className={`hw-white-key${active ? ' active' : ''}`}
                style={active ? { boxShadow: `inset 0 0 20px -2px ${RGB_PITCH[pc]}, 0 2px 3px rgba(0,0,0,0.45)` } : undefined}
                aria-label={`Nota ${key.label}`}
              >
                {key.label.startsWith('C') && (
                  <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 text-[7px] font-extrabold text-black/55">
                    {key.label}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {blacks.map((key) => {
          const active = activeNotes.has(key.midi);
          const pc = ((key.midi % 12) + 12) % 12;
          return (
            <div
              key={key.midi}
              data-midi={key.midi}
              className={`hw-black-key${active ? ' active' : ''}`}
              style={{
                left: `${key.left}%`,
                width: `${key.width}%`,
                ...(active ? { boxShadow: `inset 0 0 14px -2px ${RGB_PITCH[pc]}, 0 4px 5px -1px rgba(0,0,0,0.78)` } : {}),
              }}
              aria-label={`Nota ${key.label}`}
            />
          );
        })}
      </div>
    </div>
  );
}
