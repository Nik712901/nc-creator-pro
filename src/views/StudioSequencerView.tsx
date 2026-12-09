import { useEffect, useRef, useState } from 'react';
import { Play, Square, Trash2, ArrowLeft, AudioWaveform, Disc3, Sparkles, Zap } from 'lucide-react';
import { useDJEngine } from '@/context/DJEngineContext';
import AutoFitStage from '@/components/layout/AutoFitStage';
import TouchLevel from '@/components/pro/TouchLevel';
import {
  createTranceEngine,
  type ArpDirection,
  type ArpOctaves,
  type ArpRate,
  type TranceEngine,
} from '@/engine/TranceEngine';
import { cn } from '@/utils/cn';
import type { DeckKey } from '@/types';

const STEPS = 16;
const TRACK_COUNT = 8;

type SynthWave = 'supersaw' | 'sawtooth' | 'sine' | 'square' | 'triangle';

const SYNTH_WAVES: { id: SynthWave; label: string }[] = [
  { id: 'supersaw', label: 'Supersaw 7X' },
  { id: 'sawtooth', label: 'Saw' },
  { id: 'sine', label: 'Sine' },
  { id: 'square', label: 'Square' },
  { id: 'triangle', label: 'Triangle' },
];

const ARP_RATES: { id: ArpRate; label: string }[] = [
  { id: '1/8', label: '1/8' },
  { id: '1/16', label: '1/16' },
  { id: '1/16D', label: '1/16 Dotted' },
];

const ARP_DIRECTIONS: { id: ArpDirection; label: string }[] = [
  { id: 'up', label: 'Up' },
  { id: 'down', label: 'Down' },
  { id: 'updown', label: 'Up-Down' },
  { id: 'random', label: 'Random' },
];

interface TrackDef {
  id: string;
  kind: 'kick' | 'snare' | 'clap' | 'closedHat' | 'openHat' | 'perc' | 'bass' | 'lead';
}

const TRACKS: TrackDef[] = [
  { id: 'Kick', kind: 'kick' },
  { id: 'Snare', kind: 'snare' },
  { id: 'Clap', kind: 'clap' },
  { id: 'Closed Hat', kind: 'closedHat' },
  { id: 'Open Hat', kind: 'openHat' },
  { id: 'Perc', kind: 'perc' },
  { id: 'Bassline', kind: 'bass' },
  { id: 'Lead Synth', kind: 'lead' },
];

const PATTERN_IDS = ['A', 'B', 'C', 'D'] as const;
type PatternId = (typeof PATTERN_IDS)[number];

const BASS_PATTERNS = [55, 55, 55, 55, 57.32, 55, 52.91, 55];
const LEAD_PATTERNS = [261.63, 329.63, 392, 523.25, 493.88, 440, 329.63, 392];

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NOTE_START_MIDI = 60;
const NOTE_COUNT = 24;

const NOTE_FREQS = Array.from({ length: NOTE_COUNT }, (_, i) => 440 * Math.pow(2, (NOTE_START_MIDI + i - 69) / 12));
const NOTE_LABELS = Array.from({ length: NOTE_COUNT }, (_, i) => {
  const name = NOTE_NAMES[((NOTE_START_MIDI + i) % 12 + 12) % 12];
  const octave = Math.floor((NOTE_START_MIDI + i) / 12) - 1;
  return `${name}${octave}`;
});

function encodeWav(buffer: AudioBuffer): Blob {
  const numCh = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const dataLength = buffer.length * numCh * 2;
  const ab = new ArrayBuffer(44 + dataLength);
  const view = new DataView(ab);
  const writeStr = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numCh, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numCh * 2, true);
  view.setUint16(32, numCh * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLength, true);
  const channels: Float32Array[] = [];
  for (let c = 0; c < numCh; c += 1) channels.push(buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < buffer.length; i += 1) {
    for (let c = 0; c < numCh; c += 1) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([ab], { type: 'audio/wav' });
}

interface StudioSequencerViewProps {
  onBack: () => void;
}

