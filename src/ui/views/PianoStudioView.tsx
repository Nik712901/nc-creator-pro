import { useCallback, useContext, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowLeft, Disc3, Layers, Maximize, Mic, MicOff, Minimize, Play, Repeat, Square, X, Zap, Radio, Circle, GitBranch, ChevronLeft, ChevronRight } from 'lucide-react';
import { SYNTH_PRESETS, PianoEngine, type PianoFxName } from '@/ui/audio/pianoEngine';
import { renderLoopToWavFile, type LoopNoteEvent } from '@/ui/audio/loopExport';
import { ConsoleContext } from '@/ui/store/ConsoleContext';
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

/** 20+ Banchi Sintetizzatori & Strumenti Estesi su 2 pagine */
const SYNTH_BANKS_PAGE_1: Array<{ id: string; label: string; group: string }> = [
  { id: 'trance-supersaw', label: 'Trance Supersaw', group: 'Lead' },
  { id: 'eurodance-lead', label: 'Eurodance Lead', group: 'Lead' },
  { id: 'deep-house-chord', label: 'Deep House Chord', group: 'Keys' },
  { id: 'tech-house-bass', label: 'Tech House Bass', group: 'Bass' },
  { id: 'acid-303', label: 'Acid 303', group: 'Bass' },
  { id: 'rock-overdrive-guitar', label: 'Rock Overdrive Guitar', group: 'Guitar' },
  { id: 'concert-grand-piano', label: 'Concert Grand Piano', group: 'Keys' },
  { id: 'rhodes-e-piano', label: 'Rhodes E-Piano', group: 'Keys' },
  { id: 'orchestral-strings', label: 'Orchestral Strings', group: 'Orchestral' },
  { id: 'brass-section', label: 'Brass Section', group: 'Orchestral' },
  { id: 'cosmic-pad', label: 'Cosmic Pad', group: 'Pad' },
  { id: 'sub-808', label: 'Sub 808', group: 'Bass' },
];

const VOCAL_BANKS_PAGE_2: Array<{ id: string; label: string; group: string }> = [
  { id: 'angelic-soprano-choir', label: 'Angelic Soprano Choir', group: 'Vocals' },
  { id: 'trance-diva-ah', label: 'Trance Diva "Ah"', group: 'Vocals' },
  { id: 'soulful-house-oh', label: 'Soulful House "Oh"', group: 'Vocals' },
  { id: 'ethereal-female-harmony', label: 'Ethereal Female Harmony', group: 'Vocals' },
  { id: 'heavenly-vocal-pad', label: 'Heavenly Vocal Pad', group: 'Vocals' },
  { id: 'cosmic-pad', label: 'Cosmic Pad', group: 'Pad' },
  { id: 'choir', label: 'Choir', group: 'Pad' },
  { id: 'ethereal-heavenly-pad', label: 'Ethereal Heavenly Pad', group: 'Pad' },
  { id: 'angelic-female-choir', label: 'Angelic Female Choir', group: 'Vocals' },
  { id: 'trance-diva-vocal', label: 'Trance Diva Vocal', group: 'Vocals' },
  { id: 'house-organ', label: 'House Organ', group: 'Keys' },
  { id: 'tech-sub', label: 'Tech Sub', group: 'Bass' },
];

const ORCHESTRA_BASS_PAGE_3: Array<{ id: string; label: string; group: string }> = [
  { id: 'orch-strings-ensemble', label: 'Strings Ensemble', group: 'Orchestral' },
  { id: 'orch-brass-hit', label: 'Brass Hit', group: 'Orchestral' },
  { id: 'orch-sub-808', label: 'Sub 808', group: 'Bass' },
  { id: 'fm-electric-bass', label: 'FM Electric Bass', group: 'Bass' },
  { id: 'slap-bass', label: 'Slap Bass', group: 'Bass' },
  { id: 'acoustic-guitar', label: 'Acoustic Guitar', group: 'Guitar' },
  { id: 'crystal-bell', label: 'Crystal Bell', group: 'Keys' },
  { id: 'trance-gate-pad', label: 'Trance Gate Pad', group: 'Pad' },
  { id: 'analog-brass', label: 'Analog Brass', group: 'Orchestral' },
  { id: 'marimba', label: 'Marimba', group: 'Keys' },
  { id: 'sax-lead', label: 'Sax Lead', group: 'Lead' },
  { id: 'choir-pad', label: 'Choir Pad', group: 'Pad' },
];

const BANK_PAGE_TITLES: Record<number, string> = {
  1: 'SINTETIZZATORI & STRUMENTI',
  2: 'VOCALIST DONNE REALI',
  3: 'ORCHESTRA & BASS',
};

const BANK_PAGE_LABELS: Record<number, string> = {
  1: '1 · SYNTH',
  2: '2 · VOCAL',
  3: '3 · ORCH & BASS',
};

/** CHORD MODE 1-touch: accordi completi con un solo tasto. */
const CHORD_MODES: Array<{ id: 'off' | 'minor' | 'major' | '7th' | 'anthem'; label: string; offsets: number[] }> = [
  { id: 'off', label: 'OFF', offsets: [0] },
  { id: 'minor', label: 'Minore', offsets: [0, 3, 7, 12] },
  { id: 'major', label: 'Maggiore', offsets: [0, 4, 7, 12] },
  { id: '7th', label: '7th', offsets: [0, 4, 7, 10] },
  { id: 'anthem', label: 'Trance Anthem', offsets: [0, 7, 12, 16, 19, 24] },
];

/** Stili STYLE ARRANGER sincronizzati ai BPM. */
type ArrangerSectionId = 'intro' | 'mainA' | 'mainB' | 'fill' | 'ending';

interface ArrangerStyle {
  id: string;
  label: string;
  bpm: number;
  bassPreset: string;
  chordPreset: string;
  /** Progressione: root MIDI degli accordi, una per battuta (4 battute). */
  chords: number[];
  chordType: 'minor' | 'major' | '7th';
  /** Pattern kick/snare/hat su 16 step (1 battuta). */
  kick: number[];
  snare: number[];
  hat: number[];
  bassPattern: Array<number | null>;
  chordSteps: number[];
}

const A = 45; // A2

const ARRANGER_STYLES: ArrangerStyle[] = [
  {
    id: 'trance',
    label: 'Trance',
    bpm: 138,
    bassPreset: 'tech-house-bass',
    chordPreset: 'trance-gate-pad',
    chords: [A, A + 8, A + 3, A + 10],
    chordType: 'minor',
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
    bassPattern: [0, null, 0, null, 0, null, 0, null, 0, null, 0, null, 0, null, 0, null],
    chordSteps: [2, 6, 10, 14],
  },
  {
    id: 'eurodance',
    label: 'Eurodance',
    bpm: 132,
    bassPreset: 'fm-electric-bass',
    chordPreset: 'eurodance-lead',
    chords: [A, A + 5, A + 3, A + 10],
    chordType: 'major',
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
    hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    bassPattern: [0, 0, null, 0, 0, null, 0, 0, null, 0, 0, null, 0, 0, null, 0],
    chordSteps: [0, 4, 8, 12],
  },
  {
    id: 'deep',
    label: 'Deep House',
    bpm: 124,
    bassPreset: 'deep-house-chord',
    chordPreset: 'deep-house-chord',
    chords: [A, A + 3, A + 8, A + 5],
    chordType: 'minor',
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0],
    bassPattern: [0, null, null, 0, null, 0, null, null, 0, null, null, 0, null, 0, null, null],
    chordSteps: [3, 7, 11, 15],
  },
  {
    id: 'tech',
    label: 'Tech House',
    bpm: 128,
    bassPreset: 'tech-house-bass',
    chordPreset: 'analog-brass',
    chords: [A, A, A + 5, A + 3],
    chordType: 'minor',
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
    bassPattern: [0, null, 0, 0, null, 0, null, 0, 0, null, 0, null, 0, 0, null, 0],
    chordSteps: [2, 10],
  },
  {
    id: 'rock',
    label: 'Rock Beat',
    bpm: 118,
    bassPreset: 'rock-overdrive-guitar',
    chordPreset: 'rock-overdrive-guitar',
    chords: [A, A + 10, A + 5, A + 7],
    chordType: 'major',
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    bassPattern: [0, null, null, 0, null, null, 0, null, 0, null, null, 0, null, null, 0, null],
    chordSteps: [0, 6, 8, 14],
  },
  {
    id: 'ambient',
    label: 'Ambient',
    bpm: 84,
    bassPreset: 'orch-strings-ensemble',
    chordPreset: 'choir-pad',
    chords: [A, A + 3, A + 10, A + 8],
    chordType: 'minor',
    kick: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    hat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bassPattern: [0, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null],
    chordSteps: [0, 8],
  },
];

