/**
 * Sintetizzatore del piano/arranger: voce polifonale con timbri multipli
 * (grand, electric, bright, organ, strings, bass), catena master:
 *
 *   voci → volume → lowpass (CUTOFF/RESONANZA) → dry ──────────────┐
 *                                              ├→ riverbero → wet ─┤→ compressor → masterInput
 *                                              └→ delay → wet ─────┘
 *
 * Il dry passa anche attraverso un WaveShaperNode (DISTORTION / overdrive,
 * pilotato dal ribbon "Pink Floyd") prima del compressor.
 *
 * Supporta sustain, pitch bend (±200 cents), modulation (vibrato LFO),
 * distortore Waveshaper, note immediate (noteOn/releaseNote) e note
 * programmate nel tempo (playAt/playChordAt) usate da arranger e loop recorder.
 */
import type { DJEngine } from './DJEngine';

export type PianoTimbre = 'grand' | 'electric' | 'bright' | 'organ' | 'strings' | 'bass';

export interface PartialSpec {
  type: OscillatorType;
  ratio: number;
  gain: number;
  detune?: number;
}

/** Armoniche per timbro (esportate anche dal renderer offline dei loop). */
export const TIMBRES: Record<PianoTimbre, PartialSpec[]> = {
  // Piano a coda: fondamentale + armoniche morbide.
  grand: [
    { type: 'triangle', ratio: 1, gain: 1 },
    { type: 'sine', ratio: 2, gain: 0.35 },
    { type: 'sine', ratio: 3, gain: 0.12 },
    { type: 'sine', ratio: 4.02, gain: 0.05 },
  ],
  // EP elettrico: sinusale con armoniche metalliche.
  electric: [
    { type: 'sine', ratio: 1, gain: 1 },
    { type: 'sine', ratio: 2, gain: 0.5 },
    { type: 'sine', ratio: 3.01, gain: 0.18 },
    { type: 'sine', ratio: 7.02, gain: 0.05 },
  ],
  bright: [
    { type: 'sawtooth', ratio: 1, gain: 0.75 },
    { type: 'square', ratio: 1.003, gain: 0.28 },
    { type: 'sine', ratio: 2, gain: 0.3 },
  ],
  // Organo drawbar.
  organ: [
    { type: 'sine', ratio: 1, gain: 1 },
    { type: 'sine', ratio: 2, gain: 0.55 },
    { type: 'sine', ratio: 3, gain: 0.32 },
    { type: 'sine', ratio: 4, gain: 0.18 },
    { type: 'sine', ratio: 6, gain: 0.1 },
    { type: 'triangle', ratio: 8, gain: 0.05 },
  ],
  // Archi: ensemble detunato con attacco morbido.
  strings: [
    { type: 'sawtooth', ratio: 1, gain: 0.55, detune: -7 },
    { type: 'sawtooth', ratio: 1, gain: 0.55, detune: 7 },
    { type: 'triangle', ratio: 0.5, gain: 0.3 },
    { type: 'sawtooth', ratio: 2, gain: 0.12, detune: 4 },
  ],
  // Basso synth: fondamentale + sub + armonica filtrata.
  bass: [
    { type: 'triangle', ratio: 1, gain: 1 },
    { type: 'sine', ratio: 0.5, gain: 0.55 },
    { type: 'sawtooth', ratio: 1, gain: 0.22, detune: 3 },
    { type: 'square', ratio: 2, gain: 0.07 },
  ],
};

/** Tempo di attacco (secondi) per timbro. */
export const TIMBRE_ATTACK: Record<PianoTimbre, number> = {
  grand: 0.008,
  electric: 0.01,
  bright: 0.006,
  organ: 0.012,
  strings: 0.09,
  bass: 0.008,
};

/** Rilascio (secondi) per timbro. */
export const TIMBRE_RELEASE: Record<PianoTimbre, number> = {
  grand: 0.45,
  electric: 0.5,
  bright: 0.3,
  organ: 0.12,
  strings: 0.7,
  bass: 0.16,
};

interface ActiveVoice {
  oscillators: OscillatorNode[];
  gain: GainNode;
  /** Detune base (cents) degli oscillatori per il pitch bend. */
  baseDetunes: number[];
}

export class PianoSynth {
  private voices = new Map<number, ActiveVoice>();
  private volumeGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private shaper: WaveShaperNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbSend: GainNode | null = null;
  private reverbWet: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private delayWet: GainNode | null = null;

  private timbre: PianoTimbre = 'grand';
  private volume = 0.7;
  private cutoff = 6500;
  private resonance = 1.2;
  private reverbAmount = 0.22;
  private delayAmount = 0.12;
  private pitchBendCents = 0;
  private modulation = 0;
  private distortion = 0;
  private appliedDistortionCurve = -1;
  private sustained = new Set<number>();

