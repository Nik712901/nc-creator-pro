import type { DJEngine } from './DJEngine';

export type SamplerId =
  | 'kick'
  | 'kickHard'
  | 'kickSnare'
  | 'kickClap'
  | 'hihat1'
  | 'hihat2'
  | 'hihat3'
  | 'hihat4'
  | 'synth1'
  | 'synth2'
  | 'synth3'
  | 'synthMelo'
  | 'airhorn'
  | 'vox'
  | 'siren'
  | 'clap'
  | 'riser'
  | 'drop'
  | 'spin'
  | 'laser';

const NOISE_SECONDS = 1;

export class SamplerEngine {
  private noiseBuffer: AudioBuffer | null = null;

  constructor(private readonly engine: DJEngine) {}

  private get ctx(): AudioContext {
    return this.engine.getContext();
  }

  private get out(): AudioNode {
    return this.engine.getMasterInput();
  }

  private noise(): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const ctx = this.ctx;
    const length = Math.floor(ctx.sampleRate * NOISE_SECONDS);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private noiseBurst(when: number, duration: number, type: BiquadFilterType, frequency: number, peak: number): void {
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.noise();
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(peak, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    source.start(when);
    source.stop(when + duration + 0.05);
  }

  private kick(when: number, startFreq: number, endFreq: number, peak: number, decay: number): void {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, when);
    osc.frequency.exponentialRampToValueAtTime(endFreq, when + decay * 0.6);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + decay);
    osc.connect(gain);
    gain.connect(this.out);
    osc.start(when);
    osc.stop(when + decay + 0.05);
  }

  private synth(when: number, frequency: number, type: OscillatorType, duration: number, cutoff: number): void {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(200, cutoff / 6), when + duration);
    filter.Q.value = 6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.28, when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  /** Glide di un oscillatore (riser, siren, laser, airhorn). */
  private sweep(
    when: number,
    from: number,
    to: number,
    type: OscillatorType,
    duration: number,
    peak: number,
  ): void {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, from), when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), when + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.02, peak), when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain);
    gain.connect(this.out);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  /** Rumore con filtro che spazza (riser / drop / spin). */
  private noiseSweep(
    when: number,
    duration: number,
    from: number,
    to: number,
    peak: number,
    type: BiquadFilterType = 'bandpass',
  ): void {
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.noise();
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = 2.2;
    filter.frequency.setValueAtTime(Math.max(60, from), when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, to), when + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.02, peak), when + duration * 0.82);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    source.start(when);
    source.stop(when + duration + 0.05);
  }

  play(id: SamplerId): void {
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.01;

    switch (id) {
      case 'kick':
        this.kick(now, 150, 45, 0.9, 0.35);
        break;
      case 'kickHard':
        this.kick(now, 190, 38, 1.1, 0.45);
        this.noiseBurst(now, 0.04, 'highpass', 4000, 0.35);
        break;
      case 'kickSnare':
        this.kick(now, 220, 140, 0.45, 0.12);
        this.noiseBurst(now, 0.18, 'bandpass', 1800, 0.5);
        break;
      case 'kickClap':
        this.noiseBurst(now, 0.06, 'bandpass', 1200, 0.45);
        this.noiseBurst(now + 0.02, 0.06, 'bandpass', 1400, 0.4);
        this.noiseBurst(now + 0.04, 0.12, 'bandpass', 1600, 0.5);
        break;
      case 'hihat1':
        this.noiseBurst(now, 0.06, 'highpass', 7000, 0.45);
        break;
      case 'hihat2':
        this.noiseBurst(now, 0.09, 'highpass', 8000, 0.4);
        break;
      case 'hihat3':
        this.noiseBurst(now, 0.14, 'highpass', 9000, 0.38);
        break;
      case 'hihat4':
        this.noiseBurst(now, 0.22, 'highpass', 10000, 0.36);
        break;
      case 'synth1':
        this.synth(now, 261.63, 'sawtooth', 0.45, 3200);
        break;
      case 'synth2':
        this.synth(now, 329.63, 'square', 0.5, 2600);
        break;
      case 'synth3':
        this.synth(now, 392.0, 'triangle', 0.55, 2200);
        break;
      case 'synthMelo':
        this.synth(now, 523.25, 'sawtooth', 0.2, 3000);
        this.synth(now + 0.16, 659.25, 'sawtooth', 0.2, 3000);
        this.synth(now + 0.32, 783.99, 'sawtooth', 0.3, 3200);
        break;
      case 'airhorn':
        this.sweep(now, 240, 320, 'sawtooth', 0.55, 0.42);
        this.sweep(now + 0.05, 242, 318, 'square', 0.5, 0.2);
        break;
      case 'vox':
        this.sweep(now, 180, 220, 'sawtooth', 0.6, 0.3);
        this.noiseBurst(now + 0.02, 0.35, 'bandpass', 900, 0.18);
        break;
      case 'siren':
        this.sweep(now, 420, 1350, 'triangle', 1.1, 0.34);
        this.sweep(now + 0.5, 1350, 500, 'triangle', 0.55, 0.28);
        break;
      case 'clap':
        this.noiseBurst(now, 0.05, 'bandpass', 1300, 0.4);
        this.noiseBurst(now + 0.035, 0.05, 'bandpass', 1500, 0.42);
        this.noiseBurst(now + 0.075, 0.06, 'bandpass', 1700, 0.38);
        this.noiseBurst(now + 0.12, 0.18, 'bandpass', 1900, 0.4);
        break;
      case 'riser':
        this.noiseSweep(now, 1.4, 300, 12000, 0.33, 'bandpass');
        this.sweep(now, 110, 880, 'sawtooth', 1.35, 0.12);
        break;
      case 'drop':
        this.kick(now, 170, 35, 1.1, 0.6);
        this.noiseBurst(now, 0.25, 'lowpass', 1200, 0.5);
        this.sweep(now, 900, 60, 'sawtooth', 0.7, 0.24);
        break;
      case 'spin':
        this.noiseSweep(now, 0.7, 1200, 9000, 0.24, 'highpass');
        this.sweep(now, 220, 880, 'square', 0.6, 0.12);
        break;
      case 'laser':
        this.sweep(now, 2600, 160, 'sawtooth', 0.28, 0.4);
        this.sweep(now + 0.03, 3200, 220, 'square', 0.22, 0.18);
        break;
      default:
        break;
    }
  }
}
