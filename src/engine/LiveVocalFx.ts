import type { DJEngine } from './DJEngine';

/**
 * NC CREATOR PRO · Live Vocal FX
 * Catena WebAudio reale per microfono:
 *   getUserMedia -> HPF -> gain -> pitch-shifter (worklet granulare)
 *   -> formant EQ -> ring-mod/bandpass/drive -> compressor -> delay + reverb
 *   -> master input.
 * L'Auto-Tune rileva la fondamentale con autocorrelazione, la quantizza
 * alla scala/tonalità corrente (Camelot 1A..12B) e corregge il pitch in
 * tempo reale tramite il pitch-shifter.
 */

export type VoicePresetId =
  | 'natural'
  | 'female'
  | 'male'
  | 'robot'
  | 'chipmunk'
  | 'demon'
  | 'arena'
  | 'megaphone'
  | 'radio';

export interface VoicePreset {
  id: VoicePresetId;
  label: string;
  emoji: string;
  /** Trasposizione fissa in semitoni. */
  semitones: number;
  /** Formant tilt in dB (+ = più acuto, - = più profondo). */
  formant: number;
  /** Ring modulation (Hz) e profondità 0..1. */
  ringHz: number;
  ringDepth: number;
  /** Filtro a banda (megafono): 0 = disattivo. */
  bandHz: number;
  /** Drive/distorsione 0..1. */
  drive: number;
  /** Wet di delay e riverbero suggeriti 0..1. */
  delay: number;
  reverb: number;
}

export const VOICE_PRESETS: VoicePreset[] = [
  { id: 'natural', label: 'Naturale', emoji: '🎤', semitones: 0, formant: 0, ringHz: 0, ringDepth: 0, bandHz: 0, drive: 0, delay: 0.12, reverb: 0.14 },
  { id: 'female', label: 'Donna / Acuto', emoji: '👩', semitones: 4, formant: 6, ringHz: 0, ringDepth: 0, bandHz: 0, drive: 0, delay: 0.16, reverb: 0.18 },
  { id: 'male', label: 'Uomo / Profondo', emoji: '👨', semitones: -5, formant: -6, ringHz: 0, ringDepth: 0, bandHz: 0, drive: 0, delay: 0.14, reverb: 0.16 },
  { id: 'robot', label: 'Robot', emoji: '🤖', semitones: 0, formant: 2, ringHz: 34, ringDepth: 0.55, bandHz: 0, drive: 0.12, delay: 0.18, reverb: 0.1 },
  { id: 'chipmunk', label: 'Chipmunk', emoji: '🐿️', semitones: 12, formant: 9, ringHz: 0, ringDepth: 0, bandHz: 0, drive: 0, delay: 0.12, reverb: 0.12 },
  { id: 'demon', label: 'Demone', emoji: '😈', semitones: -12, formant: -9, ringHz: 18, ringDepth: 0.4, bandHz: 0, drive: 0.25, delay: 0.2, reverb: 0.28 },
  { id: 'arena', label: 'Eco Arena', emoji: '🏟️', semitones: 0, formant: 0, ringHz: 0, ringDepth: 0, bandHz: 0, drive: 0, delay: 0.55, reverb: 0.6 },
  { id: 'megaphone', label: 'Megafono', emoji: '📢', semitones: 2, formant: 4, ringHz: 0, ringDepth: 0, bandHz: 1500, drive: 0.6, delay: 0.1, reverb: 0.12 },
  { id: 'radio', label: 'Radio', emoji: '📻', semitones: 0, formant: 3, ringHz: 0, ringDepth: 0, bandHz: 1900, drive: 0.35, delay: 0.08, reverb: 0.08 },
];

export const VOICE_PRESET_MAP: Record<VoicePresetId, VoicePreset> = VOICE_PRESETS.reduce(
  (acc, preset) => {
    acc[preset.id] = preset;
    return acc;
  },
  {} as Record<VoicePresetId, VoicePreset>,
);

/** Nomi note in notazione anglosassone. */
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];

