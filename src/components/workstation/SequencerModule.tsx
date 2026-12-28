/**
 * Riga 1 / Modulo 4 — ACE PIANO ROLL:
 * griglia note MIDI interattiva con barre melodiche colorate, zoom,
 * testina scorrente e PLAY / REC / CLEAR. Pubblica lo step corrente sul
 * bus LED per illuminare la tastiera in tempo reale durante la riproduzione.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import type { SamplerId } from '@/engine/Sampler';
import type { PianoTimbre, PianoSynth } from '@/engine/PianoSynth';
import type { DJEngine } from '@/engine/DJEngine';
import type { MultiPadId } from '@/context/PianoContext';
import { TorxScrews } from './Visuals';
import { publishRoll } from './rollBus';

const STEPS = 16;
const ROWS = 12;
const NOTE_LABELS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const ROW_LABELS = Array.from({ length: ROWS }, (_, r) => NOTE_LABELS[11 - r]);
/** Colore melodico per riga (dal basso verso l'alto: viola → ciano → lime). */
const ROW_COLORS = [
  '#ff4fa3', '#e879f9', '#c084fc', '#a855f7', '#818cf8', '#60a5fa',
  '#38bdf8', '#00f5ff', '#22d3ee', '#34d399', '#a3e635', '#ccff00',
];

const cellKey = (row: number, step: number) => `${row}:${step}`;
const initialRoll = () => {
  const s = new Set<string>();
  [[11, 0], [8, 2], [6, 4], [9, 6], [11, 8], [7, 10], [4, 12], [6, 14], [11, 12], [9, 14]].forEach(([row, step]) => s.add(cellKey(row, step)));
  return s;
};

