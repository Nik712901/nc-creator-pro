/**
 * Contesto del PIANO / ARRANGER:
 *  - due synth (main + layer) per Dual Layer / Split, con cutoff, risonanza,
 *    riverbero, delay, pitch bend (±200 cents) e modulazione (vibrato)
 *  - tastiera condivisa (mouse/touch/glissando + tastiera computer)
 *  - Arranger Band: 6 stili × 7 sezioni su sequencer 16 step con SYNC START
 *  - Live Loop/Pattern Recorder: registra le note quantizzate a 16 step,
 *    le renderizza offline in WAV e le invia a DECK A/B in un click
 *  - 16 drum pad (SamplerEngine)
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useConsole } from '@/context/ConsoleContext';
import { PianoSynth, type PianoTimbre } from '@/engine/PianoSynth';
import { SamplerEngine, type SamplerId } from '@/engine/Sampler';
import {
  getArrangerStyle,
  getSectionSteps,
  getStepEvents,
  type ArrangerSectionId,
  type ArrangerStyleId,
} from '@/engine/Arranger';
import { renderLoopToFile, type LoopNoteEvent } from '@/utils/loopRender';
import type { ArrangerTrackId, ArrangerTrackMix, DeckId } from '@/types';

export type PianoMode = 'keys' | 'chord' | 'arp';
/** Chord Pads: Maggiore, Minore, 7a, Sus4. */
export type ChordType = 'major' | 'minor' | 'dom7' | 'sus4';
export type LayerMode = 'single' | 'dual' | 'split';
/** Scale Lock & Harmony. */
export type ScaleType = 'major' | 'minor';
export type HarmonyMode = 'off' | '2' | '3';
/** Arpeggiatore Pro: direzione e suddivisione ritmica. */
export type ArpPattern = 'up' | 'down' | 'updown' | 'random';
export type ArpRate = '1/8' | '1/16' | '1/32';
/** Multi-Pad sincronizzati al BPM. */
export type MultiPadId = 'riff1' | 'brassHit' | 'synthArp' | 'percGroove';

export const SCALE_INTERVALS: Record<ScaleType, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};

export const ARP_RATES: ArpRate[] = ['1/8', '1/16', '1/32'];
export const ARP_PATTERNS: ArpPattern[] = ['up', 'down', 'updown', 'random'];

const ARP_RATE_DIVISIONS: Record<ArpRate, number> = {
  '1/8': 2,
  '1/16': 4,
  '1/32': 8,
};

function arpStepDuration(bpm: number, rate: ArpRate): number {
  return 60 / Math.max(40, bpm) / ARP_RATE_DIVISIONS[rate];
}

/** Aggancia una nota alla scala (root 0..11, maggiore/minore naturale). */
function snapToScale(midi: number, root: number, type: ScaleType): number {
  const pcs = new Set(SCALE_INTERVALS[type].map((i) => (i + root) % 12));
  const pc = ((midi % 12) + 12) % 12;
  if (pcs.has(pc)) return midi;
  for (let d = 1; d <= 6; d += 1) {
    const up = (((midi + d) % 12) + 12) % 12;
    if (pcs.has(up)) return midi + d;
    const down = (((midi - d) % 12) + 12) % 12;
    if (pcs.has(down)) return midi - d;
  }
  return midi;
}

/** Sposta una nota di `steps` gradi della scala (per le voci Harmony). */
function shiftDiatonic(midi: number, steps: number, root: number, type: ScaleType): number {
  const pcs = new Set(SCALE_INTERVALS[type].map((i) => (i + root) % 12));
  let note = midi;
  let count = 0;
  while (count < steps && note < 127) {
    note += 1;
    if (pcs.has(((note % 12) + 12) % 12)) count += 1;
  }
  return note;
}

function clampMidi(midi: number): number {
  return Math.max(0, Math.min(127, Math.round(midi)));
}

export interface PianoContextValue {
  synth: PianoSynth;
  /* Tastiera / performance */
  octave: number;
  setOctave: (octave: number) => void;
  timbre: PianoTimbre;
  setTimbre: (timbre: PianoTimbre) => void;
  volume: number;
  setVolume: (volume: number) => void;
  sustain: boolean;
  setSustain: (sustain: boolean) => void;
  mode: PianoMode;
  setMode: (mode: PianoMode) => void;
  chordType: ChordType;
  setChordType: (chordType: ChordType) => void;
  activeNotes: Set<number>;
  noteOn: (midi: number) => void;
  noteOff: (midi: number) => void;
  allOff: () => void;

  /* Dual Layer / Split */
  layerMode: LayerMode;
  setLayerMode: (mode: LayerMode) => void;
  layerTimbre: PianoTimbre;
  setLayerTimbre: (timbre: PianoTimbre) => void;
  layerOctave: number;
  setLayerOctave: (octave: number) => void;
  splitPoint: number;
  setSplitPoint: (midi: number) => void;

  /* Controlli timbrici */
  cutoff: number;
  setCutoff: (hz: number) => void;
  resonance: number;
  setResonance: (q: number) => void;
  reverb: number;
  setReverb: (amount: number) => void;
  delay: number;
  setDelay: (amount: number) => void;

  /* Pitch bend & modulation */
  pitchBend: number;
  setPitchBend: (value: number) => void;
  modulation: number;
  setModulation: (value: number) => void;
  /** Overdrive/distorsione WaveShaper pilotata dal ribbon "Pink Floyd" (0..1). */
  distortion: number;
  setDistortion: (amount: number) => void;

  /* Transpose, Scale Lock & Harmony */
  transpose: number;
  setTranspose: (semitones: number) => void;
  scaleLock: boolean;
  setScaleLock: (locked: boolean) => void;
  scaleRoot: number;
  setScaleRoot: (pc: number) => void;
  scaleType: ScaleType;
  setScaleType: (type: ScaleType) => void;
  harmony: HarmonyMode;
  setHarmony: (mode: HarmonyMode) => void;