/** Root pitch class (0 = C) per le 12 posizioni Camelot A (minore). */
const CAMELOT_MINOR_ROOT: Record<number, number> = {
  1: 8, // Ab
  2: 3, // Eb
  3: 10, // Bb
  4: 5, // F
  5: 0, // C
  6: 7, // G
  7: 2, // D
  8: 9, // A
  9: 4, // E
  10: 11, // B
  11: 6, // F#
  12: 1, // C#
};

/** Root pitch class per le 12 posizioni Camelot B (maggiore). */
const CAMELOT_MAJOR_ROOT: Record<number, number> = {
  1: 11, // B
  2: 6, // F#
  3: 1, // C#
  4: 8, // Ab
  5: 3, // Eb
  6: 10, // Bb
  7: 5, // F
  8: 0, // C
  9: 7, // G
  10: 2, // D
  11: 9, // A
  12: 4, // E
};

export interface ScaleInfo {
  root: number;
  minor: boolean;
  label: string;
}

/**
 * Interpreta una tonalità in formato Camelot ("08A") oppure notazione
 * classica ("A", "Am", "F#m", "Bb"). Fallback: A minore.
 */
export function parseScale(key: string | null | undefined): ScaleInfo {
  const raw = (key ?? '').trim();
  const camelot = raw.match(/^(\d{1,2})\s*([AB])$/i);
  if (camelot) {
    const num = Math.min(12, Math.max(1, Number(camelot[1])));
    const minor = camelot[2].toUpperCase() === 'A';
    const root = (minor ? CAMELOT_MINOR_ROOT : CAMELOT_MAJOR_ROOT)[num] ?? 9;
    return { root, minor, label: `${NOTE_NAMES[root]} ${minor ? 'min' : 'maj'}` };
  }
  const classic = raw.match(/^([A-G])([#b]?)(m|min|major|maj)?$/i);
  if (classic) {
    const base: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    let root = base[classic[1].toUpperCase()] ?? 9;
    if (classic[2] === '#') root = (root + 1) % 12;
    if (classic[2] === 'b') root = (root + 11) % 12;
    const minor = /^m(in)?$/i.test(classic[3] ?? '');
    return { root, minor, label: `${NOTE_NAMES[root]} ${minor ? 'min' : 'maj'}` };
  }
  return { root: 9, minor: true, label: 'A min' };
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function freqToMidi(freq: number): number {
  return 69 + 12 * Math.log2(freq / 440);
}

/** Nota MIDI più vicina appartenente alla scala. */
function quantizeToScale(midi: number, scale: ScaleInfo): number {
  const intervals = scale.minor ? MINOR_SCALE : MAJOR_SCALE;
  const base = Math.round(midi);
  let best = base;
  let bestDist = Infinity;
  for (let offset = -3; offset <= 3; offset += 1) {
    const candidate = base + offset;
    const pc = ((candidate % 12) + 12) % 12;
    const rel = (pc - scale.root + 12) % 12;
    if (!intervals.includes(rel)) continue;
    const dist = Math.abs(candidate - midi);
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

/** Curva di soft-clip per il drive del megafono. */
function makeDriveCurve(amount: number): Float32Array {
  const n = 1024;
  const curve = new Float32Array(n);
  const k = 1 + amount * 24;
  for (let i = 0; i < n; i += 1) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
  }
  return curve;
}

/** Impulso riverbero sintetico (decadimento esponenziale + early reflections). */
function makeImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(rate * seconds));
  const impulse = ctx.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      const t = i / length;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.2);
    }
    // Early reflection per dare profondità all'arena.
    [0.013, 0.029, 0.047, 0.071].forEach((tap, idx) => {
      const pos = Math.floor(tap * rate * (channel === 0 ? 1 : 1.07));
      if (pos < length) data[pos] += (0.6 - idx * 0.12) * (channel === 0 ? 1 : -1);
    });
  }
  return impulse;
}

export interface VocalSnapshot {
  running: boolean;
  level: number;
  detectedMidi: number | null;
  detectedNote: string | null;
  detectedFreq: number | null;
  targetNote: string | null;
  cents: number;
  preset: VoicePresetId;
}

