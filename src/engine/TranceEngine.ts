import type { DJEngine } from './DJEngine';

export type ArpDirection = 'up' | 'down' | 'updown' | 'random';
export type ArpRate = '1/8' | '1/16' | '1/16D';
export type ArpOctaves = 1 | 2 | 3;
export type TranceWaveform = 'supersaw' | 'sawtooth' | 'sine' | 'square' | 'triangle';

export interface ArpSettings {
  enabled: boolean;
  rate: ArpRate;
  direction: ArpDirection;
  octaves: ArpOctaves;
}

export interface VoiceHandle {
  release: (when?: number) => void;
  stopNow: () => void;
}

const DETUNE_OFFSETS = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1];
const TICK_MS = 25;
const LOOKAHEAD = 0.12;
const PING_PONG_FEEDBACK = 0.42;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Motore sonoro dedicato alla Neo-Trance / Melodic Techno.
 *
 * Segnale:
 *   voci SUPERSAW -> synthBus -> pumpGain (sidechain) -> dry -> out -> compressor -> master
 *   synthBus -> shimmerSend -> [riverbero convolutivo + ping-pong delay 3/16] -> shimmerWet -> out
 *
 * Il sidechain agisce solo sul percorso dry: la coda dello shimmer resta "aperta",
 * come nelle produzioni Trance classiche.
 */
export class TranceEngine {
  private readonly ctx: AudioContext;
  private readonly out: GainNode;
  private readonly comp: DynamicsCompressorNode;
  private readonly synthBus: GainNode;
  private readonly pumpGain: GainNode;
  private readonly dryGain: GainNode;
  private readonly shimmerSend: GainNode;
  private readonly shimmerWet: GainNode;
  private readonly convolver: ConvolverNode;
  private readonly delayL: DelayNode;
  private readonly delayR: DelayNode;
  private readonly feedbackL: GainNode;
  private readonly feedbackR: GainNode;
  private readonly merger: ChannelMergerNode;

  private detune = 45;
  private spread = 68;
  private pump = 45;
  private shimmer = 35;
  private cutoff = 3200;
  private resonance = 1.1;
  private attack = 0.006;
  private release = 0.14;
  private bpm = 128;

  private arp: ArpSettings = { enabled: false, rate: '1/16', direction: 'up', octaves: 2 };
  private heldNotes: number[] = [];
  private arpTimer: number | null = null;
  private arpNextTime = 0;
  private arpStep = 0;

  private readonly voices = new Set<VoiceHandle>();
  private readonly activeFilters = new Set<BiquadFilterNode>();
  private disposed = false;

  constructor(ctx: AudioContext, master: GainNode) {
    this.ctx = ctx;

    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -16;
    this.comp.knee.value = 14;
    this.comp.ratio.value = 4;
    this.comp.attack.value = 0.003;
    this.comp.release.value = 0.2;

    this.out = ctx.createGain();
    this.out.gain.value = 0.92;
    this.out.connect(this.comp);
    this.comp.connect(master);

    this.dryGain = ctx.createGain();
    this.dryGain.gain.value = 0.85;
    this.dryGain.connect(this.out);

    this.pumpGain = ctx.createGain();
    this.pumpGain.gain.value = 1;
    this.pumpGain.connect(this.dryGain);

    this.synthBus = ctx.createGain();
    this.synthBus.gain.value = 1;
    this.synthBus.connect(this.pumpGain);

    // --- Shimmer space: riverbero lungo + eco stereo ping-pong a 3/16 ---
    this.shimmerSend = ctx.createGain();
    this.shimmerSend.gain.value = 0;
    this.synthBus.connect(this.shimmerSend);

    this.convolver = ctx.createConvolver();
    this.convolver.buffer = this.createImpulse(3.4, 2.6);
    this.shimmerSend.connect(this.convolver);

    this.delayL = ctx.createDelay(2);
    this.delayR = ctx.createDelay(2);
    this.feedbackL = ctx.createGain();
    this.feedbackR = ctx.createGain();
    this.feedbackL.gain.value = PING_PONG_FEEDBACK;
    this.feedbackR.gain.value = PING_PONG_FEEDBACK;
    this.merger = ctx.createChannelMerger(2);

    this.shimmerSend.connect(this.delayL);
    this.delayL.connect(this.merger, 0, 0);
    this.delayL.connect(this.feedbackL);
    this.feedbackL.connect(this.delayR);
    this.delayR.connect(this.merger, 0, 1);
    this.delayR.connect(this.feedbackR);
    this.feedbackR.connect(this.delayL);

    this.shimmerWet = ctx.createGain();
    this.shimmerWet.gain.value = 0;
    this.convolver.connect(this.shimmerWet);
    this.merger.connect(this.shimmerWet);
    this.shimmerWet.connect(this.out);

    this.updateDelayTime();
  }

  // ---------------------------------------------------------------------------
  // Parametri
  // ---------------------------------------------------------------------------
  setDetune(value: number): void {
    this.detune = clamp(value, 0, 100);
  }