  /* Arpeggiatore Pro */
  arpPattern: ArpPattern;
  setArpPattern: (pattern: ArpPattern) => void;
  arpRate: ArpRate;
  setArpRate: (rate: ArpRate) => void;

  /* Multi-Pad sincronizzati al BPM */
  triggerMultiPad: (id: MultiPadId) => void;

  /* Arranger Band */
  arrangerStyle: ArrangerStyleId;
  setArrangerStyle: (style: ArrangerStyleId) => void;
  arrangerSection: ArrangerSectionId;
  setArrangerSection: (section: ArrangerSectionId) => void;
  arrangerBpm: number;
  setArrangerBpm: (bpm: number) => void;
  arrangerPlaying: boolean;
  toggleArranger: () => void;
  arrangerSyncStart: boolean;
  setArrangerSyncStart: (armed: boolean) => void;
  arrangerStep: number;
  arrangerSteps: boolean[];
  toggleArrangerStep: (index: number) => void;
  /** Mixer interno tracce (DRUMS, BASS, CHORD, LEAD, FX). */
  trackMix: ArrangerTrackMix;
  setTrackMix: (track: ArrangerTrackId, value: number) => void;
  /** SYNC TO DECK BPM: allinea l'arranger al BPM del deck attivo. */
  syncArrangerToDeck: () => void;

  /* Loop / Pattern Recorder */
  loopRecording: boolean;
  loopEventsCount: number;
  loopPreviewing: boolean;
  loopStatus: string;
  includeArranger: boolean;
  setIncludeArranger: (include: boolean) => void;
  toggleLoopRecording: () => void;
  toggleLoopPreview: () => void;
  clearLoop: () => void;
  sendLoopToDeck: (deckId: DeckId) => Promise<void>;

  /* Drum pads */
  playDrum: (id: SamplerId, velocity?: number) => void;
}

const PianoContext = createContext<PianoContextValue | null>(null);

// Intervalli dell'accordo (Maggiore, Minore, 7a, Sus4) sulla fondamentale.
export const CHORD_INTERVALS: Record<ChordType, number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  dom7: [0, 4, 7, 10],
  sus4: [0, 5, 7],
};

interface PedalVoice {
  synth: PianoSynth;
  note: number;
}

