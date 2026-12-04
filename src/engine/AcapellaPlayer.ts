import type { DJEngine } from './DJEngine';
import { VocalSpatialChain } from './VocalSpatialChain';
import { clampPlaybackRate, type VocalPadSource } from './vocalPads';

/**
 * Lettore acapella professionale per gli 8 Pad Coriste.
 *
 * Time-stretch reale: ogni pad usa un HTMLAudioElement con
 * `preservesPitch = true` e `playbackRate = deckBpm / sampleBpm`.
 * Il pitch indipendente dal tempo è ottenuto con un piccolo AudioWorklet
 * granulare (blob URL, nessun asset esterno): se il browser non lo supporta
 * il controllo PITCH ripiega sulla modalità vinyl (rate + pitch).
 *
 * Tutto il banco confluisce nella catena condivisa Echo 3/16 + Space Reverb.
 */

const PITCH_WORKLET_SOURCE = String.raw`
class VocalPitchShifter extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{
      name: 'pitch',
      defaultValue: 1,
      minValue: 0.25,
      maxValue: 4,
      automationRate: 'k-rate',
    }];
  }

  constructor() {
    super();
    this.size = 1 << 16;
    this.mask = this.size - 1;
    this.buffers = [new Float32Array(this.size), new Float32Array(this.size)];
    this.write = 0;
    this.phase = 0;
    this.maxDelay = Math.max(256, Math.round(sampleRate * 0.075));
  }

  read(buffer, position) {
    let p = position;
    if (p < 0) p += this.size;
    const i0 = Math.floor(p) & this.mask;
    const i1 = (i0 + 1) & this.mask;
    const frac = p - Math.floor(p);
    return buffer[i0] * (1 - frac) + buffer[i1] * frac;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!output || output.length === 0) return true;

    const channels = output.length;
    const frames = output[0].length;
    const pitch = Math.max(0.25, Math.min(4, parameters.pitch[0] || 1));
    const delta = 1 - pitch;
    const D = this.maxDelay;
    const bypass = Math.abs(pitch - 1) < 0.002;
    const halfD = D * 0.5;

    for (let i = 0; i < frames; i += 1) {
      const writeIndex = this.write & this.mask;
      for (let c = 0; c < channels; c += 1) {
        const inChannel = input && input[c] ? input[c] : null;
        this.buffers[c][writeIndex] = inChannel ? inChannel[i] : 0;
      }

      if (bypass) {
        for (let c = 0; c < channels; c += 1) {
          const inChannel = input && input[c] ? input[c] : null;
          output[c][i] = inChannel ? inChannel[i] : 0;
        }
      } else {
        const d1 = this.phase;
        const d2 = (this.phase + halfD) % D;
        const w1 = Math.sin(Math.PI * (d1 / D));
        const w2 = Math.sin(Math.PI * (d2 / D));
        const gain1 = w1 * w1;
        const gain2 = w2 * w2;
        const norm = 1 / (gain1 + gain2 + 1e-6);
        for (let c = 0; c < channels; c += 1) {
          const read1 = this.read(this.buffers[c], this.write - d1);
          const read2 = this.read(this.buffers[c], this.write - d2);
          output[c][i] = (read1 * gain1 + read2 * gain2) * norm;
        }
      }

      this.write = (this.write + 1) % this.size;
      this.phase += delta;
      if (this.phase >= D) this.phase -= D;
      else if (this.phase < 0) this.phase += D;
    }
    return true;
  }
}
registerProcessor('vocal-pitch-shifter', VocalPitchShifter);
`;

interface PadRuntime {
  element: HTMLAudioElement;
  gain: GainNode;
  source: MediaElementAudioSourceNode;
}

export interface AcapellaPlayerCallbacks {
  onPadEnded?: (index: number) => void;
}

export class AcapellaPlayer {
  private readonly engine: DJEngine;
  private sources: Record<number, VocalPadSource>;
  private readonly callbacks: AcapellaPlayerCallbacks;
  private readonly pads = new Map<number, PadRuntime>();
  private padBus: GainNode | null = null;
  private chain: VocalSpatialChain | null = null;
  private pitchNode: AudioWorkletNode | null = null;
  private graphPromise: Promise<void> | null = null;
  private bpm = 128;
  private loop = true;
  private pitchSemitones = 0;
  private echo = 0.34;
  private reverb = 0.42;
  private activeIndex: number | null = null;
  private pitchLocked = true;

  constructor(
    engine: DJEngine,
    sources: Record<number, VocalPadSource>,
    callbacks: AcapellaPlayerCallbacks = {},
  ) {
    this.engine = engine;
    this.sources = sources;
    this.callbacks = callbacks;
  }

  setSources(sources: Record<number, VocalPadSource>): void {
    this.sources = sources;
    if (this.activeIndex !== null) this.stopPad(this.activeIndex);
  }

  getActiveIndex(): number | null {
    return this.activeIndex;
  }

  setBpm(bpm: number): void {
    if (!Number.isFinite(bpm) || bpm <= 0) return;
    this.bpm = bpm;
    this.chain?.setBpm(bpm);
    this.refreshPlaybackRates();
  }

  setLoop(loop: boolean): void {
    this.loop = loop;
    this.pads.forEach((pad) => {
      pad.element.loop = loop;
    });
  }

  setPitch(semitones: number): void {
    this.pitchSemitones = Math.max(-12, Math.min(12, semitones));
    if (this.pitchNode) {
      const param = this.pitchNode.parameters.get('pitch');
      const ratio = Math.pow(2, this.pitchSemitones / 12);
      param?.setTargetAtTime(ratio, this.engine.getContext().currentTime, 0.02);
    }
    this.refreshPlaybackRates();
  }

