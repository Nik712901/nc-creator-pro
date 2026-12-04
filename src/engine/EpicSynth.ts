import type { DJEngine } from './DJEngine';

export type EpicId =
  | 'zimmer-braaam'
  | 'taiko-sub'
  | 'string-swell'
  | 'pipe-organ'
  | 'space-pad'
  | 'singing-bowl'
  | 'stereo-sweep'
  | 'crystal-harp'
  | 'grand-finale'
  | 'tension-riser'
  | 'zero-gravity'
  | 'echo-tail';

export interface MusicalKey {
  rootMidi: number;
  mode: 'major' | 'minor';
  label: string;
}

const CAMELOT_MINOR: Record<number, number> = {
  1: 8,
  2: 3,
  3: 10,
  4: 5,
  5: 0,
  6: 7,
  7: 2,
  8: 9,
  9: 4,
  10: 11,
  11: 6,
  12: 1,
};

const CAMELOT_MAJOR: Record<number, number> = {
  1: 11,
  2: 6,
  3: 1,
  4: 8,
  5: 3,
  6: 10,
  7: 5,
  8: 0,
  9: 7,
  10: 2,
  11: 9,
  12: 4,
};

const NOTE_PITCH_CLASS: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

const DEFAULT_KEY: MusicalKey = { rootMidi: 57, mode: 'minor', label: '08A' };

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Converte la Key attiva (Camelot 08A, A minor, F#m, C maj...) in root MIDI + modo. */
export function resolveMusicalKey(key?: string | null): MusicalKey {
  const raw = (key ?? '').trim();
  if (!raw) return DEFAULT_KEY;

  const camelot = /^(\d{1,2})\s*([AB])$/i.exec(raw);
  if (camelot) {
    const number = Number(camelot[1]);
    const mode = camelot[2].toUpperCase() === 'B' ? 'major' : 'minor';
    const pitchClass = mode === 'major' ? CAMELOT_MAJOR[number] : CAMELOT_MINOR[number];
    if (pitchClass !== undefined) {
      return { rootMidi: 48 + pitchClass, mode, label: raw.toUpperCase() };
    }
  }

  const note = /^([A-Ga-g])([#b]?)/.exec(raw);
  if (note) {
    const pitchClass = NOTE_PITCH_CLASS[`${note[1].toUpperCase()}${note[2] ?? ''}`];
    if (pitchClass !== undefined) {
      const minor = /m(?!aj)/i.test(raw) && !/maj/i.test(raw);
      return { rootMidi: 48 + pitchClass, mode: minor ? 'minor' : 'major', label: raw };
    }
  }

  return DEFAULT_KEY;
}

function padDegrees(mode: 'major' | 'minor'): number[] {
  const third = mode === 'minor' ? 3 : 4;
  return [0, third, 7, 12, 12 + third, 19, 24, 24 + third];
}

/**
 * Bus audio dedicato per gli elementi epici/cosmici.
 * Vive separato dalle voci: una corista può continuare a suonare mentre
 * vengono lanciati gli elementi orchestrali.
 */
export class EpicSynth {
  private engine: DJEngine;
  private ctx: AudioContext | null = null;
  private bus: GainNode | null = null;
  private dry: GainNode | null = null;
  private wet: GainNode | null = null;
  private output: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private volume = 0.8;
  private reverbAmount = 0.45;
  private hold: {
    gain: GainNode;
    oscs: OscillatorNode[];
    lfos: OscillatorNode[];
  } | null = null;

  constructor(engine: DJEngine) {
    this.engine = engine;
  }

  get isHolding(): boolean {
    return this.hold !== null;
  }

  private ensure(): AudioContext {
    if (this.ctx && this.bus && this.output) return this.ctx;

    const ctx = this.engine.getContext();
    const bus = ctx.createGain();
    const dry = ctx.createGain();
    dry.gain.value = Math.max(0.35, 1 - this.reverbAmount * 0.35);
    const wet = ctx.createGain();
    wet.gain.value = this.reverbAmount * 0.9;

    const convolver = ctx.createConvolver();
    convolver.buffer = this.buildImpulse(ctx, 4.6);

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 24;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.25;

    const output = ctx.createGain();
    output.gain.value = this.volume;

    bus.connect(dry);
    bus.connect(convolver);
    convolver.connect(wet);
    dry.connect(limiter);
    wet.connect(limiter);
    limiter.connect(output);
    output.connect(this.engine.getMasterInput());

    this.ctx = ctx;
    this.bus = bus;
    this.dry = dry;
    this.wet = wet;
    this.output = output;
    return ctx;
  }

  private buildImpulse(ctx: AudioContext, seconds: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(rate * seconds));
    const buffer = ctx.createBuffer(2, length, rate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i += 1) {
        const progress = i / length;
        const envelope = Math.pow(1 - progress, 2.7);
        const shimmer = Math.sin(i * 0.00031 + channel * 1.7) * 0.18;
        data[i] = ((Math.random() * 2 - 1) + shimmer) * envelope;
      }
    }
    return buffer;
  }

  private getNoiseBuffer(): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const ctx = this.ctx as AudioContext;
    const length = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  setVolume(value: number): void {
    this.volume = clamp(value, 0, 1);
    if (this.output && this.ctx) {
      this.output.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  setReverb(value: number): void {
    this.reverbAmount = clamp(value, 0, 1);
    if (this.wet && this.dry && this.ctx) {
      const now = this.ctx.currentTime;
      this.wet.gain.setTargetAtTime(this.reverbAmount * 0.9, now, 0.05);
      this.dry.gain.setTargetAtTime(Math.max(0.35, 1 - this.reverbAmount * 0.35), now, 0.05);
    }
  }

  /** Attiva/disattiva il pad cosmico infinito (modo HOLD). */
  toggleHold(key?: string): boolean {
    if (this.hold) {
      this.releaseHold();
      return false;
    }

    const ctx = this.ensure();
    const musical = resolveMusicalKey(key);
    const root = midiToFrequency(musical.rootMidi);
    const now = ctx.currentTime + 0.03;
    const degrees = padDegrees(musical.mode);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.5, now + 3.5);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.linearRampToValueAtTime(1500, now + 7);
    filter.Q.value = 1.1;
    gain.connect(filter);
    filter.connect(this.bus as GainNode);

    const oscs: OscillatorNode[] = [];
    degrees.forEach((degree, index) => {
      const osc = ctx.createOscillator();
      osc.type = index % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.value = root * Math.pow(2, degree / 12);
      osc.detune.value = (index - (degrees.length - 1) / 2) * 5;
      const voiceGain = ctx.createGain();
      voiceGain.gain.value = 0.055 / Math.sqrt(degrees.length);
      osc.connect(voiceGain);
      voiceGain.connect(gain);
      osc.start(now);
      oscs.push(osc);
    });

    const filterLfo = ctx.createOscillator();
    filterLfo.frequency.value = 0.07;
    const filterDepth = ctx.createGain();
    filterDepth.gain.value = 420;
    filterLfo.connect(filterDepth);
    filterDepth.connect(filter.frequency);
    filterLfo.start(now);

    const chorusLfo = ctx.createOscillator();
    chorusLfo.frequency.value = 0.13;
    const chorusDepth = ctx.createGain();
    chorusDepth.gain.value = 3.5;
    chorusLfo.connect(chorusDepth);
    oscs.forEach((osc) => chorusDepth.connect(osc.detune));
    chorusLfo.start(now);

    this.hold = { gain, oscs, lfos: [filterLfo, chorusLfo] };
    return true;
  }

  /** Riallinea il pad HOLD alla nuova Key attiva. */
  retuneHold(key?: string): void {
    if (!this.hold || !this.ctx) return;
    const musical = resolveMusicalKey(key);
    const root = midiToFrequency(musical.rootMidi);
    const degrees = padDegrees(musical.mode);
    const now = this.ctx.currentTime;
    this.hold.oscs.forEach((osc, index) => {
      const degree = degrees[index] ?? 0;
      osc.frequency.setTargetAtTime(root * Math.pow(2, degree / 12), now, 0.12);
    });
  }

  releaseHold(): void {
    if (!this.hold || !this.ctx) return;
    const { gain, oscs, lfos } = this.hold;
    const now = this.ctx.currentTime;
    const param = gain.gain as AudioParam & { cancelAndHoldAtTime?: (time: number) => AudioParam };
    if (typeof param.cancelAndHoldAtTime === 'function') {
      param.cancelAndHoldAtTime(now);
    } else {
      const current = Math.max(0.0001, gain.gain.value);
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(current, now);
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
    oscs.forEach((osc) => {
      try {
        osc.stop(now + 2.3);
      } catch {
        // già fermo
      }
    });
    lfos.forEach((lfo) => {
      try {
        lfo.stop(now + 2.3);
      } catch {
        // già fermo
      }
    });
    this.hold = null;
  }

  dispose(): void {
    this.releaseHold();
    try {
      this.bus?.disconnect();
      this.output?.disconnect();
    } catch {
      // nodi già scollegati
    }
    this.ctx = null;
    this.bus = null;
    this.dry = null;
    this.wet = null;
    this.output = null;
  }

  /** Lancia un generatore e restituisce la durata in secondi. */
  trigger(id: EpicId, options: { key?: string; bpm?: number } = {}): number {
    const ctx = this.ensure();
    const musical = resolveMusicalKey(options.key);
    const bpm = clamp(options.bpm ?? 128, 50, 220);
    const now = ctx.currentTime + 0.03;
    const root = midiToFrequency(musical.rootMidi);

    switch (id) {
      case 'zimmer-braaam':
        return this.zimmerBraaam(now, root);
      case 'taiko-sub':
        return this.taikoSub(now, root);
      case 'string-swell':
        return this.stringSwell(now, root, musical);
      case 'pipe-organ':
        return this.pipeOrgan(now, root, musical);
      case 'space-pad':
        return 0;
      case 'singing-bowl':
        return this.singingBowl(now, root);
      case 'stereo-sweep':
        return this.stereoSweep(now, root);
      case 'crystal-harp':
        return this.crystalHarp(now, root, musical, bpm);
      case 'grand-finale':
        return this.grandFinale(now, root, musical);
      case 'tension-riser':
        return this.tensionRiser(now, root, bpm);
      case 'zero-gravity':
        return this.zeroGravity(now, root);
      case 'echo-tail':
        return this.echoTail(now, root, musical, bpm);
      default:
        return 0.5;
    }
  }

  private tone(params: {
    type: OscillatorType;
    frequency: number;
    frequencyEnd?: number;
    start: number;
    attack: number;
    decay: number;
    peak: number;
    sustain?: number;
    release: number;
    detune?: number;
    pan?: number;
    destination?: AudioNode;
    filter?: { type: BiquadFilterType; frequency: number; q?: number };
  }): void {
    const ctx = this.ctx as AudioContext;
    const destination = params.destination ?? (this.bus as GainNode);
    const osc = ctx.createOscillator();
    osc.type = params.type;
    osc.frequency.setValueAtTime(params.frequency, params.start);
    if (params.frequencyEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(0.5, params.frequencyEnd),
        params.start + params.attack + params.decay,
      );
    }
    osc.detune.value = params.detune ?? 0;

    const gain = ctx.createGain();
    const peak = Math.max(0.0002, params.peak);
    const sustain = Math.max(0.0002, peak * (params.sustain ?? 0.35));
    const sustainStart = params.start + params.attack;
    const end = params.start + params.attack + params.decay + params.release;
    gain.gain.setValueAtTime(0.0001, params.start);
    gain.gain.exponentialRampToValueAtTime(peak, sustainStart);
    gain.gain.exponentialRampToValueAtTime(sustain, sustainStart + params.decay);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    let tail: AudioNode = gain;
    if (params.filter) {
      const filter = ctx.createBiquadFilter();
      filter.type = params.filter.type;
      filter.frequency.value = params.filter.frequency;
      filter.Q.value = params.filter.q ?? 0.7;
      tail.connect(filter);
      tail = filter;
    }
    if (params.pan !== undefined) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = params.pan;
      tail.connect(panner);
      tail = panner;
    }

    osc.connect(gain);
    tail.connect(destination);
    osc.start(params.start);
    osc.stop(end + 0.05);
  }

  private noiseBurst(params: {
    start: number;
    duration: number;
    peak: number;
    type?: BiquadFilterType;
    frequency: number;
    frequencyEnd?: number;
    q?: number;
    pan?: number;
    destination?: AudioNode;
  }): void {
    const ctx = this.ctx as AudioContext;
    const source = ctx.createBufferSource();
    source.buffer = this.getNoiseBuffer();
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = params.type ?? 'lowpass';
    filter.frequency.setValueAtTime(params.frequency, params.start);
    if (params.frequencyEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(20, params.frequencyEnd),
        params.start + params.duration,
      );
    }
    filter.Q.value = params.q ?? 0.8;

    const gain = ctx.createGain();
    const peak = Math.max(0.0002, params.peak);
    gain.gain.setValueAtTime(0.0001, params.start);
    gain.gain.exponentialRampToValueAtTime(peak, params.start + Math.min(0.08, params.duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, params.start + params.duration);

    const panner = ctx.createStereoPanner();
    panner.pan.value = params.pan ?? 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(params.destination ?? (this.bus as GainNode));
    source.start(params.start);
    source.stop(params.start + params.duration + 0.05);
  }

  private echoSend(
    start: number,
    delayTime: number,
    feedback: number,
    tone: number,
    duration: number,
    destination: AudioNode,
  ): AudioNode {
    const ctx = this.ctx as AudioContext;
    const input = ctx.createGain();
    const delay = ctx.createDelay(Math.max(0.1, delayTime + 0.1));
    delay.delayTime.value = delayTime;
    const fb = ctx.createGain();
    fb.gain.setValueAtTime(feedback, start);
    fb.gain.setValueAtTime(feedback, start + Math.max(0.1, duration - 1.5));
    fb.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = tone;
    input.connect(delay);
    delay.connect(damp);
    damp.connect(fb);
    fb.connect(delay);
    delay.connect(destination);
    return input;
  }

  private zimmerBraaam(now: number, root: number): number {
    const ctx = this.ctx as AudioContext;
    const duration = 3.6;
    this.tone({
      type: 'sine',
      frequency: root / 2,
      start: now,
      attack: 0.2,
      decay: 2.2,
      peak: 0.45,
      sustain: 0.3,
      release: 1,
    });

    [0, 7, 12].forEach((interval, chordIndex) => {
      const frequency = root * Math.pow(2, interval / 12);
      [-9, 0, 9].forEach((detune) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = frequency;
        osc.detune.value = detune;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = 3.5;
        filter.frequency.setValueAtTime(160, now);
        filter.frequency.exponentialRampToValueAtTime(2400 + chordIndex * 300, now + 0.65);
        filter.frequency.exponentialRampToValueAtTime(620, now + 2.7);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.075, now + 0.55);
        gain.gain.exponentialRampToValueAtTime(0.045, now + 1.9);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.bus as GainNode);
        osc.start(now);
        osc.stop(now + 3.5);
      });
    });

    this.tone({
      type: 'triangle',
      frequency: root * 0.749,
      start: now,
      attack: 0.5,
      decay: 2.2,
      peak: 0.25,
      sustain: 0.3,
      release: 1,
    });
    this.noiseBurst({
      start: now,
      duration: 1.8,
      peak: 0.12,
      type: 'bandpass',
      frequency: 300,
      frequencyEnd: 1800,
      q: 0.9,
    });
    return duration;
  }

  private taikoSub(now: number, root: number): number {
    const hits = [0, 0.42, 0.9, 1.45];
    hits.forEach((offset, index) => {
      const start = now + offset;
      const amp = 0.55 * Math.pow(0.85, index);
      this.tone({
        type: 'sine',
        frequency: 165,
        frequencyEnd: 48,
        start,
        attack: 0.006,
        decay: 0.55,
        peak: amp,
        sustain: 0.02,
        release: 0.25,
      });
      this.tone({
        type: 'triangle',
        frequency: 220,
        frequencyEnd: 90,
        start,
        attack: 0.004,
        decay: 0.3,
        peak: amp * 0.4,
        sustain: 0.02,
        release: 0.15,
      });
      this.noiseBurst({
        start,
        duration: 0.3,
        peak: amp * 0.5,
        type: 'lowpass',
        frequency: 2600,
        frequencyEnd: 180,
        q: 0.7,
        pan: index % 2 === 0 ? -0.25 : 0.25,
      });
    });
    this.tone({
      type: 'sine',
      frequency: root / 2,
      frequencyEnd: root / 4,
      start: now,
      attack: 0.02,
      decay: 1.6,
      peak: 0.7,
      sustain: 0.5,
      release: 0.7,
    });
    return 2.4;
  }

  private stringSwell(now: number, root: number, musical: MusicalKey): number {
    const ctx = this.ctx as AudioContext;
    const third = musical.mode === 'minor' ? 3 : 4;
    const intervals = [0, third, 7, 12, 19];
    intervals.forEach((interval, index) => {
      const frequency = root * Math.pow(2, interval / 12);
      [-6, 6].forEach((detune) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = frequency;
        osc.detune.value = detune;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = 1.2;
        filter.frequency.setValueAtTime(300, now);
        filter.frequency.exponentialRampToValueAtTime(3200, now + 3.2);
        filter.frequency.exponentialRampToValueAtTime(900, now + 5.2);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.06, now + 2.6);
        gain.gain.exponentialRampToValueAtTime(0.045, now + 3.8);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 5.5);

        const vibrato = ctx.createOscillator();
        vibrato.frequency.value = 4.5 + index * 0.2;
        const depth = ctx.createGain();
        depth.gain.value = 4;
        vibrato.connect(depth);
        depth.connect(osc.detune);
        vibrato.start(now + 0.4);
        vibrato.stop(now + 5.6);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.bus as GainNode);
        osc.start(now);
        osc.stop(now + 5.6);
      });
    });
    return 5.6;
  }

  private pipeOrgan(now: number, root: number, musical: MusicalKey): number {
    const third = musical.mode === 'minor' ? 3 : 4;
    const intervals = [0, third, 7, 12];
    const harmonics = [1, 2, 3, 4, 6, 8];
    intervals.forEach((interval) => {
      const base = root * Math.pow(2, interval / 12);
      harmonics.forEach((harmonic, index) => {
        this.tone({
          type: 'sine',
          frequency: base * harmonic,
          start: now,
          attack: 1.4 + index * 0.08,
          decay: 3.5,
          peak: 0.07 / (1 + index * 0.35),
          sustain: 0.5,
          release: 2.4,
          detune: (index - 2) * 2,
        });
      });
    });
    this.tone({
      type: 'sine',
      frequency: root / 2,
      start: now,
      attack: 0.8,
      decay: 5,
      peak: 0.25,
      sustain: 0.5,
      release: 2.5,
    });
    return 7;
  }

  private singingBowl(now: number, root: number): number {
    const base = root * 2;
    const partials = [1, 2.71, 5.15, 8.2];
    partials.forEach((partial, index) => {
      const frequency = base * partial;
      const decay = 5.5 - index * 0.6;
      this.tone({
        type: 'sine',
        frequency,
        start: now + index * 0.01,
        attack: 0.01,
        decay,
        peak: 0.18 / (index + 1),
        sustain: 0.15,
        release: 1.5,
        pan: index % 2 === 0 ? -0.2 : 0.2,
      });
      this.tone({
        type: 'sine',
        frequency: frequency * 1.002,
        start: now,
        attack: 0.02,
        decay: decay * 0.95,
        peak: 0.1 / (index + 1),
        sustain: 0.15,
        release: 1.5,
        pan: index % 2 === 0 ? 0.2 : -0.2,
      });
    });
    this.noiseBurst({
      start: now,
      duration: 0.18,
      peak: 0.12,
      type: 'highpass',
      frequency: 4000,
      q: 0.7,
    });
    return 6.5;
  }

  private stereoSweep(now: number, root: number): number {
    const ctx = this.ctx as AudioContext;
    const duration = 4.2;
    const source = ctx.createBufferSource();
    source.buffer = this.getNoiseBuffer();
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 6;
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(9000, now + 1.9);
    filter.frequency.exponentialRampToValueAtTime(260, now + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.4, now + 1.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    const panner = ctx.createStereoPanner();
    const panLfo = ctx.createOscillator();
    panLfo.frequency.value = 0.35;
    const panDepth = ctx.createGain();
    panDepth.gain.value = 0.95;
    panLfo.connect(panDepth);
    panDepth.connect(panner.pan);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(this.bus as GainNode);
    source.start(now);
    source.stop(now + duration + 0.05);
    panLfo.start(now);
    panLfo.stop(now + duration + 0.05);

    this.tone({
      type: 'sine',
      frequency: root,
      frequencyEnd: root * 8,
      start: now + 0.1,
      attack: 0.2,
      decay: 2.6,
      peak: 0.12,
      sustain: 0.25,
      release: 1.2,
    });
    return duration;
  }

  private crystalHarp(now: number, root: number, musical: MusicalKey, bpm: number): number {
    const scale = musical.mode === 'minor' ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    const step = 60 / bpm / 2;
    const pattern = [0, 2, 4, 7, 9, 11, 14, 16, 18, 16, 14, 11, 9, 7, 4, 2];
    const duration = pattern.length * step + 1.4;
    const echo = this.echoSend(now, step * 3, 0.4, 3800, duration, this.bus as GainNode);

    pattern.forEach((degree, index) => {
      const octave = Math.floor(degree / 7);
      const semitone = scale[degree % 7] + octave * 12;
      const frequency = root * Math.pow(2, (semitone + 12) / 12);
      const start = now + index * step;
      this.tone({
        type: 'sine',
        frequency,
        start,
        attack: 0.006,
        decay: 0.55,
        peak: 0.16,
        sustain: 0.08,
        release: 0.45,
        pan: index % 2 === 0 ? -0.35 : 0.35,
      });
      this.tone({
        type: 'triangle',
        frequency: frequency * 2,
        start,
        attack: 0.005,
        decay: 0.3,
        peak: 0.05,
        sustain: 0.05,
        release: 0.25,
        pan: index % 2 === 0 ? 0.2 : -0.2,
        destination: echo,
      });
    });
    return duration;
  }

  private grandFinale(now: number, root: number, musical: MusicalKey): number {
    const ctx = this.ctx as AudioContext;
    const third = musical.mode === 'minor' ? 3 : 4;
    const intervals = [0, third, 7, 12, 19, 24];

    intervals.forEach((interval, index) => {
      const frequency = root * Math.pow(2, interval / 12);
      [-10, 0, 10].forEach((detune) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = frequency;
        osc.detune.value = detune;
        const formant = ctx.createBiquadFilter();
        formant.type = 'bandpass';
        formant.frequency.value = 700 + index * 90;
        formant.Q.value = 2.2;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.045, now + 1.6);
        gain.gain.exponentialRampToValueAtTime(0.035, now + 3.6);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 6);
        osc.connect(formant);
        formant.connect(gain);
        gain.connect(this.bus as GainNode);
        osc.start(now);
        osc.stop(now + 6.1);
      });
    });

    [0, 7, 12].forEach((interval) => {
      const frequency = root * Math.pow(2, interval / 12);
      [-7, 7].forEach((detune) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = frequency;
        osc.detune.value = detune;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = 2.5;
        filter.frequency.setValueAtTime(300, now);
        filter.frequency.exponentialRampToValueAtTime(3000, now + 2.2);
        filter.frequency.exponentialRampToValueAtTime(800, now + 5.4);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.07, now + 2);
        gain.gain.exponentialRampToValueAtTime(0.05, now + 4.2);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 6);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.bus as GainNode);
        osc.start(now);
        osc.stop(now + 6.1);
      });
    });

    this.tone({
      type: 'sine',
      frequency: root / 2,
      start: now,
      attack: 0.8,
      decay: 4,
      peak: 0.3,
      sustain: 0.4,
      release: 2,
    });
    this.noiseBurst({
      start: now + 1.6,
      duration: 2.5,
      peak: 0.08,
      type: 'highpass',
      frequency: 5000,
      q: 0.7,
    });
    return 6.2;
  }

  private tensionRiser(now: number, root: number, bpm: number): number {
    const ctx = this.ctx as AudioContext;
    const duration = Math.max(4, (60 / bpm) * 32);
    const source = ctx.createBufferSource();
    source.buffer = this.getNoiseBuffer();
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 4;
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(12000, now + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.35, now + duration * 0.95);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.15);
    const panner = ctx.createStereoPanner();
    const panLfo = ctx.createOscillator();
    panLfo.frequency.value = 0.12;
    const panDepth = ctx.createGain();
    panDepth.gain.value = 0.7;
    panLfo.connect(panDepth);
    panDepth.connect(panner.pan);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(this.bus as GainNode);
    source.start(now);
    source.stop(now + duration + 0.2);
    panLfo.start(now);
    panLfo.stop(now + duration + 0.2);

    this.tone({
      type: 'sawtooth',
      frequency: root * 0.5,
      frequencyEnd: root * 4,
      start: now,
      attack: 0.5,
      decay: duration * 0.9,
      peak: 0.18,
      sustain: 0.9,
      release: 0.5,
      filter: { type: 'lowpass', frequency: 2400, q: 1.5 },
    });

    const beat = 60 / bpm;
    for (let index = 0; index < 16; index += 1) {
      this.noiseBurst({
        start: now + index * beat * 2,
        duration: 0.06,
        peak: 0.03 + (index / 16) * 0.06,
        type: 'highpass',
        frequency: 3000,
        q: 0.7,
      });
    }
    return duration;
  }

  private zeroGravity(now: number, root: number): number {
    this.tone({
      type: 'sine',
      frequency: 180,
      frequencyEnd: 26,
      start: now,
      attack: 0.005,
      decay: 1.4,
      peak: 0.9,
      sustain: 0.25,
      release: 0.8,
    });
    this.noiseBurst({
      start: now,
      duration: 1.8,
      peak: 0.5,
      type: 'lowpass',
      frequency: 9000,
      frequencyEnd: 60,
      q: 0.7,
    });
    this.noiseBurst({
      start: now,
      duration: 0.4,
      peak: 0.35,
      type: 'highpass',
      frequency: 3000,
      q: 0.7,
      pan: -0.3,
    });
    [0, 7, 12].forEach((interval) => {
      this.tone({
        type: 'sawtooth',
        frequency: root * Math.pow(2, interval / 12),
        start: now,
        attack: 0.01,
        decay: 1.2,
        peak: 0.12,
        sustain: 0.2,
        release: 1,
        filter: { type: 'lowpass', frequency: 2200, q: 2 },
      });
    });
    this.tone({
      type: 'sine',
      frequency: root * 6,
      frequencyEnd: root * 2,
      start: now + 0.15,
      attack: 0.05,
      decay: 2.5,
      peak: 0.08,
      sustain: 0.2,
      release: 1.2,
      pan: 0.4,
    });
    return 4.5;
  }

  private echoTail(now: number, root: number, musical: MusicalKey, bpm: number): number {
    const ctx = this.ctx as AudioContext;
    const duration = 8;
    const delayTime = (60 / bpm) * 0.75;
    const input = ctx.createGain();
    const delay = ctx.createDelay(2);
    delay.delayTime.value = delayTime;
    const feedback = ctx.createGain();
    feedback.gain.setValueAtTime(0.62, now);
    feedback.gain.setValueAtTime(0.62, now + duration - 2);
    feedback.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 3200;
    const tail = ctx.createGain();
    tail.gain.setValueAtTime(0.7, now);
    tail.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    input.connect(delay);
    delay.connect(damp);
    damp.connect(feedback);
    feedback.connect(delay);
    delay.connect(tail);
    tail.connect(this.bus as GainNode);

    const third = musical.mode === 'minor' ? 3 : 4;
    [0, third, 7, 12].forEach((interval, index) => {
      const frequency = root * Math.pow(2, interval / 12);
      this.tone({
        type: 'triangle',
        frequency,
        start: now + index * 0.06,
        attack: 0.08,
        decay: 2.2,
        peak: 0.14,
        sustain: 0.3,
        release: 2,
        pan: index % 2 === 0 ? -0.4 : 0.4,
        destination: input,
      });
      this.tone({
        type: 'sine',
        frequency: frequency * 2,
        start: now + 0.2 + index * 0.05,
        attack: 0.1,
        decay: 2,
        peak: 0.06,
        sustain: 0.25,
        release: 1.8,
        pan: index % 2 === 0 ? 0.5 : -0.5,
        destination: input,
      });
    });
    return duration;
  }
}