  constructor(private readonly engine: DJEngine) {}

  private get ctx(): AudioContext {
    return this.engine.getContext();
  }

  /** Costruisce la catena master (una sola volta). */
  private ensureChain(): GainNode {
    if (this.volumeGain) return this.volumeGain;
    const ctx = this.ctx;

    const volumeGain = ctx.createGain();
    volumeGain.gain.value = this.volume;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = this.cutoff;
    filter.Q.value = this.resonance;

    const shaper = ctx.createWaveShaper();
    shaper.oversample = '2x';

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.ratio.value = 3;

    // Dry: lowpass → waveshaper (overdrive/distorsione) → compressor.
    volumeGain.connect(filter);
    filter.connect(shaper);
    shaper.connect(compressor);
    this.shaper = shaper;
    this.applyDistortionCurve();

    // Riverbero: due linee di delay con feedback e damping.
    const reverbSend = ctx.createGain();
    reverbSend.gain.value = this.reverbAmount * 0.5;
    const reverbWet = ctx.createGain();
    reverbWet.gain.value = 1;
    reverbWet.connect(compressor);
    const reverbTaps: Array<{ time: number; feedback: number; damp: number; pan: number }> = [
      { time: 0.089, feedback: 0.62, damp: 4200, pan: -0.6 },
      { time: 0.127, feedback: 0.58, damp: 3400, pan: 0.6 },
      { time: 0.211, feedback: 0.5, damp: 2800, pan: 0.1 },
    ];
    for (const tap of reverbTaps) {
      const delay = ctx.createDelay(1.2);
      delay.delayTime.value = tap.time;
      const fb = ctx.createGain();
      fb.gain.value = tap.feedback;
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = tap.damp;
      const panner = ctx.createStereoPanner();
      panner.pan.value = tap.pan;
      filter.connect(delay);
      delay.connect(damp);
      damp.connect(fb);
      fb.connect(delay);
      damp.connect(panner);
      panner.connect(reverbWet);
    }

    // Delay: linea con feedback filtrato.
    const delaySend = ctx.createGain();
    delaySend.gain.value = this.delayAmount * 0.5;
    const delayLine = ctx.createDelay(1.5);
    delayLine.delayTime.value = 0.32;
    const delayFb = ctx.createGain();
    delayFb.gain.value = 0.36;
    const delayDamp = ctx.createBiquadFilter();
    delayDamp.type = 'lowpass';
    delayDamp.frequency.value = 3200;
    const delayWet = ctx.createGain();
    delayWet.gain.value = 0.75;
    filter.connect(delaySend);
    delaySend.connect(delayLine);
    delayLine.connect(delayDamp);
    delayDamp.connect(delayFb);
    delayFb.connect(delayLine);
    delayDamp.connect(delayWet);
    delayWet.connect(compressor);

    compressor.connect(this.engine.getMasterInput());

    this.volumeGain = volumeGain;
    this.filter = filter;
    this.shaper = shaper;
    this.compressor = compressor;
    this.reverbSend = reverbSend;
    this.reverbWet = reverbWet;
    this.delaySend = delaySend;
    this.delayWet = delayWet;
    return volumeGain;
  }

  private get out(): GainNode {
    return this.ensureChain();
  }

  /* ---------------- Parametri ---------------- */

  setTimbre(timbre: PianoTimbre): void {
    this.timbre = timbre;
  }

