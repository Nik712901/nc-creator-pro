/**
 * Riga 2 — ARRANGER BAND & 16 DRUM PADS compatti affiancati:
 * 12 stili, INTRO / VAR 1–4 / FILL / ENDING, PLAY / SYNC / BPM,
 * REC LOOP → DECK A / B, 16 pad retroilluminati + multi-pad.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { DECK_ACCENTS } from '@/components/deck/DeckPanel';
import { ARRANGER_SECTIONS, ARRANGER_STYLES } from '@/engine/Arranger';
import type { SamplerId } from '@/engine/Sampler';
import type { ArrangerSectionId, ArrangerStyleId } from '@/engine/Arranger';
import type { MultiPadId } from '@/context/PianoContext';
import { TorxScrews } from './Visuals';

const DRUM_PADS: Array<{ id: SamplerId; label: string; color: string }> = [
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

export interface ArrangerPadsModuleProps {
  accent: string;
  arrangerStyle: ArrangerStyleId;
  setArrangerStyle: (v: ArrangerStyleId) => void;
  arrangerSection: ArrangerSectionId;
  setArrangerSection: (v: ArrangerSectionId) => void;
  arrangerBpm: number;
  setArrangerBpm: (v: number) => void;
  arrangerPlaying: boolean;
  toggleArranger: () => void;
  arrangerStep: number;
  arrangerSteps: boolean[];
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
  sendLoopToDeck: (deckId: 'A' | 'B') => Promise<void>;
  playDrum: (id: SamplerId, velocity?: number) => void;
  triggerMultiPad: (id: MultiPadId) => void;
}

export function ArrangerPadsModule(props: ArrangerPadsModuleProps) {
  const [activePad, setActivePad] = useState<SamplerId | null>(null);
  const [activeMulti, setActiveMulti] = useState<MultiPadId | null>(null);
  const padTimer = useRef<number | null>(null);
  const multiTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (padTimer.current !== null) window.clearTimeout(padTimer.current);
    if (multiTimer.current !== null) window.clearTimeout(multiTimer.current);
  }, []);

  const firePad = (pad: (typeof DRUM_PADS)[number]) => {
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
    <section className="hw-module ws-module ws-arranger-module min-h-0 min-w-0" aria-label="Arranger Band e 16 Drum Pads">
      <TorxScrews />
      <div className="hw-module-header min-h-0 min-w-0">
        <span className="hw-module-title">ARRANGER BAND / 16 PADS</span>
        <span className="ws-badge" style={{ color: '#ff4fa3', borderColor: 'rgba(255,79,163,0.45)' }}>
          REC LOOP → DECK A/B
        </span>
      </div>
      <div className="ws-ap-body min-h-0 min-w-0">
        {/* Colonna Arranger: 12 stili + sezioni + trasporto */}
        <div className="ws-ap-arranger">
          <div className="ws-ap-styles">
            {ARRANGER_STYLES.map((s) => (
              <button key={s.id} type="button" onClick={() => props.setArrangerStyle(s.id)}
                className="ws-ap-style-btn" title={s.description} style={btn(props.arrangerStyle === s.id, s.accent)}>
                {s.label}
              </button>
            ))}
          </div>
          <div className="ws-ap-sections">
            {ARRANGER_SECTIONS.map((sec) => (
              <button key={sec.id} type="button" onClick={() => props.setArrangerSection(sec.id)}
                className="ws-ap-btn flex-1" style={btn(props.arrangerSection === sec.id, props.accent)}>
                {sec.label}
              </button>
            ))}
          </div>
          <div className="ws-ap-transport">
            <button type="button" onClick={props.toggleArranger} className="ws-ap-btn" style={btn(props.arrangerPlaying, 'rgb(var(--neon-red))')}>
              {props.arrangerPlaying ? '■ STOP' : '▶ PLAY'}
            </button>
            <button type="button" onClick={() => props.setArrangerSyncStart(!props.arrangerSyncStart)} className="ws-ap-btn" style={btn(props.arrangerSyncStart, 'var(--deck-b)')}>
              SYNC
            </button>
            <div className="hw-ctl-step">
              <button type="button" onClick={() => props.setArrangerBpm(props.arrangerBpm - 1)} className="hw-ctl-step-btn" aria-label="BPM meno">−</button>
              <span className="hw-ctl-step-num w-7">{props.arrangerBpm}</span>
              <button type="button" onClick={() => props.setArrangerBpm(props.arrangerBpm + 1)} className="hw-ctl-step-btn" aria-label="BPM piu">+</button>
            </div>
            <button type="button" onClick={props.toggleLoopRecording} className="ws-ap-btn" style={btn(props.loopRecording, 'rgb(var(--neon-red))')}>
              ● REC LOOP
            </button>
            <button type="button" onClick={() => props.setIncludeArranger(!props.includeArranger)} className="ws-ap-btn" style={btn(props.includeArranger, props.accent)}>
              +ARR {props.includeArranger ? 'ON' : 'OFF'}
            </button>
            <span className="ws-ap-status truncate" title={props.loopStatus}>
              {props.loopRecording ? 'REC' : `${props.loopEventsCount} EVT`}
            </span>
          </div>
          <div className="ws-ap-decks">
            {(['A', 'B'] as const).map((deckId) => (
              <button
                key={deckId}
                type="button"
                onClick={() => void props.sendLoopToDeck(deckId)}
                className="ws-ap-deck-btn"
                style={{
                  color: DECK_ACCENTS[deckId],
                  borderColor: `color-mix(in srgb, ${DECK_ACCENTS[deckId]} 50%, transparent)`,
                  background: `color-mix(in srgb, ${DECK_ACCENTS[deckId]} 10%, transparent)`,
                  boxShadow: `0 0 12px -5px ${DECK_ACCENTS[deckId]}`,
                }}
              >
                REC LOOP → DECK {deckId}
              </button>
            ))}
          </div>
          <div className="ws-ap-stepbar" aria-label="Step arranger 16 passi">
            {Array.from({ length: 16 }, (_, step) => {
              const on = props.arrangerSteps[step] !== false;
              const cur = props.arrangerPlaying && props.arrangerStep === step;
              const beat = step % 4 === 0;
              return (
                <span
                  key={step}
                  className={`ws-ap-stepled${cur ? ' cur' : ''}${on ? ' on' : ''}${beat ? ' beat' : ''}`}
                  style={cur
                    ? { background: props.accent, boxShadow: `0 0 7px ${props.accent}`, borderColor: props.accent }
                    : undefined}
                />
              );
            })}
          </div>
        </div>

        {/* Colonna Drum Pads: 8×2 + multi-pad + preview */}
        <div className="ws-ap-pads">
          <div className="ws-ap-drum-grid">
            {DRUM_PADS.map((pad) => {
              const on = activePad === pad.id;
              return (
                <button
                  key={pad.id}
                  type="button"
                  onPointerDown={(e) => { e.preventDefault(); firePad(pad); }}
                  className={`hw-mpc-pad ws-ap-pad${on ? ' lit' : ''}`}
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
          <div className="ws-ap-multi">
            {MULTI_PADS.map((p) => (
              <button key={p.id} type="button" onPointerDown={(e) => { e.preventDefault(); fireMulti(p.id); }}
                className="ws-ap-btn flex-1" style={btn(activeMulti === p.id, p.color)}>{p.label}</button>
            ))}
            <button type="button" onClick={props.toggleLoopPreview} className="ws-ap-btn" style={btn(props.loopPreviewing, 'var(--deck-b)')}>
              {props.loopPreviewing ? '■ PRV' : '▶ PRV'}
            </button>
          </div>
        </div>
      </div>
      <span className="ws-module-foot" style={{ ['--ws-accent' as string]: props.accent } as CSSProperties}>ACE BAND / 16 MPC PADS</span>
    </section>
  );
}
