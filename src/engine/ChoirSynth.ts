import type { DJEngine } from './DJEngine';
import { midiToFrequency, resolveMusicalKey } from './EpicSynth';

export type ChoirStyle = 'trance-anthem' | 'progressive-gate' | 'celestial-choir' | 'house-chop';

export type MotifId =
  | 'pink-floyd-soul'
  | 'trance-euphoria'
  | 'progressive-ahoh'
  | 'celestial-angelic'
  | 'techno-siren'
  | 'house-harmonies'
  | 'balearic-soprano'
  | 'festival-chop';

type Vowel = 'A' | 'E' | 'I' | 'O' | 'U';

interface Formant {
  frequency: number;
  gain: number;
  q: number;
}

const VOWEL_FORMANTS: Record<Vowel, Formant[]> = {
  A: [
    { frequency: 820, gain: 1, q: 12 },
    { frequency: 1180, gain: 0.66, q: 14 },
    { frequency: 2900, gain: 0.34, q: 16 },
  ],
  E: [
    { frequency: 520, gain: 1, q: 12 },
    { frequency: 1780, gain: 0.7, q: 14 },
    { frequency: 2600, gain: 0.38, q: 16 },
  ],
  I: [
    { frequency: 330, gain: 1, q: 12 },
    { frequency: 2180, gain: 0.62, q: 14 },
    { frequency: 2980, gain: 0.34, q: 16 },
  ],
  O: [
    { frequency: 460, gain: 1, q: 12 },
    { frequency: 820, gain: 0.74, q: 14 },
    { frequency: 2820, gain: 0.3, q: 16 },
  ],
  U: [
    { frequency: 340, gain: 1, q: 12 },
    { frequency: 720, gain: 0.72, q: 14 },
    { frequency: 2500, gain: 0.26, q: 16 },
  ],
};

const SCALE_MINOR = [0, 2, 3, 5, 7, 8, 10];
const SCALE_MAJOR = [0, 2, 4, 5, 7, 9, 11];

interface Step {
  beats: number;
  notes: number[];
  vowel: Vowel;
  gate?: number;
  velocity?: number;
  slide?: boolean;
}

interface Motif {
  steps: Step[];
  voices: number;
  echoBeats: number;
  echoAmount: number;
}

interface PhrasePlan {
  key?: string;
  bpm?: number;
  voices: number;
  echoBeats: number;
  echoAmount: number;
}

interface StyleConfig {
  beatUnit: number;
  degrees: number[];
  gate: number;
  velocity: number;
  echoBeats: number;
  echoAmount: number;
  voices: number;
  slide: boolean;
}

const STYLES: Record<ChoirStyle, StyleConfig> = {
  'trance-anthem': {
    beatUnit: 0.75,
    degrees: [0, 2, 4, 7, 9, 11, 9, 7, 4, 2, 0, 4, 7, 9, 11, 14],
    gate: 0.9,
    velocity: 1,
    echoBeats: 0.75,
    echoAmount: 0.25,
    voices: 4,
    slide: true,
  },
  'progressive-gate': {
    beatUnit: 0.5,
    degrees: [7, 7, 5, 5, 3, 3, 7, 7],
    gate: 0.55,
    velocity: 1,
    echoBeats: 0.5,
    echoAmount: 0.18,
    voices: 4,
    slide: false,
  },
  'celestial-choir': {
    beatUnit: 1.5,
    degrees: [0, 4, 7, 11, 7, 4, 0, 7, 12, 7],
    gate: 1,
    velocity: 0.95,
    echoBeats: 0.75,
    echoAmount: 0.35,
    voices: 4,
    slide: true,
  },
  'house-chop': {
    beatUnit: 0.25,
    degrees: [0, 2, 3, 5, 7, 5, 3, 2, 0, 3, 5, 7, 9, 7, 5, 3],
    gate: 0.5,
    velocity: 1,
    echoBeats: 0.5,
    echoAmount: 0.15,
    voices: 4,
    slide: false,
  },
};

const vowelCycle: Vowel[] = ['A', 'E', 'O', 'A'];

