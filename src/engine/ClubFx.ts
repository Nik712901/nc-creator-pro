import type { DJEngine } from './DJEngine';

export type ClubFxId =
  | 'trance-riser'
  | 'house-pump'
  | 'techno-rumble'
  | 'euphoria-sweep'
  | 'sub-impact'
  | 'cosmic-echo'
  | 'acid-zap'
  | 'arena-crowd'
  | 'vinyl-brake'
  | 'trance-gate'
  | 'stutter'
  | 'white-noise'
  | 'disco-filter-sweep'
  | 'progressive-rise'
  | 'deep-sub-drop'
  | 'arena-stadium-reverb'
  | 'vinyl-spinback';

const NOISE_SECONDS = 2;

/**
 * Sintetizzatore Web Audio per gli effetti "club" del mixer.
 * Tutto viene generato in tempo reale: nessun campione esterno.
 */
export class ClubFxEngine {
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
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    return buffer;
  }

  private tone(
    when: number,
    from: number,
    to: number,
    type: OscillatorType,
    duration: number,
    peak: number,
    filter?: { type: BiquadFilterType; from: number; to: number; q?: number },
  ): void {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, from), when);
    if (to !== from) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), when + duration);
    }
    const gain = ctx.createGain();
    const attack = Math.min(0.02, duration * 0.12);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.02, peak), when + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    if (filter) {
      const biquad = ctx.createBiquadFilter();
      biquad.type = filter.type;
      biquad.Q.value = filter.q ?? 1;
      biquad.frequency.setValueAtTime(Math.max(40, filter.from), when);
      biquad.frequency.exponentialRampToValueAtTime(Math.max(40, filter.to), when + duration);
      osc.connect(biquad);
      biquad.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(this.out);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  private noiseSweep(
    when: number,
    duration: number,
    from: number,
    to: number,
    peak: number,
    type: BiquadFilterType = 'bandpass',
    q = 1.2,
  ): void {
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.noise();
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, from), when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), when + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.02, peak), when + duration * 0.75);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    source.start(when);
    source.stop(when + duration + 0.05);
  }

  private kick(when: number, from: number, to: number, peak: number, decay: number): void {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(from, when);
    osc.frequency.exponentialRampToValueAtTime(to, when + decay * 0.65);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + decay);
    osc.connect(gain);
    gain.connect(this.out);
    osc.start(when);
    osc.stop(when + decay + 0.05);
  }

  play(id: ClubFxId): void {
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.01;

    switch (id) {
      case 'trance-riser':
        this.noiseSweep(now, 1.5, 260, 12000, 0.32, 'bandpass', 1.6);
        this.tone(now, 110, 880, 'sawtooth', 1.45, 0.12, { type: 'lowpass', from: 400, to: 9000, q: 2 });
        break;
      case 'house-pump':
        this.kick(now, 165, 48, 0.95, 0.3);
        this.kick(now + 0.18, 165, 48, 0.8, 0.28);
        this.kick(now + 0.36, 165, 48, 0.65, 0.26);
        this.noiseSweep(now, 0.5, 1800, 500, 0.12, 'lowpass', 0.8);
        break;
      case 'techno-rumble':
        this.kick(now, 75, 30, 1, 0.9);
        this.noiseSweep(now, 0.95, 90, 45, 0.3, 'lowpass', 1.1);
        this.tone(now, 42, 28, 'sine', 0.95, 0.3);
        break;
      case 'euphoria-sweep':
        this.tone(now, 220, 1760, 'sawtooth', 1.15, 0.16, { type: 'bandpass', from: 500, to: 9000, q: 3 });
        this.tone(now + 0.04, 277, 2217, 'sawtooth', 1.1, 0.1);
        break;
      case 'sub-impact':
        this.kick(now, 95, 26, 1.15, 0.95);
        this.noiseSweep(now, 0.35, 900, 120, 0.35, 'lowpass', 0.9);
        break;
      case 'cosmic-echo':
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, index) => {
          this.tone(now + index * 0.16, freq, freq, 'sine', 0.45, 0.2);
          this.tone(now + index * 0.16 + 0.08, freq * 1.5, freq * 1.5, 'triangle', 0.3, 0.07);
        });
        break;
      case 'acid-zap':
        this.tone(now, 1800, 120, 'sawtooth', 0.3, 0.32, { type: 'lowpass', from: 4200, to: 180, q: 12 });
        this.tone(now + 0.02, 2400, 220, 'square', 0.24, 0.12, { type: 'lowpass', from: 5200, to: 240, q: 9 });
        break;
      case 'arena-crowd':
        this.noiseSweep(now, 1.4, 600, 1600, 0.24, 'bandpass', 0.6);
        this.noiseSweep(now + 0.08, 1.2, 1400, 700, 0.14, 'bandpass', 0.8);
        break;
      case 'vinyl-brake':
        this.tone(now, 640, 45, 'sawtooth', 0.65, 0.2, { type: 'lowpass', from: 3600, to: 300, q: 3 });
        this.noiseSweep(now, 0.65, 2600, 300, 0.14, 'lowpass', 1);
        break;
      case 'trance-gate':
        for (let i = 0; i < 8; i += 1) {
          const t = now + i * 0.11;
          this.tone(t, 440, 440, 'sawtooth', 0.07, 0.14, { type: 'lowpass', from: 2600, to: 1800, q: 4 });
          this.tone(t, 554.37, 554.37, 'square', 0.07, 0.06);
        }
        break;
      case 'stutter':
        for (let i = 0; i < 8; i += 1) {
          const t = now + i * 0.075;
          this.noiseSweep(t, 0.055, 2200, 1200, 0.26 - i * 0.02, 'bandpass', 2.2);
          this.tone(t, 320, 320, 'square', 0.05, 0.08);
        }
        break;
      case 'white-noise':
        this.noiseSweep(now, 1, 8000, 6000, 0.3, 'highpass', 0.8);
        break;
      case 'disco-filter-sweep':
        this.noiseSweep(now, 0.9, 3200, 180, 0.34, 'bandpass', 1.4);
        this.tone(now, 220, 620, 'sawtooth', 0.8, 0.12, { type: 'lowpass', from: 2000, to: 1400, q: 2 });
        break;
      case 'progressive-rise':
        this.noiseSweep(now, 1.8, 220, 9000, 0.28, 'lowpass', 1.2);
        this.tone(now, 110, 880, 'sawtooth', 1.6, 0.11, { type: 'lowpass', from: 300, to: 8000, q: 2 });
        break;
      case 'deep-sub-drop':
        this.kick(now, 60, 24, 1.2, 1.0);
        this.tone(now, 30, 22, 'sine', 1.1, 0.4);
        this.noiseSweep(now, 0.6, 150, 40, 0.3, 'lowpass', 0.9);
        break;
      case 'arena-stadium-reverb':
        this.tone(now, 98, 98, 'sawtooth', 2.2, 0.16, { type: 'lowpass', from: 1200, to: 7000, q: 1.4 });
        this.noiseSweep(now, 1.6, 900, 2400, 0.2, 'bandpass', 0.7);
        break;
      case 'vinyl-spinback':
        this.tone(now, 700, 42, 'sawtooth', 0.8, 0.18, { type: 'lowpass', from: 3400, to: 320, q: 3 });
        this.noiseSweep(now, 0.8, 2800, 300, 0.16, 'lowpass', 1);
        break;
      default:
        break;
    }
  }

  /** Nota del Synth Spaziale: 0 = C4, 11 = B4. */
  note(semitone: number): void {
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.01;
    const frequency = 261.63 * Math.pow(2, semitone / 12);
    this.tone(now, frequency, frequency * 1.002, 'sawtooth', 0.42, 0.16, {
      type: 'lowpass',
      from: 4200,
      to: 900,
      q: 3,
    });
    this.tone(now, frequency / 2, frequency / 2, 'sine', 0.42, 0.1);
  }
}