export class LiveVocalFx {
  private readonly engine: DJEngine;
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analyzerBuffer: Float32Array | null = null;
  private shifter: AudioWorkletNode | ScriptProcessorNode | null = null;
  private formantLow: BiquadFilterNode | null = null;
  private formantHigh: BiquadFilterNode | null = null;
  private bandpass: BiquadFilterNode | null = null;
  private ringGain: GainNode | null = null;
  private ringOsc: OscillatorNode | null = null;
  private ringDepth: GainNode | null = null;
  private shaper: WaveShaperNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private delay: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private reverbWet: GainNode | null = null;
  private outGain: GainNode | null = null;
  private inputGain: GainNode | null = null;

  private preset: VoicePresetId = 'natural';
  private autoTune = true;
  private scale: ScaleInfo = parseScale('08A');
  private autoTuneStrength = 0.9;
  private baseDelay = 0.25;
  private baseReverb = 0.3;
  private monitorEnabled = true;
  private targetRate = 1;
  private currentRate = 1;
  private pitchTimer: number | null = null;
  private smoothTimer: number | null = null;

  private running = false;
  private starting: Promise<boolean> | null = null;
  private lastError: string | null = null;
  private snapshot: VocalSnapshot = {
    running: false,
    level: 0,
    detectedMidi: null,
    detectedNote: null,
    detectedFreq: null,
    targetNote: null,
    cents: 0,
    preset: 'natural',
  };

  constructor(engine: DJEngine) {
    this.engine = engine;
  }

  get isRunning(): boolean {
    return this.running;
  }

  get error(): string | null {
    return this.lastError;
  }

  getSnapshot(): VocalSnapshot {
    return this.snapshot;
  }

  /** Avvia (o riusa) il microfono e la catena DSP. */
  start(): Promise<boolean> {
    if (this.running) return Promise.resolve(true);
    if (this.starting) return this.starting;
    this.starting = this.startInternal().finally(() => {
      this.starting = null;
    });
    return this.starting;
  }

