import type { DJEngine } from './DJEngine';
import { getRealSample, type RealSampleId } from '@/utils/realSamples';

/** Pad FX mappati su campioni audio REALI (public/samples/*.mp3). */
const REAL_SAMPLE_FOR_PAD: Partial<Record<SamplerId, RealSampleId>> = {
  airhorn: 'airhorn',
  siren: 'siren',
  explosion: 'explosion',
  applause: 'applause',
  saxo: 'sax',
  laser: 'laser',
  handsUp: 'ovation',
  riser: 'siren',
  drop: 'explosion',
  spin: 'laser',
  voxHey: 'ovation',
  voxYeah: 'applause',
};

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
  | 'laser'
  | 'voxChop'
  | 'voxHey'
  | 'voxYeah'
  | 'voxOh'
  | 'voxUp'
  | 'voxDown'
  | 'choirAngelic'
  | 'tranceDiva'
  | 'etherealPad'
  | 'choirSoprano'
  | 'choirEuphoria'
  | 'choirGospel'
  | 'choirCelestial'
  | 'choirAnthem'
  | 'explosion'
  | 'applause'
  | 'saxo'
  | 'handsUp';

const NOISE_SECONDS = 1;

export class SamplerEngine {
  private noiseBuffer: AudioBuffer | null = null;
  private sampleBuffers = new Map<RealSampleId, Promise<AudioBuffer | null>>();

  constructor(private readonly engine: DJEngine) {}

  /** Carica (con cache) e riproduce un campione reale MP3 dal bundle locale. */
  private playRealSample(id: RealSampleId, when: number): void {
    const ctx = this.ctx;
    let pending = this.sampleBuffers.get(id);
    if (!pending) {
      pending = (async () => {
        const url = await getRealSample(id);
        if (!url) return null;
        const res = await fetch(url);
        if (!res.ok) return null;
        const data = await res.arrayBuffer();
        return await ctx.decodeAudioData(data);
      })().catch(() => null);
      this.sampleBuffers.set(id, pending);
    }
    void pending.then((buffer) => {
      if (!buffer) return;
      const startAt = Math.max(ctx.currentTime + 0.005, when);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = 0.95;
      source.connect(gain);
      gain.connect(this.out);
      source.start(startAt);
    });
  }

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