const ARRANGER_SECTIONS: Array<{ id: ArrangerSectionId; label: string }> = [
  { id: 'intro', label: 'INTRO' },
  { id: 'mainA', label: 'MAIN A' },
  { id: 'mainB', label: 'MAIN B' },
  { id: 'fill', label: 'FILL' },
  { id: 'ending', label: 'ENDING' },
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

const SAMPLER_PADS: Array<{ id: number; label: string; note: number; color: string }> = [
  { id: 1, label: 'SAMPLE 1', note: 48, color: '#00f3ff' },
  { id: 2, label: 'SAMPLE 2', note: 50, color: '#00e5ff' },
  { id: 3, label: 'SAMPLE 3', note: 52, color: '#00d4ff' },
  { id: 4, label: 'SAMPLE 4', note: 53, color: '#7a2bff' },
  { id: 5, label: 'SAMPLE 5', note: 55, color: '#bc13fe' },
  { id: 6, label: 'SAMPLE 6', note: 57, color: '#ff00aa' },
  { id: 7, label: 'SAMPLE 7', note: 59, color: '#ff2df0' },
  { id: 8, label: 'SAMPLE 8', note: 60, color: '#ff5c8d' },
  { id: 9, label: 'SAMPLE 9', note: 62, color: '#ffb000' },
  { id: 10, label: 'SAMPLE 10', note: 64, color: '#eaff00' },
  { id: 11, label: 'SAMPLE 11', note: 65, color: '#39ff14' },
  { id: 12, label: 'SAMPLE 12', note: 67, color: '#00ff88' },
  { id: 13, label: 'SAMPLE 13', note: 69, color: '#00f3ff' },
  { id: 14, label: 'SAMPLE 14', note: 71, color: '#7a2bff' },
  { id: 15, label: 'SAMPLE 15', note: 72, color: '#ff00aa' },
  { id: 16, label: 'SAMPLE 16', note: 74, color: '#ffb000' },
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

interface PrecisionKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (value: number) => void;
  onMinus: () => void;
  onPlus: () => void;
  decimals?: number;
}

function PrecisionKnob({ label, value, min, max, step, unit = '', onChange, onMinus, onPlus, decimals = 0 }: PrecisionKnobProps) {
  const dragRef = useRef<{ startY: number; startVal: number } | null>(null);
  const pct = clamp((value - min) / (max - min), 0, 1);
  const displayValue = decimals > 0 ? value.toFixed(decimals) : String(Math.round(value));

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
    <div className="pws-knob">
      <div className="pws-knob__label">{label}</div>
      <div className="pws-knob__controls">
        <button
          type="button"
          className="pws-knob__btn pws-knob__btn--minus"
          onClick={onMinus}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          aria-label={`Decrease ${label}`}
          title={`Decrease ${label}`}
        >
          −
        </button>
        <div
          className="pws-knob__dial"
          role="slider"
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          onPointerDown={onPointerDown}
          style={{ cursor: 'grab' }}
        >
          <div
            className="pws-knob__ring"
            style={{
              background: `conic-gradient(from 225deg, var(--accent) 0deg ${pct * 270}deg, rgba(255,255,255,0.12) ${pct * 270}deg 270deg, transparent 270deg 360deg)`,
            }}
          />
          <div className="pws-knob__cap">
            <div className="pws-knob__marker" style={{ transform: `rotate(${pct * 270 - 135}deg)` }} />
          </div>
        </div>
        <button
          type="button"
          className="pws-knob__btn pws-knob__btn--plus"
          onClick={onPlus}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          aria-label={`Increase ${label}`}
          title={`Increase ${label}`}
        >
          +
        </button>
      </div>
      <div className="pws-knob__value">{displayValue}{unit}</div>
    </div>
  );
}

interface PianoStudioViewProps {
  embedded?: boolean;
  onBack?: () => void;
}