  private async startInternal(): Promise<boolean> {
    this.lastError = null;
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        this.lastError = 'Microfono non supportato su questo dispositivo.';
        return false;
      }
      const ctx = this.engine.getContext();
      if (ctx.state === 'suspended') await ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
        video: false,
      });
      if (this.running) {
        stream.getTracks().forEach((track) => track.stop());
        return true;
      }
      this.ctx = ctx;
      this.stream = stream;
      await this.loadWorkletModule(ctx);
      this.buildGraph(ctx, stream);
      this.running = true;
      this.snapshot = { ...this.snapshot, running: true, preset: this.preset };
      this.applyPreset(this.preset);
      this.applyAutoTuneState();
      this.startPitchLoop();
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.lastError =
        message.includes('Permission') || message.includes('NotAllowed')
          ? 'Permesso microfono negato. Abilitalo nelle impostazioni.'
          : `Microfono non disponibile: ${message}`;
      this.teardownGraph();
      return false;
    }
  }

  private buildGraph(ctx: AudioContext, stream: MediaStream): void {
    const source = ctx.createMediaStreamSource(stream);
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 75;
    highpass.Q.value = 0.7;

    const inputGain = ctx.createGain();
    inputGain.gain.value = 0.72;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.35;

    const shifterIn = ctx.createGain();
    shifterIn.gain.value = 1;

    const formantLow = ctx.createBiquadFilter();
    formantLow.type = 'lowshelf';
    formantLow.frequency.value = 320;
    formantLow.gain.value = 0;

    const formantHigh = ctx.createBiquadFilter();
    formantHigh.type = 'highshelf';
    formantHigh.frequency.value = 2600;
    formantHigh.gain.value = 0;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'allpass';
    bandpass.frequency.value = 1200;
    bandpass.Q.value = 0.9;

    const ringGain = ctx.createGain();
    ringGain.gain.value = 1;
    const ringOsc = ctx.createOscillator();
    ringOsc.type = 'sine';
    ringOsc.frequency.value = 30;
    const ringDepth = ctx.createGain();
    ringDepth.gain.value = 0;
    ringOsc.connect(ringDepth);
    ringDepth.connect(ringGain.gain);
    ringOsc.start();

    const shaper = ctx.createWaveShaper();
    shaper.curve = makeDriveCurve(0);
    shaper.oversample = '2x';

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -22;
    compressor.knee.value = 22;
    compressor.ratio.value = 3.5;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.2;

    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.28;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.32;
    const delayWet = ctx.createGain();
    delayWet.gain.value = 0.15;

    const convolver = ctx.createConvolver();
    convolver.buffer = makeImpulse(ctx, 2.4);
    const reverbWet = ctx.createGain();
    reverbWet.gain.value = 0.2;

    const outGain = ctx.createGain();
    outGain.gain.value = this.monitorEnabled ? 1 : 0.0001;

    // Catena principale.
    source.connect(highpass);
    highpass.connect(inputGain);
    inputGain.connect(analyser);
    inputGain.connect(shifterIn);

    const shifter = this.createShifter(ctx, shifterIn);
    this.shifter = shifter;
    shifter.connect(formantLow);
    formantLow.connect(formantHigh);
    formantHigh.connect(bandpass);
    bandpass.connect(ringGain);
    ringGain.connect(shaper);
    shaper.connect(compressor);
    compressor.connect(outGain);

    // Sends delay + reverb.
    compressor.connect(delay);
    delay.connect(delayFeedback);
    delayFeedback.connect(delay);
    delay.connect(delayWet);
    delayWet.connect(outGain);
    compressor.connect(convolver);
    convolver.connect(reverbWet);
    reverbWet.connect(outGain);

    outGain.connect(this.engine.getMasterInput());

    this.source = source;
    this.analyser = analyser;
    this.analyzerBuffer = new Float32Array(analyser.fftSize);
    this.formantLow = formantLow;
    this.formantHigh = formantHigh;
    this.bandpass = bandpass;
    this.ringGain = ringGain;
    this.ringOsc = ringOsc;
    this.ringDepth = ringDepth;
    this.shaper = shaper;
    this.compressor = compressor;
    this.delay = delay;
    this.delayFeedback = delayFeedback;
    this.delayWet = delayWet;
    this.convolver = convolver;
    this.reverbWet = reverbWet;
    this.outGain = outGain;
    this.inputGain = inputGain;
  }

  private workletReady = false;

  private async loadWorkletModule(ctx: AudioContext): Promise<boolean> {
    if (this.workletReady) return true;
    if (typeof AudioWorkletNode === 'undefined' || !ctx.audioWorklet) return false;
    try {
      const url = new URL('live-vocal-worklet.js', document.baseURI).href;
      await ctx.audioWorklet.addModule(url);
      this.workletReady = true;
      return true;
    } catch {
      return false;
    }
  }

  private createShifter(
    ctx: AudioContext,
    destination: AudioNode,
  ): AudioWorkletNode | ScriptProcessorNode {
    // AudioWorklet su thread audio dedicato; fallback ScriptProcessor.
    if (this.workletReady && typeof AudioWorkletNode !== 'undefined') {
      try {
        const worklet = new AudioWorkletNode(ctx, 'live-vocal-processor', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [1],
        });
        worklet.port.postMessage({ type: 'rate', value: this.currentRate });
        worklet.connect(destination);
        return worklet;
      } catch {
        /* fallback sotto */
      }
    }
    const script = ctx.createScriptProcessor(1024, 1, 1);
    this.attachScriptShifter(script);
    script.connect(destination);
    return script;
  }

  private attachScriptShifter(node: ScriptProcessorNode): void {
    const ringSize = 8192;
    const mask = ringSize - 1;
    const ring = new Float32Array(ringSize);
    let write = 0;
    let phase = 0;
    let grain = 1024;
    let rate = 1;
    node.onaudioprocess = (event) => {
      const input = event.inputBuffer.getChannelData(0);
      const output = event.outputBuffer.getChannelData(0);
      const step = (1 - rate) / grain;
      for (let i = 0; i < output.length; i += 1) {
        ring[write] = input[i] ?? 0;
        const p1 = phase;
        let p2 = phase + 0.5;
        if (p2 >= 1) p2 -= 1;
        const rp1 = write - p1 * grain;
        const rp2 = write - p2 * grain;
        const i1 = Math.floor(rp1);
        const f1 = rp1 - i1;
        const a1 = ring[i1 & mask];
        const b1 = ring[(i1 + 1) & mask];
        const s1 = a1 + (b1 - a1) * f1;
        const i2 = Math.floor(rp2);
        const f2 = rp2 - i2;
        const a2 = ring[i2 & mask];
        const b2 = ring[(i2 + 1) & mask];
        const s2 = a2 + (b2 - a2) * f2;
        const w1 = 0.5 - 0.5 * Math.cos(2 * Math.PI * p1);
        output[i] = s1 * w1 + s2 * (1 - w1);
        phase += step;
        if (phase >= 1) phase -= 1;
        else if (phase < 0) phase += 1;
        write = (write + 1) & mask;
      }
    };
    // Lo ScriptProcessor legge i valori correnti tramite closure.
    this.scriptRate = (value) => {
      rate = value;
    };
  }

  private scriptRate: ((value: number) => void) | null = null;

  /** Imposta il preset del voice changer. */
  setPreset(preset: VoicePresetId): void {
    this.preset = preset;
    this.snapshot = { ...this.snapshot, preset };
    if (this.running) this.applyPreset(preset);
  }

  private applyPreset(presetId: VoicePresetId): void {
    const preset = VOICE_PRESET_MAP[presetId] ?? VOICE_PRESET_MAP.natural;
    if (this.formantLow) this.formantLow.gain.value = -preset.formant * 0.5;
    if (this.formantHigh) this.formantHigh.gain.value = preset.formant;
    if (this.bandpass) {
      if (preset.bandHz > 0) {
        this.bandpass.type = 'bandpass';
        this.bandpass.frequency.value = preset.bandHz;
        this.bandpass.Q.value = 0.85;
      } else {
        this.bandpass.type = 'allpass';
        this.bandpass.frequency.value = 1200;
        this.bandpass.Q.value = 0.7;
      }
    }
    if (this.ringOsc && this.ringDepth && this.ringGain) {
      this.ringOsc.frequency.value = preset.ringHz > 0 ? preset.ringHz : 30;
      this.ringDepth.gain.value = preset.ringDepth * 0.5;
      this.ringGain.gain.value = 1 - preset.ringDepth * 0.5;
    }
    if (this.shaper) this.shaper.curve = makeDriveCurve(preset.drive);
    if (this.delayWet) this.delayWet.gain.value = Math.max(this.baseDelay, preset.delay);
    if (this.reverbWet) this.reverbWet.gain.value = Math.max(this.baseReverb, preset.reverb);
    this.updateRateTarget();
  }

  setAutoTune(enabled: boolean): void {
    this.autoTune = enabled;
    this.applyAutoTuneState();
    if (this.running) this.updateRateTarget();
    this.snapshot = { ...this.snapshot, targetNote: enabled ? this.snapshot.targetNote : null };
  }

  private applyAutoTuneState(): void {
    // Placeholder per future espansioni (retune speed / strength).
  }

  setAutoTuneStrength(strength: number): void {
    this.autoTuneStrength = Math.max(0, Math.min(1, strength));
    this.updateRateTarget();
  }

  /** Imposta tonalità/scala corrente, accetta Camelot o notazione classica. */
  setScale(key: string | null | undefined): void {
    this.scale = parseScale(key);
    this.updateRateTarget();
  }

  getScale(): ScaleInfo {
    return this.scale;
  }

  /** Abilita/disabilita il monitoraggio della voce sul master. */
  setMonitor(enabled: boolean): void {
    this.monitorEnabled = enabled;
    if (this.outGain) {
      this.outGain.gain.setTargetAtTime(enabled ? 1 : 0.0001, this.ctx?.currentTime ?? 0, 0.02);
    }
  }

  /** Livello di ingresso microfono 0..100. */
  setInputLevel(level: number): void {
    if (this.inputGain) {
      this.inputGain.gain.value = Math.max(0, Math.min(1.2, level / 100));
    }
  }

  /** Mix delay 0..100. */
  setDelay(level: number): void {
    this.baseDelay = Math.max(0, Math.min(1, level / 100));
    this.applyPreset(this.preset);
  }

  /** Mix riverbero 0..100. */
  setReverb(level: number): void {
    this.baseReverb = Math.max(0, Math.min(1, level / 100));
    this.applyPreset(this.preset);
  }

  setDelayTime(seconds: number): void {
    if (this.delay) {
      this.delay.delayTime.setTargetAtTime(Math.max(0.05, Math.min(1.4, seconds)), this.ctx?.currentTime ?? 0, 0.05);
    }
  }

  private startPitchLoop(): void {
    this.stopPitchLoop();
    const tick = () => {
      this.analyzePitch();
    };
    this.pitchTimer = window.setInterval(tick, 45);
    this.smoothTimer = window.setInterval(() => {
      this.smoothRate();
    }, 25);
  }

  private stopPitchLoop(): void {
    if (this.pitchTimer !== null) {
      window.clearInterval(this.pitchTimer);
      this.pitchTimer = null;
    }
    if (this.smoothTimer !== null) {
      window.clearInterval(this.smoothTimer);
      this.smoothTimer = null;
    }
  }

  private analyzePitch(): void {
    const analyser = this.analyser;
    const buffer = this.analyzerBuffer;
    const ctx = this.ctx;
    if (!analyser || !buffer || !ctx) return;
    analyser.getFloatTimeDomainData(buffer);

    let rms = 0;
    for (let i = 0; i < buffer.length; i += 1) rms += buffer[i] * buffer[i];
    rms = Math.sqrt(rms / buffer.length);
    this.snapshot = { ...this.snapshot, level: Math.min(1, rms * 3.2) };

    if (rms < 0.008) {
      this.snapshot = {
        ...this.snapshot,
        detectedMidi: null,
        detectedNote: null,
        detectedFreq: null,
        targetNote: this.autoTune ? null : this.snapshot.targetNote,
        cents: 0,
      };
      this.updateRateTarget();
      return;
    }

    const downsample = 2;
    const sampleRate = ctx.sampleRate / downsample;
    const usable = Math.min(buffer.length, 2048);
    const total = Math.floor(usable / downsample);
    const samples = new Float32Array(total);
    for (let i = 0; i < total; i += 1) samples[i] = buffer[i * downsample];

    const minLag = Math.max(2, Math.floor(sampleRate / 1200));
    const maxLag = Math.min(total - 2, Math.floor(sampleRate / 80));
    if (maxLag <= minLag) return;

    let bestLag = -1;
    let bestScore = 0;
    for (let lag = minLag; lag <= maxLag; lag += 1) {
      let corr = 0;
      let energy = 0;
      const limit = total - lag;
      for (let i = 0; i < limit; i += 1) {
        const a = samples[i];
        const b = samples[i + lag];
        corr += a * b;
        energy += b * b;
      }
      if (energy <= 0) continue;
      const score = corr / Math.sqrt(energy + 1e-9);
      if (score > bestScore) {
        bestScore = score;
        bestLag = lag;
      }
    }

    if (bestLag < 0 || bestScore < 0.22) {
      this.snapshot = {
        ...this.snapshot,
        detectedMidi: null,
        detectedNote: null,
        detectedFreq: null,
      };
      this.updateRateTarget();
      return;
    }

    // Interpolazione parabolica per una stima più precisa.
    const freq = sampleRate / bestLag;
    if (!Number.isFinite(freq) || freq < 70 || freq > 1300) {
      this.updateRateTarget();
      return;
    }
    const midi = freqToMidi(freq);
    const midiRounded = Math.round(midi);
    const pc = ((midiRounded % 12) + 12) % 12;
    const detectedNote = `${NOTE_NAMES[pc]}${Math.floor(midiRounded / 12) - 1}`;
    const cents = Math.round((midi - midiRounded) * 100);
    const target = quantizeToScale(midi, this.scale);
    const targetPc = ((target % 12) + 12) % 12;
    const targetNote = `${NOTE_NAMES[targetPc]}${Math.floor(target / 12) - 1}`;
    this.detectedMidiValue = midi;
    this.snapshot = {
      ...this.snapshot,
      detectedMidi: midiRounded,
      detectedNote,
      detectedFreq: freq,
      targetNote: this.autoTune ? targetNote : null,
      cents,
    };
    this.updateRateTarget();
  }

  private detectedMidiValue: number | null = null;

  private updateRateTarget(): void {
    const preset = VOICE_PRESET_MAP[this.preset] ?? VOICE_PRESET_MAP.natural;
    let semitones = preset.semitones;
    if (this.autoTune && this.detectedMidiValue !== null) {
      const target = quantizeToScale(this.detectedMidiValue, this.scale);
      const correction = Math.max(-2, Math.min(2, target - this.detectedMidiValue));
      semitones += correction * this.autoTuneStrength;
    }
    this.targetRate = Math.max(0.35, Math.min(2.8, Math.pow(2, semitones / 12)));
  }

  private smoothRate(): void {
    const diff = this.targetRate - this.currentRate;
    if (Math.abs(diff) < 0.0004) {
      this.currentRate = this.targetRate;
    } else {
      this.currentRate += diff * 0.28;
    }
    if (this.shifter instanceof AudioWorkletNode) {
      this.shifter.port.postMessage({ type: 'rate', value: this.currentRate });
    } else if (this.scriptRate) {
      this.scriptRate(this.currentRate);
    }
  }

  /** Livello istantaneo 0..1 (per VU meter). */
  getLevel(): number {
    return this.snapshot.level;
  }

  stop(): void {
    this.stopPitchLoop();
    this.teardownGraph();
    this.running = false;
    this.snapshot = {
      running: false,
      level: 0,
      detectedMidi: null,
      detectedNote: null,
      detectedFreq: null,
      targetNote: null,
      cents: 0,
      preset: this.preset,
    };
  }

  private teardownGraph(): void {
    try {
      this.stream?.getTracks().forEach((track) => track.stop());
      this.source?.disconnect();
      this.shifter?.disconnect();
      if (this.shifter instanceof ScriptProcessorNode) {
        this.shifter.onaudioprocess = null;
      }
      this.ringOsc?.stop();
      [
        this.inputGain,
        this.formantLow,
        this.formantHigh,
        this.bandpass,
        this.ringGain,
        this.ringDepth,
        this.shaper,
        this.compressor,
        this.delay,
        this.delayFeedback,
        this.delayWet,
        this.convolver,
        this.reverbWet,
        this.outGain,
      ].forEach((node) => node?.disconnect());
    } catch {
      /* noop */
    }
    this.stream = null;
    this.source = null;
    this.analyser = null;
    this.analyzerBuffer = null;
    this.shifter = null;
    this.formantLow = null;
    this.formantHigh = null;
    this.bandpass = null;
    this.ringGain = null;
    this.ringOsc = null;
    this.ringDepth = null;
    this.shaper = null;
    this.compressor = null;
    this.delay = null;
    this.delayFeedback = null;
    this.delayWet = null;
    this.convolver = null;
    this.reverbWet = null;
    this.outGain = null;
    this.inputGain = null;
    this.scriptRate = null;
  }
}

let sharedInstance: LiveVocalFx | null = null;

/** Istanza condivisa tra console PRO e schermata KARAOKE. */
export function getLiveVocalFx(engine: DJEngine): LiveVocalFx {
  if (!sharedInstance) sharedInstance = new LiveVocalFx(engine);
  return sharedInstance;
}

export function midiNoteName(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  return `${NOTE_NAMES[pc]}${Math.floor(midi / 12) - 1}`;
}

export { midiToFreq, freqToMidi, quantizeToScale, NOTE_NAMES };
