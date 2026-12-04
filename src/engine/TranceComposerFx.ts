import type { DJEngine } from './DJEngine';

export type TranceComposerFxId =
  | 'trance-horn'
  | 'uplift-arp'
  | 'angel-swell'
  | 'crystal-bell'
  | 'snare-roll'
  | 'rev-cymbal'
  | '808-sub-dive'
  | 'psy-zap';

const NOISE_SECONDS = 2;

/**
 * Effetti "Trance Composer" sintetizzati in tempo reale via Web Audio API.
 * Nessun campione esterno: tutto viene generato al volo.
 */
export class TranceComposerFxEngine {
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
    const attack = Math.min(0.03, duration * 0.15);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.02, peak), when + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    let node: AudioNode = osc;
    if (filter) {
      const biquad = ctx.createBiquadFilter();
      biquad.type = filter.type;
      biquad.Q.value = filter.q ?? 1;
      biquad.frequency.setValueAtTime(Math.max(40, filter.from), when);
      biquad.frequency.exponentialRampToValueAtTime(Math.max(40, filter.to), when + duration);
      osc.connect(biquad);
      node = biquad;
    }
    node.connect(gain);
    gain.connect(this.out);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  private noiseBurst(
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
    gain.gain.exponentialRampToValueAtTime(Math.max(0.02, peak), when + Math.min(0.02, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    source.start(when);
    source.stop(when + duration + 0.05);
  }

  play(id: TranceComposerFxId): void {
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.01;

    switch (id) {
      case 'trance-horn': {
        // Corno trance potente: supersaw stack con filtro che si apre
        [130.81, 196, 261.63].forEach((freq, i) => {
          this.tone(now, freq, freq * 1.01, 'sawtooth', 0.9, 0.18 - i * 0.03, {
            type: 'lowpass',
            from: 500,
            to: 5200,
            q: 2.5,
          });
          this.tone(now, freq * 1.003, freq * 1.015, 'square', 0.85, 0.07, {
            type: 'lowpass',
            from: 600,
            to: 4200,
            q: 1.8,
          });
        });
        this.noiseBurst(now, 0.35, 900, 2800, 0.08, 'bandpass', 0.8);
        break;
      }
      case 'uplift-arp': {
        // Arpeggio ascendente rapido, tipico uplift trance
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0, 2637.02];
        notes.forEach((freq, i) => {
          const t = now + i * 0.07;
          this.tone(t, freq, freq, 'sawtooth', 0.18, 0.14, {
            type: 'lowpass',
            from: 2200,
            to: 7000,
            q: 4,
          });
          this.tone(t, freq / 2, freq / 2, 'square', 0.16, 0.05);
        });
        break;
      }
      case 'angel-swell': {
        // Pad etereo che cresce con armoniche morbide
        [261.63, 329.63, 392.0, 523.25].forEach((freq, i) => {
          this.tone(now + i * 0.02, freq, freq * 1.01, 'sine', 1.8, 0.11, {
            type: 'lowpass',
            from: 600,
            to: 4200,
            q: 0.8,
          });
          this.tone(now + i * 0.02, freq * 2, freq * 2.01, 'triangle', 1.6, 0.035);
        });
        this.noiseBurst(now, 1.6, 1800, 5200, 0.05, 'bandpass', 0.5);
        break;
      }
      case 'crystal-bell': {
        // Campana cristallina con armoniche in decadimento
        const freqs = [1046.5, 2093.0, 3139.5, 4186.0];
        freqs.forEach((freq, i) => {
          const dur = 1.2 - i * 0.15;
          this.tone(now, freq, freq * 0.998, 'sine', dur, 0.16 / (i + 1));
        });
        this.tone(now, 523.25, 523.25, 'triangle', 0.9, 0.05);
        break;
      }
      case 'snare-roll': {
        // Rullata di snare che accelera
        const hits = 14;
        for (let i = 0; i < hits; i += 1) {
          const progress = i / (hits - 1);
          const interval = 0.12 - progress * 0.085;
          const t = now + i * interval;
          const peak = 0.08 + progress * 0.18;
          this.noiseBurst(t, 0.08, 1800, 5200, peak, 'bandpass', 1.4);
          this.tone(t, 180 - progress * 30, 90, 'triangle', 0.06, peak * 0.5);
        }
        break;
      }
      case 'rev-cymbal': {
        // Piatto reverse: rumore che cresce verso l'impatto
        const dur = 1.3;
        const ctx2 = this.ctx;
        const source = ctx2.createBufferSource();
        source.buffer = this.noise();
        const hp = ctx2.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(3000, now);
        hp.frequency.exponentialRampToValueAtTime(9000, now + dur);
        hp.Q.value = 0.7;
        const gain = ctx2.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.32, now + dur * 0.92);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        source.connect(hp);
        hp.connect(gain);
        gain.connect(this.out);
        source.start(now);
        source.stop(now + dur + 0.05);
        // piccolo crash finale
        this.noiseBurst(now + dur * 0.92, 0.25, 6000, 4000, 0.18, 'highpass', 0.6);
        break;
      }
      case '808-sub-dive': {
        // 808 sub dive: discesa profonda con punch
        const ctx2 = this.ctx;
        const osc = ctx2.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.exponentialRampToValueAtTime(28, now + 1.1);
        const gain = ctx2.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.95, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
        osc.connect(gain);
        gain.connect(this.out);
        osc.start(now);
        osc.stop(now + 1.25);
        this.noiseBurst(now, 0.08, 1200, 180, 0.12, 'lowpass', 0.8);
        break;
      }
      case 'psy-zap': {
        // Zap psy acido: sweep rapido e risonante
        this.tone(now, 3200, 90, 'sawtooth', 0.28, 0.32, {
          type: 'lowpass',
          from: 7000,
          to: 180,
          q: 14,
        });
        this.tone(now + 0.015, 2400, 120, 'square', 0.22, 0.14, {
          type: 'bandpass',
          from: 5000,
          to: 300,
          q: 10,
        });
        this.noiseBurst(now, 0.06, 5000, 800, 0.08, 'highpass', 1.5);
        break;
      }
      default:
        break;
    }
  }
}