export default function PianoStudioView({ embedded = false, onBack }: PianoStudioViewProps) {
  const engine = useMemo(() => new PianoEngine(), []);
  // Presente solo nella finestra integrata: nelle finestre detached è null.
  const consoleApi = useContext(ConsoleContext);
  const [presetId, setPresetId] = useState(SYNTH_BANKS_PAGE_1[0].id);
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
  const [showPadMode, setShowPadMode] = useState<'seq' | 'drum' | 'sampler'>('seq');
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
  const [bankPage, setBankPage] = useState(1);
  const [knobTab, setKnobTab] = useState<'synth' | 'fx'>('synth');
  const [lfoRate, setLfoRate] = useState(5);
  const [lfoDepth, setLfoDepth] = useState(0);
  const [spaceReverb, setSpaceReverb] = useState(0.3);
  const [stereoDelay, setStereoDelay] = useState(0.2);
  const [chorusAmount, setChorusAmount] = useState(0);
  const [phaserAmount, setPhaserAmount] = useState(0);
  const [synthOn, setSynthOn] = useState(true);
  const [chordMode, setChordMode] = useState<(typeof CHORD_MODES)[number]['id']>('off');
  const [arrangerStyleId, setArrangerStyleId] = useState(ARRANGER_STYLES[0].id);
  const [arrangerSection, setArrangerSection] = useState<ArrangerSectionId>('mainA');
  const [arrangerAutoBassChords, setArrangerAutoBassChords] = useState(true);
  const [arrangerPlaying, setArrangerPlaying] = useState(false);
  const [arrangerStep, setArrangerStep] = useState(-1);
  const [loopRecording, setLoopRecording] = useState(false);
  const [overdub, setOverdub] = useState(false);
  const [loopPlaying, setLoopPlaying] = useState(false);
  const [loopStats, setLoopStats] = useState({ notes: 0, ms: 0, bars: 0 });
  const [loopSending, setLoopSending] = useState<'A' | 'B' | null>(null);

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
  const samplerVoicesRef = useRef<Map<number, { osc: OscillatorNode; gain: GainNode }>>(new Map());
  const presetIdRef = useRef(presetId);
  const chordOffsetsRef = useRef<Map<number, number[]>>(new Map());
  const arrangerStepRef = useRef(0);
  const loopEventsRef = useRef<LoopNoteEvent[]>([]);
  const loopOpenNotesRef = useRef<Map<number, LoopNoteEvent>>(new Map());
  const loopLenRef = useRef(0);
  const loopTimeoutsRef = useRef<number[]>([]);
  const loopStartRef = useRef(0);
  const loopBpmRef = useRef(120);

  const currentBanks =
    bankPage === 1 ? SYNTH_BANKS_PAGE_1 : bankPage === 2 ? VOCAL_BANKS_PAGE_2 : ORCHESTRA_BASS_PAGE_3;
  const preset = SYNTH_PRESETS.find((p) => p.id === presetId) ?? SYNTH_PRESETS[0];
  const baseMidi = (octave + 1) * 12;
  const rangeEnd = baseMidi + 24;
  const octaveDisplay = `OCT: ${octave >= 0 ? '+' : ''}${octave}`;
  const arrangerStyle = ARRANGER_STYLES.find((style) => style.id === arrangerStyleId) ?? ARRANGER_STYLES[0];

  useEffect(() => {
    presetIdRef.current = presetId;
  }, [presetId]);

  useEffect(() => {
    loopBpmRef.current = arrangerStyle.bpm;
  }, [arrangerStyle.bpm]);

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

  /** Cambia preset per un colpo solo (basso/accordi/drum dell'arranger) e ripristina. */
  const withPreset = useCallback(
    (id: string, fn: () => void) => {
      const prev = presetIdRef.current;
      if (id !== prev) engine.setPreset(id);
      fn();
      if (id !== prev) engine.setPreset(prev);
    },
    [engine],
  );

  const pressNote = useCallback((midi: number, vel = 0.85) => {
    const mode = CHORD_MODES.find((item) => item.id === chordMode) ?? CHORD_MODES[0];
    const offsets = chordMode === 'off' ? [0] : mode.offsets;
    const notes = offsets.map((offset) => midi + offset);
    notes.forEach((note) => {
      heldRef.current.add(note);
      engine.noteOn(note, vel);
    });
    chordOffsetsRef.current.set(midi, notes);
    lastNoteRef.current = midi;

    // Registrazione nel LIVE LOOP RECORDER
    if (loopRecording) {
      const now = performance.now();
      let start = now - loopStartRef.current;
      if (overdub && loopLenRef.current > 0) start = start % loopLenRef.current;
      const event: LoopNoteEvent = { midi, velocity: vel, start, duration: 240 };
      loopEventsRef.current.push(event);
      loopOpenNotesRef.current.set(midi, event);
      setLoopStats((prev) => ({ ...prev, notes: loopEventsRef.current.length }));
    }

    setDownKeys(new Set(heldRef.current));
  }, [engine, chordMode, loopRecording, overdub]);

  const releaseNote = useCallback((midi: number) => {
    const chord = chordOffsetsRef.current.get(midi);
    if (chord) {
      chord.forEach((note) => {
        heldRef.current.delete(note);
        engine.noteOff(note);
      });
      chordOffsetsRef.current.delete(midi);
    } else {
      heldRef.current.delete(midi);
      engine.noteOff(midi);
    }
    const open = loopOpenNotesRef.current.get(midi);
    if (open) {
      const elapsed = performance.now() - loopStartRef.current - open.start;
      open.duration = Math.max(60, Math.min(6000, elapsed));
      if (loopLenRef.current > 0) open.duration = Math.min(open.duration, loopLenRef.current);
      loopOpenNotesRef.current.delete(midi);
    }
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

  // SYNTH ON/OFF: muta/riattiva il motore sintesi istantaneamente
  useEffect(() => {
    engine.setSynthEnabled(synthOn);
    if (!synthOn) engine.allNotesOff();
  }, [engine, synthOn]);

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
            drawCtx.globalAlpha = 0.15;
            drawCtx.fillRect(x, h - barH * 0.3, barW * 0.75, barH * 0.25);
            drawCtx.globalAlpha = 1;
          }
          break;
        }
        case 'lissajous': {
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
          if (stereo) {
            stereo.left.getByteTimeDomainData(timeData);
            const timeDataR = new Uint8Array(1024);
            stereo.right.getByteTimeDomainData(timeDataR);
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
            drawCtx.font = '12px Orbitron';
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
      if (key === 'z') { setOctave((v) => clamp(v - 1, -2, 2)); return; }
      if (key === 'x') { setOctave((v) => clamp(v + 1, -2, 2)); return; }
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

  /* ---------- STYLE ARRANGER: basso + accordi + batteria sincronizzati ---------- */
  useEffect(() => {
    if (!arrangerPlaying) {
      setArrangerStep(-1);
      arrangerStepRef.current = 0;
      return;
    }
    const stepMs = 60000 / arrangerStyle.bpm / 4;
    const stepChordOffsets = arrangerStyle.chordType === 'minor' ? [0, 3, 7, 12] : arrangerStyle.chordType === '7th' ? [0, 4, 7, 10] : [0, 4, 7, 12];
    const timer = window.setInterval(() => {
      const step = arrangerStepRef.current;
      const inBar = step % 16;
      const bar = Math.floor(step / 16) % arrangerStyle.chords.length;
      const section: ArrangerSectionId = arrangerSection;
      arrangerStepRef.current = step + 1;
      setArrangerStep(inBar);

      const playDrum = (midi: number, vel: number) =>
        withPreset('drum-kit', () => engine.noteOn(midi, vel));

      if (section === 'intro') {
        // Solo hat + accordo lungo
        if (arrangerStyle.hat[inBar]) playDrum(42, 0.5);
        if (inBar === 0 && arrangerAutoBassChords) {
          const root = arrangerStyle.chords[bar];
          withPreset(arrangerStyle.chordPreset, () => {
            stepChordOffsets.forEach((offset) => engine.noteOn(root + offset, 0.4));
            stepChordOffsets.forEach((offset) => window.setTimeout(() => engine.noteOff(root + offset), stepMs * 14));
          });
        }
      } else if (section === 'fill') {
        // Rullante di rullante + tom nella seconda metà della battuta
        if (inBar >= 8) playDrum(38, 0.55 + (inBar - 8) * 0.05);
        else if (arrangerStyle.kick[inBar]) playDrum(36, 0.8);
        if (arrangerStyle.hat[inBar]) playDrum(42, 0.5);
      } else if (section === 'ending') {
        if (inBar === 0) {
          const root = arrangerStyle.chords[bar];
          withPreset(arrangerStyle.chordPreset, () => {
            stepChordOffsets.forEach((offset) => engine.noteOn(root + offset, 0.6));
            stepChordOffsets.forEach((offset) => window.setTimeout(() => engine.noteOff(root + offset), 1800));
          });
          playDrum(49, 0.9);
        }
        if (inBar === 12) {
          window.setTimeout(() => setArrangerPlaying(false), 400);
        }
      } else {
        // MAIN A / MAIN B
        if (arrangerStyle.kick[inBar]) playDrum(36, 0.9);
        if (arrangerStyle.snare[inBar]) playDrum(38, 0.72);
        if (arrangerStyle.hat[inBar]) playDrum(42, 0.5);

        if (arrangerAutoBassChords) {
          const bassOffset = arrangerStyle.bassPattern[inBar];
          if (bassOffset !== null && bassOffset !== undefined) {
            const root = arrangerStyle.chords[bar];
            withPreset(arrangerStyle.bassPreset, () => {
              engine.noteOn(root - 12 + bassOffset + (section === 'mainB' ? 12 : 0), 0.85);
              window.setTimeout(() => engine.noteOff(root - 12 + bassOffset + (section === 'mainB' ? 12 : 0)), stepMs * 1.6);
            });
          }
          if (arrangerStyle.chordSteps.includes(inBar)) {
            const root = arrangerStyle.chords[bar];
            withPreset(arrangerStyle.chordPreset, () => {
              stepChordOffsets.forEach((offset) => engine.noteOn(root + 12 + offset, 0.42));
              stepChordOffsets.forEach((offset) => window.setTimeout(() => engine.noteOff(root + 12 + offset), stepMs * 2));
            });
          }
        }
      }

      // Il fill dura una battuta, poi si torna al main precedente
      if (section === 'fill' && inBar === 15) setArrangerSection('mainA');
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [arrangerPlaying, arrangerStyle, arrangerSection, arrangerAutoBassChords, engine, withPreset]);

  useEffect(() => () => {
    loopTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    loopTimeoutsRef.current = [];
  }, []);

  /* ---------- LIVE LOOP RECORDER ---------- */
  const stopLoopPlayback = useCallback(() => {
    loopTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    loopTimeoutsRef.current = [];
  }, []);

  const scheduleLoopCycle = useCallback(() => {
    const events = loopEventsRef.current;
    const loopLen = Math.max(400, loopLenRef.current || 4000);
    loopLenRef.current = loopLen;
    loopStartRef.current = performance.now();
    events.forEach((event) => {
      const fire = () => {
        engine.noteOn(event.midi, event.velocity);
        const id = window.setTimeout(() => engine.noteOff(event.midi), Math.max(60, event.duration));
        loopTimeoutsRef.current.push(id);
      };
      const id = window.setTimeout(fire, event.start);
      loopTimeoutsRef.current.push(id);
    });
    const cycleId = window.setTimeout(() => {
      if (loopPlaying || loopRecording) scheduleLoopCycle();
    }, loopLen);
    loopTimeoutsRef.current.push(cycleId);
  }, [engine, loopPlaying, loopRecording]);

  const toggleLoopPlay = useCallback(() => {
    if (loopPlaying) {
      stopLoopPlayback();
      setLoopPlaying(false);
      return;
    }
    if (loopEventsRef.current.length === 0) return;
    setLoopPlaying(true);
    stopLoopPlayback();
    scheduleLoopCycle();
  }, [loopPlaying, scheduleLoopCycle, stopLoopPlayback]);

  const toggleLoopRecording = useCallback(() => {
    if (loopRecording) {
      // Chiude la registrazione: la lunghezza del loop è il tempo trascorso
      const elapsed = performance.now() - loopStartRef.current;
      if (elapsed > 400) loopLenRef.current = elapsed;
      setLoopRecording(false);
      setOverdub(false);
      const bars = Math.max(1, Math.round((elapsed / 1000) * (loopBpmRef.current / 60) / 4));
      setLoopStats((prev) => ({ ...prev, ms: Math.round(elapsed), bars }));
      if (!loopPlaying && loopEventsRef.current.length > 0) {
        setLoopPlaying(true);
        stopLoopPlayback();
        scheduleLoopCycle();
      }
      return;
    }
    stopLoopPlayback();
    loopStartRef.current = performance.now();
    loopLenRef.current = 0;
    setLoopRecording(true);
    setLoopStats((prev) => ({ ...prev, notes: loopEventsRef.current.length }));
  }, [loopRecording, loopPlaying, scheduleLoopCycle, stopLoopPlayback]);

  const clearLoop = useCallback(() => {
    stopLoopPlayback();
    loopEventsRef.current = [];
    loopOpenNotesRef.current.clear();
    loopLenRef.current = 0;
    setLoopPlaying(false);
    setLoopRecording(false);
    setOverdub(false);
    setLoopStats({ notes: 0, ms: 0, bars: 0 });
  }, [stopLoopPlayback]);

  const toggleOverdub = useCallback(() => {
    const next = !overdub;
    setOverdub(next);
    if (next && !loopPlaying && loopEventsRef.current.length > 0) {
      setLoopPlaying(true);
      stopLoopPlayback();
      scheduleLoopCycle();
    }
  }, [overdub, loopPlaying, scheduleLoopCycle, stopLoopPlayback]);

  const sendLoopToDeck = useCallback(
    async (side: 'A' | 'B') => {
      const events = loopEventsRef.current;
      if (events.length === 0) return;
      setLoopSending(side);
      try {
        const loopLen = loopLenRef.current || loopStats.ms || 4000;
        const file = await renderLoopToWavFile(
          events,
          loopLen,
          `NC-Studio-Loop-${side}-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.wav`,
        );
        if (consoleApi) {
          await consoleApi.loadTrack(side, file);
          consoleApi.pushToast(`Loop Studio inviato al Deck ${side}`, 'success');
        }
      } catch {
        if (consoleApi) consoleApi.pushToast('Invio loop non riuscito in questa finestra', 'warn');
      } finally {
        setLoopSending(null);
      }
    },
    [consoleApi, loopStats.ms],
  );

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
    heldRef.current.forEach((midi) => engine.noteOff(midi));
    heldRef.current.clear();
    setDownKeys(new Set());
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', window.location.pathname);
      window.dispatchEvent(new Event('nc-history-change'));
    }
    if (onBack) { onBack(); return; }
    if (typeof window !== 'undefined' && isDetachedModuleWindow()) { closeDetachedModuleWindow(); }
  }, [engine, onBack]);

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

  // Precision knob helpers
  const onCutoffMinus = () => setCutoff(v => clamp(v - 1, 0, 100));
  const onCutoffPlus = () => setCutoff(v => clamp(v + 1, 0, 100));
  const onResonanceMinus = () => setResonance(v => clamp(v - 1, 0, 100));
  const onResonancePlus = () => setResonance(v => clamp(v + 1, 0, 100));
  const onAttackMinus = () => setAdsr(p => ({ ...p, attack: clamp(p.attack - 0.01, 0, 10) }));
  const onAttackPlus = () => setAdsr(p => ({ ...p, attack: clamp(p.attack + 0.01, 0, 10) }));
  const onDecayMinus = () => setAdsr(p => ({ ...p, decay: clamp(p.decay - 0.01, 0, 10) }));
  const onDecayPlus = () => setAdsr(p => ({ ...p, decay: clamp(p.decay + 0.01, 0, 10) }));
  const onSustainMinus = () => setAdsr(p => ({ ...p, sustain: clamp(p.sustain - 0.01, 0, 1) }));
  const onSustainPlus = () => setAdsr(p => ({ ...p, sustain: clamp(p.sustain + 0.01, 0, 1) }));
  const onReleaseMinus = () => setAdsr(p => ({ ...p, release: clamp(p.release - 0.01, 0, 10) }));
  const onReleasePlus = () => setAdsr(p => ({ ...p, release: clamp(p.release + 0.01, 0, 10) }));
  const onGlideMinus = () => setGlide(v => clamp(v - 0.01, 0, 1));
  const onGlidePlus = () => setGlide(v => clamp(v + 0.01, 0, 1));
  const onUnisonMinus = () => setUnison(v => clamp(v - 0.01, 0, 1));
  const onUnisonPlus = () => setUnison(v => clamp(v + 0.01, 0, 1));
  const onLfoRateMinus = () => setLfoRate(v => clamp(v - 0.1, 0.1, 50));
  const onLfoRatePlus = () => setLfoRate(v => clamp(v + 0.1, 0.1, 50));
  const onLfoDepthMinus = () => setLfoDepth(v => clamp(v - 0.01, 0, 1));
  const onLfoDepthPlus = () => setLfoDepth(v => clamp(v + 0.01, 0, 1));
  const onSpaceReverbMinus = () => setSpaceReverb(v => clamp(v - 0.01, 0, 1));
  const onSpaceReverbPlus = () => setSpaceReverb(v => clamp(v + 0.01, 0, 1));
  const onStereoDelayMinus = () => setStereoDelay(v => clamp(v - 0.01, 0, 1));
  const onStereoDelayPlus = () => setStereoDelay(v => clamp(v + 0.01, 0, 1));
  const onChorusMinus = () => setChorusAmount(v => clamp(v - 0.01, 0, 1));
  const onChorusPlus = () => setChorusAmount(v => clamp(v + 0.01, 0, 1));
  const onPhaserMinus = () => setPhaserAmount(v => clamp(v - 0.01, 0, 1));
  const onPhaserPlus = () => setPhaserAmount(v => clamp(v + 0.01, 0, 1));
  const onVolumeMinus = () => setVolume(v => clamp(v - 1, 0, 100));
  const onVolumePlus = () => setVolume(v => clamp(v + 1, 0, 100));
  const onVelocityMinus = () => setVelocity(v => clamp(v - 1, 0, 100));
  const onVelocityPlus = () => setVelocity(v => clamp(v + 1, 0, 100));

  return (
    <div className={`module-view piano-view pws-workstation ${embedded ? 'module-view--embedded' : ''}`}>
      {/* ===== BARRA SUPERIORE DEDICATA: mai sovrapposta ai pannelli ===== */}
      <header className="pws-topbar h-11 flex items-center justify-between px-4">
        <div className="pws-topbar__left">
          <button
            type="button"
            className="pws-action-btn pws-action-btn--full"
            onClick={() => void toggleFullscreen()}
            title={isFullscreen ? 'Riduci finestra' : 'Schermo intero'}
          >
            {isFullscreen ? <Minimize size={13} /> : <Maximize size={13} />}
            {isFullscreen ? 'RIDUCI' : 'SCHERMO INTERO'}
          </button>
        </div>
        <div className="pws-topbar__center">
          <div className="pws-lcd" role="status" aria-live="polite">
            <span className="pws-lcd__label">STRUMENTO ATTIVO</span>
            <strong className="pws-lcd__value" title={preset.label}>{preset.label}</strong>
            <span className="pws-lcd__group">{preset.group}</span>
          </div>
          <div className="pws-octave-controls" role="group" aria-label="Selezione ottava">
            <button
              type="button"
              className="pws-oct-btn"
              onClick={() => setOctave((v) => clamp(v - 1, -2, 2))}
              aria-label="Ottava giù"
            >
              OCT −
            </button>
            <div className="pws-oct-value" aria-live="polite">{octaveDisplay}</div>
            <button
              type="button"
              className="pws-oct-btn"
              onClick={() => setOctave(0)}
              title="Riporta l'ottava a 0"
              aria-label="Ottava zero"
            >
              OCT 0
            </button>
            <button
              type="button"
              className="pws-oct-btn"
              onClick={() => setOctave((v) => clamp(v + 1, -2, 2))}
              aria-label="Ottava su"
            >
              OCT +
            </button>
          </div>
        </div>
        <div className="pws-topbar__right">
          <button type="button" className="pws-action-btn pws-action-btn--back" onClick={goBack}>
            <ArrowLeft size={13} /> Torna alla Consolle DJ
          </button>
          <button type="button" className="pws-action-btn pws-action-btn--close" onClick={goBack}>
            <X size={13} /> Chiudi
          </button>
        </div>
      </header>

      {/* ===== WORKSTATION LAYOUT: 70% TOP / 30% BOTTOM ===== */}
      <div className="pws-layout">
        {/* TOP 70% - COMPOSITION SUITE */}
        <section className="pws-top-panel" aria-label="Composition Suite">
          {/* LEFT: Synth Banks + Sampler/Sequencer + Pad Controls */}
          <div className="pws-left-column">
            {/* Synth & Vocal Banks - 2 Pages */}
            <div className="pws-banks-section">
              <div className="pws-banks-header">
                <h3 className="pws-section-title">{BANK_PAGE_TITLES[bankPage]}</h3>
                <div className="pws-page-nav">
                  <button
                    type="button"
                    className={`pws-page-btn ${bankPage === 1 ? 'is-active' : ''}`}
                    onClick={() => setBankPage(1)}
                    aria-label="Pagina 1: Sintetizzatori"
                    title="Sintetizzatori & Strumenti"
                  >
                    <span className="pws-page-num">1</span>
                    <span className="pws-page-label">SYNTH</span>
                  </button>
                  <button
                    type="button"
                    className={`pws-page-btn ${bankPage === 2 ? 'is-active' : ''}`}
                    onClick={() => setBankPage(2)}
                    aria-label="Pagina 2: Vocalist"
                    title="Vocalist Donne Reali"
                  >
                    <span className="pws-page-num">2</span>
                    <span className="pws-page-label">VOCAL</span>
                  </button>
                  <button
                    type="button"
                    className={`pws-page-btn ${bankPage === 3 ? 'is-active' : ''}`}
                    onClick={() => setBankPage(3)}
                    aria-label="Pagina 3: Orchestra e Bass"
                    title="Orchestra & Bass"
                  >
                    <span className="pws-page-num">3</span>
                    <span className="pws-page-label">ORCH & BASS</span>
                  </button>
                </div>
              </div>
              <div
                className="pws-banks-grid"
                role="group"
                aria-label={bankPage === 1 ? 'Synthesizer Banks' : bankPage === 2 ? 'Vocal Banks' : 'Orchestra & Bass Banks'}
              >
                {currentBanks.map((bank, index) => (
                  <button
                    key={bank.id}
                    type="button"
                    className={`pws-bank-btn ${presetId === bank.id ? 'is-active' : ''}`}
                    onClick={() => selectPreset(bank.id)}
                    aria-pressed={presetId === bank.id}
                    title={bank.label}
                  >
                    <span className="pws-bank__num">{String(index + 1).padStart(2, '0')}</span>
                    <span className="pws-bank__label">{bank.label}</span>
                    <span className="pws-bank__group">{bank.group}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Sampler & Sequencer 16 Pad Multi-Mode */}
            <div className="pws-sampler-section">
              <div className="pws-sampler-header">
                <h3 className="pws-section-title">CAMPIONATORE &amp; SEQUENCER 16 PAD</h3>
                <div className="pws-pad-mode-toggle" role="group" aria-label="Pad Mode">
                  <button
                    type="button"
                    className={`pws-pad-mode-btn ${showPadMode === 'seq' ? 'is-active' : ''}`}
                    onClick={() => setShowPadMode('seq')}
                    title="Step Sequencer 16 Step"
                  >
                    SEQ
                  </button>
                  <button
                    type="button"
                    className={`pws-pad-mode-btn ${showPadMode === 'drum' ? 'is-active' : ''}`}
                    onClick={() => setShowPadMode('drum')}
                    title="Drum Kit Completo"
                  >
                    DRUM
                  </button>
                  <button
                    type="button"
                    className={`pws-pad-mode-btn ${showPadMode === 'sampler' ? 'is-active' : ''}`}
                    onClick={() => setShowPadMode('sampler')}
                    title="Campionatore Strumenti & Voci"
                  >
                    SAMPLE
                  </button>
                  <button
                    type="button"
                    className="pws-pad-mode-btn pws-pad-mode-btn--play-stop"
                    onClick={() => setSeqOn((v) => !v)}
                    title={seqOn ? 'Ferma sequencer' : 'Avvia sequencer a tempo con BPM'}
                  >
                    {seqOn ? <X size={12} /> : <Play size={12} />}
                    {seqOn ? 'STOP' : 'PLAY SEQ'}
                  </button>
                </div>
              </div>
              <div
                className={`pws-pad-grid ${showPadMode === 'drum' ? 'is-drum' : showPadMode === 'sampler' ? 'is-sampler' : ''}`}
                role="group"
                aria-label={showPadMode === 'seq' ? 'Step Sequencer 16 step' : showPadMode === 'drum' ? 'Drum Pads RGB' : 'Sampler 16 Pad'}
              >
                {showPadMode === 'seq' ? (
                  seqSteps.map((step, index) => (
                    <button
                      key={index}
                      type="button"
                      className={`pws-pad ${step.on ? 'is-on' : ''} ${currentStep === index ? 'is-current' : ''}`}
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
                      <span className="pws-pad__num">{index + 1}</span>
                    </button>
                  ))
                ) : showPadMode === 'drum' ? (
                  HARDWARE_PADS.map((pad) => (
                    <button
                      key={pad.id}
                      type="button"
                      className={`pws-pad pws-pad--drum ${activePad === pad.id - 1 ? 'is-hit' : ''}`}
                      style={{ ['--pad-hue' as string]: `${(pad.id - 1) * 38}` }}
                      onPointerDown={(e) => { e.preventDefault(); handlePadPress(pad.note, pad.id - 1); }}
                      onPointerUp={() => handlePadRelease(pad.id - 1)}
                      onPointerLeave={() => handlePadRelease(pad.id - 1)}
                      onPointerCancel={() => handlePadRelease(pad.id - 1)}
                      aria-label={`Drum Pad ${pad.label}`}
                    >
                      <span className="pws-pad__label">{pad.label}</span>
                    </button>
                  ))
                ) : (
                  SAMPLER_PADS.map((pad) => (
                    <button
                      key={pad.id}
                      type="button"
                      className={`pws-pad pws-pad--sampler ${activePad === pad.id - 1 ? 'is-hit' : ''}`}
                      style={{ ['--pad-color' as string]: pad.color }}
                      onPointerDown={(e) => { e.preventDefault(); handlePadPress(pad.note, pad.id - 1); }}
                      onPointerUp={() => handlePadRelease(pad.id - 1)}
                      onPointerLeave={() => handlePadRelease(pad.id - 1)}
                      onPointerCancel={() => handlePadRelease(pad.id - 1)}
                      aria-label={`Sampler Pad ${pad.label}`}
                    >
                      <span className="pws-pad__label">{pad.label}</span>
                      <span className="pws-pad__note">{noteName(pad.note)}</span>
                    </button>
                  ))
                )}
              </div>
              <div className="pws-chord-bar" role="group" aria-label="CHORD MODE 1-touch">
                <span className="pws-chord-bar__label">CHORD 1-TOUCH</span>
                <div className="pws-chord-bar__modes">
                  {CHORD_MODES.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      className={`pws-chord-btn ${chordMode === mode.id ? 'is-active' : ''}`}
                      onClick={() => setChordMode(mode.id)}
                      aria-pressed={chordMode === mode.id}
                      title={mode.id === 'off' ? 'Disattiva accordi' : `Ogni tasto suona l'accordo ${mode.label}`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* CENTER: Oscilloscope + Modulation & Synthesis Controls */}
          <div className="pws-center-column">
            {/* Oscilloscope */}
            <div className="pws-scope-section">
              <div className="pws-scope-head">
                <span className="pws-scope-preset" title={preset.label}>{preset.label}</span>
                <span className="pws-scope-group">{preset.group}</span>
                <div className="pws-scope-mode-select" role="group" aria-label="Oscilloscope Mode">
                  {SCOPE_MODES.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      className={`pws-scope-mode-btn ${scopeMode === mode.id ? 'is-active' : ''}`}
                      onClick={() => setScopeMode(mode.id)}
                      title={mode.label}
                      aria-pressed={scopeMode === mode.id}
                    >
                      <mode.icon size={12} />
                      <span className="pws-scope-mode-text">{mode.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <canvas ref={scopeCanvasRef} className="pws-scope-canvas" aria-hidden />
            </div>

            {/* Manopole di precisione in 2 schede pulite: 1. SYNTH & ADSR · 2. EFFETTI & EQ */}
            <div className="pws-knobs-section">
              <div className="pws-knob-tabs" role="tablist" aria-label="Schede manopole di precisione">
                <button
                  type="button"
                  role="tab"
                  aria-selected={knobTab === 'synth'}
                  className={`pws-knob-tab ${knobTab === 'synth' ? 'is-active' : ''}`}
                  onClick={() => setKnobTab('synth')}
                >
                  <span className="pws-knob-tab__num">1</span>
                  <span className="pws-knob-tab__name">SYNTH &amp; ADSR</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={knobTab === 'fx'}
                  className={`pws-knob-tab ${knobTab === 'fx' ? 'is-active' : ''}`}
                  onClick={() => setKnobTab('fx')}
                >
                  <span className="pws-knob-tab__num">2</span>
                  <span className="pws-knob-tab__name">EFFETTI &amp; EQ</span>
                </button>
                {/* SYNTH ON/OFF Interruttore luminoso */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={synthOn}
                  className={`pws-synth-toggle ${synthOn ? 'is-on' : ''}`}
                  onClick={() => setSynthOn(v => !v)}
                  aria-label={synthOn ? 'Disattiva motore synth' : 'Attiva motore synth'}
                  title={synthOn ? 'SYNTH: ON — clic per spegnere' : 'SYNTH: OFF — clic per accendere'}
                >
                  <span className="pws-synth-toggle__label">SYNTH</span>
                  <span className="pws-synth-toggle__state">{synthOn ? 'ON' : 'OFF'}</span>
                  <span className="pws-synth-toggle__led" aria-hidden />
                </button>
              </div>

              {knobTab === 'synth' ? (
                <div className="pws-knob-tab-panel" role="tabpanel" aria-label="Sintetizzatore e inviluppo ADSR">
                  <div className="pws-knobs-grid">
                    <PrecisionKnob
                      label="ATTACK"
                      value={adsr.attack}
                      min={0}
                      max={10}
                      step={0.01}
                      unit="s"
                      decimals={2}
                      onChange={(v) => setAdsr(p => ({ ...p, attack: v }))}
                      onMinus={onAttackMinus}
                      onPlus={onAttackPlus}
                    />
                    <PrecisionKnob
                      label="DECAY"
                      value={adsr.decay}
                      min={0}
                      max={10}
                      step={0.01}
                      unit="s"
                      decimals={2}
                      onChange={(v) => setAdsr(p => ({ ...p, decay: v }))}
                      onMinus={onDecayMinus}
                      onPlus={onDecayPlus}
                    />
                    <PrecisionKnob
                      label="SUSTAIN"
                      value={adsr.sustain}
                      min={0}
                      max={1}
                      step={0.01}
                      unit=""
                      decimals={2}
                      onChange={(v) => setAdsr(p => ({ ...p, sustain: v }))}
                      onMinus={onSustainMinus}
                      onPlus={onSustainPlus}
                    />
                    <PrecisionKnob
                      label="RELEASE"
                      value={adsr.release}
                      min={0}
                      max={10}
                      step={0.01}
                      unit="s"
                      decimals={2}
                      onChange={(v) => setAdsr(p => ({ ...p, release: v }))}
                      onMinus={onReleaseMinus}
                      onPlus={onReleasePlus}
                    />
                    <PrecisionKnob
                      label="CUTOFF"
                      value={cutoff}
                      min={0}
                      max={100}
                      step={1}
                      unit="%"
                      onChange={setCutoff}
                      onMinus={onCutoffMinus}
                      onPlus={onCutoffPlus}
                    />
                    <PrecisionKnob
                      label="RESONANCE"
                      value={resonance}
                      min={0}
                      max={100}
                      step={1}
                      unit="%"
                      onChange={setResonance}
                      onMinus={onResonanceMinus}
                      onPlus={onResonancePlus}
                    />
                    <PrecisionKnob
                      label="GLIDE"
                      value={glide}
                      min={0}
                      max={1}
                      step={0.01}
                      unit="s"
                      decimals={2}
                      onChange={setGlide}
                      onMinus={onGlideMinus}
                      onPlus={onGlidePlus}
                    />
                    <PrecisionKnob
                      label="UNISON"
                      value={unison}
                      min={0}
                      max={1}
                      step={0.01}
                      unit=""
                      decimals={2}
                      onChange={setUnison}
                      onMinus={onUnisonMinus}
                      onPlus={onUnisonPlus}
                    />
                  </div>
                  <div className="pws-arp-inline">
                    <span className="pws-arp-inline__label">ARPEGGIATORE</span>
                    <select
                      className="pws-select"
                      value={arpDivision}
                      onChange={(e) => setArpDivision(e.target.value as '8' | '16' | '32')}
                      aria-label="Divisione arpeggiatore"
                    >
                      <option value="8">1/8</option>
                      <option value="16">1/16</option>
                      <option value="32">1/32</option>
                    </select>
                    <select
                      className="pws-select"
                      value={arpPattern}
                      onChange={(e) => setArpPattern(e.target.value as typeof ARP_PATTERNS[number]['id'])}
                      aria-label="Pattern arpeggiatore"
                    >
                      {ARP_PATTERNS.map((p) => (
                        <option key={p.id} value={p.id}>{p.icon} {p.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="pws-knob-tab-panel" role="tabpanel" aria-label="Effetti master ed equalizzatore">
                  <div className="pws-knobs-grid">
                    <PrecisionKnob
                      label="REVERB"
                      value={Math.round(fx.reverb * 100)}
                      min={0}
                      max={100}
                      step={1}
                      unit="%"
                      onChange={(v) => setFx(p => ({ ...p, reverb: v / 100 }))}
                      onMinus={() => setFx(p => ({ ...p, reverb: clamp(p.reverb - 0.01, 0, 1) }))}
                      onPlus={() => setFx(p => ({ ...p, reverb: clamp(p.reverb + 0.01, 0, 1) }))}
                    />
                    <PrecisionKnob
                      label="DELAY"
                      value={Math.round(fx.delay * 100)}
                      min={0}
                      max={100}
                      step={1}
                      unit="%"
                      onChange={(v) => setFx(p => ({ ...p, delay: v / 100 }))}
                      onMinus={() => setFx(p => ({ ...p, delay: clamp(p.delay - 0.01, 0, 1) }))}
                      onPlus={() => setFx(p => ({ ...p, delay: clamp(p.delay + 0.01, 0, 1) }))}
                    />
                    <PrecisionKnob
                      label="CHORUS"
                      value={Math.round(chorusAmount * 100)}
                      min={0}
                      max={100}
                      step={1}
                      unit="%"
                      onChange={(v) => setChorusAmount(v / 100)}
                      onMinus={onChorusMinus}
                      onPlus={onChorusPlus}
                    />
                    <PrecisionKnob
                      label="PHASER"
                      value={Math.round(fx.phaser * 100)}
                      min={0}
                      max={100}
                      step={1}
                      unit="%"
                      onChange={(v) => setFx(p => ({ ...p, phaser: v / 100 }))}
                      onMinus={() => setFx(p => ({ ...p, phaser: clamp(p.phaser - 0.01, 0, 1) }))}
                      onPlus={() => setFx(p => ({ ...p, phaser: clamp(p.phaser + 0.01, 0, 1) }))}
                    />
                    <PrecisionKnob
                      label="VOLUME"
                      value={volume}
                      min={0}
                      max={100}
                      step={1}
                      unit="%"
                      onChange={setVolume}
                      onMinus={onVolumeMinus}
                      onPlus={onVolumePlus}
                    />
                    <PrecisionKnob
                      label="VELOCITY"
                      value={velocity}
                      min={0}
                      max={100}
                      step={1}
                      unit="%"
                      onChange={setVelocity}
                      onMinus={onVelocityMinus}
                      onPlus={onVelocityPlus}
                    />
                    <PrecisionKnob
                      label="LFO RATE"
                      value={lfoRate}
                      min={0.1}
                      max={50}
                      step={0.1}
                      unit="Hz"
                      decimals={1}
                      onChange={setLfoRate}
                      onMinus={onLfoRateMinus}
                      onPlus={onLfoRatePlus}
                    />
                    <PrecisionKnob
                      label="LFO DEPTH"
                      value={lfoDepth}
                      min={0}
                      max={1}
                      step={0.01}
                      unit=""
                      decimals={2}
                      onChange={setLfoDepth}
                      onMinus={onLfoDepthMinus}
                      onPlus={onLfoDepthPlus}
                    />
                  </div>
                  <div className="pws-eq-inline">
                    <span className="pws-arp-inline__label">MINI EQ 3 BANDE</span>
                    {(['high', 'mid', 'low'] as const).map((band) => (
                      <label key={band} className="pws-eq-band pws-eq-band--inline">
                        <span className="pws-eq-label">{band === 'low' ? 'LOW' : band === 'mid' ? 'MID' : 'HIGH'}</span>
                        <input
                          type="range"
                          className="pws-eq-slider"
                          min={-12}
                          max={12}
                          step={1}
                          value={eq[band]}
                          onChange={(e) => setEq((prev) => ({ ...prev, [band]: Number(e.target.value) }))}
                          aria-label={`EQ ${band}`}
                        />
                        <span className="pws-eq-value">{eq[band] > 0 ? `+${eq[band]}` : eq[band]}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Info Preset + Jog Wheel + Microfono/Vocoder */}
          <div className="pws-right-column">
            <div className="pws-info-section">
              <h3 className="pws-section-title">PRESET IN USO</h3>
              <div className="pws-info-body">
                <div className="pws-info-row">
                  <span>STRUMENTO</span>
                  <strong title={preset.label}>{preset.label}</strong>
                </div>
                <div className="pws-info-row">
                  <span>FAMIGLIA</span>
                  <strong>{preset.group}</strong>
                </div>
                <div className="pws-info-row">
                  <span>BANCA</span>
                  <strong>{BANK_PAGE_LABELS[bankPage]}</strong>
                </div>
                <div className="pws-info-row">
                  <span>OTTAVA</span>
                  <strong>{octaveDisplay}</strong>
                </div>
              </div>
            </div>

            {/* STYLE ARRANGER: accompagnamento ritmico sincronizzato ai BPM */}
            <div className="pws-arranger">
              <h3 className="pws-section-title">
                <Repeat size={11} /> STYLE ARRANGER
              </h3>
              <div className="pws-arranger__styles">
                {ARRANGER_STYLES.map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    className={`pws-arranger__style ${arrangerStyleId === style.id ? 'is-active' : ''}`}
                    onClick={() => setArrangerStyleId(style.id)}
                    title={`Stile ${style.label} a ${style.bpm} BPM`}
                  >
                    <span>{style.label}</span>
                    <small>{style.bpm} BPM</small>
                  </button>
                ))}
              </div>
              <div className="pws-arranger__sections" role="group" aria-label="Sezioni arranger">
                {ARRANGER_SECTIONS.map((section) => (
                  <button
                    key={section.id}
                    type="button"
                    className={`pws-arranger__section ${arrangerSection === section.id ? 'is-active' : ''}`}
                    onClick={() => setArrangerSection(section.id)}
                  >
                    {section.label}
                  </button>
                ))}
              </div>
              <div className="pws-arranger__foot">
                <button
                  type="button"
                  className={`pws-mini-btn ${arrangerAutoBassChords ? 'is-active' : ''}`}
                  onClick={() => setArrangerAutoBassChords((v) => !v)}
                  aria-pressed={arrangerAutoBassChords}
                  title="Basso e accordi automatici sincronizzati allo stile"
                >
                  <Layers size={10} /> AUTO-BASS & CHORDS
                </button>
                <button
                  type="button"
                  className={`pws-mini-btn ${arrangerPlaying ? 'is-active' : ''}`}
                  onClick={() => setArrangerPlaying((v) => !v)}
                  title={arrangerPlaying ? 'Ferma arranger' : 'Avvia arranger'}
                >
                  {arrangerPlaying ? <Square size={10} /> : <Play size={10} />}
                  {arrangerPlaying ? 'STOP' : 'START'}
                </button>
              </div>
            </div>

            {/* LIVE LOOP RECORDER: registra e invia alla consolle DJ */}
            <div className="pws-looper">
              <h3 className="pws-section-title">
                <Circle size={11} /> LIVE LOOP RECORDER
              </h3>
              <div className="pws-looper__row">
                <button
                  type="button"
                  className={`pws-mini-btn pws-mini-btn--rec ${loopRecording ? 'is-active' : ''}`}
                  onClick={toggleLoopRecording}
                  title={loopRecording ? 'Ferma registrazione loop' : 'Registra le note suonate'}
                >
                  <Circle size={10} /> REC
                </button>
                <button
                  type="button"
                  className={`pws-mini-btn ${overdub ? 'is-active' : ''}`}
                  onClick={toggleOverdub}
                  aria-pressed={overdub}
                  title="Sovraincisione sul loop in riproduzione"
                >
                  <Layers size={10} /> OVERDUB
                </button>
                <button
                  type="button"
                  className={`pws-mini-btn ${loopPlaying ? 'is-active' : ''}`}
                  onClick={toggleLoopPlay}
                  title={loopPlaying ? 'Ferma loop' : 'Riproduci loop'}
                >
                  {loopPlaying ? <Square size={10} /> : <Play size={10} />} LOOP
                </button>
                <button type="button" className="pws-mini-btn" onClick={clearLoop} title="Cancella il loop registrato">
                  <X size={10} /> CLEAR
                </button>
              </div>
              <div className="pws-looper__info" role="status">
                <span>
                  {loopStats.notes} note · {loopStats.bars > 0 ? `${loopStats.bars} battute` : `${(loopStats.ms / 1000).toFixed(1)}s`}
                </span>
                <span>{loopRecording ? '● REGISTRAZIONE…' : loopPlaying ? '▶ LOOP ON' : '—in attesa—'}</span>
              </div>
              <div className="pws-looper__row pws-looper__row--send">
                <button
                  type="button"
                  className="pws-mini-btn pws-mini-btn--send"
                  onClick={() => void sendLoopToDeck('A')}
                  disabled={loopStats.notes === 0 || loopSending !== null}
                  title="Trasferisci il loop registrato sul Deck A della consolle"
                >
                  <Disc3 size={10} /> {loopSending === 'A' ? 'INVIO…' : 'INVIA A DECK A'}
                </button>
                <button
                  type="button"
                  className="pws-mini-btn pws-mini-btn--send"
                  onClick={() => void sendLoopToDeck('B')}
                  disabled={loopStats.notes === 0 || loopSending !== null}
                  title="Trasferisci il loop registrato sul Deck B della consolle"
                >
                  <Disc3 size={10} /> {loopSending === 'B' ? 'INVIO…' : 'INVIA A DECK B'}
                </button>
              </div>
            </div>


            {/* Mini Jog Wheel */}
            <div className="pws-jog-section">
              <div
                className={`pws-mini-jog ${jogLoop ? 'is-looping' : ''}`}
                onPointerDown={onJogDown}
                onPointerMove={onJogMove}
                onPointerUp={onJogUp}
                onPointerCancel={onJogUp}
                role="application"
                aria-label="Mini jog wheel loop e scratch"
              >
                <div className="pws-mini-jog__housing" aria-hidden />
                <div className="pws-mini-jog__rim" aria-hidden />
                <div className="pws-mini-jog__rotor" style={{ transform: `rotate(${jogAngle}deg)` }}>
                  <div className="pws-mini-jog__grooves" aria-hidden />
                  <div className="pws-mini-jog__notch" aria-hidden />
                </div>
                <div className="pws-mini-jog__led" aria-hidden />
                <button
                  type="button"
                  className="pws-mini-jog__hit"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => { e.stopPropagation(); setJogLoop((v) => !v); }}
                  aria-label={jogLoop ? 'Ferma loop' : 'Avvia loop'}
                  title={jogLoop ? 'Ferma loop' : 'Loop / Scratch'}
                />
              </div>
              <div className="pws-jog-meta">
                <span>MINI-JOG</span>
                <strong>{jogLoop ? 'LOOP ON' : 'SCRATCH'}</strong>
              </div>
            </div>

            {/* Mic / Vocoder */}
            <div className="pws-mic-section">
              <button
                type="button"
                className={`pws-mini-btn ${micReady ? 'is-active' : ''}`}
                onClick={() => void toggleMic()}
                title={micReady ? 'Disattiva microfono' : 'Attiva microfono'}
              >
                {micReady ? <Mic size={10} /> : <MicOff size={10} />} MIC
              </button>
              <button
                type="button"
                className={`pws-mini-btn ${vocoder ? 'is-active' : ''}`}
                onClick={() => void toggleVocoder()}
                title="Vocoder / Voice FX"
              >
                VOCODER
              </button>
              {micError && <div className="pws-mic-error">{micError}</div>}
            </div>
          </div>
        </section>

        {/* BOTTOM 32dvh - TASTIERA CON RUOTE PITCH/MOD A SINISTRA DEI TASTI (proporzione rigida 64% plancia / 32% tastiera) */}
        <section className="pws-keyboard-section" role="region" aria-label="Musical Keyboard">
          <div className="pws-keys-layout">
            <div className="pws-side-wheels" aria-label="Ruote pitch bend e modulazione">
              <div
                className="pws-wheel pws-wheel--bend"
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
                onPointerUp={() => { setBend(0); }}
                onPointerCancel={() => setBend(0)}
              >
                <div className="pws-wheel__label">PITCH</div>
                <div className="pws-wheel__track">
                  <div className="pws-wheel__fill" style={{ height: `${((bend + 2) / 4) * 100}%` }} />
                  <div className="pws-wheel__cap" style={{ bottom: `calc(${((bend + 2) / 4) * 100}% - 4px)` }} />
                </div>
                <div className="pws-wheel__value">{bend >= 0 ? '+' : ''}{bend.toFixed(1)}</div>
              </div>
              <div
                className="pws-wheel pws-wheel--mod"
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
                onPointerUp={() => { /* MOD FISSA: non torna a 0 al rilascio */ }}
                onPointerCancel={() => { /* MOD FISSA: non torna a 0 al rilascio */ }}
              >
                <div className="pws-wheel__label">MOD</div>
                <div className="pws-wheel__track">
                  <div className="pws-wheel__fill" style={{ height: `${mod * 100}%` }} />
                  <div className="pws-wheel__cap" style={{ bottom: `calc(${mod * 100}% - 4px)` }} />
                </div>
                <div className="pws-wheel__value">{Math.round(mod * 100)}%</div>
              </div>
              <div className="pws-wheels-buttons">
                <button
                  type="button"
                  className={`pws-btn ${sustain ? 'is-active' : ''}`}
                  onClick={() => setSustain((v) => !v)}
                  aria-label="Sustain"
                >
                  SUSTAIN
                </button>
                <button
                  type="button"
                  className={`pws-btn ${arpOn ? 'is-active' : ''}`}
                  onClick={() => setArpOn((v) => !v)}
                  aria-label="Arpeggiator"
                >
                  ARP
                </button>
              </div>
            </div>
            <div className="pws-keys-3d" aria-label="Multi-octave touch keyboard">
              {/* Display frame */}
              <div className="pws-display-frame" aria-hidden>
                <div className="pws-status-leds" aria-hidden />
              </div>
              {whiteKeys.map((midi) => (
                <div
                  key={midi}
                  className={`pws-key-white ${downKeys.has(midi) ? 'is-down' : ''}`}
                  role="button"
                  aria-label={noteName(midi)}
                  onPointerDown={(e) => handleKeyPointerDown(e, midi)}
                  onPointerUp={() => handleKeyPointerUp(midi)}
                  onPointerEnter={(e) => handleKeyPointerEnter(e, midi)}
                  onPointerLeave={handleKeyPointerLeave}
                  onPointerCancel={() => handleKeyPointerCancel(midi)}
                  style={{ cursor: 'grab' }}
                >
                  <div className="pws-key-white__top">
                    <span className="pws-key-note">{noteName(midi)}</span>
                  </div>
                  <div className="pws-key-white__front" />
                  <div className="pws-key-white__side" />
                </div>
              ))}
              {blackKeys.map(({ midi, leftPct }) => (
                <div
                  key={midi}
                  className={`pws-key-black ${downKeys.has(midi) ? 'is-down' : ''}`}
                  style={{ left: `${leftPct}%`, cursor: 'grab' }}
                  role="button"
                  aria-label={noteName(midi)}
                  onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); handleKeyPointerDown(e, midi); }}
                  onPointerUp={(e) => { e.stopPropagation(); handleKeyPointerUp(midi); }}
                  onPointerEnter={(e) => { e.stopPropagation(); handleKeyPointerEnter(e, midi); }}
                  onPointerLeave={(e) => { e.stopPropagation(); handleKeyPointerLeave(); }}
                  onPointerCancel={() => handleKeyPointerCancel(midi)}
                >
                  <div className="pws-key-black__top">
                    <span className="pws-key-note">{noteName(midi)}</span>
                  </div>
                  <div className="pws-key-black__front" />
                  <div className="pws-key-black__side" />
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