export default function StudioSequencerView({ onBack }: StudioSequencerViewProps) {
  const engine = useDJEngine();
  const [pattern, setPattern] = useState<PatternId>('A');
  const [steps, setSteps] = useState<boolean[][]>(() =>
    Array.from({ length: TRACK_COUNT }, () => Array.from({ length: STEPS }, () => false)),
  );
  const [playing, setPlaying] = useState(false);
  const [bpm, setBpm] = useState(128);
  const [swing, setSwing] = useState(0);
  const [synthWaveform, setSynthWaveform] = useState<SynthWave>('supersaw');
  const [synthCutoff, setSynthCutoff] = useState(2400);
  const [synthResonance, setSynthResonance] = useState(0.7);
  const [synthAttack, setSynthAttack] = useState(0.005);
  const [synthRelease, setSynthRelease] = useState(0.12);
  const [detune, setDetune] = useState(45);
  const [spread, setSpread] = useState(68);
  const [arpOn, setArpOn] = useState(false);
  const [arpRate, setArpRate] = useState<ArpRate>('1/16');
  const [arpDirection, setArpDirection] = useState<ArpDirection>('up');
  const [arpOctaves, setArpOctaves] = useState<ArpOctaves>(2);
  const [pump, setPump] = useState(45);
  const [shimmer, setShimmer] = useState(35);
  const [aiKeyLock, setAiKeyLock] = useState(false);
  const [heldIndices, setHeldIndices] = useState<number[]>([]);
  const [recording, setRecording] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);

  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  const patternRef = useRef(pattern);
  patternRef.current = pattern;
  const swingRef = useRef(swing);
  swingRef.current = swing;
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  const stepIndexRef = useRef(0);
  const nodeRef = useRef<ScriptProcessorNode | null>(null);
  const synthGainRefs = useRef<Map<number, GainNode>>(new Map());
  const tranceRef = useRef<TranceEngine | null>(null);
  const heldNotesRef = useRef<number[]>([]);
  const supersawVoicesRef = useRef<Map<number, { release: (when?: number) => void }>>(new Map());
  const captureRef = useRef<{ frames: number; channels: Float32Array[] }>({
    frames: 0,
    channels: [new Float32Array(0), new Float32Array(0)],
  });

  const getTrance = () => {
    if (!tranceRef.current) {
      tranceRef.current = createTranceEngine(engine);
    }
    return tranceRef.current;
  };

  // Motore trance: creato al mount della vista, distrutto all'uscita.
  useEffect(() => {
    const trance = getTrance();
    return () => {
      trance.dispose();
      if (tranceRef.current === trance) tranceRef.current = null;
      supersawVoicesRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine]);

  useEffect(() => {
    tranceRef.current?.setDetune(detune);
  }, [detune]);

  useEffect(() => {
    tranceRef.current?.setSpread(spread);
  }, [spread]);

  useEffect(() => {
    tranceRef.current?.setPump(pump);
  }, [pump]);

  useEffect(() => {
    tranceRef.current?.setShimmer(shimmer);
  }, [shimmer]);

  useEffect(() => {
    tranceRef.current?.setFilter(synthCutoff, synthResonance);
  }, [synthCutoff, synthResonance]);

  useEffect(() => {
    tranceRef.current?.setEnvelope(synthAttack, synthRelease);
  }, [synthAttack, synthRelease]);

  useEffect(() => {
    tranceRef.current?.setBpm(bpm);
  }, [bpm]);

  useEffect(() => {
    tranceRef.current?.setArp({
      enabled: arpOn,
      rate: arpRate,
      direction: arpDirection,
      octaves: arpOctaves,
    });
  }, [arpOn, arpRate, arpDirection, arpOctaves]);

  const getCtx = () => {
    const ctx = engine.getContext();
    const master = engine.getMasterInput();
    return { ctx, master };
  };

  const scheduleTone = (
    ctx: AudioContext,
    master: GainNode,
    type: OscillatorType,
    freq: number,
    when: number,
    peak: number,
    cutoff: number,
    resonance: number,
    attack: number,
    release: number,
  ) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    filter.Q.value = resonance;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(peak, when + Math.max(attack, 0.001));
    gain.gain.setValueAtTime(peak, when + Math.max(attack, 0.001));
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(attack + release, 0.02));
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    osc.start(when);
    osc.stop(when + Math.max(attack + release, 0.02) + 0.05);
  };

  const scheduleNoise = (
    ctx: AudioContext,
    master: GainNode,
    when: number,
    duration: number,
    type: BiquadFilterType,
    freq: number,
    peak: number,
  ) => {
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(peak, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(when);
    source.stop(when + duration + 0.05);
  };

  const scheduleStepSound = (kind: string, note: number | undefined, when: number) => {
    const { ctx, master } = getCtx();
    const t = Math.max(when, ctx.currentTime + 0.005);
    switch (kind) {
      case 'kick':
        scheduleTone(ctx, master, 'sine', 150, t, 0.9, 20000, 0.7, 0.005, 0.2);
        tranceRef.current?.triggerPump(t);
        break;
      case 'snare':
        scheduleTone(ctx, master, 'triangle', 190, t, 0.5, 20000, 0.7, 0.005, 0.12);
        scheduleNoise(ctx, master, t, 0.18, 'bandpass', 1800, 0.5);
        break;
      case 'clap':
        for (let i = 0; i < 3; i += 1) scheduleNoise(ctx, master, t + i * 0.02, 0.06, 'bandpass', 1400, 0.45);
        break;
      case 'closedHat':
        scheduleNoise(ctx, master, t, 0.05, 'highpass', 7000, 0.4);
        break;
      case 'openHat':
        scheduleNoise(ctx, master, t, 0.3, 'highpass', 7000, 0.35);
        break;
      case 'perc':
        scheduleNoise(ctx, master, t, 0.05, 'lowpass', 1200, 0.3);
        break;
      case 'bass':
        scheduleTone(ctx, master, 'triangle', note ?? 55, t, 0.5, 1800, 0.7, 0.005, 0.18);
        break;
      case 'lead':
        scheduleTone(ctx, master, 'sawtooth', note ?? 261.63, t, 0.35, 4000, 0.7, 0.005, 0.12);
        break;
      default:
        break;
    }
  };

  // Step Sequencer scheduler (16th notes with swing) + playhead visivo.
  useEffect(() => {
    if (!playing) return;
    let cancelled = false;
    let nextStepTime = 0;
    const timers = new Set<number>();

    const schedule = () => {
      if (cancelled) return;
      const { ctx } = getCtx();
      const stepDur = 60 / Math.max(1, bpmRef.current) / 4;
      if (nextStepTime === 0) nextStepTime = ctx.currentTime + 0.08;
      // Lookahead: pianifica tutti gli step che cadono nella finestra corrente.
      while (nextStepTime < ctx.currentTime + 0.12) {
        const step = stepIndexRef.current;
        const swingOffset = step % 2 === 1 ? (swingRef.current / 100) * stepDur * 0.5 : 0;
        const when = nextStepTime + swingOffset;
        TRACKS.forEach((track, trackIndex) => {
          if (!stepsRef.current[trackIndex]?.[step]) return;
          const note = track.kind === 'bass' ? BASS_PATTERNS[step] : track.kind === 'lead' ? LEAD_PATTERNS[step] : undefined;
          scheduleStepSound(track.kind, note, when);
        });
        const timer = window.setTimeout(() => {
          timers.delete(timer);
          if (!cancelled) setCurrentStep(step);
        }, Math.max(0, (when - ctx.currentTime) * 1000));
        timers.add(timer);
        stepIndexRef.current = (step + 1) % STEPS;
        nextStepTime += stepDur;
      }
    };

    schedule();
    const intervalId = window.setInterval(schedule, 25);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, engine]);

  useEffect(
    () => () => {
      if (nodeRef.current) {
        nodeRef.current.disconnect();
        nodeRef.current = null;
      }
    },
    [],
  );

  const stopPlayback = () => {
    setPlaying(false);
    stepIndexRef.current = 0;
    setCurrentStep(-1);
  };

  const handlePlayStop = () => {
    if (playing) {
      stopPlayback();
      return;
    }
    stepIndexRef.current = 0;
    setCurrentStep(-1);
    setPlaying(true);
  };

  const handleClear = () => {
    setSteps(Array.from({ length: TRACK_COUNT }, () => Array.from({ length: STEPS }, () => false)));
  };

  const handleGridToggle = (trackIndex: number, step: number) => {
    setSteps((prev) => {
      const next = prev.map((row) => [...row]);
      next[trackIndex][step] = !next[trackIndex][step];
      return next;
    });
  };

  const handleSyncBpm = () => {
    const deckKey: DeckKey = 'A';
    setBpm(engine.getBpm(deckKey));
  };

  // Synth
  const releaseNote = (index: number) => {
    const freq = NOTE_FREQS[index];
    heldNotesRef.current = heldNotesRef.current.filter((value) => value !== freq);
    tranceRef.current?.setArpNotes(heldNotesRef.current);
    setHeldIndices((prev) => prev.filter((value) => value !== index));

    const gain = synthGainRefs.current.get(index);
    if (gain) {
      gain.gain.setTargetAtTime(0, engine.getContext().currentTime, 0.02);
      synthGainRefs.current.delete(index);
    }

    const voice = supersawVoicesRef.current.get(index);
    if (voice) {
      voice.release();
      supersawVoicesRef.current.delete(index);
    }
  };

  const playNoteAt = (index: number) => {
    const freq = NOTE_FREQS[index];
    if (heldNotesRef.current.includes(freq)) return;
    heldNotesRef.current = [...heldNotesRef.current, freq];
    tranceRef.current?.setArpNotes(heldNotesRef.current);
    setHeldIndices((prev) => (prev.includes(index) ? prev : [...prev, index]));

    // Con l'arpeggiatore attivo la tastiera costruisce l'accordo: le note
    // vengono generate dal modulo TRANCE ARP, non suonate in sustain.
    if (arpOn) return;

    if (synthWaveform === 'supersaw') {
      supersawVoicesRef.current.get(index)?.release();
      supersawVoicesRef.current.set(index, getTrance().startVoice(freq, 0.9));
      return;
    }

    const { ctx, master } = getCtx();
    const osc = ctx.createOscillator();
    osc.type = synthWaveform;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = synthCutoff;
    filter.Q.value = synthResonance;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + Math.max(synthAttack, 0.005));
    gain.gain.setValueAtTime(0.3, ctx.currentTime + Math.max(synthAttack, 0.005));
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + Math.max(synthAttack + synthRelease, 0.02));
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + Math.max(synthAttack + synthRelease, 0.02) + 0.05);
    synthGainRefs.current.set(index, gain);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : '';
      if (!/^[a-z0-9]$/.test(key)) return;
      const semitone = key.charCodeAt(0) - 97;
      const midi = 60 + semitone;
      const index = midi - NOTE_START_MIDI;
      if (index < 0 || index >= NOTE_COUNT) return;
      e.preventDefault();
      playNoteAt(index);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : '';
      if (!/^[a-z0-9]$/.test(key)) return;
      const semitone = key.charCodeAt(0) - 97;
      const midi = 60 + semitone;
      const index = midi - NOTE_START_MIDI;
      if (index < 0 || index >= NOTE_COUNT) return;
      releaseNote(index);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [synthWaveform, synthCutoff, synthResonance, synthAttack, synthRelease, arpOn]);

  const stopRecording = () => {
    const node = nodeRef.current;
    if (!node) {
      setRecording(false);
      return;
    }
    setRecording(false);
    node.onaudioprocess = null;
    const ctx = node.context;
    const master = engine.getMasterInput();
    master.disconnect(node);
    node.disconnect();
    nodeRef.current = null;
    const capture = captureRef.current;
    if (capture.frames > 0) {
      const audioBuffer = ctx.createBuffer(2, capture.frames, ctx.sampleRate);
      const left = audioBuffer.getChannelData(0);
      const right = audioBuffer.getChannelData(1);
      left.set(capture.channels[0].subarray(0, capture.frames));
      right.set(capture.channels[1].subarray(0, capture.frames));
      const blob = encodeWav(audioBuffer);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'spatialdj-loop.wav';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    }
  };

  const startRecording = () => {
    const { ctx, master } = getCtx();
    const node = ctx.createScriptProcessor(1024, 2, 2);
    const channels: Float32Array[] = [new Float32Array(0), new Float32Array(0)];
    let frames = 0;
    captureRef.current = { frames: 0, channels };
    node.onaudioprocess = (e: AudioProcessingEvent) => {
      const input = e.inputBuffer;
      const framesAdded = input.length;
      const newLeft = new Float32Array(channels[0].length + framesAdded);
      newLeft.set(input.getChannelData(0), channels[0].length);
      const newRight = new Float32Array(channels[1].length + framesAdded);
      newRight.set(input.getChannelData(1), channels[1].length);
      channels[0] = newLeft;
      channels[1] = newRight;
      frames = channels[0].length;
      captureRef.current = { frames, channels };
    };
    master.connect(node);
    node.connect(ctx.destination);
    nodeRef.current = node;
    setRecording(true);
  };

  const handleRecord = () => {
    if (recording) stopRecording();
    else startRecording();
  };

  const scaleFrequencies = (rootMidi: number, mode: 'major' | 'minor'): number[] => {
    const intervals = mode === 'minor' ? [0, 3, 5, 7, 10, 12, 15, 17, 19, 22] : [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    return intervals.map((interval) => 440 * Math.pow(2, (rootMidi + interval - 69) / 12));
  };

  const rootMidi = NOTE_START_MIDI - 12;
  const compatibleNotes = scaleFrequencies(rootMidi, 'minor');

  const isCompatible = (midi: number) =>
    compatibleNotes.some((scaleFreq) => Math.abs(scaleFreq - 440 * Math.pow(2, (midi - 69) / 12)) < 1.5);

  return (
    <AutoFitStage enabled>
      <div className="h-full flex flex-col overflow-hidden pt-14">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBack} className="btn-spatial p-2.5 rounded-xl" aria-label="Torna alla console DJ">
            <ArrowLeft size={16} />
          </button>
          <div>
            <h2 className="text-xl font-bold text-white">Studio &amp; Sequencer</h2>
            <p className="text-white/45 text-xs font-extrabold">Workstation di produzione musicale attiva via Web Audio API</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-white/45 font-mono">{playing ? 'PLAYING' : 'STOPPED'}</span>
          <button type="button" onClick={handlePlayStop} className="btn-spatial px-4 py-2 text-xs font-extrabold flex items-center gap-2">
            {playing ? <Square size={12} /> : <Play size={12} />}
            {playing ? 'Stop' : 'Play'}
          </button>
          <button type="button" onClick={handleClear} className="btn-spatial px-4 py-2 text-xs font-extrabold flex items-center gap-2 text-white/60">
            <Trash2 size={12} />
            Clear
          </button>
        </div>
        </div>

        {/* Body: Step Sequencer (sx) · Synth + Trance + FX + Live (dx) */}
        <div className="flex-1 min-h-0 overflow-hidden">
          <div className="h-full flex min-h-0 gap-3 p-3">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden">
              {/* Step Sequencer · pannello gigante a tutta altezza */}
              <div className="glass-panel-strong p-4 rounded-3xl max-w-5xl w-full border border-white/10 h-full min-h-0 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-3 mb-3 shrink-0">
                  <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-white/70">
                    <AudioWaveform size={14} className="text-spatial-cyan" />
                    Step Sequencer · 16 Step · 8 Tracce
                  </span>
                  <div className="flex items-center gap-1.5">
                    {PATTERN_IDS.map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPattern(id)}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
                          pattern === id ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50' : 'text-white/50 border-white/10 bg-white/5',
                        )}
                        aria-pressed={pattern === id}
                      >
                        {id}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleSyncBpm}
                      className="px-2.5 py-1 rounded-lg text-xs font-extrabold uppercase tracking-wider border border-spatial-purple/40 bg-spatial-purple/10 text-spatial-purple active:scale-95 transition-all"
                      aria-label="Auto Sync BPM"
                    >
                      Auto BPM
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-black/40 p-3 flex-1 min-h-0 flex flex-col">
                  <div className="flex-1 min-h-0 flex flex-col gap-1.5">
                    {TRACKS.map((track, trackIndex) => (
                      <div key={track.id} className="flex-1 min-h-0 flex items-center gap-3">
                        <span className="w-28 shrink-0 text-sm font-bold uppercase tracking-wider text-white/55 truncate">
                          {track.id}
                        </span>
                        <div className="flex-1 h-full min-h-[26px] grid grid-cols-[repeat(16,minmax(0,1fr))] gap-1.5">
                          {Array.from({ length: STEPS }, (_, step) => {
                            const active = steps[trackIndex][step];
                            const cursor = playing && currentStep === step;
                            return (
                              <button
                                key={step}
                                type="button"
                                onClick={() => handleGridToggle(trackIndex, step)}
                                data-on={active ? 'true' : 'false'}
                                data-cursor={cursor ? 'true' : 'false'}
                                className="seq-pad min-h-[26px] w-full"
                                aria-label={`${track.id} step ${step + 1}`}
                                aria-pressed={active}
                              >
                                <span className="sr-only">{step + 1}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-3 shrink-0">
                  <span className="text-xs font-extrabold text-white/35 font-mono">Swing {swing}%</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={swing}
                    onChange={(e) => setSwing(Number(e.target.value))}
                    className="flex-1 accent-spatial-cyan"
                    aria-label="Swing"
                  />
                  <span className="text-xs font-extrabold text-white/35 font-mono">BPM {bpm.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="flex min-h-0 w-[46%] min-w-0 max-w-full flex-col gap-3 overflow-hidden">
              {/* Synth + AI Key Lock */}
              <div className="glass-panel-strong p-4 rounded-3xl max-w-5xl w-full min-w-0 overflow-hidden border border-white/10 mb-4">
        <div className="flex items-center justify-between gap-3 mb-3">
          <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-white/70">
            <Disc3 size={14} className="text-spatial-purple" />
            Synth Spaziale Polifonica · AI Key Lock
          </span>
          <button
            type="button"
            onClick={() => setAiKeyLock((prev) => !prev)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
              aiKeyLock ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50' : 'text-white/50 border-white/10 bg-white/5',
            )}
            aria-pressed={aiKeyLock}
          >
            AI KEY LOCK · {aiKeyLock ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Tastiera */}
        <div className="rounded-xl border border-white/10 bg-black/40 p-3 mb-3 overflow-x-auto">
          <div className="min-w-[560px]">
            <div className="grid gap-[3px]" style={{ gridTemplateColumns: 'repeat(12, minmax(0, 1fr))' }}>
              {Array.from({ length: NOTE_COUNT }, (_, row) => (
                <div key={row} className="contents">
                  {Array.from({ length: 2 }, (_, col) => {
                    const index = row * 2 + col;
                    if (index >= NOTE_COUNT) return null;
                    const midi = NOTE_START_MIDI + index;
                    const compatible = !aiKeyLock || isCompatible(midi);
                    const isActive = heldIndices.includes(index);
                    return (
                      <button
                        key={index}
                        type="button"
                        onPointerDown={() => playNoteAt(index)}
                        onPointerUp={() => releaseNote(index)}
                        onPointerLeave={() => {
                          if (heldIndices.includes(index)) releaseNote(index);
                        }}
                        className={cn(
                          'h-9 rounded-md border text-xs font-extrabold transition-all active:scale-95',
                          compatible ? 'text-spatial-cyan border-spatial-cyan/40 bg-spatial-cyan/10' : 'text-white/25 border-white/5 bg-white/5',
                          isActive && 'text-black',
                        )}
                        style={
                          isActive
                            ? { background: '#bc13fe', borderColor: '#bc13fe' }
                            : compatible
                              ? { background: 'rgba(0,243,255,0.12)', borderColor: 'rgba(0,243,255,0.4)' }
                              : undefined
                        }
                        aria-label={`Nota ${NOTE_LABELS[index]}`}
                      >
                        {NOTE_LABELS[index]}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-white/50">Waveform</span>
          {SYNTH_WAVES.map((wave) => (
            <button
              key={wave.id}
              type="button"
              onClick={() => setSynthWaveform(wave.id)}
              className={cn(
                'px-2 py-1 rounded-lg text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
                synthWaveform === wave.id
                  ? wave.id === 'supersaw'
                    ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50 shadow-[0_0_12px_rgba(0,243,255,0.25)]'
                    : 'bg-spatial-purple/20 text-spatial-purple border-spatial-purple/50'
                  : 'text-white/50 border-white/10 bg-white/5',
              )}
              aria-pressed={synthWaveform === wave.id}
            >
              {wave.label}
            </button>
          ))}
        </div>

        {/* Generatore SUPERSAW 7X */}
        <div
          className={cn(
            'mt-3 flex flex-wrap items-center gap-4 rounded-xl border border-white/10 bg-black/30 px-3 py-2 transition-opacity',
            synthWaveform === 'supersaw' ? 'opacity-100' : 'opacity-45',
          )}
        >
          <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-spatial-cyan">
            <Sparkles size={12} />
            Supersaw 7X
          </span>
          <TouchLevel
            label="Detune"
            value={detune}
            onChange={setDetune}
            size={30}
            dense
            accent="#00f3ff"
            defaultValue={45}
            format={(value) => `${Math.round(value)}`}
          />
          <TouchLevel
            label="Stereo"
            value={spread}
            onChange={setSpread}
            size={30}
            dense
            accent="#bc13fe"
            defaultValue={68}
            format={(value) => `${Math.round(value)}`}
          />
          <span className="text-xs font-extrabold font-mono text-white/35">
            7 voci Sawtooth · unison detune · apertura stereo
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-white/50">Filter</span>
          <label className="flex items-center gap-1 text-xs font-extrabold text-white/50">
            Cutoff
            <input type="range" min={200} max={8000} step={50} value={synthCutoff} onChange={(e) => setSynthCutoff(Number(e.target.value))} className="w-24 accent-spatial-cyan" />
          </label>
          <label className="flex items-center gap-1 text-xs font-extrabold text-white/50">
            Res
            <input type="range" min={0.1} max={20} step={0.1} value={synthResonance} onChange={(e) => setSynthResonance(Number(e.target.value))} className="w-20 accent-spatial-cyan" />
          </label>
          <label className="flex items-center gap-1 text-xs font-extrabold text-white/50">
            Attack
            <input type="range" min={0.001} max={0.2} step={0.001} value={synthAttack} onChange={(e) => setSynthAttack(Number(e.target.value))} className="w-20 accent-spatial-cyan" />
          </label>
          <label className="flex items-center gap-1 text-xs font-extrabold text-white/50">
            Release
            <input type="range" min={0.01} max={1} step={0.01} value={synthRelease} onChange={(e) => setSynthRelease(Number(e.target.value))} className="w-24 accent-spatial-cyan" />
          </label>
        </div>
      </div>

      {/* TRANCE ARP */}
      <div className="glass-panel-strong p-4 rounded-3xl max-w-5xl w-full min-w-0 overflow-hidden border border-white/10 mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-white/70">
            <Zap size={14} className="text-spatial-cyan" />
            Trance Arp · BPM Sync
          </span>
          <button
            type="button"
            onClick={() => setArpOn((prev) => !prev)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
              arpOn
                ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50 shadow-[0_0_12px_rgba(0,243,255,0.3)]'
                : 'text-white/50 border-white/10 bg-white/5',
            )}
            aria-pressed={arpOn}
          >
            ARP · {arpOn ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-white/40">Rate</span>
            {ARP_RATES.map((rate) => (
              <button
                key={rate.id}
                type="button"
                onClick={() => setArpRate(rate.id)}
                className={cn(
                  'px-2 py-1 rounded-lg text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
                  arpRate === rate.id ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50' : 'text-white/50 border-white/10 bg-white/5',
                )}
                aria-pressed={arpRate === rate.id}
              >
                {rate.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-white/40">Direction</span>
            {ARP_DIRECTIONS.map((direction) => (
              <button
                key={direction.id}
                type="button"
                onClick={() => setArpDirection(direction.id)}
                className={cn(
                  'px-2 py-1 rounded-lg text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
                  arpDirection === direction.id ? 'bg-spatial-purple/20 text-spatial-purple border-spatial-purple/50' : 'text-white/50 border-white/10 bg-white/5',
                )}
                aria-pressed={arpDirection === direction.id}
              >
                {direction.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-white/40">Octaves</span>
            {([1, 2, 3] as const).map((octaves) => (
              <button
                key={octaves}
                type="button"
                onClick={() => setArpOctaves(octaves)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-extrabold border transition-all active:scale-95',
                  arpOctaves === octaves ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50' : 'text-white/50 border-white/10 bg-white/5',
                )}
                aria-pressed={arpOctaves === octaves}
              >
                {octaves}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-2 text-xs font-extrabold text-white/35 font-mono">
          {arpOn
            ? 'Tieni premuto un accordo sulla tastiera: la linea viene generata a tempo.'
            : 'Arp in pausa · attiva ON e tieni premuto un accordo sulla tastiera.'}
        </p>
      </div>

      {/* TRANCE FX */}
      <div className="glass-panel-strong p-4 rounded-3xl max-w-5xl w-full min-w-0 overflow-hidden border border-white/10 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles size={14} className="text-spatial-purple" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-white/70">
            Trance FX · Sidechain &amp; Shimmer
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="flex items-center gap-3">
            <TouchLevel
              label="Sidechain Pump"
              value={pump}
              onChange={setPump}
              size={46}
              accent="#00f3ff"
              defaultValue={45}
              format={(value) => `${Math.round(value)}%`}
            />
            <p className="max-w-[230px] text-xs font-extrabold text-white/35">
              Abbassa i synth a ogni kick del sequencer: il classico respiro pulsante della Trance.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <TouchLevel
              label="Space Shimmer"
              value={shimmer}
              onChange={setShimmer}
              size={46}
              accent="#bc13fe"
              defaultValue={35}
              format={(value) => `${Math.round(value)}%`}
            />
            <p className="max-w-[230px] text-xs font-extrabold text-white/35">
              Riverbero lungo spaziale + eco stereo sincronizzato a 3/16 per melodie infinite.
            </p>
          </div>
        </div>
      </div>

      {/* Live Loop Recorder */}
      <div className="glass-panel-strong p-4 rounded-3xl max-w-5xl w-full min-w-0 overflow-hidden border border-white/10 mt-auto">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-white/70">
            <Disc3 size={14} className="text-red-400" />
            Live Loop Recorder
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRecord}
              className={cn(
                'px-4 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95 flex items-center gap-2',
                recording ? 'bg-red-500/20 text-red-300 border-red-400/50' : 'bg-spatial-cyan/10 text-spatial-cyan border-spatial-cyan/40',
              )}
              aria-pressed={recording}
            >
              <span className={cn('w-2 h-2 rounded-full', recording ? 'bg-red-500 animate-pulse' : 'bg-spatial-cyan')} />
              {recording ? 'Stop' : 'REC'}
            </button>
            <button
              type="button"
              onClick={handleRecord}
              className="px-4 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wider border border-white/15 bg-white/5 text-white/60 active:scale-95 transition-all"
            >
              Export WAV
            </button>
          </div>
        </div>
        <p className="mt-2 text-xs font-extrabold text-white/35 font-mono">
          {recording ? 'REGISTRAZIONE IN CORSO…' : 'READY'} · BPM {bpm.toFixed(2)} · SWING {swing}% · TRACCE {TRACKS.length}
        </p>
      </div>

            </div>

          </div>
        </div>
      </div>
    </AutoFitStage>
  );
}