  setEcho(amount: number): void {
    this.echo = Math.max(0, Math.min(1, amount));
    this.chain?.setEcho(this.echo);
  }

  setReverb(amount: number): void {
    this.reverb = Math.max(0, Math.min(1, amount));
    this.chain?.setReverb(this.reverb);
  }

  isPitchLocked(): boolean {
    return this.pitchLocked;
  }

  private async ensureGraph(): Promise<void> {
    if (this.padBus) return;
    if (this.graphPromise) return this.graphPromise;

    this.graphPromise = (async () => {
      const ctx = this.engine.getContext();
      const chain = new VocalSpatialChain(ctx, this.engine.getMasterInput(), {
        bpm: this.bpm,
        echo: this.echo,
        reverb: this.reverb,
      });
      const padBus = ctx.createGain();
      padBus.gain.value = 0.9;

      // Pitch shifter granulare via AudioWorklet (blob → nessun problema CORS
      // né con Electron file://). Se fallisce, PITCH usa il rate del media.
      try {
        const workletUrl = URL.createObjectURL(
          new Blob([PITCH_WORKLET_SOURCE], { type: 'application/javascript' }),
        );
        try {
          await ctx.audioWorklet.addModule(workletUrl);
        } finally {
          URL.revokeObjectURL(workletUrl);
        }
        const pitchNode = new AudioWorkletNode(ctx, 'vocal-pitch-shifter', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [2],
        });
        padBus.connect(pitchNode);
        pitchNode.connect(chain.input);
        pitchNode.parameters.get('pitch')?.setValueAtTime(
          Math.pow(2, this.pitchSemitones / 12),
          ctx.currentTime,
        );
        this.pitchNode = pitchNode;
        this.pitchLocked = true;
      } catch {
        padBus.connect(chain.input);
        this.pitchNode = null;
        this.pitchLocked = false;
      }

      this.chain = chain;
      this.padBus = padBus;
    })();

    try {
      await this.graphPromise;
    } finally {
      this.graphPromise = null;
    }
  }

  private ensurePad(index: number): PadRuntime | null {
    const existing = this.pads.get(index);
    if (existing) return existing;
    if (!this.padBus) return null;
    const ctx = this.engine.getContext();
    const element = new Audio();
    element.preload = 'auto';
    element.loop = this.loop;
    // Requisito time-stretch: il pitch resta intatto quando cambia il BPM.
    element.preservesPitch = true;
    element.addEventListener('ended', () => {
      if (this.activeIndex !== index) return;
      this.activeIndex = null;
      this.callbacks.onPadEnded?.(index);
    });
    const source = ctx.createMediaElementSource(element);
    const gain = ctx.createGain();
    gain.gain.value = 0.9;
    source.connect(gain);
    gain.connect(this.padBus);
    const runtime: PadRuntime = { element, gain, source };
    this.pads.set(index, runtime);
    return runtime;
  }

  async playPad(index: number): Promise<boolean> {
    const source = this.sources[index];
    if (!source) return false;
    await this.engine.unlock();
    await this.ensureGraph();
    const pad = this.ensurePad(index);
    if (!pad) return false;

    if (this.activeIndex === index && !pad.element.paused) {
      this.stopPad(index);
      return false;
    }
    this.stopAll();

    pad.element.src = source.url;
    pad.element.loop = this.loop;
    this.applyPlaybackRate(pad, source);
    const ctx = this.engine.getContext();
    const now = ctx.currentTime;
    pad.gain.gain.cancelScheduledValues(now);
    pad.gain.gain.setValueAtTime(0.9, now);

    try {
      pad.element.currentTime = 0;
    } catch {
      // Alcuni browser non consentono currentTime prima dei metadata.
    }
    try {
      await pad.element.play();
    } catch {
      return false;
    }
    this.activeIndex = index;
    return true;
  }

  stopPad(index: number): void {
    const pad = this.pads.get(index);
    if (!pad) return;
    try {
      pad.element.pause();
      pad.element.currentTime = 0;
    } catch {
      // media non ancora pronto
    }
    if (this.activeIndex === index) this.activeIndex = null;
  }

  stopAll(): void {
    this.pads.forEach((_pad, index) => this.stopPad(index));
    this.activeIndex = null;
  }

  private applyPlaybackRate(pad: PadRuntime, source: VocalPadSource): void {
    // Time-stretch reale a BPM: preservesPitch mantiene la tonalità.
    const tempoRatio = this.bpm / Math.max(40, Math.min(240, source.sampleBpm || this.bpm));
    if (this.pitchNode) {
      pad.element.preservesPitch = true;
      pad.element.playbackRate = clampPlaybackRate(tempoRatio);
    } else {
      // Fallback senza AudioWorklet: pitch "vinyl" (tempo + tonalità).
      const pitchRatio = Math.pow(2, this.pitchSemitones / 12);
      pad.element.preservesPitch = this.pitchSemitones === 0;
      pad.element.playbackRate = clampPlaybackRate(tempoRatio * pitchRatio);
    }
  }

  private refreshPlaybackRates(): void {
    this.pads.forEach((pad, index) => {
      const source = this.sources[index];
      if (!source) return;
      this.applyPlaybackRate(pad, source);
    });
  }

  dispose(): void {
    this.stopAll();
    this.pads.forEach((pad) => {
      try {
        pad.source.disconnect();
      } catch {
        // già scollegato
      }
      try {
        pad.gain.disconnect();
      } catch {
        // già scollegato
      }
      pad.element.src = '';
    });
    this.pads.clear();
    this.pitchNode?.disconnect();
    this.pitchNode = null;
    this.padBus?.disconnect();
    this.padBus = null;
    this.chain?.dispose();
    this.chain = null;
  }
}