function PianoRoll({
  engine,
  synth,
  timbre,
  bpm,
  accent,
  activeNotes,
  playing,
  recording,
  zoom,
}: {
  engine: DJEngine;
  synth: PianoSynth;
  timbre: PianoTimbre;
  bpm: number;
  accent: string;
  activeNotes: Set<number>;
  playing: boolean;
  recording: boolean;
  zoom: number;
}) {
  const [notes, setNotes] = useState<Set<string>>(initialRoll);
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const recordingRef = useRef(recording);
  recordingRef.current = recording;
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  const timbreRef = useRef(timbre);
  timbreRef.current = timbre;
  const playheadRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef(0);
  const prevActiveRef = useRef<Set<number>>(new Set());

  const triggerStep = useCallback(
    (step: number) => {
      void engine.unlock();
      const ctx = engine.getContext();
      const stepDur = 60 / Math.max(40, bpmRef.current) / 4;
      for (let row = 0; row < ROWS; row += 1) {
        if (notesRef.current.has(cellKey(row, step))) {
          const midi = 60 + (11 - row);
          synth.playAt(midi, ctx.currentTime, stepDur * 0.88, 0.62, timbreRef.current);
        }
      }
      publishRoll(step, notesRef.current, true);
    },
    [engine, synth],
  );

  useAnimationFrame((_delta, elapsed) => {
    const stepDurMs = (60 / Math.max(40, bpmRef.current) / 4) * 1000;
    const step = Math.floor(elapsed / stepDurMs) % STEPS;
    if (playheadRef.current) {
      const frac = (elapsed % stepDurMs) / stepDurMs;
      playheadRef.current.style.left = `${((step + frac) / STEPS) * 100}%`;
    }
    if (step !== stepRef.current) {
      stepRef.current = step;
      if (playingRef.current) triggerStep(step);
    }
  });

  useEffect(() => {
    if (!playing) publishRoll(stepRef.current, notesRef.current, false);
  }, [playing]);

  // Registrazione automatica delle note suonate dalla tastiera.
  useEffect(() => {
    if (!recordingRef.current) {
      prevActiveRef.current = new Set(activeNotes);
      return;
    }
    const prev = prevActiveRef.current;
    const added = Array.from(activeNotes).filter((n) => !prev.has(n));
    prevActiveRef.current = new Set(activeNotes);
    if (added.length === 0) return;
    const step = stepRef.current;
    setNotes((current) => {
      const next = new Set(current);
      for (const midi of added) {
        const pc = ((midi % 12) + 12) % 12;
        next.add(cellKey(11 - pc, step));
      }
      return next;
    });
    void engine.unlock();
    const ctx = engine.getContext();
    for (const midi of added) synth.playAt(midi, ctx.currentTime, 0.16, 0.72, timbreRef.current);
  }, [activeNotes, engine, synth]);

  const toggle = (row: number, step: number) => {
    const key = cellKey(row, step);
    const on = !notes.has(key);
    setNotes((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
    if (on) {
      void engine.unlock();
      synth.playAt(60 + (11 - row), engine.getContext().currentTime, 0.16, 0.68, timbre);
    }
  };

  /** Raggruppa le celle attive consecutive in barre melodiche colorate. */
  const bars: Array<{ row: number; from: number; span: number; color: string }> = [];
  for (let row = 0; row < ROWS; row += 1) {
    let from = -1;
    for (let step = 0; step <= STEPS; step += 1) {
      const on = step < STEPS && notes.has(cellKey(row, step));
      if (on && from < 0) from = step;
      if (!on && from >= 0) {
        bars.push({ row, from, span: step - from, color: ROW_COLORS[row] });
        from = -1;
      }
    }
  }

  const stepWidth = 100 / STEPS;
  return (
    <div className="ws-roll" aria-label="ACE Piano Roll MIDI interattivo">
      <div className="ws-roll-keys">
        <span className="ws-roll-head">NOTE</span>
        {ROW_LABELS.map((label, row) => (
          <span key={row} className={`ws-roll-key${label.includes('#') ? ' black' : ''}`} style={{ color: ROW_COLORS[row] }}>{label}</span>
        ))}
      </div>
      <div className="ws-roll-viewport">
        <div className="ws-roll-grid-wrap" style={{ width: `${zoom * 100}%` }}>
          <div className="ws-roll-steps">
            {Array.from({ length: STEPS }, (_, step) => (
              <span key={step} className={`ws-roll-step-num${step % 4 === 0 ? ' beat' : ''}`}>{step + 1}</span>
            ))}
          </div>
          <div className="ws-roll-grid">
            {/* Barre melodiche colorate di sotto */}
            <div className="ws-roll-bars" aria-hidden="true">
              {bars.map((b) => (
                <span
                  key={`${b.row}:${b.from}`}
                  className="ws-roll-bar"
                  style={{
                    top: `calc(${(b.row / ROWS) * 100}% + 1px)`,
                    height: `calc(${100 / ROWS}% - 2px)`,
                    left: `calc(${(b.from / STEPS) * 100}% + 1px)`,
                    width: `calc(${(b.span / STEPS) * 100}% - 2px)`,
                    background: `linear-gradient(90deg, color-mix(in srgb, ${b.color} 45%, transparent), ${b.color})`,
                    boxShadow: `0 0 9px -2px ${b.color}, inset 0 1px 0 rgba(255,255,255,0.5)`,
                    borderColor: b.color,
                  }}
                />
              ))}
            </div>
            {Array.from({ length: ROWS }, (_, row) => (
              <div key={row} className="ws-roll-row">
                {Array.from({ length: STEPS }, (_, step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => toggle(row, step)}
                    aria-label={`Nota ${ROW_LABELS[row]} step ${step + 1}`}
                    aria-pressed={notes.has(cellKey(row, step))}
                    className={`ws-roll-cell${notes.has(cellKey(row, step)) ? ' on' : ''}${step % 4 === 0 ? ' beat' : ''}`}
                  />
                ))}
              </div>
            ))}
            <div ref={playheadRef} className="ws-roll-playhead" style={{ width: `${stepWidth}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}

export interface SequencerModuleProps {
  engine: DJEngine;
  synth: PianoSynth;
  timbre: PianoTimbre;
  accent: string;
  activeNotes: Set<number>;
  arrangerBpm: number;
  loopRecording: boolean;
  loopEventsCount: number;
  loopStatus: string;
  includeArranger: boolean;
  setIncludeArranger: (v: boolean) => void;
  toggleLoopRecording: () => void;
  clearLoop: () => void;
  sendLoopToDeck: (deckId: 'A' | 'B') => Promise<void>;
  playDrum: (id: SamplerId, velocity?: number) => void;
  triggerMultiPad: (id: MultiPadId) => void;
}

export function SequencerModule(props: SequencerModuleProps) {
  const [rollPlaying, setRollPlaying] = useState(false);
  const [rollRec, setRollRec] = useState(false);
  const [zoom, setZoom] = useState(1);
  const btn = (active: boolean, color: string) =>
    active ? { background: color, borderColor: color, color: 'var(--on-accent)', boxShadow: `0 0 10px -4px ${color}` } : undefined;

  return (
    <section className="hw-module ws-module ws-roll-module min-h-0 min-w-0" aria-label="ACE Piano Roll MIDI">
      <TorxScrews />
      <div className="hw-module-header min-h-0 min-w-0">
        <span className="hw-module-title">ACE PIANO ROLL</span>
        <span className="ws-badge" style={{ color: '#ff4fa3', borderColor: 'rgba(255,79,163,0.4)' }}>
          MIDI GRID · ZOOM
        </span>
      </div>
      <div className="ws-seq-body min-h-0 min-w-0">
        <div className="ws-roll-toolbar">
          <button type="button" className="ws-mini-btn" onClick={() => setRollPlaying(!rollPlaying)} style={btn(rollPlaying, '#ccff00')}>
            {rollPlaying ? '■ PLAY' : '▶ PLAY'}
          </button>
          <button type="button" className="ws-mini-btn" onClick={() => { setRollRec(!rollRec); if (!rollRec) props.toggleLoopRecording(); }} style={btn(rollRec, 'rgb(var(--neon-red))')}>
            ● REC
          </button>
          <button type="button" className="ws-mini-btn" onClick={props.clearLoop}>CLEAR</button>
          <span className="ws-roll-zoom" title="Zoom orizzontale">
            <button type="button" className="ws-mini-btn" onClick={() => setZoom((z) => Math.max(1, z - 0.5))} aria-label="Zoom meno">−</button>
            <span className="readout">{zoom.toFixed(1)}×</span>
            <button type="button" className="ws-mini-btn" onClick={() => setZoom((z) => Math.min(2.5, z + 0.5))} aria-label="Zoom piu">+</button>
          </span>
          <span className="ws-roll-status truncate" title={props.loopStatus}>
            {props.loopRecording ? 'REC' : `${props.loopEventsCount} EVT`} · {props.arrangerBpm} BPM
          </span>
        </div>
        <PianoRoll
          engine={props.engine}
          synth={props.synth}
          timbre={props.timbre}
          bpm={props.arrangerBpm}
          accent={props.accent}
          activeNotes={props.activeNotes}
          playing={rollPlaying}
          recording={rollRec}
          zoom={zoom}
        />
        <div className="ws-roll-foot-row">
          <button type="button" className="ws-mini-btn" onClick={() => props.setIncludeArranger(!props.includeArranger)} style={btn(props.includeArranger, props.accent)}>
            + ARRANGER {props.includeArranger ? 'ON' : 'OFF'}
          </button>
          {(['A', 'B'] as const).map((deckId) => (
            <button key={deckId} type="button" className="ws-mini-btn flex-1" onClick={() => void props.sendLoopToDeck(deckId)}>
              → DECK {deckId}
            </button>
          ))}
        </div>
      </div>
      <span className="ws-module-foot" style={{ ['--ws-accent' as string]: props.accent } as CSSProperties}>ACE ROLL / 16 STEP / WAV LOOP</span>
    </section>
  );
}