  setSpread(value: number): void {
    this.spread = clamp(value, 0, 100);
  }

  setPump(value: number): void {
    this.pump = clamp(value, 0, 100);
  }

  setShimmer(value: number): void {
    this.shimmer = clamp(value, 0, 100);
    const now = this.ctx.currentTime;
    const wet = this.shimmer / 100;
    this.shimmerSend.gain.setTargetAtTime(wet, now, 0.06);
    this.shimmerWet.gain.setTargetAtTime(wet * 0.75, now, 0.06);
  }

  setFilter(cutoff: number, resonance: number): void {
    this.cutoff = clamp(cutoff, 80, 20000);
    this.resonance = clamp(resonance, 0.1, 24);
    const now = this.ctx.currentTime;
    this.activeFilters.forEach((filter) => {
      filter.frequency.setTargetAtTime(this.cutoff, now, 0.02);
      filter.Q.setTargetAtTime(this.resonance, now, 0.02);
    });
  }

  setEnvelope(attack: number, release: number): void {
    this.attack = clamp(attack, 0.001, 1);
    this.release = clamp(release, 0.01, 2);
  }

  setBpm(bpm: number): void {
    if (!Number.isFinite(bpm) || bpm <= 0) return;
    this.bpm = clamp(bpm, 40, 220);
    this.updateDelayTime();
  }

  private updateDelayTime(): void {
    // 3/16 = ottavo puntato = 0.75 battiti
    const delay = clamp((60 / this.bpm) * 0.75, 0.02, 1.9);
    const now = this.ctx.currentTime;
    this.delayL.delayTime.setTargetAtTime(delay, now, 0.02);
    this.delayR.delayTime.setTargetAtTime(delay, now, 0.02);
  }

  // ---------------------------------------------------------------------------
  // Sidechain pumping (chiamato dal kick del sequencer)
  // ---------------------------------------------------------------------------
  triggerPump(when?: number): void {
    if (this.disposed || this.pump <= 0.5) return;
    const now = this.ctx.currentTime;
    const t = Math.max(when ?? now, now + 0.001);
    const depth = 1 - (this.pump / 100) * 0.88;
    const gain = this.pumpGain.gain;
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(Math.max(gain.value, 0.0001), t);
    gain.linearRampToValueAtTime(depth, t + 0.01);
    gain.linearRampToValueAtTime(1, t + 0.01 + 0.32);
  }

  // ---------------------------------------------------------------------------
  // SUPERSAW 7X
  // ---------------------------------------------------------------------------
  /** Nota sostenuta (tastiera): restituisce un handle per il rilascio. */
  startVoice(freq: number, velocity = 0.9): VoiceHandle {
    this.ensureRunning();
    return this.buildVoice(freq, this.ctx.currentTime + 0.003, velocity, null);
  }

  /** Nota a durata fissa (arp / sequencer). */
  playVoice(freq: number, when: number, duration: number, velocity = 0.8): void {
    this.ensureRunning();
    this.buildVoice(freq, when, velocity, Math.max(0.03, duration));
  }

  private ensureRunning(): void {
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private buildVoice(
    freq: number,
    when: number,
    velocity: number,
    duration: number | null,
  ): VoiceHandle {
    const ctx = this.ctx;
    const start = Math.max(when, ctx.currentTime + 0.002);
    const attack = Math.max(0.003, this.attack);
    const release = Math.max(0.03, this.release);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.cutoff, start);
    filter.Q.setValueAtTime(this.resonance, start);

    const amp = ctx.createGain();
    const peak = 0.3 * clamp(velocity, 0.05, 1);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.linearRampToValueAtTime(peak, start + attack);

    filter.connect(amp);
    amp.connect(this.synthBus);

    const detuneCents = (this.detune / 100) * 46;
    const panAmount = (this.spread / 100) * 0.95;
    const oscs: OscillatorNode[] = [];

    DETUNE_OFFSETS.forEach((offset) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      osc.detune.setValueAtTime(offset * detuneCents, start);

      const pan = ctx.createStereoPanner();
      pan.pan.setValueAtTime(offset * panAmount, start);

      const voiceGain = ctx.createGain();
      voiceGain.gain.value = 0.16;

      osc.connect(voiceGain);
      voiceGain.connect(pan);
      pan.connect(filter);

      osc.start(start);
      oscs.push(osc);
    });

    this.activeFilters.add(filter);

    let released = false;
    let finished = false;

    const cleanup = () => {
      if (finished) return;
      finished = true;
      this.activeFilters.delete(filter);
      this.voices.delete(handle);
      oscs.forEach((osc) => {
        try {
          osc.disconnect();
        } catch {
          /* noop */
        }
      });
      try {
        filter.disconnect();
        amp.disconnect();
      } catch {
        /* noop */
      }
    };