  getTimbre(): PianoTimbre {
    return this.timbre;
  }

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1.2, value));
    if (this.volumeGain) {
      this.volumeGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  /** CUTOFF del filtro lowpass master in Hz (300..14000). */
  setCutoff(hz: number): void {
    this.cutoff = Math.max(300, Math.min(14000, hz));
    if (this.filter) {
      this.filter.frequency.setTargetAtTime(this.cutoff, this.ctx.currentTime, 0.02);
    }
  }

  /** RISONANZA del filtro master (0.1..20). */
  setResonance(q: number): void {
    this.resonance = Math.max(0.1, Math.min(20, q));
    if (this.filter) {
      this.filter.Q.setTargetAtTime(this.resonance, this.ctx.currentTime, 0.02);
    }
  }

  /** Riverbero 0..1. */
  setReverb(amount: number): void {
    this.reverbAmount = Math.max(0, Math.min(1, amount));
    if (this.reverbSend) {
      this.reverbSend.gain.setTargetAtTime(this.reverbAmount * 0.5, this.ctx.currentTime, 0.03);
    }
  }

  /** Delay 0..1. */
  setDelay(amount: number): void {
    this.delayAmount = Math.max(0, Math.min(1, amount));
    if (this.delaySend) {
      this.delaySend.gain.setTargetAtTime(this.delayAmount * 0.5, this.ctx.currentTime, 0.03);
    }
  }

  /** Pitch bend in cents (-200..+200). */
  setPitchBend(cents: number): void {
    this.pitchBendCents = Math.max(-200, Math.min(200, cents));
    if (this.voices.size === 0) return;
    const now = this.ctx.currentTime;
    for (const voice of this.voices.values()) {
      voice.oscillators.forEach((osc, index) => {
        osc.detune.setTargetAtTime((voice.baseDetunes[index] ?? 0) + this.pitchBendCents, now, 0.012);
      });
    }
  }

  /** Modulazione (vibrato) 0..1. */
  setModulation(amount: number): void {
    this.modulation = Math.max(0, Math.min(1, amount));
  }

  /** Overdrive / distorsione WaveShaper (0 = pulito, 1 = fuzz massimo). */
  setDistortion(amount: number): void {
    this.distortion = Math.max(0, Math.min(1, amount));
    this.applyDistortionCurve();
  }

  private applyDistortionCurve(): void {
    const shaper = this.shaper;
    if (!shaper) return;
    // Evita di riassegnare la curva a ogni micro-movimento del dito.
    if (shaper.curve && Math.abs(this.distortion - this.appliedDistortionCurve) < 0.012) return;
    const n = 1024;
    const curve = new Float32Array(n);
    const k = this.distortion * 110;
    if (k < 0.001) {
      for (let i = 0; i < n; i += 1) curve[i] = (i * 2) / (n - 1) - 1;
    } else {
      for (let i = 0; i < n; i += 1) {
        const x = (i * 2) / (n - 1) - 1;
        curve[i] = ((3 + k) * x * 20 * Math.PI) / 180 / (Math.PI + k * Math.abs(x));
      }
    }
    shaper.curve = curve;
    this.appliedDistortionCurve = this.distortion;
  }

  setSustain(enabled: boolean): void {
    if (!enabled) {
      for (const midi of Array.from(this.sustained)) {
        this.releaseVoice(midi);
      }
      this.sustained.clear();
    }
  }

  /** Frequenza in Hz da nota MIDI. */
  static midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  /* ---------------- Creazione voce ---------------- */

  private buildVoice(
    midi: number,
    when: number,
    velocity: number,
    timbre: PianoTimbre,
  ): { oscillators: OscillatorNode[]; partialGains: GainNode[]; voiceFilter: BiquadFilterNode; env: GainNode } {
    const ctx = this.ctx;
    const freq = PianoSynth.midiToFreq(midi);
    const partials = TIMBRES[timbre];

    const env = ctx.createGain();
    const voiceFilter = ctx.createBiquadFilter();
    voiceFilter.type = 'lowpass';
    const baseCutoff = timbre === 'bass' ? Math.min(1400, freq * 6) : Math.min(13000, freq * 9);
    voiceFilter.frequency.value = baseCutoff;
    voiceFilter.Q.value = timbre === 'bass' ? 2.5 : 0.4;
    voiceFilter.connect(env);
    env.connect(this.out);

    const oscillators: OscillatorNode[] = [];
    const partialGains: GainNode[] = [];
    const baseDetunes: number[] = [];

    for (const partial of partials) {
      const osc = ctx.createOscillator();
      osc.type = partial.type;
      osc.frequency.value = freq * partial.ratio;
      const detune = (partial.detune ?? 0) + this.pitchBendCents;
      osc.detune.value = detune;
      baseDetunes.push(partial.detune ?? 0);
      const partialGain = ctx.createGain();
      partialGain.gain.value = partial.gain;
      osc.connect(partialGain);
      partialGain.connect(voiceFilter);
      osc.start(when);
      oscillators.push(osc);
      partialGains.push(partialGain);
    }

    // Modulation: LFO vibrato condiviso per la voce.
    if (this.modulation > 0.001) {
      const depthCents = this.modulation * 55;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 5.4;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = depthCents;
      lfo.connect(lfoGain);
      for (const osc of oscillators) lfoGain.connect(osc.detune);
      lfo.start(when);
      oscillators.push(lfo);
      // Il LFO non ha detune base: allinea l'array baseDetunes.
      baseDetunes.push(0);
    }

    // Envelope ADSR semplificato.
    const attack = TIMBRE_ATTACK[timbre];
    const peak = (timbre === 'bass' ? 0.3 : 0.22) * velocity;
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + attack);
    if (timbre === 'strings' || timbre === 'organ') {
      // Timbri sostenuti: nessun decadimento pronunciato.
      env.gain.setTargetAtTime(peak * 0.85, when + attack, 0.25);
    } else {
      env.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.55), when + attack + 0.3);
      env.gain.setTargetAtTime(peak * 0.38, when + attack + 0.3, timbre === 'bass' ? 0.25 : 0.6);
    }

    // Salva i detune base sulla voce tramite array temporaneo sul filtro.
    (voiceFilter as BiquadFilterNode & { __baseDetunes?: number[] }).__baseDetunes = baseDetunes;
    return { oscillators, partialGains, voiceFilter, env };
  }

  /** Avvia una nota tenuta (noteOn/noteOff). */
  noteOn(midi: number, velocity = 0.8, timbreOverride?: PianoTimbre): void {
    this.releaseVoice(midi);
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const timbre = timbreOverride ?? this.timbre;
    const { oscillators, voiceFilter, env } = this.buildVoice(midi, now, velocity, timbre);
    const baseDetunes = (voiceFilter as BiquadFilterNode & { __baseDetunes?: number[] }).__baseDetunes ?? [];
    this.voices.set(midi, { oscillators, gain: env, baseDetunes });
  }

  /** Rilascia una nota (rispetta il sustain se attivo). */
  releaseNote(midi: number): void {
    if (this.isSustained(midi)) return;
    this.releaseVoice(midi);
  }

  isSustained(midi: number): boolean {
    return this.sustained.has(midi);
  }

  markSustained(midi: number): void {
    this.sustained.add(midi);
  }

  unmarkSustained(midi: number): void {
    this.sustained.delete(midi);
  }

  private releaseVoice(midi: number): void {
    const voice = this.voices.get(midi);
    if (!voice) return;
    this.voices.delete(midi);
    const now = this.ctx.currentTime;
    const { gain, oscillators } = voice;
    gain.gain.cancelScheduledValues(now);
    try {
      gain.gain.setTargetAtTime(0.0001, now, 0.08);
    } catch {
      // ignorato
    }
    const stopAt = now + 0.6;
    for (const osc of oscillators) {
      try {
        osc.stop(stopAt);
      } catch {
        // gia fermo
      }
    }
  }

  /* ---------------- Note programmate ---------------- */

  /**
   * Nota one-shot programmata all'istante `when` (AudioContext time) con
   * durata `duration` in secondi. Non entra in `voices` (si auto-rilascia).
   */
  playAt(
    midi: number,
    when: number,
    duration: number,
    velocity = 0.75,
    timbreOverride?: PianoTimbre,
  ): void {
    const ctx = this.ctx;
    const start = Math.max(when, ctx.currentTime);
    const timbre = timbreOverride ?? this.timbre;
    const { oscillators, voiceFilter, env } = this.buildVoice(midi, start, velocity, timbre);
    const dur = Math.max(0.04, duration);
    const end = start + dur;
    const release = TIMBRE_RELEASE[timbre];
    const floor = 0.0001;
    env.gain.cancelScheduledValues(end);
    // Rilascio morbido dopo la durata.
    env.gain.setTargetAtTime(floor, end, release * 0.28);
    const stopAt = end + release + 0.15;
    // Pulizia: stop oscillator e disconnessione nodi.
    for (const osc of oscillators) {
      try {
        osc.stop(stopAt);
      } catch {
        // ignorato
      }
    }
    window.setTimeout(() => {
      try {
        env.disconnect();
        voiceFilter.disconnect();
      } catch {
        // ignorato
      }
    }, Math.max(0, (stopAt - ctx.currentTime) * 1000) + 80);
  }

  /** Accordo programmato: note simultanee all'istante `when`. */
  playChordAt(
    midis: number[],
    when: number,
    duration: number,
    velocity = 0.7,
    timbreOverride?: PianoTimbre,
  ): void {
    const perNote = velocity / Math.sqrt(Math.max(1, midis.length));
    for (const midi of midis) this.playAt(midi, when, duration, perNote, timbreOverride);
  }

  /** One-shot immediato: nota con durata fissa. */
  playNote(midi: number, duration: number, velocity = 0.7, timbreOverride?: PianoTimbre): void {
    const ctx = this.ctx;
    this.playAt(midi, ctx.currentTime, duration, velocity, timbreOverride);
  }

  /** Accordo immediato. */
  playChord(midis: number[], duration: number, velocity = 0.7, timbreOverride?: PianoTimbre): void {
    const ctx = this.ctx;
    this.playChordAt(midis, ctx.currentTime, duration, velocity, timbreOverride);
  }

  allNotesOff(): void {
    for (const midi of Array.from(this.voices.keys())) {
      this.releaseVoice(midi);
    }
    this.voices.clear();
    this.sustained.clear();
  }

  get activeNoteCount(): number {
    return this.voices.size;
  }
}
