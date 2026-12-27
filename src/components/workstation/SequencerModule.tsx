/**
 * Modulo 4 — ACE PIANO ROLL EDITOR + ARRANGER BAND + 16 DRUM PADS + REC → DECK A/B:
 * mini Piano Roll cliccabile con testina scorrente e PLAY ROLL, registrazione
 * automatica note dalla tastiera, 12 stili / sezioni / PLAY-SYNC, 16 pad
 * retroilluminati e invio loop diretto ai deck.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { DECK_ACCENTS } from '@/components/deck/DeckPanel';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { ARRANGER_SECTIONS, ARRANGER_STYLES } from '@/engine/Arranger';
import type { SamplerId } from '@/engine/Sampler';
import type { PianoTimbre } from '@/engine/PianoSynth';
import type { PianoSynth } from '@/engine/PianoSynth';
import type { DJEngine } from '@/engine/DJEngine';
import type { ArrangerSectionId, ArrangerStyleId } from '@/engine/Arranger';
import type { MultiPadId } from '@/context/PianoContext';
import { TorxScrews } from './Visuals';

const STEPS = 16;
const ROWS = 12;
const NOTE_LABELS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const ROW_LABELS = Array.from({ length: ROWS }, (_, r) => NOTE_LABELS[11 - r]);

interface DrumPadDef { id: SamplerId; label: string; color: string }
const DRUM_PADS: DrumPadDef[] = [
  { id: 'kick', label: 'KICK', color: '#ccff00' }, { id: 'kickHard', label: 'KICK+', color: '#b4ff00' },
  { id: 'kickSnare', label: 'SNARE', color: '#00f5ff' }, { id: 'kickClap', label: 'SNARE+', color: '#5eead4' },
  { id: 'clap', label: 'CLAP', color: '#22d3ee' }, { id: 'hihat1', label: 'HAT', color: '#a3e635' },
  { id: 'hihat2', label: 'HAT 2', color: '#facc15' }, { id: 'hihat3', label: 'HAT 3', color: '#fb923c' },
  { id: 'hihat4', label: 'OPEN HAT', color: '#f472b6' }, { id: 'riser', label: 'RISER', color: '#c084fc' },
  { id: 'drop', label: 'DROP', color: '#ff1e56' }, { id: 'spin', label: 'SPIN', color: '#60a5fa' },
  { id: 'laser', label: 'LASER', color: '#e879f9' }, { id: 'voxHey', label: 'HEY', color: '#5eead4' },
  { id: 'voxYeah', label: 'YEAH', color: '#fde047' }, { id: 'airhorn', label: 'AIRHORN', color: '#ff6a00' },
];

const MULTI_PADS: Array<{ id: MultiPadId; label: string; color: string }> = [
  { id: 'riff1', label: 'RIFF 1', color: '#39ff14' },
  { id: 'brassHit', label: 'BRASS', color: '#ffb300' },
  { id: 'synthArp', label: 'ARP', color: '#00f5ff' },
  { id: 'percGroove', label: 'PERC', color: '#ff3131' },
];

const cellKey = (row: number, step: number) => `${row}:${step}`;
const initialRoll = () => {
  const s = new Set<string>();
  [[11, 0], [8, 2], [6, 4], [9, 6], [11, 8], [7, 10], [4, 12], [6, 14]].forEach(([row, step]) => s.add(cellKey(row, step)));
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
}: {
  engine: DJEngine;
  synth: PianoSynth;
  timbre: PianoTimbre;
  bpm: number;
  accent: string;
  activeNotes: Set<number>;
  playing: boolean;
  recording: boolean;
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

  const stepWidth = 100 / STEPS;
  return (
    <div className="ws-roll" aria-label="Mini Piano Roll editor">
      <div className="ws-roll-keys">
        <span className="ws-roll-head">NOTE</span>
        {ROW_LABELS.map((label, row) => (
          <span key={row} className={`ws-roll-key${label.includes('#') ? ' black' : ''}`}>{label}</span>
        ))}
      </div>
      <div className="ws-roll-grid-wrap">
        <div className="ws-roll-steps">
          {Array.from({ length: STEPS }, (_, step) => (
            <span key={step} className={`ws-roll-step-num${step % 4 === 0 ? ' beat' : ''}`}>{step + 1}</span>
          ))}
        </div>
        <div className="ws-roll-grid">
          {Array.from({ length: ROWS }, (_, row) => (
            <div key={row} className="ws-roll-row">
              {Array.from({ length: STEPS }, (_, step) => {
                const on = notes.has(cellKey(row, step));
                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() => toggle(row, step)}
                    aria-label={`Nota ${ROW_LABELS[row]} step ${step + 1}`}
                    aria-pressed={on}
                    className={`ws-roll-cell${on ? ' on' : ''}${step % 4 === 0 ? ' beat' : ''}`}
                    style={on ? { background: accent, boxShadow: `0 0 8px -2px ${accent}` } : undefined}
                  />
                );
              })}
            </div>
          ))}
          <div ref={playheadRef} className="ws-roll-playhead" style={{ width: `${stepWidth}%` }} />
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
  arrangerStyle: ArrangerStyleId;
  setArrangerStyle: (v: ArrangerStyleId) => void;
  arrangerSection: ArrangerSectionId;
  setArrangerSection: (v: ArrangerSectionId) => void;
  arrangerBpm: number;
  setArrangerBpm: (v: number) => void;
  arrangerPlaying: boolean;
  toggleArranger: () => void;
  arrangerSyncStart: boolean;
  setArrangerSyncStart: (v: boolean) => void;
  loopRecording: boolean;
  loopEventsCount: number;
  loopPreviewing: boolean;
  loopStatus: string;
  includeArranger: boolean;
  setIncludeArranger: (v: boolean) => void;
  toggleLoopRecording: () => void;
  toggleLoopPreview: () => void;
  clearLoop: () => void;
  sendLoopToDeck: (deckId: 'A' | 'B') => Promise<void>;
  playDrum: (id: SamplerId, velocity?: number) => void;
  triggerMultiPad: (id: MultiPadId) => void;
}

export function SequencerModule(props: SequencerModuleProps) {
  const [rollPlaying, setRollPlaying] = useState(false);
  const [rollRec, setRollRec] = useState(false);
  const [activePad, setActivePad] = useState<SamplerId | null>(null);
  const [activeMulti, setActiveMulti] = useState<MultiPadId | null>(null);
  const padTimer = useRef<number | null>(null);
  const multiTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (padTimer.current !== null) window.clearTimeout(padTimer.current);
    if (multiTimer.current !== null) window.clearTimeout(multiTimer.current);
  }, []);

  const firePad = (pad: DrumPadDef) => {
    props.playDrum(pad.id);
    setActivePad(pad.id);
    if (padTimer.current !== null) window.clearTimeout(padTimer.current);
    padTimer.current = window.setTimeout(() => setActivePad((c) => (c === pad.id ? null : c)), 140);
  };
  const fireMulti = (id: MultiPadId) => {
    props.triggerMultiPad(id);
    setActiveMulti(id);
    if (multiTimer.current !== null) window.clearTimeout(multiTimer.current);
    multiTimer.current = window.setTimeout(() => setActiveMulti((c) => (c === id ? null : c)), 200);
  };

  const btn = (active: boolean, color: string) =>
    active ? { background: color, borderColor: color, color: 'var(--on-accent)', boxShadow: `0 0 10px -4px ${color}` } : undefined;

  return (
    <section className="hw-module ws-module min-h-0 min-w-0" aria-label="ACE Piano Roll Arranger Drum Pads">
      <TorxScrews />
      <div className="hw-module-header min-h-0 min-w-0">
        <span className="hw-module-title">ACE PIANO ROLL / ARRANGER</span>
        <span className="ws-badge" style={{ color: '#ff4fa3', borderColor: 'rgba(255,79,163,0.4)' }}>
          REC → DECK A/B
        </span>
      </div>
      <div className="ws-seq-body min-h-0 min-w-0">
        {/* Piano Roll + trasporto compatto */}
        <div className="ws-roll-block min-h-0 min-w-0">
          <div className="ws-roll-toolbar">
            <button type="button" className="ws-mini-btn" onClick={() => setRollPlaying(!rollPlaying)} style={btn(rollPlaying, '#ccff00')}>
              {rollPlaying ? '■ STOP ROLL' : '▶ PLAY ROLL'}
            </button>
            <button type="button" className="ws-mini-btn" onClick={() => { setRollRec(!rollRec); if (!rollRec) props.toggleLoopRecording(); }} style={btn(rollRec, 'rgb(var(--neon-red))')}>
              ● REC{rollRec ? ' ARM' : ' ROLL'}
            </button>
            <button type="button" className="ws-mini-btn" onClick={props.clearLoop}>CLEAR</button>
            <span className="ws-roll-status truncate" title={props.loopStatus}>
              {props.loopRecording ? 'REC' : `${props.loopEventsCount} NOTE`} · {props.arrangerBpm} BPM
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
          />
        </div>

        {/* Arranger band compatta: 12 stili + sezioni + PLAY/SYNC */}
        <div className="ws-arranger-compact">
          <div className="ws-arranger-line">
            <span className="ws-mini-label">STYLE</span>
            <div className="ws-style-grid">
              {ARRANGER_STYLES.map((s) => (
                <button key={s.id} type="button" onClick={() => props.setArrangerStyle(s.id)} className="ws-style-btn" title={s.description} style={btn(props.arrangerStyle === s.id, s.accent)}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <div className="ws-arranger-line">
            <span className="ws-mini-label">PART</span>
            {ARRANGER_SECTIONS.map((sec) => (
              <button key={sec.id} type="button" onClick={() => props.setArrangerSection(sec.id)} className="ws-mini-btn flex-1" style={btn(props.arrangerSection === sec.id, props.accent)}>
                {sec.label}
              </button>
            ))}
            <div className="hw-ctl-step">
              <button type="button" onClick={() => props.setArrangerBpm(props.arrangerBpm - 1)} className="hw-ctl-step-btn" aria-label="BPM meno">−</button>
              <span className="hw-ctl-step-num w-7">{props.arrangerBpm}</span>
              <button type="button" onClick={() => props.setArrangerBpm(props.arrangerBpm + 1)} className="hw-ctl-step-btn" aria-label="BPM piu">+</button>
            </div>
            <button type="button" onClick={props.toggleArranger} className="ws-mini-btn" style={btn(props.arrangerPlaying, 'rgb(var(--neon-red))')}>
              {props.arrangerPlaying ? '■ STOP' : '▶ PLAY'}
            </button>
            <button type="button" onClick={() => props.setArrangerSyncStart(!props.arrangerSyncStart)} className="ws-mini-btn" style={btn(props.arrangerSyncStart, 'var(--deck-b)')}>
              SYNC
            </button>
          </div>
        </div>

        {/* 16 Drum Pads + Multi-Pads + DECK A/B */}
        <div className="ws-pads-block min-h-0 min-w-0">
          <div className="ws-drum-grid">
            {DRUM_PADS.map((pad) => {
              const on = activePad === pad.id;
              return (
                <button
                  key={pad.id}
                  type="button"
                  onPointerDown={(e) => { e.preventDefault(); firePad(pad); }}
                  className={`hw-mpc-pad ws-drum-pad${on ? ' lit' : ''}`}
                  style={on
                    ? { background: pad.color, borderColor: pad.color, color: 'var(--on-accent)', boxShadow: `0 0 14px -2px ${pad.color}` }
                    : { color: pad.color, borderColor: `color-mix(in srgb, ${pad.color} 32%, transparent)`, background: `linear-gradient(180deg, color-mix(in srgb, ${pad.color} 10%, transparent), rgba(0,0,0,0.3))` }}
                >
                  <div className="hw-pad-light" style={{ background: on ? pad.color : 'transparent' }} />
                  {pad.label}
                </button>
              );
            })}
          </div>
          <div className="ws-send-col">
            <div className="ws-multi-strip">
              {MULTI_PADS.map((p) => (
                <button key={p.id} type="button" onPointerDown={(e) => { e.preventDefault(); fireMulti(p.id); }}
                  className="ws-mini-btn flex-1" style={btn(activeMulti === p.id, p.color)}>{p.label}</button>
              ))}
            </div>
            <button type="button" onClick={() => props.setIncludeArranger(!props.includeArranger)} className="ws-mini-btn" style={btn(props.includeArranger, props.accent)}>
              + ARRANGER {props.includeArranger ? 'ON' : 'OFF'}
            </button>
            <button type="button" onClick={props.toggleLoopPreview} className="ws-mini-btn" style={btn(props.loopPreviewing, 'var(--deck-b)')}>
              {props.loopPreviewing ? '■ PREVIEW' : '▶ PREVIEW'}
            </button>
            <div className="ws-deck-send">
              {(['A', 'B'] as const).map((deckId) => (
                <button key={deckId} type="button" onClick={() => void props.sendLoopToDeck(deckId)}
                  className="ws-deck-btn"
                  style={{
                    color: DECK_ACCENTS[deckId],
                    borderColor: `color-mix(in srgb, ${DECK_ACCENTS[deckId]} 50%, transparent)`,
                    background: `color-mix(in srgb, ${DECK_ACCENTS[deckId]} 10%, transparent)`,
                    boxShadow: `0 0 12px -5px ${DECK_ACCENTS[deckId]}`,
                  }}
                >
                  DECK {deckId}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <span className="ws-module-foot" style={{ ['--ws-accent' as string]: props.accent } as CSSProperties}>ACE ROLL / 16 STEP / WAV LOOP</span>
    </section>
  );
}