export function PianoProvider({ children }: { children: ReactNode }) {
  const { engine, loadLoopToDeck, decks: consoleDecks } = useConsole();
  const synthRef = useRef<PianoSynth | null>(null);
  if (!synthRef.current) synthRef.current = new PianoSynth(engine);
  const synth = synthRef.current;

  const layerSynthRef = useRef<PianoSynth | null>(null);
  if (!layerSynthRef.current) {
    layerSynthRef.current = new PianoSynth(engine);
    layerSynthRef.current.setTimbre('strings');
    layerSynthRef.current.setVolume(0.5);
  }
  const layerSynth = layerSynthRef.current;

  const samplerRef = useRef<SamplerEngine | null>(null);
  if (!samplerRef.current) samplerRef.current = new SamplerEngine(engine);
  const sampler = samplerRef.current;

  /* ---------------- Stato ---------------- */
  const [octave, setOctaveState] = useState(4);
  const [timbre, setTimbreState] = useState<PianoTimbre>('grand');
  const [layerTimbre, setLayerTimbreState] = useState<PianoTimbre>('strings');
  const [volume, setVolumeState] = useState(0.7);
  const [sustain, setSustainState] = useState(false);
  const [mode, setModeState] = useState<PianoMode>('keys');
  const [chordType, setChordTypeState] = useState<ChordType>('major');

  const [layerMode, setLayerModeState] = useState<LayerMode>('single');
  const [layerOctave, setLayerOctaveState] = useState(0);
  const [splitPoint, setSplitPointState] = useState(60);

  const [cutoff, setCutoffState] = useState(6500);
  const [resonance, setResonanceState] = useState(1.2);
  const [reverb, setReverbState] = useState(0.22);
  const [delay, setDelayState] = useState(0.12);
  const [pitchBend, setPitchBendState] = useState(0);
  const [modulation, setModulationState] = useState(0);
  const [distortion, setDistortionState] = useState(0);

  const [transpose, setTransposeState] = useState(0);
  const [scaleLock, setScaleLockState] = useState(false);
  const [scaleRoot, setScaleRootState] = useState(0);
  const [scaleType, setScaleTypeState] = useState<ScaleType>('major');
  const [harmony, setHarmonyState] = useState<HarmonyMode>('off');
  const [arpPattern, setArpPatternState] = useState<ArpPattern>('up');
  const [arpRate, setArpRateState] = useState<ArpRate>('1/16');

  const [activeNotes, setActiveNotes] = useState<Set<number>>(new Set());

  const [arrangerStyle, setArrangerStyleState] = useState<ArrangerStyleId>('popdance');
  const [arrangerSection, setArrangerSectionState] = useState<ArrangerSectionId>('var1');
  const [arrangerBpm, setArrangerBpmState] = useState(() => getArrangerStyle('popdance').bpm);
  const [arrangerPlaying, setArrangerPlaying] = useState(false);
  const [arrangerSyncStart, setArrangerSyncStartState] = useState(false);
  const [arrangerStep, setArrangerStep] = useState(-1);
  const [arrangerSteps, setArrangerSteps] = useState<boolean[]>(() => getSectionSteps('popdance', 'var1'));

  const [loopRecording, setLoopRecording] = useState(false);
  const [loopEventsCount, setLoopEventsCount] = useState(0);
  const [loopPreviewing, setLoopPreviewing] = useState(false);
  const [loopStatus, setLoopStatus] = useState('Pronto: registra una frase o invia il pattern ai deck.');
  const [includeArranger, setIncludeArrangerState] = useState(true);

  /* Mixer interno tracce Arranger: DRUMS, BASS, CHORD, LEAD, FX. */
  const [trackMix, setTrackMixState] = useState<ArrangerTrackMix>({
    drums: 85,
    bass: 80,
    chord: 75,
    lead: 55,
    fx: 70,
  });

  /* ---------------- Ref mirror (per scheduler e callback) ---------------- */
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const chordTypeRef = useRef(chordType);
  chordTypeRef.current = chordType;
  const layerModeRef = useRef(layerMode);
  layerModeRef.current = layerMode;
  const layerOctaveRef = useRef(layerOctave);
  layerOctaveRef.current = layerOctave;
  const splitPointRef = useRef(splitPoint);
  splitPointRef.current = splitPoint;
  const sustainRef = useRef(sustain);
  sustainRef.current = sustain;
  const timbreRef = useRef(timbre);
  timbreRef.current = timbre;
  const layerTimbreRef = useRef(layerTimbre);
  layerTimbreRef.current = layerTimbre;
  const transposeRef = useRef(transpose);
  transposeRef.current = transpose;
  const scaleLockRef = useRef(scaleLock);
  scaleLockRef.current = scaleLock;
  const scaleRootRef = useRef(scaleRoot);
  scaleRootRef.current = scaleRoot;
  const scaleTypeRef = useRef(scaleType);
  scaleTypeRef.current = scaleType;
  const harmonyRef = useRef(harmony);
  harmonyRef.current = harmony;
  const arpPatternRef = useRef(arpPattern);
  arpPatternRef.current = arpPattern;
  const arpRateRef = useRef(arpRate);
  arpRateRef.current = arpRate;

  const styleRef = useRef(arrangerStyle);
  const sectionRef = useRef(arrangerSection);
  styleRef.current = arrangerStyle;
  sectionRef.current = arrangerSection;
  const bpmRef = useRef(arrangerBpm);
  bpmRef.current = arrangerBpm;
  const arrangerPlayingRef = useRef(arrangerPlaying);
  arrangerPlayingRef.current = arrangerPlaying;
  const syncStartRef = useRef(arrangerSyncStart);
  syncStartRef.current = arrangerSyncStart;
  const overridesRef = useRef<Record<string, boolean[]>>({});

  const recordingRef = useRef(loopRecording);
  recordingRef.current = loopRecording;
  const previewingRef = useRef(loopPreviewing);
  previewingRef.current = loopPreviewing;
  const includeArrangerRef = useRef(includeArranger);
  includeArrangerRef.current = includeArranger;
  const trackMixRef = useRef(trackMix);
  trackMixRef.current = trackMix;
  const consoleDecksRef = useRef(consoleDecks);
  consoleDecksRef.current = consoleDecks;

  /* ---------------- Riferimenti performance ---------------- */
  const heldRef = useRef<Map<number, PedalVoice[]>>(new Map());
  const pedalVoicesRef = useRef<PedalVoice[]>([]);
  const arpTimersRef = useRef<number[]>([]);
  const recordedRef = useRef<LoopNoteEvent[]>([]);
  const recStartMsRef = useRef(0);
  const holdStartRef = useRef<Map<number, { startMs: number; step: number; playMidi?: number }>>(new Map());

  const arrangerIntervalRef = useRef<number | null>(null);
  const arrangerTimeoutsRef = useRef<number[]>([]);
  const arrangerNextTimeRef = useRef(0);
  const arrangerNextStepRef = useRef(0);

  /* Arpeggiatore continuo sincronizzato al BPM (finche il tasto e tenuto). */
  const arpHeldRef = useRef<number[]>([]);
  const arpIntervalRef = useRef<number | null>(null);
  const arpNextTimeRef = useRef(0);
  const arpIndexRef = useRef(0);

  const previewIntervalRef = useRef<number | null>(null);
  const previewTimeoutsRef = useRef<number[]>([]);
  const previewNextTimeRef = useRef(0);
  const previewNextStepRef = useRef(0);

  /* ---------------- Setter parametri ---------------- */
  const setOctave = useCallback((next: number) => setOctaveState(Math.max(0, Math.min(8, next))), []);

  const setTimbre = useCallback(
    (next: PianoTimbre) => {
      setTimbreState(next);
      synth.setTimbre(next);
    },
    [synth],
  );

  const setLayerTimbre = useCallback(
    (next: PianoTimbre) => {
      setLayerTimbreState(next);
      layerSynth.setTimbre(next);
    },
    [layerSynth],
  );

  const setVolume = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(1, next));
      setVolumeState(clamped);
      synth.setVolume(clamped);
      layerSynth.setVolume(clamped * 0.7);
    },
    [synth, layerSynth],
  );

  const releasePedal = useCallback(() => {
    const voices = pedalVoicesRef.current;
    pedalVoicesRef.current = [];
    for (const voice of voices) voice.synth.releaseNote(voice.note);
  }, []);

  const setSustain = useCallback(
    (next: boolean) => {
      setSustainState(next);
      sustainRef.current = next;
      if (!next) releasePedal();
    },
    [releasePedal],
  );

  const setMode = useCallback((next: PianoMode) => setModeState(next), []);
  const setChordType = useCallback((next: ChordType) => setChordTypeState(next), []);
  const setLayerMode = useCallback((next: LayerMode) => setLayerModeState(next), []);
  const setLayerOctave = useCallback((next: number) => setLayerOctaveState(Math.max(-2, Math.min(2, next))), []);
  const setSplitPoint = useCallback((midi: number) => setSplitPointState(Math.max(36, Math.min(84, Math.round(midi)))), []);

  const setCutoff = useCallback(
    (hz: number) => {
      const clamped = Math.max(300, Math.min(14000, hz));
      setCutoffState(clamped);
      synth.setCutoff(clamped);
      layerSynth.setCutoff(clamped);
    },
    [synth, layerSynth],
  );

  const setResonance = useCallback(
    (q: number) => {
      const clamped = Math.max(0.1, Math.min(18, q));
      setResonanceState(clamped);
      synth.setResonance(clamped);
      layerSynth.setResonance(clamped);
    },
    [synth, layerSynth],
  );

  const setReverb = useCallback(
    (amount: number) => {
      const clamped = Math.max(0, Math.min(1, amount));
      setReverbState(clamped);
      synth.setReverb(clamped);
      layerSynth.setReverb(clamped);
    },
    [synth, layerSynth],
  );

  const setDelay = useCallback(
    (amount: number) => {
      const clamped = Math.max(0, Math.min(1, amount));
      setDelayState(clamped);
      synth.setDelay(clamped);
      layerSynth.setDelay(clamped);
    },
    [synth, layerSynth],
  );

  const setPitchBend = useCallback(
    (value: number) => {
      const clamped = Math.max(-1, Math.min(1, value));
      setPitchBendState(clamped);
      synth.setPitchBend(clamped * 200);
      layerSynth.setPitchBend(clamped * 200);
    },
    [synth, layerSynth],
  );

  const setModulation = useCallback(
    (value: number) => {
      const clamped = Math.max(0, Math.min(1, value));
      setModulationState(clamped);
      synth.setModulation(clamped);
      layerSynth.setModulation(clamped);
    },
    [synth, layerSynth],
  );

  const setDistortion = useCallback(
    (amount: number) => {
      const clamped = Math.max(0, Math.min(1, amount));
      setDistortionState(clamped);
      synth.setDistortion(clamped);
      layerSynth.setDistortion(clamped);
    },
    [synth, layerSynth],
  );

  const setTranspose = useCallback((semitones: number) => {
    setTransposeState(Math.max(-12, Math.min(12, Math.round(semitones))));
  }, []);

  const setScaleLock = useCallback((locked: boolean) => {
    setScaleLockState(locked);
  }, []);

  const setScaleRoot = useCallback((pc: number) => {
    setScaleRootState(((Math.round(pc) % 12) + 12) % 12);
  }, []);

  const setScaleType = useCallback((type: ScaleType) => {
    setScaleTypeState(type);
  }, []);

  const setHarmony = useCallback((mode: HarmonyMode) => {
    setHarmonyState(mode);
  }, []);

  const setArpPattern = useCallback((pattern: ArpPattern) => {
    arpIndexRef.current = 0;
    setArpPatternState(pattern);
  }, []);

  const setArpRate = useCallback((rate: ArpRate) => {
    setArpRateState(rate);
  }, []);

  /* ---------------- Note attive (UI) ---------------- */
  const addActive = useCallback((midi: number) => {
    setActiveNotes((prev) => {
      if (prev.has(midi)) return prev;
      const next = new Set(prev);
      next.add(midi);
      return next;
    });
  }, []);

  const removeActive = useCallback((midi: number) => {
    setActiveNotes((prev) => {
      if (!prev.has(midi)) return prev;
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
  }, []);

  /* ---------------- Routing main/layer ---------------- */
  const routeTargets = useCallback(
    (midi: number): PedalVoice[] => {
      const targets: PedalVoice[] = [];
      const lm = layerModeRef.current;
      if (lm === 'single') {
        targets.push({ synth, note: midi });
      } else if (lm === 'dual') {
        targets.push({ synth, note: midi });
        targets.push({ synth: layerSynth, note: midi + layerOctaveRef.current * 12 });
      } else if (midi < splitPointRef.current) {
        targets.push({ synth: layerSynth, note: midi + layerOctaveRef.current * 12 });
      } else {
        targets.push({ synth, note: midi });
      }
      return targets;
    },
    [synth, layerSynth],
  );

  /* ---------------- Arpeggiatore continuo sincronizzato al BPM ---------------- */
  const stopArpInternal = useCallback(() => {
    if (arpIntervalRef.current !== null) {
      window.clearInterval(arpIntervalRef.current);
      arpIntervalRef.current = null;
    }
  }, []);

  const startArpScheduler = useCallback(() => {
    if (arpIntervalRef.current !== null) return;
    const ctx = engine.getContext();
    void engine.unlock();
    arpNextTimeRef.current = ctx.currentTime + 0.06;
    arpIndexRef.current = 0;

    const tick = () => {
      const held = arpHeldRef.current;
      if (held.length === 0) {
        stopArpInternal();
        return;
      }
      const c = engine.getContext();
      const stepDur = arpStepDuration(bpmRef.current, arpRateRef.current);
      const intervals = CHORD_INTERVALS[chordTypeRef.current];
      const tr = transposeRef.current;
      const lock = scaleLockRef.current;
      const rootPc = scaleRootRef.current;
      const scale = scaleTypeRef.current;
      let guard = 0;
      while (arpNextTimeRef.current < c.currentTime + 0.12 && guard < 32) {
        guard += 1;
        const when = arpNextTimeRef.current;
        // Sequenza: per ogni tasto tenuto (trasposto / agganciato alla scala),
        // i toni dell'accordo + ottava, ordinati e filtrati in base al pattern.
        const unique = new Set<number>();
        for (const raw of held) {
          let base = raw + tr;
          if (lock) base = snapToScale(base, rootPc, scale);
          for (const interval of intervals) {
            let n = base + interval;
            if (lock) n = snapToScale(n, rootPc, scale);
            unique.add(clampMidi(n));
          }
          let oct = base + 12;
          if (lock) oct = snapToScale(oct, rootPc, scale);
          unique.add(clampMidi(oct));
        }
        const sorted = Array.from(unique).sort((a, b) => a - b);
        const pattern = arpPatternRef.current;
        let seq: number[];
        if (pattern === 'down') seq = sorted.slice().reverse();
        else if (pattern === 'updown') {
          seq = sorted.length > 2 ? [...sorted, ...sorted.slice(1, -1).reverse()] : sorted.slice().reverse();
        } else seq = sorted;
        let note: number;
        if (pattern === 'random') {
          note = seq[Math.floor(Math.random() * seq.length)];
        } else {
          note = seq[arpIndexRef.current % seq.length];
          arpIndexRef.current += 1;
        }
        const targets = routeTargets(note);
        const voiceTimbre: PianoTimbre = timbreRef.current === 'bass' ? 'electric' : timbreRef.current;
        for (const target of targets) {
          target.synth.playAt(target.note, when, stepDur * 0.85, 0.68, voiceTimbre);
        }
        const delayMs = Math.max(0, (when - c.currentTime) * 1000);
        const timer = window.setTimeout(() => {
          addActive(note);
          window.setTimeout(() => removeActive(note), 160);
        }, delayMs);
        arpTimersRef.current.push(timer);
        arpNextTimeRef.current += stepDur;
      }
    };

    tick();
    arpIntervalRef.current = window.setInterval(tick, 25);
  }, [engine, routeTargets, addActive, removeActive, stopArpInternal]);

  /* ---------------- Loop recorder helpers ---------------- */
  const stepMs = useCallback(() => 60000 / Math.max(40, bpmRef.current) / 4, []);

  const quantizedStep = useCallback(() => {
    const elapsed = performance.now() - recStartMsRef.current;
    const raw = Math.floor(elapsed / stepMs());
    return ((raw % 16) + 16) % 16;
  }, [stepMs]);

  /* ---------------- Arranger scheduler ---------------- */
  const stopArrangerInternal = useCallback(() => {
    if (arrangerIntervalRef.current !== null) {
      window.clearInterval(arrangerIntervalRef.current);
      arrangerIntervalRef.current = null;
    }
    arrangerTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    arrangerTimeoutsRef.current = [];
    arrangerPlayingRef.current = false;
    setArrangerPlaying(false);
    setArrangerStep(-1);
  }, []);

  const startArrangerInternal = useCallback(() => {
    if (arrangerPlayingRef.current) return;
    const ctx = engine.getContext();
    void engine.unlock();
    arrangerPlayingRef.current = true;
    setArrangerPlaying(true);
    arrangerNextTimeRef.current = ctx.currentTime + 0.08;
    arrangerNextStepRef.current = 0;

    const tick = () => {
      if (!arrangerPlayingRef.current) return;
      const c = engine.getContext();
      const stepDur = 60 / Math.max(40, bpmRef.current) / 4;
      let guard = 0;
      while (arrangerNextTimeRef.current < c.currentTime + 0.14 && guard < 48) {
        guard += 1;
        const step = arrangerNextStepRef.current;
        const when = arrangerNextTimeRef.current;
        const styleId = styleRef.current;
        const sectionId = sectionRef.current;
        const key = `${styleId}:${sectionId}`;
        const ov = overridesRef.current[key];
        const enabled = ov ? ov[step] !== false : getSectionSteps(styleId, sectionId)[step];
        if (enabled) {
          const ev = getStepEvents(styleId, sectionId, step, true);
          const mix = trackMixRef.current;
          // Mixer interno tracce: DRUMS / BASS / CHORD / LEAD / FX.
          if (mix.drums > 0) {
            for (const hit of ev.drumHits) sampler.play(hit.id, when);
          }
          if (ev.bassMidi !== null && mix.bass > 0) {
            synth.playAt(ev.bassMidi, when, stepDur * 0.92, ev.bassVelocity * (mix.bass / 100), 'bass');
          }
          if (ev.compChord && mix.chord > 0) {
            const compTimbre: PianoTimbre = timbreRef.current === 'bass' ? 'electric' : timbreRef.current;
            synth.playChordAt(ev.compChord, when, stepDur * ev.compHoldSteps, ev.compVelocity * (mix.chord / 100), compTimbre);
          }
          if (ev.leadMidi !== null && mix.lead > 0) {
            synth.playAt(ev.leadMidi, when, stepDur * 0.9, ev.leadVelocity * (mix.lead / 100), 'electric');
          }
          if (ev.fxHit && mix.fx > 0) {
            sampler.play(ev.fxHit, when);
          }
        }
        const delayMs = Math.max(0, (when - c.currentTime) * 1000);
        const timeoutId = window.setTimeout(() => {
          if (arrangerPlayingRef.current) setArrangerStep(step);
        }, delayMs);
        arrangerTimeoutsRef.current.push(timeoutId);
        arrangerNextTimeRef.current += stepDur;
        arrangerNextStepRef.current = (step + 1) % 16;
      }
    };

    tick();
    arrangerIntervalRef.current = window.setInterval(tick, 25);
  }, [engine, sampler, synth]);

  const toggleArranger = useCallback(() => {
    if (arrangerPlayingRef.current) stopArrangerInternal();
    else startArrangerInternal();
  }, [startArrangerInternal, stopArrangerInternal]);

  const setArrangerSyncStart = useCallback((armed: boolean) => {
    syncStartRef.current = armed;
    setArrangerSyncStartState(armed);
  }, []);

  const stepsFor = useCallback((styleId: ArrangerStyleId, sectionId: ArrangerSectionId): boolean[] => {
    const key = `${styleId}:${sectionId}`;
    const ov = overridesRef.current[key];
    return ov ? ov.slice() : getSectionSteps(styleId, sectionId);
  }, []);

  const setArrangerStyle = useCallback(
    (styleId: ArrangerStyleId) => {
      styleRef.current = styleId;
      const style = getArrangerStyle(styleId);
      bpmRef.current = style.bpm;
      setArrangerStyleState(styleId);
      setArrangerBpmState(style.bpm);
      setArrangerSteps(stepsFor(styleId, sectionRef.current));
    },
    [stepsFor],
  );

  const setArrangerSection = useCallback(
    (sectionId: ArrangerSectionId) => {
      sectionRef.current = sectionId;
      setArrangerSectionState(sectionId);
      setArrangerSteps(stepsFor(styleRef.current, sectionId));
    },
    [stepsFor],
  );

  const setArrangerBpm = useCallback((bpm: number) => {
    const clamped = Math.max(50, Math.min(200, Math.round(bpm)));
    bpmRef.current = clamped;
    setArrangerBpmState(clamped);
  }, []);

  /** Mixer interno tracce: DRUMS / BASS / CHORD / LEAD / FX (0..100). */
  const setTrackMix = useCallback((track: ArrangerTrackId, value: number) => {
    const clamped = Math.max(0, Math.min(100, value));
    setTrackMixState((prev) => ({ ...prev, [track]: clamped }));
  }, []);

  /** SYNC TO DECK BPM: allinea l'arranger al BPM effettivo del deck attivo. */
  const syncArrangerToDeck = useCallback(() => {
    const all = consoleDecksRef.current;
    let bpm = 0;
    for (const id of ['A', 'B', 'C', 'D'] as DeckId[]) {
      const deck = all[id];
      if (deck.track && deck.track.bpm > 0 && engine.isDeckPlaying(id)) {
        bpm = deck.track.bpm * (1 + deck.pitch / 100);
        break;
      }
    }
    if (bpm <= 0) {
      for (const id of ['A', 'B', 'C', 'D'] as DeckId[]) {
        const deck = all[id];
        if (deck.track && deck.track.bpm > 0) {
          bpm = deck.track.bpm * (1 + deck.pitch / 100);
          break;
        }
      }
    }
    if (bpm > 0) setArrangerBpm(Math.round(Math.max(50, Math.min(200, bpm))));
  }, [engine, setArrangerBpm]);

  const toggleArrangerStep = useCallback(
    (index: number) => {
      const styleId = styleRef.current;
      const sectionId = sectionRef.current;
      const key = `${styleId}:${sectionId}`;
      const base = overridesRef.current[key]
        ? overridesRef.current[key].slice()
        : getSectionSteps(styleId, sectionId);
      const safeIndex = ((index % 16) + 16) % 16;
      base[safeIndex] = !base[safeIndex];
      overridesRef.current[key] = base;
      setArrangerSteps(base.slice());
    },
    [],
  );

  /* ---------------- Loop preview scheduler ---------------- */
  const stopPreviewInternal = useCallback(() => {
    if (previewIntervalRef.current !== null) {
      window.clearInterval(previewIntervalRef.current);
      previewIntervalRef.current = null;
    }
    previewTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    previewTimeoutsRef.current = [];
    previewingRef.current = false;
    setLoopPreviewing(false);
  }, []);

  const startPreviewInternal = useCallback(() => {
    const events = recordedRef.current;
    if (events.length === 0) {
      setLoopStatus('Nessuna nota registrata: premi REC e suona una frase.');
      return;
    }
    const ctx = engine.getContext();
    void engine.unlock();
    previewingRef.current = true;
    setLoopPreviewing(true);
    setLoopStatus('PREVIEW loop in corso…');
    previewNextTimeRef.current = ctx.currentTime + 0.06;
    previewNextStepRef.current = 0;

    const tick = () => {
      if (!previewingRef.current) return;
      const c = engine.getContext();
      const stepDur = 60 / Math.max(40, bpmRef.current) / 4;
      let guard = 0;
      while (previewNextTimeRef.current < c.currentTime + 0.14 && guard < 48) {
        guard += 1;
        const step = previewNextStepRef.current;
        const when = previewNextTimeRef.current;
        const voiceTimbre = timbreRef.current === 'bass' ? 'electric' : timbreRef.current;
        for (const ev of events) {
          if (ev.step === step) {
            synth.playAt(ev.midi, when, Math.max(1, ev.length) * stepDur * 0.94, ev.velocity, voiceTimbre);
          }
        }
        previewNextTimeRef.current += stepDur;
        previewNextStepRef.current = (step + 1) % 16;
      }
    };
    tick();
    previewIntervalRef.current = window.setInterval(tick, 25);
  }, [engine, synth]);

  const toggleLoopPreview = useCallback(() => {
    if (previewingRef.current) {
      stopPreviewInternal();
      setLoopStatus(`Preview fermato · ${recordedRef.current.length} note nel loop.`);
    } else {
      startPreviewInternal();
    }
  }, [startPreviewInternal, stopPreviewInternal]);

  /* ---------------- Azioni tastiera ---------------- */
  const allOff = useCallback(() => {
    arpTimersRef.current.forEach((id) => window.clearTimeout(id));
    arpTimersRef.current = [];
    arpHeldRef.current = [];
    stopArpInternal();
    heldRef.current.clear();
    pedalVoicesRef.current = [];
    holdStartRef.current.clear();
    synth.allNotesOff();
    layerSynth.allNotesOff();
    setActiveNotes(new Set());
  }, [synth, layerSynth, stopArpInternal]);

  const noteOn = useCallback(
    (rawMidi: number) => {
      void engine.unlock();

      // SYNC START: il primo tasto avvia l'arranger.
      if (syncStartRef.current && !arrangerPlayingRef.current) {
        syncStartRef.current = false;
        setArrangerSyncStartState(false);
        startArrangerInternal();
      }

      const currentMode = modeRef.current;

      if (currentMode === 'arp') {
        // Arpeggiatore continuo: il tasto resta "agganciato" finche premuto,
        // il scheduler suona gli accordi sincronizzati al BPM dell'arranger.
        if (!arpHeldRef.current.includes(rawMidi)) arpHeldRef.current.push(rawMidi);
        addActive(rawMidi);
        startArpScheduler();
        return;
      }

      if (heldRef.current.has(rawMidi)) return;

      // Transpose (-12..+12) e Scale Lock: la nota suonata può differire dal tasto.
      let base = rawMidi + transposeRef.current;
      if (scaleLockRef.current) base = snapToScale(base, scaleRootRef.current, scaleTypeRef.current);
      base = clampMidi(base);

      const notes =
        currentMode === 'chord'
          ? CHORD_INTERVALS[chordTypeRef.current].map((i) => clampMidi(base + i))
          : [base];

      // Harmony 2/3 voci: voci diatoniche aggiuntive sopra ogni nota.
      const harmonySteps = harmonyRef.current === '3' ? [2, 4] : harmonyRef.current === '2' ? [2] : [];
      const voices = new Map<number, number>();
      for (const note of notes) {
        voices.set(note, Math.max(voices.get(note) ?? 0, 0.8));
        for (const steps of harmonySteps) {
          const hNote = shiftDiatonic(note, steps, scaleRootRef.current, scaleTypeRef.current);
          if (hNote <= 127) voices.set(hNote, Math.max(voices.get(hNote) ?? 0, 0.52));
        }
      }

      const targets: PedalVoice[] = [];
      for (const [note, velocity] of voices) {
        for (const target of routeTargets(note)) {
          target.synth.noteOn(target.note, velocity);
          targets.push(target);
        }
      }
      heldRef.current.set(rawMidi, targets);
      addActive(rawMidi);

      // Registrazione loop (solo note semplici, quantizzate a 16 step).
      if (recordingRef.current && currentMode === 'keys' && !holdStartRef.current.has(rawMidi)) {
        holdStartRef.current.set(rawMidi, {
          startMs: performance.now(),
          step: quantizedStep(),
          playMidi: base,
        });
      }
    },
    [engine, startArrangerInternal, startArpScheduler, routeTargets, addActive, quantizedStep],
  );

  const noteOff = useCallback(
    (rawMidi: number) => {
      if (modeRef.current === 'arp') {
        arpHeldRef.current = arpHeldRef.current.filter((note) => note !== rawMidi);
        removeActive(rawMidi);
        if (arpHeldRef.current.length === 0) stopArpInternal();
        return;
      }

      const hold = holdStartRef.current.get(rawMidi);
      if (hold && recordingRef.current) {
        holdStartRef.current.delete(rawMidi);
        const now = performance.now();
        const ms = stepMs();
        const length = Math.max(1, Math.min(16, Math.round((now - hold.startMs) / ms)));
        recordedRef.current = [
          ...recordedRef.current,
          { midi: hold.playMidi ?? rawMidi, step: hold.step, length, velocity: 0.8 },
        ];
        setLoopEventsCount(recordedRef.current.length);
      }

      const targets = heldRef.current.get(rawMidi);
      if (!targets) return;
      heldRef.current.delete(rawMidi);
      removeActive(rawMidi);

      if (sustainRef.current) {
        // Pedale sustain: le voci restano appese fino al rilascio del pedale.
        for (const target of targets) pedalVoicesRef.current.push(target);
      } else {
        for (const target of targets) target.synth.releaseNote(target.note);
      }
    },
    [removeActive, stepMs, stopArpInternal],
  );

  /* ---------------- Loop recorder azioni ---------------- */
  const toggleLoopRecording = useCallback(() => {
    if (recordingRef.current) {
      recordingRef.current = false;
      setLoopRecording(false);
      holdStartRef.current.clear();
      const count = recordedRef.current.length;
      setLoopEventsCount(count);
      setLoopStatus(
        count > 0
          ? `Registrazione terminata · ${count} note quantizzate a 16 step.`
          : 'Registrazione terminata · nessuna nota registrata.',
      );
      return;
    }
    stopPreviewInternal();
    recordedRef.current = [];
    holdStartRef.current.clear();
    setLoopEventsCount(0);
    recStartMsRef.current = performance.now();
    recordingRef.current = true;
    setLoopRecording(true);
    setLoopStatus('REC · suona il piano: le note vengono quantizzate a 16 step…');
  }, [stopPreviewInternal]);

  const clearLoop = useCallback(() => {
    if (recordingRef.current) {
      recordingRef.current = false;
      setLoopRecording(false);
    }
    stopPreviewInternal();
    holdStartRef.current.clear();
    recordedRef.current = [];
    setLoopEventsCount(0);
    setLoopStatus('Loop svuotato.');
  }, [stopPreviewInternal]);

  const setIncludeArranger = useCallback((include: boolean) => {
    includeArrangerRef.current = include;
    setIncludeArrangerState(include);
  }, []);

  const sendLoopToDeck = useCallback(
    async (deckId: DeckId) => {
      const events = recordedRef.current.map((ev) => ({ ...ev }));
      const include = includeArrangerRef.current;
      if (events.length === 0 && !include) {
        setLoopStatus('Registra una frase o attiva INCLUDE ARRANGER prima di inviare.');
        return;
      }
      stopPreviewInternal();
      const styleId = styleRef.current;
      const sectionId = sectionRef.current;
      const bpm = bpmRef.current;
      const key = `${styleId}:${sectionId}`;
      const ov = overridesRef.current[key];
      const style = getArrangerStyle(styleId);
      const sectionLabel = style.sections[sectionId] ? sectionId.toUpperCase() : sectionId;
      setLoopStatus(`Render loop per DECK ${deckId}…`);
      try {
        const file = await renderLoopToFile({
          bpm,
          events,
          styleId,
          sectionId,
          includeArranger: include,
          overrides: ov,
          timbre: timbreRef.current,
          trackMix: trackMixRef.current,
        });
        const title = `Loop ${style.label} ${sectionLabel}`;
        await loadLoopToDeck(deckId, file, title, bpm);
        setLoopStatus(`Loop inviato a DECK ${deckId} · ${Math.round(bpm)} BPM · ${events.length} note + pattern.`);
      } catch (err) {
        setLoopStatus(`Errore render: ${err instanceof Error ? err.message : 'sconosciuto'}`);
      }
    },
    [loadLoopToDeck, stopPreviewInternal],
  );

  const playDrum = useCallback(
    (id: SamplerId, velocity = 1) => {
      void engine.unlock();
      sampler.play(id);
      void velocity;
    },
    [engine, sampler],
  );

  /** Multi-Pad: pattern sincronizzati al BPM dell'arranger (griglia 16esimi). */
  const triggerMultiPad = useCallback(
    (id: MultiPadId) => {
      void engine.unlock();
      const ctx = engine.getContext();
      const bpm = Math.max(40, bpmRef.current);
      const step = 60 / bpm / 4; // durata di un 16esimo
      const start = Math.ceil((ctx.currentTime + 0.03) / step) * step;
      const minor = scaleTypeRef.current === 'minor';
      const root = 48 + scaleRootRef.current;

      if (id === 'riff1') {
        // Riff melodico di 8 ottavi sul root della scala selezionata.
        const riff = minor ? [0, 3, 7, 10, 12, 10, 7, 3] : [0, 4, 7, 9, 12, 9, 7, 4];
        for (let i = 0; i < riff.length; i += 1) {
          const when = start + i * step * 2;
          synth.playAt(root + 12 + riff[i], when, step * 1.7, 0.62, 'bright');
          if (i % 2 === 0) sampler.play('kick', when);
          else sampler.play('hihat2', when);
        }
        return;
      }

      if (id === 'brassHit') {
        // Stab accordale su battere 1 e 3 (ottone sintetico).
        const chord = minor ? [0, 3, 7, 12] : [0, 4, 7, 12];
        for (const offsetStep of [0, 8]) {
          const when = start + offsetStep * step;
          synth.playChordAt(chord.map((n) => root + 12 + n), when, step * 2.6, 0.78, 'bright');
          sampler.play('clap', when);
        }
        return;
      }

      if (id === 'synthArp') {
        // Arpeggio concatenato su 16 step (su/giù) sincronizzato al BPM.
        const tones = minor ? [0, 3, 7, 10, 12, 15, 19, 24] : [0, 4, 7, 11, 12, 16, 19, 24];
        const upDown = [...tones, ...tones.slice(1, -1).reverse()];
        for (let i = 0; i < 16; i += 1) {
          synth.playAt(root + 24 + upDown[i % upDown.length], start + i * step, step * 0.9, 0.5, 'electric');
        }
        return;
      }

      // percGroove: groove percussivo di 16 step.
      for (let i = 0; i < 16; i += 1) {
        const when = start + i * step;
        if (i % 4 === 0) sampler.play('kick', when);
        if (i % 8 === 4) sampler.play('clap', when);
        if (i % 2 === 0) sampler.play('hihat2', when);
        else if (i % 4 === 3) sampler.play('hihat4', when);
        if (i === 14) sampler.play('kickSnare', when);
      }
    },
    [engine, sampler, synth],
  );

  /* ---------------- Effects / cleanup ---------------- */
  // Sincronizza gli step mostrati quando cambia stile/sezione.
  useEffect(() => {
    setArrangerSteps(stepsFor(arrangerStyle, arrangerSection));
  }, [arrangerStyle, arrangerSection, stepsFor]);

  // Applica i parametri iniziali ai synth.
  useEffect(() => {
    synth.setCutoff(cutoff);
    synth.setResonance(resonance);
    synth.setReverb(reverb);
    synth.setDelay(delay);
    synth.setVolume(volume);
    synth.setTimbre(timbre);
    synth.setDistortion(distortion);
    layerSynth.setCutoff(cutoff);
    layerSynth.setResonance(resonance);
    layerSynth.setReverb(reverb);
    layerSynth.setDelay(delay);
    layerSynth.setVolume(volume * 0.7);
    layerSynth.setTimbre(layerTimbre);
    layerSynth.setDistortion(distortion);
    // Solo al mount: i setter aggiornano già i parametri.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (arrangerIntervalRef.current !== null) window.clearInterval(arrangerIntervalRef.current);
      if (previewIntervalRef.current !== null) window.clearInterval(previewIntervalRef.current);
      if (arpIntervalRef.current !== null) window.clearInterval(arpIntervalRef.current);
      arrangerTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
      previewTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
      arpTimersRef.current.forEach((id) => window.clearTimeout(id));
      synth.allNotesOff();
      layerSynth.allNotesOff();
    };
  }, [synth, layerSynth]);

  const value = useMemo<PianoContextValue>(
    () => ({
      synth,
      octave,
      setOctave,
      timbre,
      setTimbre,
      volume,
      setVolume,
      sustain,
      setSustain,
      mode,
      setMode,
      chordType,
      setChordType,
      activeNotes,
      noteOn,
      noteOff,
      allOff,
      layerMode,
      setLayerMode,
      layerTimbre,
      setLayerTimbre,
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
    }),
    [
      synth,
      octave,
      setOctave,
      timbre,
      setTimbre,
      volume,
      setVolume,
      sustain,
      setSustain,
      mode,
      setMode,
      chordType,
      setChordType,
      activeNotes,
      noteOn,
      noteOff,
      allOff,
      layerMode,
      setLayerMode,
      layerTimbre,
      setLayerTimbre,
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
    ],
  );

  return <PianoContext.Provider value={value}>{children}</PianoContext.Provider>;
}

/** Hook di accesso al piano. */
export function usePiano(): PianoContextValue {
  const ctx = useContext(PianoContext);
  if (!ctx) throw new Error('usePiano deve essere usato dentro PianoProvider');
  return ctx;
}