    const releaseAt = (at: number) => {
      if (released) return;
      released = true;
      const time = Math.max(at, ctx.currentTime);
      const stopAt = time + release + 0.04;
      const gain = amp.gain;
      // Mantiene il valore effettivo dell'envelope al momento del rilascio
      // (fondamentale per le note ad arpeggio programmate nel futuro).
      if (typeof gain.cancelAndHoldAtTime === 'function') {
        gain.cancelAndHoldAtTime(time);
      } else {
        gain.cancelScheduledValues(time);
        gain.setValueAtTime(peak, time);
      }
      gain.linearRampToValueAtTime(0.0001, time + release);
      oscs.forEach((osc) => {
        try {
          osc.stop(stopAt);
        } catch {
          /* noop */
        }
      });
      window.setTimeout(cleanup, Math.max(0, (stopAt - ctx.currentTime) * 1000) + 120);
    };

    const handle: VoiceHandle = {
      release: (at?: number) => releaseAt(at ?? ctx.currentTime),
      stopNow: () => {
        released = true;
        oscs.forEach((osc) => {
          try {
            osc.stop();
          } catch {
            /* noop */
          }
        });
        cleanup();
      },
    };

    oscs[0].onended = cleanup;
    this.voices.add(handle);

    if (duration !== null) releaseAt(start + duration);

    return handle;
  }

  // ---------------------------------------------------------------------------
  // TRANCE ARP
  // ---------------------------------------------------------------------------
  setArp(settings: Partial<ArpSettings>): void {
    const wasEnabled = this.arp.enabled;
    this.arp = { ...this.arp, ...settings };
    if (this.arp.enabled) {
      if (!wasEnabled) this.startArp();
    } else if (wasEnabled) {
      this.stopArp();
    }
  }

  setArpNotes(freqs: number[]): void {
    this.heldNotes = freqs.filter((freq) => Number.isFinite(freq) && freq > 0);
  }

  private startArp(): void {
    if (this.arpTimer !== null || this.disposed) return;
    this.arpNextTime = this.ctx.currentTime + 0.06;
    this.arpStep = 0;
    this.arpTimer = window.setInterval(() => this.arpTick(), TICK_MS);
  }

  private stopArp(): void {
    if (this.arpTimer !== null) {
      window.clearInterval(this.arpTimer);
      this.arpTimer = null;
    }
  }

  private arpStepDuration(): number {
    const beat = 60 / this.bpm;
    switch (this.arp.rate) {
      case '1/8':
        return beat / 2;
      case '1/16D':
        return beat * 0.375;
      case '1/16':
      default:
        return beat / 4;
    }
  }

  private nextArpFrequency(): number | null {
    const notes = this.heldNotes;
    if (notes.length === 0) return null;

    const sorted = [...notes].sort((a, b) => a - b);
    const octaves = clamp(Math.round(this.arp.octaves), 1, 3);
    const expanded: number[] = [];
    for (let octave = 0; octave < octaves; octave += 1) {
      const factor = Math.pow(2, octave);
      sorted.forEach((freq) => expanded.push(freq * factor));
    }

    if (this.arp.direction === 'random') {
      return expanded[Math.floor(Math.random() * expanded.length)];
    }

    let sequence = expanded;
    if (this.arp.direction === 'down') {
      sequence = [...expanded].reverse();
    } else if (this.arp.direction === 'updown') {
      const descending = [...expanded].reverse().slice(1, -1);
      sequence = descending.length > 0 ? [...expanded, ...descending] : [...expanded];
    }

    const freq = sequence[this.arpStep % sequence.length];
    return Number.isFinite(freq) ? freq : null;
  }

  private arpTick(): void {
    if (!this.arp.enabled || this.disposed) return;
    const now = this.ctx.currentTime;
    if (this.arpNextTime < now - 0.15) this.arpNextTime = now + 0.02;

    const stepDuration = this.arpStepDuration();
    while (this.arpNextTime < now + LOOKAHEAD) {
      const freq = this.nextArpFrequency();
      if (freq !== null) {
        this.playVoice(freq, this.arpNextTime, stepDuration * 0.9, 0.85);
      }
      this.arpNextTime += stepDuration;
      this.arpStep += 1;
    }
  }

  // ---------------------------------------------------------------------------
  // Utility
  // ---------------------------------------------------------------------------
  private createImpulse(seconds: number, decay: number): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(rate * seconds));
    const buffer = this.ctx.createBuffer(2, length, rate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i += 1) {
        const envelope = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * envelope;
      }
    }
    return buffer;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopArp();
    this.voices.forEach((voice) => voice.stopNow());
    this.voices.clear();
    this.activeFilters.clear();
    const nodes: AudioNode[] = [
      this.synthBus,
      this.pumpGain,
      this.dryGain,
      this.shimmerSend,
      this.shimmerWet,
      this.convolver,
      this.delayL,
      this.delayR,
      this.feedbackL,
      this.feedbackR,
      this.merger,
      this.out,
      this.comp,
    ];
    nodes.forEach((node) => {
      try {
        node.disconnect();
      } catch {
        /* noop */
      }
    });
  }
}

/** Crea il motore trance riusando il contesto audio e il master del DJ engine. */
export function createTranceEngine(engine: DJEngine): TranceEngine {
  return new TranceEngine(engine.getContext(), engine.getMasterInput());
}