  /** Voce sintetica con formanti (vocal chops / one-shot). */
  private voice(
    when: number,
    frequency: number,
    endFrequency: number,
    vowel: [number, number, number],
    duration: number,
    peak: number,
    vibrato = 0,
  ): void {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(Math.max(40, frequency), when);
    if (endFrequency !== frequency) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFrequency), when + duration);
    }
    if (vibrato > 0) {
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 5.4;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = vibrato;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(when);
      lfo.stop(when + duration + 0.05);
    }
    const gain = ctx.createGain();
    const attack = Math.min(0.03, duration * 0.18);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.03, peak), when + attack);
    gain.gain.setValueAtTime(Math.max(0.03, peak), when + duration * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain);
    vowel.forEach((formant, index) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(formant, when);
      filter.Q.value = 5.5 + index * 1.5;
      const bandGain = ctx.createGain();
      bandGain.gain.value = index === 0 ? 1 : 0.55;
      osc.connect(filter);
      filter.connect(bandGain);
      bandGain.connect(gain);
    });
    const direct = ctx.createBiquadFilter();
    direct.type = 'lowpass';
    direct.frequency.value = 1200;
    const directGain = ctx.createGain();
    directGain.gain.value = 0.16;
    osc.connect(direct);
    direct.connect(directGain);
    directGain.connect(gain);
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

  /**
   * Coriste trance: ensemble vocale formantico stereo con chorus ampio e
   * riverbero celestiale a feedback delay. Nessun campione esterno richiesto.
   */
  private choir(
    when: number,
    midiNotes: number[],
    vowel: [number, number, number],
    duration: number,
    peak: number,
    opts: { chorus: number; vibrato: number; celestial: boolean; attack?: number },
  ): void {
    const ctx = this.ctx;
    const master = ctx.createGain();
    master.gain.value = peak;
    const attack = opts.attack ?? Math.min(0.22, duration * 0.16);
    master.gain.setValueAtTime(0.0001, when);
    master.gain.exponentialRampToValueAtTime(peak, when + attack);
    master.gain.setValueAtTime(peak, when + duration * 0.68);
    master.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    master.connect(this.out);

    const voiceBus = ctx.createGain();
    voiceBus.gain.value = 1;

    midiNotes.forEach((midi, noteIndex) => {
      const baseFreq = 440 * Math.pow(2, (midi - 69) / 12);
      const pan = ctx.createStereoPanner();
      pan.pan.value = midiNotes.length > 1 ? (noteIndex % 2 === 0 ? -0.62 : 0.62) : -0.25;
      pan.connect(voiceBus);

      // Piccolo coro per nota: 3 voci detunate con vibrato espressivo.
      const detunes = [-11, 0, 12];
      detunes.forEach((detune, voiceIndex) => {
        const osc = ctx.createOscillator();
        osc.type = voiceIndex === 1 ? 'triangle' : 'sawtooth';
        osc.frequency.value = baseFreq;
        osc.detune.value = detune + (noteIndex % 2 ? 4 : -4);
        if (opts.vibrato > 0) {
          const lfo = ctx.createOscillator();
          lfo.type = 'sine';
          lfo.frequency.value = 4.8 + voiceIndex * 0.35;
          const depth = ctx.createGain();
          depth.gain.value = opts.vibrato;
          lfo.connect(depth);
          depth.connect(osc.detune);
          lfo.start(when);
          lfo.stop(when + duration + 0.15);
        }
        // Formanti vocali stereo: leggero scostamento per voce per allargare l'immagine.
        vowel.forEach((formant, formantIndex) => {
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = formant * (1 + (voiceIndex - 1) * 0.018);
          bp.Q.value = 6.5 + formantIndex * 1.4;
          const bg = ctx.createGain();
          bg.gain.value = formantIndex === 0 ? 0.9 : formantIndex === 1 ? 0.5 : 0.28;
          osc.connect(bp);
          bp.connect(bg);
          bg.connect(pan);
        });
        const body = ctx.createBiquadFilter();
        body.type = 'lowpass';
        body.frequency.value = 1500;
        const bodyGain = ctx.createGain();
        bodyGain.gain.value = 0.1;
        osc.connect(body);
        body.connect(bodyGain);
        bodyGain.connect(pan);
        osc.start(when);
        osc.stop(when + duration + 0.1);
      });
    });

    // Chorus stereo ampio con due linee di delay modulate.
    const preFx = ctx.createGain();
    preFx.gain.value = 1;
    const dry = ctx.createGain();
    dry.gain.value = 0.68;
    voiceBus.connect(dry);
    dry.connect(preFx);

    const chorusWet = ctx.createGain();
    chorusWet.gain.value = 0.5 * opts.chorus + 0.14;
    chorusWet.connect(preFx);
    const lines: Array<[number, number, number, number]> = [
      [0.018, 0.31, 0.0045, -0.85],
      [0.027, 0.44, 0.006, 0.85],
      [0.012, 0.25, 0.0032, 0.2],
    ];
    lines.forEach(([baseDelay, rate, depthValue, panValue]) => {
      const delay = ctx.createDelay(0.09);
      delay.delayTime.value = baseDelay;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = rate;
      const depth = ctx.createGain();
      depth.gain.value = depthValue;
      lfo.connect(depth);
      depth.connect(delay.delayTime);
      lfo.start(when);
      lfo.stop(when + duration + 0.5);
      const panner = ctx.createStereoPanner();
      panner.pan.value = panValue;
      voiceBus.connect(delay);
      delay.connect(panner);
      panner.connect(chorusWet);
    });

    preFx.connect(master);

    // Riverbero celestiale: delay network stereo con damping e feedback ampio.
    if (opts.celestial) {
      const celestial = ctx.createGain();
      celestial.gain.value = 0.52;
      celestial.connect(this.out);
      const taps: Array<[number, number, number, number]> = [
        [0.19, 0.42, 3600, -0.75],
        [0.31, 0.46, 2800, 0.75],
        [0.47, 0.38, 2200, 0.1],
      ];
      taps.forEach(([delayTime, feedback, cutoff, panValue]) => {
        const delay = ctx.createDelay(1.4);
        delay.delayTime.value = delayTime;
        const fb = ctx.createGain();
        fb.gain.value = feedback;
        const damp = ctx.createBiquadFilter();
        damp.type = 'lowpass';
        damp.frequency.value = cutoff;
        const panner = ctx.createStereoPanner();
        panner.pan.value = panValue;
        preFx.connect(delay);
        delay.connect(damp);
        damp.connect(fb);
        fb.connect(delay);
        damp.connect(panner);
        panner.connect(celestial);
      });
    }
  }

  /** Triggera un one-shot; `when` opzionale (AudioContext time) per l'arranger. */
  play(id: SamplerId, when?: number): void {
    const ctx = this.ctx;
    const now = when !== undefined ? Math.max(when, ctx.currentTime) : ctx.currentTime + 0.01;

    // FX principali: SOLO campioni audio reali (nessuna sintesi/rumore).
    const realId = REAL_SAMPLE_FOR_PAD[id];
    if (realId) {
      this.playRealSample(realId, now);
      return;
    }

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
      case 'vox':
        this.sweep(now, 180, 220, 'sawtooth', 0.6, 0.3);
        this.noiseBurst(now + 0.02, 0.35, 'bandpass', 900, 0.18);
        break;
      case 'clap':
        this.noiseBurst(now, 0.05, 'bandpass', 1300, 0.4);
        this.noiseBurst(now + 0.035, 0.05, 'bandpass', 1500, 0.42);
        this.noiseBurst(now + 0.075, 0.06, 'bandpass', 1700, 0.38);
        this.noiseBurst(now + 0.12, 0.18, 'bandpass', 1900, 0.4);
        break;
      case 'voxChop':
        this.voice(now, 392, 392, [720, 1150, 2500], 0.14, 0.42);
        this.voice(now + 0.16, 523.25, 440, [540, 980, 2400], 0.16, 0.36);
        break;
      case 'voxOh':
        this.voice(now, 349.23, 329.63, [470, 820, 2400], 0.62, 0.4, 5);
        break;
      case 'voxUp':
        this.voice(now, 220, 523.25, [660, 1100, 2500], 0.5, 0.38, 4);
        break;
      case 'voxDown':
        this.voice(now, 523.25, 196, [460, 860, 2350], 0.55, 0.38, 4);
        break;
      case 'choirAngelic':
        // Angelic Female Choir: accordo sospeso di coriste celesti.
        this.choir(now, [69, 73, 76, 81], [820, 1280, 2960], 2.6, 0.34, {
          chorus: 0.85,
          vibrato: 15,
          celestial: true,
          attack: 0.38,
        });
        break;
      case 'tranceDiva':
        // Trance Diva Vocal: voce solista da anthem con doppio raddoppio.
        this.choir(now, [69, 76], [680, 1180, 2840], 1.9, 0.38, {
          chorus: 0.62,
          vibrato: 22,
          celestial: true,
          attack: 0.09,
        });
        break;
      case 'etherealPad':
        // Ethereal Heavenly Pad: pad corale immenso, lento e riverberato.
        this.choir(now, [57, 64, 69, 76, 81], [620, 1020, 2620], 3.6, 0.3, {
          chorus: 0.95,
          vibrato: 9,
          celestial: true,
          attack: 0.85,
        });
        break;
      case 'choirSoprano':
        // Soprano Skyline: coro di soprani aperto e luminoso.
        this.choir(now, [72, 76, 79, 84], [780, 1320, 3020], 2.4, 0.3, {
          chorus: 0.9,
          vibrato: 17,
          celestial: true,
          attack: 0.3,
        });
        break;
      case 'choirEuphoria':
        // Euphoria Anthem: coriste trance in crescendo su accordo maggiore.
        this.choir(now, [64, 69, 73, 76, 81], [740, 1240, 2900], 2.2, 0.36, {
          chorus: 0.8,
          vibrato: 20,
          celestial: true,
          attack: 0.16,
        });
        break;
      case 'choirGospel':
        // Gospel Revival: coro pieno stile house/gospel con vocalità calda.
        this.choir(now, [60, 64, 67, 72], [560, 980, 2520], 1.8, 0.36, {
          chorus: 0.7,
          vibrato: 14,
          celestial: false,
          attack: 0.1,
        });
        break;
      case 'choirCelestial':
        // Celestial Hallelujah: grande coro celestiale con coda lunga.
        this.choir(now, [57, 62, 69, 74, 78, 81], [820, 1300, 3000], 3.2, 0.28, {
          chorus: 1,
          vibrato: 11,
          celestial: true,
          attack: 0.6,
        });
        break;
      case 'choirAnthem':
        // Trance Cathedral: coriste in accordo sospeso minore, ampio respiro.
        this.choir(now, [62, 69, 73, 77, 81], [700, 1160, 2780], 3, 0.34, {
          chorus: 0.92,
          vibrato: 18,
          celestial: true,
          attack: 0.35,
        });
        break;
      default:
        break;
    }
  }
}