const MOTIFS: Record<MotifId, Motif> = {
  'pink-floyd-soul': {
    voices: 4,
    echoBeats: 0.75,
    echoAmount: 0.28,
    steps: [
      { beats: 1.5, notes: [7], vowel: 'A', gate: 0.95, slide: true },
      { beats: 0.5, notes: [9], vowel: 'O', gate: 0.9, slide: true },
      { beats: 1, notes: [11], vowel: 'A', gate: 0.95, slide: true },
      { beats: 1.5, notes: [9], vowel: 'E', gate: 0.95, slide: true },
      { beats: 0.5, notes: [7], vowel: 'O', gate: 0.9, slide: true },
      { beats: 1, notes: [5], vowel: 'A', gate: 0.9, slide: true },
      { beats: 2, notes: [3, 7], vowel: 'O', gate: 1, velocity: 1.05 },
    ],
  },
  'trance-euphoria': {
    voices: 4,
    echoBeats: 0.75,
    echoAmount: 0.28,
    steps: [3, 5, 7, 9, 11, 14, 11, 9, 7, 5, 3, 5, 7, 9, 11, 14].map((degree, index) => ({
      beats: 0.5,
      notes: [degree],
      vowel: vowelCycle[index % vowelCycle.length],
      gate: 0.9,
      velocity: index % 4 === 0 ? 1.05 : 0.9,
    })),
  },
  'progressive-ahoh': {
    voices: 4,
    echoBeats: 0.5,
    echoAmount: 0.18,
    steps: [
      { beats: 0.5, notes: [7], vowel: 'A', gate: 0.65, velocity: 1.05 },
      { beats: 0.5, notes: [7], vowel: 'O', gate: 0.6, velocity: 0.9 },
      { beats: 0.5, notes: [5], vowel: 'A', gate: 0.65, velocity: 1 },
      { beats: 0.5, notes: [5], vowel: 'O', gate: 0.6, velocity: 0.9 },
      { beats: 0.5, notes: [3], vowel: 'A', gate: 0.65, velocity: 1 },
      { beats: 0.5, notes: [3], vowel: 'O', gate: 0.6, velocity: 0.9 },
      { beats: 0.5, notes: [7], vowel: 'A', gate: 0.65, velocity: 1.05 },
      { beats: 0.5, notes: [7], vowel: 'O', gate: 0.6, velocity: 0.9 },
    ],
  },
  'celestial-angelic': {
    voices: 4,
    echoBeats: 0.75,
    echoAmount: 0.35,
    steps: [
      { beats: 2, notes: [0, 3, 7], vowel: 'O', gate: 0.98 },
      { beats: 2, notes: [3, 7, 10], vowel: 'A', gate: 0.98 },
      { beats: 2, notes: [5, 8, 12], vowel: 'E', gate: 0.98 },
      { beats: 2, notes: [0, 7, 12], vowel: 'O', gate: 1 },
    ],
  },
  'techno-siren': {
    voices: 4,
    echoBeats: 0.75,
    echoAmount: 0.45,
    steps: [10, 9, 7, 9, 10, 9, 7, 9].map((degree) => ({
      beats: 0.5,
      notes: [degree],
      vowel: 'E' as Vowel,
      gate: 0.72,
    })),
  },
  'house-harmonies': {
    voices: 4,
    echoBeats: 0.5,
    echoAmount: 0.2,
    steps: [
      { beats: 1, notes: [0, 3, 7], vowel: 'O', gate: 0.88 },
      { beats: 1, notes: [5, 8, 12], vowel: 'A', gate: 0.88 },
      { beats: 1, notes: [3, 7, 10], vowel: 'O', gate: 0.88 },
      { beats: 1, notes: [0, 5, 7], vowel: 'E', gate: 0.88 },
      { beats: 1, notes: [0, 3, 7], vowel: 'O', gate: 0.88 },
      { beats: 1, notes: [5, 8, 12], vowel: 'A', gate: 0.88 },
      { beats: 1, notes: [3, 7, 10], vowel: 'O', gate: 0.88 },
      { beats: 1, notes: [0, 7, 12], vowel: 'A', gate: 0.9 },
    ],
  },
  'balearic-soprano': {
    voices: 2,
    echoBeats: 0.75,
    echoAmount: 0.32,
    steps: [14, 12, 11, 9, 7, 9, 11, 14].map((degree, index) => ({
      beats: 1,
      notes: [degree],
      vowel: 'A' as Vowel,
      gate: 0.95,
      slide: true,
      velocity: index === 0 ? 1.05 : 0.9,
    })),
  },
  'festival-chop': {
    voices: 4,
    echoBeats: 0.5,
    echoAmount: 0.25,
    steps: [7, 7, 9, 7, 5, 5, 7, 5, 3, 3, 5, 3, 7, 7, 9, 7].map((degree, index) => ({
      beats: 0.25,
      notes: [degree],
      vowel: 'A' as Vowel,
      gate: 0.5,
      velocity: index % 4 === 0 ? 1.1 : 0.85,
    })),
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function degreeToSemitone(degree: number, mode: 'major' | 'minor'): number {
  const scale = mode === 'minor' ? SCALE_MINOR : SCALE_MAJOR;
  const octave = Math.floor(degree / 7);
  const index = ((degree % 7) + 7) % 7;
  return scale[index] + octave * 12;
}

function vowelFromSyllable(syllable: string): Vowel {
  const match = /[aeiouyàèéìòù]/i.exec(syllable);
  if (!match) return 'A';
  const letter = match[0].toLowerCase();
  if (letter === 'a' || letter === 'à') return 'A';
  if (letter === 'e' || letter === 'è' || letter === 'é') return 'E';
  if (letter === 'i' || letter === 'ì') return 'I';
  if (letter === 'o' || letter === 'ò') return 'O';
  return 'U';
}

/** Divide una parola in sillabe approssimative (onset + nucleo vocale + coda). */
function splitSyllables(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-zàèéìòùy\s'-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const result: string[] = [];
  for (const word of words) {
    const groups: Array<{ type: 'v' | 'c'; value: string }> = [];
    let current = '';
    let currentType: 'v' | 'c' | null = null;
    for (const letter of word) {
      const type: 'v' | 'c' = /[aeiouyàèéìòù]/.test(letter) ? 'v' : 'c';
      if (currentType === null) {
        current = letter;
        currentType = type;
      } else if (type === currentType) {
        current += letter;
      } else {
        groups.push({ type: currentType, value: current });
        current = letter;
        currentType = type;
      }
    }
    if (current && currentType) groups.push({ type: currentType, value: current });

    const syllables: string[] = [];
    let pendingOnset = '';
    for (let index = 0; index < groups.length; index += 1) {
      const group = groups[index];
      if (group.type === 'c') {
        const next = groups[index + 1];
        if (next && next.type === 'v') {
          if (group.value.length <= 2) {
            pendingOnset += group.value;
          } else {
            const coda = group.value.slice(0, -1);
            pendingOnset += group.value.slice(-1);
            if (syllables.length > 0) syllables[syllables.length - 1] += coda;
            else pendingOnset = coda + pendingOnset;
          }
        } else if (syllables.length > 0) {
          syllables[syllables.length - 1] += group.value;
        } else {
          pendingOnset += group.value;
        }
        continue;
      }
      syllables.push(pendingOnset + group.value);
      pendingOnset = '';
    }
    if (pendingOnset) {
      if (syllables.length > 0) syllables[syllables.length - 1] += pendingOnset;
      else syllables.push(pendingOnset);
    }
    result.push(...syllables.filter(Boolean));
  }
  return result;
}

function fadeOutParam(param: AudioParam, now: number, duration: number): void {
  const extended = param as AudioParam & { cancelAndHoldAtTime?: (time: number) => AudioParam };
  if (typeof extended.cancelAndHoldAtTime === 'function') {
    extended.cancelAndHoldAtTime(now);
  } else {
    const current = Math.max(0.0001, param.value);
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
  }
  param.exponentialRampToValueAtTime(0.0001, now + duration);
}

/**
 * Sintetizzatore di coriste femminili cantate.
 * Ogni nota è una mini-ensemble di 2/4 voci con formanti vocali, vibrato
 * espressivo, riverbero arena ed eco ritmico. Nessun speechSynthesis.
 */
export class ChoirSynth {
  private engine: DJEngine;
  private ctx: AudioContext | null = null;
  private bus: GainNode | null = null;
  private output: GainNode | null = null;
  private loopGain: GainNode | null = null;
  private loopTimer: number | null = null;
  private loopToken = 0;
  private pitchSemitones = 0;
  private formantShift = 1;
  private vibratoAmount = 0.55;
  private externalDestination: AudioNode | null = null;

  constructor(engine: DJEngine) {
    this.engine = engine;
  }

  private ensure(): AudioContext {
    if (this.ctx && this.bus && this.output) return this.ctx;

    const ctx = this.engine.getContext();
    const bus = ctx.createGain();
    const dry = ctx.createGain();
    dry.gain.value = 0.82;
    const wet = ctx.createGain();
    wet.gain.value = 0.42;

    const convolver = ctx.createConvolver();
    convolver.buffer = this.buildArenaImpulse(ctx, 4.4);

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 22;
    limiter.ratio.value = 9;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.24;

    const output = ctx.createGain();
    output.gain.value = 0.92;

    bus.connect(dry);
    bus.connect(convolver);
    convolver.connect(wet);
    dry.connect(limiter);
    wet.connect(limiter);
    limiter.connect(output);
    output.connect(this.externalDestination ?? this.engine.getMasterInput());

    this.ctx = ctx;
    this.bus = bus;
    this.output = output;
    return ctx;
  }

  private buildArenaImpulse(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i += 1) {
        const progress = i / length;
        const envelope = Math.pow(1 - progress, 2.4);
        const early = i < ctx.sampleRate * 0.12 && i % 881 === 0 ? 0.35 : 1;
        data[i] = (Math.random() * 2 - 1) * envelope * early;
      }
    }
    return buffer;
  }

  setPitch(semitones: number): void {
    this.pitchSemitones = clamp(semitones, -12, 12);
  }

  setFormantShift(shift: number): void {
    this.formantShift = clamp(shift, 0.55, 1.8);
  }

  setVibrato(amount: number): void {
    this.vibratoAmount = clamp(amount, 0, 1);
  }

  /**
   * Permette di far passare la voce nativa leggera nella catena spaziale
   * condivisa (Echo 3/16 + Space Reverb) invece che direttamente al master.
   */
  setDestination(destination: AudioNode | null): void {
    this.externalDestination = destination;
    if (!this.output) return;
    try {
      this.output.disconnect();
    } catch {
      // già scollegato
    }
    this.output.connect(destination ?? this.engine.getMasterInput());
  }

  /** Esegue uno degli 8 motivi cantati. Ritorna la durata in secondi. */
  playMotif(id: MotifId, options: { key?: string; bpm?: number } = {}): number {
    const motif = MOTIFS[id];
    return this.playSteps(motif.steps, {
      key: options.key,
      bpm: options.bpm,
      voices: motif.voices,
      echoBeats: motif.echoBeats,
      echoAmount: motif.echoAmount,
    });
  }

  /** Canta un testo dividendo le sillabe e intonandole sulla Key attiva. */
  singText(text: string, style: ChoirStyle, options: { key?: string; bpm?: number } = {}): number {
    const steps = this.buildTextSteps(text, style);
    if (steps.length === 0) return 0;
    const config = STYLES[style];
    return this.playSteps(steps, {
      key: options.key,
      bpm: options.bpm,
      voices: config.voices,
      echoBeats: config.echoBeats,
      echoAmount: config.echoAmount,
    });
  }

  startTextLoop(text: string, style: ChoirStyle, options: { key?: string; bpm?: number } = {}): void {
    const steps = this.buildTextSteps(text, style);
    if (steps.length === 0) return;
    const config = STYLES[style];
    this.startLoop(steps, {
      key: options.key,
      bpm: options.bpm,
      voices: config.voices,
      echoBeats: config.echoBeats,
      echoAmount: config.echoAmount,
    });
  }

  startMotifLoop(id: MotifId, options: { key?: string; bpm?: number } = {}): void {
    const motif = MOTIFS[id];
    this.startLoop(motif.steps, {
      key: options.key,
      bpm: options.bpm,
      voices: motif.voices,
      echoBeats: motif.echoBeats,
      echoAmount: motif.echoAmount,
    });
  }

  stopLoop(): void {
    this.loopToken += 1;
    if (this.loopTimer !== null) {
      window.clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    const gain = this.loopGain;
    this.loopGain = null;
    if (gain && this.ctx) {
      fadeOutParam(gain.gain, this.ctx.currentTime, 0.25);
      window.setTimeout(() => {
        try {
          gain.disconnect();
        } catch {
          // già scollegato
        }
      }, 400);
    }
  }

  dispose(): void {
    this.stopLoop();
    try {
      this.bus?.disconnect();
      this.output?.disconnect();
    } catch {
      // nodi già scollegati
    }
    this.ctx = null;
    this.bus = null;
    this.output = null;
  }

  private buildTextSteps(text: string, style: ChoirStyle): Step[] {
    const syllables = splitSyllables(text).slice(0, 64);
    const config = STYLES[style];
    const steps: Step[] = [];
    syllables.forEach((syllable, index) => {
      const cycle = Math.floor(index / config.degrees.length);
      const degree = config.degrees[index % config.degrees.length] + (cycle % 2) * 7;
      steps.push({
        beats: config.beatUnit,
        notes: [degree],
        vowel: vowelFromSyllable(syllable),
        gate: config.gate,
        velocity: index % 4 === 0 ? config.velocity : config.velocity * 0.88,
        slide: config.slide && index > 0,
      });
    });
    return steps;
  }

  private playSteps(steps: Step[], plan: PhrasePlan): number {
    const ctx = this.ensure();
    const start = ctx.currentTime + 0.04;
    return this.scheduleSteps(steps, start, plan, this.bus as GainNode);
  }

  private startLoop(steps: Step[], plan: PhrasePlan): void {
    this.stopLoop();
    const ctx = this.ensure();
    const gain = ctx.createGain();
    gain.gain.value = 1;
    gain.connect(this.bus as GainNode);
    const token = ++this.loopToken;
    this.loopGain = gain;
    const bpm = clamp(plan.bpm ?? 128, 50, 200);
    const beat = 60 / bpm;
    const totalBeats = steps.reduce((sum, step) => sum + step.beats, 0);
    const duration = totalBeats * beat;

    const schedule = (startTime: number) => {
      if (token !== this.loopToken) return;
      const echo = this.createEchoSend(
        startTime,
        plan.echoBeats * beat,
        plan.echoAmount,
        duration,
        gain,
      );
      this.scheduleSteps(steps, startTime, plan, gain, echo);
      const nextTime = startTime + duration;
      const delay = Math.max(30, (nextTime - ctx.currentTime - 0.08) * 1000);
      this.loopTimer = window.setTimeout(() => schedule(nextTime), delay);
    };

    schedule(ctx.currentTime + 0.05);
  }

  private scheduleSteps(
    steps: Step[],
    startTime: number,
    plan: PhrasePlan,
    destination: AudioNode,
    echoOverride?: AudioNode,
  ): number {
    const bpm = clamp(plan.bpm ?? 128, 50, 200);
    const beat = 60 / bpm;
    const musical = resolveMusicalKey(plan.key);
    const root = midiToFrequency(musical.rootMidi + 12 + this.pitchSemitones);
    const totalBeats = steps.reduce((sum, step) => sum + step.beats, 0);
    const duration = totalBeats * beat;
    const echo =
      echoOverride ??
      this.createEchoSend(startTime, plan.echoBeats * beat, plan.echoAmount, duration, destination);

    let cursor = startTime;
    let previousFrequency: number | null = null;
    for (const step of steps) {
      const stepDuration = step.beats * beat;
      const gate = step.gate ?? 0.9;
      const noteCount = Math.max(1, step.notes.length);
      const baseVoices = Math.floor(plan.voices / noteCount);
      const remainder = plan.voices % noteCount;
      step.notes.forEach((degree, noteIndex) => {
        const frequency = root * Math.pow(2, degreeToSemitone(degree, musical.mode) / 12);
        const voiceCount = Math.max(1, baseVoices + (noteIndex < remainder ? 1 : 0));
        this.scheduleNote({
          start: cursor,
          duration: stepDuration * gate,
          frequency,
          vowel: step.vowel,
          velocity: (step.velocity ?? 1) * (noteCount > 1 ? 0.85 : 1),
          voices: voiceCount,
          panBase: noteCount > 1 ? (noteIndex - (noteCount - 1) / 2) * 0.4 : 0,
          destination,
          echo,
          slide: step.slide ?? false,
          previousFrequency,
        });
        if (noteIndex === 0) previousFrequency = frequency;
      });
      cursor += stepDuration;
    }
    return duration;
  }

  private createEchoSend(
    startTime: number,
    delayTime: number,
    amount: number,
    duration: number,
    destination: AudioNode,
  ): AudioNode {
    const ctx = this.ensure();
    const input = ctx.createGain();
    input.gain.value = clamp(amount, 0, 1);
    const delay = ctx.createDelay(Math.max(0.12, delayTime + 0.1));
    delay.delayTime.value = Math.max(0.05, delayTime);
    const feedback = ctx.createGain();
    const end = startTime + Math.max(0.2, duration);
    feedback.gain.setValueAtTime(0.42, startTime);
    feedback.gain.setValueAtTime(0.42, Math.max(startTime + 0.1, end - 1.2));
    feedback.gain.exponentialRampToValueAtTime(0.0001, end);
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2700;
    input.connect(delay);
    delay.connect(damp);
    damp.connect(feedback);
    feedback.connect(delay);
    delay.connect(destination);
    return input;
  }

  private scheduleNote(params: {
    start: number;
    duration: number;
    frequency: number;
    vowel: Vowel;
    velocity: number;
    voices: number;
    panBase: number;
    destination: AudioNode;
    echo: AudioNode;
    slide: boolean;
    previousFrequency: number | null;
  }): void {
    const ctx = this.ensure();
    const formants = VOWEL_FORMANTS[params.vowel];
    const release = Math.max(0.08, Math.min(0.55, params.duration * 0.4));
    const attack = Math.min(0.18, Math.max(0.03, params.duration * 0.22));
    const oscCount = params.duration < 0.2 ? 1 : 2;

    for (let voice = 0; voice < params.voices; voice += 1) {
      const voiceStart = params.start + voice * 0.012;
      const voiceEnd = voiceStart + params.duration;
      const pan = clamp(
        params.panBase + (params.voices <= 1 ? 0 : (voice / (params.voices - 1) - 0.5) * 0.7),
        -0.85,
        0.85,
      );
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      const voiceGain = ctx.createGain();
      const peak = Math.max(0.0002, (0.15 / Math.sqrt(params.voices)) * params.velocity);
      voiceGain.gain.setValueAtTime(0.0001, voiceStart);
      voiceGain.gain.exponentialRampToValueAtTime(peak, voiceStart + attack);
      voiceGain.gain.setValueAtTime(
        peak * 0.9,
        Math.max(voiceStart + attack, voiceStart + params.duration * 0.55),
      );
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, voiceEnd + release);
      voiceGain.connect(panner);
      panner.connect(params.destination);
      panner.connect(params.echo);

      const formantInput = ctx.createGain();
      formants.forEach((formant) => {
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(formant.frequency * this.formantShift, voiceStart);
        filter.Q.value = formant.q;
        const gain = ctx.createGain();
        gain.gain.value = formant.gain;
        formantInput.connect(filter);
        filter.connect(gain);
        gain.connect(voiceGain);
      });
      const body = ctx.createBiquadFilter();
      body.type = 'lowpass';
      body.frequency.value = 900 * this.formantShift;
      body.Q.value = 0.7;
      const bodyGain = ctx.createGain();
      bodyGain.gain.value = 0.2;
      formantInput.connect(body);
      body.connect(bodyGain);
      bodyGain.connect(voiceGain);

      const detuneBase = [-9, -3, 3, 9][voice % 4] ?? 0;
      for (let oscillatorIndex = 0; oscillatorIndex < oscCount; oscillatorIndex += 1) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        if (params.slide && params.previousFrequency && oscillatorIndex === 0) {
          osc.frequency.setValueAtTime(params.previousFrequency, voiceStart);
          osc.frequency.exponentialRampToValueAtTime(params.frequency, voiceStart + 0.09);
        } else {
          osc.frequency.setValueAtTime(params.frequency, voiceStart);
        }
        osc.detune.value = detuneBase + (oscillatorIndex === 0 ? -3 : 3);

        if (params.duration > 0.22 && this.vibratoAmount > 0.02) {
          const vibrato = ctx.createOscillator();
          vibrato.frequency.value = 5 + Math.random() * 1.2;
          const depth = ctx.createGain();
          depth.gain.setValueAtTime(0.0001, voiceStart);
          depth.gain.exponentialRampToValueAtTime(
            4 + this.vibratoAmount * 22,
            voiceStart + Math.min(0.5, params.duration * 0.5),
          );
          vibrato.connect(depth);
          depth.connect(osc.detune);
          vibrato.start(voiceStart);
          vibrato.stop(voiceEnd + release + 0.05);
        }

        osc.connect(formantInput);
        osc.start(voiceStart);
        osc.stop(voiceEnd + release + 0.05);
      }
    }
  }
}

