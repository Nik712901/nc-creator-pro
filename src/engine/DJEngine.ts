import type { DeckKey, EQBand } from '@/types';
import { EQ10_FREQUENCIES, NEUTRAL_EQ10 } from '@/utils/eq';

export interface TrackMeta {
  title: string;
  duration: number;
}

export interface DeckReactivity {
  /** Picco del segnale (0..1) del deck. */
  level: number;
  /** Energia delle basse frequenze (0..1), con decadimento morbido. */
  bass: number;
  /** Impulso ritmico (0..1) che sale sul colpo di cassa e decade rapidamente. */
  beat: number;
}

interface PulseState {
  bass: number;
  prevBass: number;
  beat: number;
  last: number;
}

interface ScratchState {
  wasPlaying: boolean;
  source: AudioBufferSourceNode | null;
  gain: GainNode | null;
  reversedActive: boolean;
  lastTarget: number;
  lastTime: number;
  position: number;
  velocity: number;
}

interface DeckRuntime {
  eqLow: BiquadFilterNode;
  eqMid: BiquadFilterNode;
  eqHigh: BiquadFilterNode;
  eq10: BiquadFilterNode[];
  fxFilter: BiquadFilterNode;
  echoFilter: BiquadFilterNode;
  delay: DelayNode;
  delayFeedback: GainNode;
  delayWet: GainNode;
  drive: WaveShaperNode;
  trimGain: GainNode;
  deckGain: GainNode;
  crossGain: GainNode;
  cueGain: GainNode;
  reverbMix: GainNode;
  reverbDry: GainNode;
  reverbWet: GainNode;
  reverbDelay: DelayNode;
  reverbFeedback: GainNode;
  reverbDamp: BiquadFilterNode;
  vocalDry: GainNode;
  vocalWet: GainNode;
  vocalSplitter: ChannelSplitterNode;
  vocalLeft: GainNode;
  vocalRight: GainNode;
  vocalMid: GainNode;
  vocalHighPass: BiquadFilterNode;
  vocalLowPass: BiquadFilterNode;
  vocalPresence: BiquadFilterNode;
  vocalRumble: BiquadFilterNode;
  analyser: AnalyserNode;
}

const DECK_KEYS: DeckKey[] = ['A', 'B', 'C', 'D'];
const BASE_BPM = 128;
const NEUTRAL_EQ: EQBand = { low: 12, mid: 12, high: 12 };
const PEAK_BUCKETS = 512;

/**
 * Calcola i picchi waveform in modo asincrono a blocchi (chunked) e con
 * campionamento a passo: su brani lunghi 20–60+ minuti non blocca il thread
 * principale, così la rotazione del deck e il resto della UI restano fluidi.
 */
async function computePeaksAsync(
  buffer: AudioBuffer,
  bucketCount: number = PEAK_BUCKETS,
  isCancelled?: () => boolean,
): Promise<Float32Array> {
  const channelCount = buffer.numberOfChannels;
  const channels: Float32Array[] = [];
  for (let c = 0; c < channelCount; c += 1) channels.push(buffer.getChannelData(c));
  const primary = channels[0];
  const peaks = new Float32Array(bucketCount);
  const blockSize = Math.max(1, Math.floor(primary.length / bucketCount));
  // Per bucket enormi (file molto lunghi) limitiamo il numero di campioni letti.
  const stride = Math.max(1, Math.floor(blockSize / 1024));
  let peakMax = 0;

  const yieldToUi = () =>
    new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });

  let lastYield = performance.now();
  for (let i = 0; i < bucketCount; i += 1) {
    if (isCancelled?.()) return new Float32Array(0);
    const start = i * blockSize;
    const end = Math.min(start + blockSize, primary.length);
    let peak = 0;
    for (let s = start; s < end; s += stride) {
      for (let c = 0; c < channelCount; c += 1) {
        const value = Math.abs(channels[c][s]);
        if (value > peak) peak = value;
      }
    }
    peaks[i] = peak;
    if (peak > peakMax) peakMax = peak;

    const now = performance.now();
    if ((i + 1) % 32 === 0 && now - lastYield > 6) {
      lastYield = now;
      await yieldToUi();
    }
  }

  const norm = peakMax > 0 ? peakMax : 1;
  for (let i = 0; i < bucketCount; i += 1) peaks[i] /= norm;
  return peaks;
}

function formatTitle(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '').trim();
  const cleaned = withoutExt.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ');
  if (!cleaned) return 'Brano senza titolo';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

/** Converte un valore 0..100 in frequenza di taglio lowpass 20kHz..150Hz. */
function filterFrequency(value: number): number {
  const clamped = Math.max(0, Math.min(100, value));
  return 20000 * Math.pow(0.0075, clamped / 100);
}

function makeDriveCurve(amount: number): Float32Array {
  const samples = 1024;
  const curve = new Float32Array(samples);
  const k = 0.001 + Math.max(0, Math.min(1, amount)) * 30;
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(k * x) / Math.tanh(k);
  }
  return curve;
}

export class DJEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private masterLeftAnalyser: AnalyserNode | null = null;
  private masterRightAnalyser: AnalyserNode | null = null;
  private levelBuffer: Float32Array | null = null;
  private levelBufferL: Float32Array | null = null;
  private levelBufferR: Float32Array | null = null;
  private deckLevelBuffers: Partial<Record<DeckKey, Float32Array>> = {};
  private deckFreqBuffers: Partial<Record<DeckKey, Uint8Array>> = {};
  private deckPulseStates: Partial<Record<DeckKey, PulseState>> = {};
  private masterFreqBuffer: Uint8Array | null = null;
  private masterPulseState: PulseState = { bass: 0, prevBass: 0, beat: 0, last: 0 };
  private runtimes: Partial<Record<DeckKey, DeckRuntime>> = {};
  private buffers: Record<DeckKey, AudioBuffer | null> = { A: null, B: null, C: null, D: null };
  private durations: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  private peaks: Record<DeckKey, Float32Array> = {
    A: new Float32Array(0),
    B: new Float32Array(0),
    C: new Float32Array(0),
    D: new Float32Array(0),
  };
  private sources: Record<DeckKey, AudioBufferSourceNode | null> = { A: null, B: null, C: null, D: null };
  private noiseSources: Partial<Record<DeckKey, AudioBufferSourceNode[]>> = {};
  private noiseBuffer: AudioBuffer | null = null;
  private rates: Record<DeckKey, number> = { A: 1, B: 1, C: 1, D: 1 };
  private offsets: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  private startTimes: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  private cuePoints: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  private playing: Record<DeckKey, boolean> = { A: false, B: false, C: false, D: false };
  private crossfaderValue = 0;
  private echoTrailing: Record<DeckKey, number> = { A: 0.8, B: 0.8, C: 0.8, D: 0.8 };
  private loopState: Record<DeckKey, { in: number | null; out: number | null; enabled: boolean }> = {
    A: { in: null, out: null, enabled: false },
    B: { in: null, out: null, enabled: false },
    C: { in: null, out: null, enabled: false },
    D: { in: null, out: null, enabled: false },
  };
  private pitchBends: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  private scratchStates: Partial<Record<DeckKey, ScratchState>> = {};
  private reversedBuffers: Partial<Record<DeckKey, AudioBuffer>> = {};
  private vocalIsolation: Record<DeckKey, boolean> = { A: false, B: false, C: false, D: false };
  private loadTokens: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const ctx = new AudioContext();
      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.85;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const splitter = ctx.createChannelSplitter(2);
      const leftAnalyser = ctx.createAnalyser();
      const rightAnalyser = ctx.createAnalyser();
      leftAnalyser.fftSize = 256;
      rightAnalyser.fftSize = 256;
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);
      masterGain.connect(splitter);
      splitter.connect(leftAnalyser, 0);
      splitter.connect(rightAnalyser, 1);
      this.ctx = ctx;
      this.masterGain = masterGain;
      this.analyser = analyser;
      this.masterLeftAnalyser = leftAnalyser;
      this.masterRightAnalyser = rightAnalyser;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  getContext(): AudioContext {
    return this.ensureContext();
  }

  /**
   * Sblocca l'AudioContext (Chrome/Safari/iOS/Android lo tengono in stato
   * "suspended" finché non riceve un gesto utente). Va chiamato da un handler
   * di click/touch: la resume() deve avvenire dentro il gesto.
   */
  async unlock(): Promise<AudioContext> {
    const ctx = this.ensureContext();
    if (ctx.state !== 'running') {
      try {
        // Alcuni browser/WebView lasciano resume() in sospeso fuori da un gesto
        // utente: non blocchiamo il caricamento/play oltre un breve timeout.
        const resuming = ctx.resume().catch(() => undefined);
        await Promise.race([
          resuming,
          new Promise<void>((resolve) => {
            setTimeout(resolve, 250);
          }),
        ]);
      } catch {
        // Alcuni browser rifiutano la resume fuori da un gesto utente.
      }
    }
    return ctx;
  }

  getMasterInput(): GainNode {
    this.ensureContext();
    return this.masterGain as GainNode;
  }

  /**
   * true solo quando l'AudioContext esiste ed e' realmente in esecuzione.
   * Prima del primo gesto utente il browser lo tiene in 'suspended': in quello
   * stato gli analyser restituiscono silenzio e non va ridisegnata la UI.
   */
  isContextRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  /** true se il deck specifico sta riproducendo in questo momento. */
  isDeckPlaying(deckKey: DeckKey): boolean {
    return this.playing[deckKey];
  }

  /** true se almeno un deck sta suonando con l'AudioContext attivo. */
  isAnyPlaying(): boolean {
    if (!this.isContextRunning()) return false;
    return this.playing.A || this.playing.B || this.playing.C || this.playing.D;
  }

  getMasterLevel(): number {
    if (!this.analyser) return 0;
    if (!this.levelBuffer || this.levelBuffer.length !== this.analyser.fftSize) {
      this.levelBuffer = new Float32Array(this.analyser.fftSize);
    }
    this.analyser.getFloatTimeDomainData(this.levelBuffer);
    let peak = 0;
    for (let i = 0; i < this.levelBuffer.length; i += 1) {
      const value = Math.abs(this.levelBuffer[i]);
      if (value > peak) peak = value;
    }
    return Math.min(1, peak);
  }

  private readAnalyserPeak(analyser: AnalyserNode | null, buf: Float32Array | null): { peak: number; buf: Float32Array | null } {
    if (!analyser) return { peak: 0, buf };
    if (!buf || buf.length !== analyser.fftSize) buf = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buf);
    let peak = 0;
    for (let i = 0; i < buf.length; i += 1) {
      const value = Math.abs(buf[i]);
      if (value > peak) peak = value;
    }
    return { peak: Math.min(1, peak), buf };
  }

  getMasterStereoLevel(): { left: number; right: number } {
    const l = this.readAnalyserPeak(this.masterLeftAnalyser, this.levelBufferL);
    this.levelBufferL = l.buf;
    const r = this.readAnalyserPeak(this.masterRightAnalyser, this.levelBufferR);
    this.levelBufferR = r.buf;
    if (l.peak === 0 && r.peak === 0) {
      const mono = this.getMasterLevel();
      return { left: mono, right: mono };
    }
    return { left: l.peak, right: r.peak };
  }

  getDeckLevel(deckKey: DeckKey): number {
    const runtime = this.runtimes[deckKey];
    if (!runtime) return 0;
    const res = this.readAnalyserPeak(runtime.analyser, this.deckLevelBuffers[deckKey] ?? null);
    this.deckLevelBuffers[deckKey] = res.buf ?? undefined;
    return res.peak;
  }

  private stepPulse(state: PulseState, bassRaw: number, now: number): PulseState {
    const dt = state.last > 0 ? Math.min(0.1, Math.max(0, (now - state.last) / 1000)) : 1 / 60;
    state.last = now;
    const rising = bassRaw - state.prevBass;
    state.prevBass += (bassRaw - state.prevBass) * Math.min(1, dt * 20);
    state.bass += (bassRaw - state.bass) * Math.min(1, dt * 18);
    // Colpo di cassa: fronte di salita rapido dell'energia bassa.
    if (bassRaw > 0.24 && rising > 0.05 && state.beat < 0.7) {
      state.beat = 1;
    }
    state.beat = Math.max(state.bass * 0.32, state.beat - dt * 2.7);
    if (state.beat > 1) state.beat = 1;
    return state;
  }

  private readBassEnergy(analyser: AnalyserNode, buf: Uint8Array | null): { bass: number; buf: Uint8Array } {
    let data = buf;
    if (!data || data.length !== analyser.frequencyBinCount) {
      data = new Uint8Array(analyser.frequencyBinCount);
    }
    analyser.getByteFrequencyData(data);
    // I primi 4 bin coprono circa 0–650 Hz: cassa, sub e basse.
    const bins = Math.min(4, data.length);
    let sum = 0;
    for (let i = 0; i < bins; i += 1) sum += data[i];
    const average = bins > 0 ? sum / (bins * 255) : 0;
    return { bass: Math.min(1, average * 1.9), buf: data };
  }

  /** Analisi audio del deck: livello, basse e impulso beat per illuminare la UI. */
  getDeckReactivity(deckKey: DeckKey): DeckReactivity {
    const runtime = this.runtimes[deckKey];
    if (!runtime || !this.isContextRunning() || !this.playing[deckKey]) {
      const state = this.deckPulseStates[deckKey];
      if (state) {
        state.bass = 0;
        state.prevBass = 0;
        state.beat = 0;
        state.last = 0;
      }
      return { level: 0, bass: 0, beat: 0 };
    }
    const level = this.getDeckLevel(deckKey);
    const { bass, buf } = this.readBassEnergy(runtime.analyser, this.deckFreqBuffers[deckKey] ?? null);
    this.deckFreqBuffers[deckKey] = buf;
    const state = this.stepPulse(
      this.deckPulseStates[deckKey] ?? { bass: 0, prevBass: 0, beat: 0, last: 0 },
      bass,
      performance.now(),
    );
    this.deckPulseStates[deckKey] = state;
    return { level, bass: state.bass, beat: state.beat };
  }

  /** Analisi audio del master: usata da mixer centrale e VU meter. */
  getMasterReactivity(): DeckReactivity {
    if (!this.analyser || !this.isContextRunning() || !this.isAnyPlaying()) {
      this.masterPulseState.bass = 0;
      this.masterPulseState.prevBass = 0;
      this.masterPulseState.beat = 0;
      this.masterPulseState.last = 0;
      return { level: 0, bass: 0, beat: 0 };
    }
    const level = this.getMasterLevel();
    const { bass, buf } = this.readBassEnergy(this.analyser, this.masterFreqBuffer);
    this.masterFreqBuffer = buf;
    this.masterPulseState = this.stepPulse(this.masterPulseState, bass, performance.now());
    return { level, bass: this.masterPulseState.bass, beat: this.masterPulseState.beat };
  }

  private getRuntime(deckKey: DeckKey): DeckRuntime {
    const existing = this.runtimes[deckKey];
    if (existing) return existing;

    const ctx = this.ensureContext();

    const eqLow = ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 200;
    eqLow.Q.value = 1;

    const eqMid = ctx.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = 1000;
    eqMid.Q.value = 0.707;

    const eqHigh = ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 8000;
    eqHigh.Q.value = 1;

    // EQ grafico a 10 bande reali (32Hz..16kHz) con BiquadFilterNode peaking.
    const eq10 = EQ10_FREQUENCIES.map((frequency) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'peaking';
      filter.frequency.value = frequency;
      filter.Q.value = 1.1;
      filter.gain.value = 0;
      return filter;
    });

    const fxFilter = ctx.createBiquadFilter();
    fxFilter.type = 'lowpass';
    fxFilter.frequency.value = 20000;
    fxFilter.Q.value = 0.9;

    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 8000;
    echoFilter.Q.value = 0.9;

    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.3;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.4;
    const delayWet = ctx.createGain();
    delayWet.gain.value = 0;

    // Rack Effetti - Reverb (feedback delay network con damping)
    const reverbMix = ctx.createGain();
    reverbMix.gain.value = 1;
    const reverbDry = ctx.createGain();
    reverbDry.gain.value = 1;
    const reverbWet = ctx.createGain();
    reverbWet.gain.value = 0;
    const reverbDelay = ctx.createDelay(1.5);
    reverbDelay.delayTime.value = 0.25;
    const reverbFeedback = ctx.createGain();
    reverbFeedback.gain.value = 0.35;
    const reverbDamp = ctx.createBiquadFilter();
    reverbDamp.type = 'lowpass';
    reverbDamp.frequency.value = 2000;
    reverbDamp.Q.value = 0.7;

    const drive = ctx.createWaveShaper();
    drive.curve = makeDriveCurve(0);
    drive.oversample = '2x';

    const trimGain = ctx.createGain();
    trimGain.gain.value = 1;

    const deckGain = ctx.createGain();
    deckGain.gain.value = 1;

    const crossGain = ctx.createGain();
    crossGain.gain.value = 1;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.7;

    // Bus CUFFIA pre-fader: pesca prima del fader canale (trimGain) e resta
    // udibile anche con il fader volume a zero.
    const cueGain = ctx.createGain();
    cueGain.gain.value = 0;

    // ---- VOCAL STEM ISOLATOR (ESTRAI VOCE) ----
    // Mid extraction (L+R) + filtro presenza + taglio sub/hi-hat. La catena
    // resta sempre inserita e viene crossfadeta dry/wet: click-free e istantanea.
    const vocalDry = ctx.createGain();
    vocalDry.gain.value = 1;
    const vocalWet = ctx.createGain();
    vocalWet.gain.value = 0;
    const vocalSplitter = ctx.createChannelSplitter(2);
    const vocalLeft = ctx.createGain();
    vocalLeft.gain.value = 0.5;
    const vocalRight = ctx.createGain();
    vocalRight.gain.value = 0.5;
    const vocalMid = ctx.createGain();
    vocalMid.gain.value = 1;
    const vocalHighPass = ctx.createBiquadFilter();
    vocalHighPass.type = 'highpass';
    vocalHighPass.frequency.value = 20;
    vocalHighPass.Q.value = 0.707;
    const vocalLowPass = ctx.createBiquadFilter();
    vocalLowPass.type = 'lowpass';
    vocalLowPass.frequency.value = 20000;
    vocalLowPass.Q.value = 0.707;
    const vocalPresence = ctx.createBiquadFilter();
    vocalPresence.type = 'peaking';
    vocalPresence.frequency.value = 2600;
    vocalPresence.Q.value = 1.15;
    vocalPresence.gain.value = 0;
    const vocalRumble = ctx.createBiquadFilter();
    vocalRumble.type = 'peaking';
    vocalRumble.frequency.value = 110;
    vocalRumble.Q.value = 0.85;
    vocalRumble.gain.value = 0;

    vocalSplitter.connect(vocalLeft, 0);
    vocalSplitter.connect(vocalRight, 1);
    vocalLeft.connect(vocalMid);
    vocalRight.connect(vocalMid);
    vocalMid.connect(vocalHighPass);
    vocalHighPass.connect(vocalLowPass);
    vocalLowPass.connect(vocalPresence);
    vocalPresence.connect(vocalRumble);
    vocalRumble.connect(vocalWet);
    vocalDry.connect(eqLow);
    vocalWet.connect(eqLow);

    eqLow.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(eq10[0]);
    for (let i = 0; i < eq10.length - 1; i += 1) {
      eq10[i].connect(eq10[i + 1]);
    }
    const eqOut = eq10[eq10.length - 1];
    eqOut.connect(fxFilter);
    eqOut.connect(echoFilter);
    fxFilter.connect(trimGain);
    echoFilter.connect(delay);
    delay.connect(delayFeedback);
    delayFeedback.connect(delay);
    delay.connect(delayWet);
    delayWet.connect(trimGain);

    // Reverb: segnale secco + riverbero via feedback delay, mixati in trimGain
    fxFilter.connect(reverbDry);
    reverbDry.connect(reverbMix);
    reverbDelay.connect(reverbFeedback);
    reverbFeedback.connect(reverbDelay);
    reverbDelay.connect(reverbDamp);
    reverbDamp.connect(reverbWet);
    reverbWet.connect(reverbMix);
    reverbMix.connect(trimGain);

    trimGain.connect(drive);
    drive.connect(deckGain);
    deckGain.connect(crossGain);
    crossGain.connect(analyser);
    analyser.connect(this.masterGain as GainNode);
    trimGain.connect(cueGain);
    cueGain.connect(this.masterGain as GainNode);

    const runtime: DeckRuntime = {
      eqLow,
      eqMid,
      eqHigh,
      eq10,
      fxFilter,
      echoFilter,
      delay,
      delayFeedback,
      delayWet,
      drive,
      trimGain,
      deckGain,
      crossGain,
      cueGain,
      reverbMix,
      reverbDry,
      reverbWet,
      reverbDelay,
      reverbFeedback,
      reverbDamp,
      vocalDry,
      vocalWet,
      vocalSplitter,
      vocalLeft,
      vocalRight,
      vocalMid,
      vocalHighPass,
      vocalLowPass,
      vocalPresence,
      vocalRumble,
      analyser,
    };
    this.runtimes[deckKey] = runtime;
    return runtime;
  }

  async loadFile(deckKey: DeckKey, file: File): Promise<TrackMeta> {
    const token = (this.loadTokens[deckKey] += 1);
    const ctx = await this.unlock();
    const arrayBuffer = await file.arrayBuffer();
    const buffer = await ctx.decodeAudioData(arrayBuffer);
    // Un caricamento più recente sullo stesso deck invalida quello precedente.
    if (this.loadTokens[deckKey] !== token) {
      return { title: formatTitle(file.name), duration: buffer.duration };
    }

    // Interveniamo esclusivamente sul deck richiesto: l'altro deck continua a
    // suonare e ruotare senza alcuna interruzione.
    this.stopSource(deckKey);
    this.sources[deckKey] = null;

    this.stopScratchSource(deckKey);
    this.scratchStates[deckKey] = undefined;
    delete this.reversedBuffers[deckKey];

    this.buffers[deckKey] = buffer;
    this.durations[deckKey] = buffer.duration;
    this.peaks[deckKey] = new Float32Array(0);
    this.offsets[deckKey] = 0;
    this.rates[deckKey] = 1;
    this.startTimes[deckKey] = 0;
    this.playing[deckKey] = false;
    this.loopState[deckKey] = { in: null, out: null, enabled: false };
    this.setVocalIsolation(deckKey, false);

    this.applyEQ(deckKey, NEUTRAL_EQ);
    this.applyEQ10(deckKey, NEUTRAL_EQ10);
    this.setMonitor(deckKey, false);
    this.applyCrossGain();

    // Analisi waveform asincrona a blocchi: cede il controllo alla UI tra un
    // blocco e l'altro così rotazione/beat e AutoMix restano fluidi.
    const peaks = await computePeaksAsync(
      buffer,
      PEAK_BUCKETS,
      () => this.loadTokens[deckKey] !== token,
    );
    if (this.loadTokens[deckKey] === token && peaks.length > 0) {
      this.peaks[deckKey] = peaks;
    }

    return { title: formatTitle(file.name), duration: buffer.duration };
  }

  getDuration(deckKey: DeckKey): number {
    return this.durations[deckKey];
  }

  getPeaks(deckKey: DeckKey): Float32Array {
    return this.peaks[deckKey];
  }

  getPosition(deckKey: DeckKey): number {
    const ctx = this.ctx;
    const buffer = this.buffers[deckKey];
    if (!ctx || !buffer) return 0;
    const scratch = this.scratchStates[deckKey];
    if (scratch) return scratch.position;
    if (!this.playing[deckKey]) return this.offsets[deckKey];
    const rate = this.rates[deckKey];
    const position = this.offsets[deckKey] + rate * Math.max(0, ctx.currentTime - this.startTimes[deckKey]);
    return Math.min(position, buffer.duration);
  }

  getRate(deckKey: DeckKey): number {
    return this.rates[deckKey];
  }

  /** Ferma e scollega il nodo corrente (non riutilizzabile: se ne crea uno nuovo a ogni start). */
  private stopSource(deckKey: DeckKey): void {
    const source = this.sources[deckKey];
    if (!source) return;
    source.onended = null;
    try {
      source.stop();
    } catch {
      // Il source potrebbe essere già fermo.
    }
    try {
      source.disconnect();
    } catch {
      // Già scollegato.
    }
  }

  /** Crea un nuovo AudioBufferSourceNode collegato al canale del deck. */
  private createSource(deckKey: DeckKey): AudioBufferSourceNode | null {
    const buffer = this.buffers[deckKey];
    if (!buffer) return null;
    const ctx = this.ensureContext();
    const runtime = this.getRuntime(deckKey);

    this.stopSource(deckKey);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = this.rates[deckKey] * (1 + this.pitchBends[deckKey]);

    const loop = this.loopState[deckKey];
    if (loop.enabled && loop.in !== null && loop.out !== null && loop.out - loop.in > 0.1) {
      source.loop = true;
      source.loopStart = loop.in;
      source.loopEnd = loop.out;
    }

    source.connect(runtime.vocalDry);
    source.connect(runtime.vocalSplitter);
    // Manteniamo anche il vecchio collegamento diretto per i deck senza
    // isolamento attivo: il crossfade dry/wet gestisce il resto.
    this.sources[deckKey] = source;
    return source;
  }

  /** Avvia un nuovo source alla posizione richiesta (offset in secondi). */
  private startSource(deckKey: DeckKey, offset: number): boolean {
    const ctx = this.ensureContext();
    const buffer = this.buffers[deckKey];
    if (!buffer) return false;

    const source = this.createSource(deckKey);
    if (!source) return false;

    const clamped = Math.max(0, Math.min(offset, Math.max(0, buffer.duration - 0.02)));
    source.onended = () => {
      if (this.sources[deckKey] !== source || !this.playing[deckKey]) return;
      this.playing[deckKey] = false;
      this.offsets[deckKey] = 0;
      this.startTimes[deckKey] = 0;
    };

    try {
      // Nota: start(when, offset) — il terzo parametro è la DURATA, non il rate.
      source.start(ctx.currentTime, clamped);
    } catch {
      return false;
    }

    this.startTimes[deckKey] = ctx.currentTime;
    this.offsets[deckKey] = clamped;
    this.playing[deckKey] = true;
    return true;
  }

  async play(deckKey: DeckKey): Promise<boolean> {
    if (!this.buffers[deckKey]) return false;
    // Sblocca l'AudioContext dentro il gesto utente prima di avviare il source.
    await this.unlock();
    return this.startSource(deckKey, this.offsets[deckKey]);
  }

  pause(deckKey: DeckKey): void {
    const source = this.sources[deckKey];
    const ctx = this.ctx;
    if (!source || !ctx || !this.playing[deckKey]) return;
    const rate = this.rates[deckKey];
    this.offsets[deckKey] += rate * Math.max(0, ctx.currentTime - this.startTimes[deckKey]);
    source.onended = null;
    try {
      source.stop();
    } catch {
      // Source may already be stopped
    }
    this.playing[deckKey] = false;
  }

  stop(deckKey: DeckKey): void {
    if (this.scratchStates[deckKey]) {
      this.stopScratchSource(deckKey, 0.01);
      this.scratchStates[deckKey] = undefined;
    }
    const source = this.sources[deckKey];
    const ctx = this.ctx;
    const trailing = this.echoTrailing[deckKey] ?? 0.8;
    if (source) {
      source.onended = null;
      try {
        // Trailing Stop: l'eco sfuma gradualmente prima dello spegnimento completo.
        source.stop(ctx ? ctx.currentTime + trailing : undefined);
      } catch {
        // Source may already be stopped
      }
    }
    const runtime = this.runtimes[deckKey];
    if (runtime && ctx) {
      runtime.delayFeedback.gain.setTargetAtTime(0, ctx.currentTime, trailing / 3);
    }
    this.offsets[deckKey] = 0;
    this.rates[deckKey] = 1;
    this.pitchBends[deckKey] = 0;
    this.startTimes[deckKey] = 0;
    this.playing[deckKey] = false;
  }

  seek(deckKey: DeckKey, seconds: number): void {
    const buffer = this.buffers[deckKey];
    if (!buffer) return;
    const clamped = Math.max(0, Math.min(seconds, Math.max(0, buffer.duration - 0.05)));
    if (!this.playing[deckKey]) {
      this.offsets[deckKey] = clamped;
      return;
    }
    this.startSource(deckKey, clamped);
  }

  /** Crea (e memorizza) una copia invertita del buffer per il reverse reale. */
  private getReversedBuffer(deckKey: DeckKey): AudioBuffer | null {
    const cached = this.reversedBuffers[deckKey];
    if (cached) return cached;
    const buffer = this.buffers[deckKey];
    const ctx = this.ctx;
    if (!buffer || !ctx) return null;
    const reversed = ctx.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
    for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
      const source = buffer.getChannelData(ch);
      const target = reversed.getChannelData(ch);
      for (let i = 0, j = buffer.length - 1; i < buffer.length; i += 1, j -= 1) {
        target[i] = source[j];
      }
    }
    this.reversedBuffers[deckKey] = reversed;
    return reversed;
  }

  /**
   * VINYL: inizia lo scratch. Se la traccia suonava la ferma e memorizza lo
   * stato per riprenderla esattamente al rilascio del piatto.
   */
  beginScratch(deckKey: DeckKey): boolean {
    if (!this.buffers[deckKey]) return false;
    if (this.scratchStates[deckKey]) this.endScratch(deckKey, false);
    const wasPlaying = this.playing[deckKey];
    const position = this.getPosition(deckKey);
    if (wasPlaying) this.pause(deckKey);
    const buffer = this.buffers[deckKey] as AudioBuffer;
    const clamped = Math.max(0, Math.min(position, Math.max(0, buffer.duration - 0.05)));
    this.offsets[deckKey] = clamped;
    this.scratchStates[deckKey] = {
      wasPlaying,
      source: null,
      gain: null,
      reversedActive: false,
      lastTarget: clamped,
      lastTime: performance.now(),
      position: clamped,
      velocity: 0,
    };
    return wasPlaying;
  }

  /** Ferma il source di scratch (con micro-fade anti-click). */
  private stopScratchSource(deckKey: DeckKey, fade = 0.008): void {
    const state = this.scratchStates[deckKey];
    if (!state) return;
    const source = state.source;
    const gain = state.gain;
    state.source = null;
    state.gain = null;
    if (!source) {
      try {
        gain?.disconnect();
      } catch {
        // già scollegato
      }
      return;
    }
    const ctx = source.context;
    const when = ctx.currentTime;
    try {
      if (gain) {
        gain.gain.cancelScheduledValues(when);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), when);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + fade);
      }
      source.stop(when + fade + 0.002);
    } catch {
      // source già fermo
    }
    source.onended = () => {
      try {
        source.disconnect();
        gain?.disconnect();
      } catch {
        // già scollegato
      }
    };
  }

  /** Avvia un source di scratch nella direzione indicata, alla posizione target. */
  private startScratchSource(
    deckKey: DeckKey,
    state: ScratchState,
    position: number,
    velocity: number,
    reverse: boolean,
  ): void {
    const ctx = this.ctx;
    const buffer = this.buffers[deckKey];
    if (!ctx || !buffer) return;
    const runtime = this.getRuntime(deckKey);
    const scratchBuffer = reverse ? this.getReversedBuffer(deckKey) : buffer;
    if (!scratchBuffer) return;

    const source = ctx.createBufferSource();
    source.buffer = scratchBuffer;
    source.playbackRate.value = Math.max(0.02, Math.min(4, velocity));

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.92, now + 0.004);
    source.connect(gain);
    gain.connect(runtime.vocalDry);
    gain.connect(runtime.vocalSplitter);

    const maxOffset = Math.max(0, scratchBuffer.duration - 0.02);
    const mapped = reverse ? scratchBuffer.duration - position : position;
    const offset = Math.max(0, Math.min(mapped, maxOffset));
    try {
      source.start(now, offset);
    } catch {
      try {
        gain.disconnect();
      } catch {
        // ignorato
      }
      return;
    }
    state.source = source;
    state.gain = gain;
    state.reversedActive = reverse;
  }

  /**
   * VINYL: riproduce lo scratch reale. Il playbackRate del source segue la
   * velocità della mano; in reverse usa il buffer invertito, così il brano
   * suona realmente all'indietro senza scatti.
   */
  scratchTo(deckKey: DeckKey, seconds: number, direction = 0): void {
    const buffer = this.buffers[deckKey];
    const state = this.scratchStates[deckKey];
    if (!buffer || !state) return;
    const ctx = this.ctx;
    if (!ctx) return;
    const clamped = Math.max(0, Math.min(seconds, Math.max(0, buffer.duration - 0.05)));
    const nowPerf = performance.now();
    const dt = Math.max(0.004, (nowPerf - state.lastTime) / 1000);
    const delta = clamped - state.lastTarget;
    state.lastTime = nowPerf;
    state.lastTarget = clamped;
    state.position = clamped;
    this.offsets[deckKey] = clamped;

    const moved = Math.abs(delta) > 0.00008;
    if (!moved) {
      // Mano ferma sul piatto: il suono si ferma dolcemente.
      if (state.source && state.gain) {
        const when = ctx.currentTime;
        state.gain.gain.setTargetAtTime(0.0001, when, 0.02);
        state.source.playbackRate.setTargetAtTime(0.02, when, 0.02);
      }
      return;
    }

    const sign = delta !== 0 ? Math.sign(delta) : direction >= 0 ? 1 : -1;
    const reverse = sign < 0;
    // Velocità della mano normalizzata (1 = velocità nominale del brano).
    const velocity = Math.max(0.08, Math.min(4, Math.abs(delta) / dt));
    state.velocity = velocity;

    if (!state.source || state.reversedActive !== reverse) {
      this.stopScratchSource(deckKey, 0.006);
      this.startScratchSource(deckKey, state, clamped, velocity, reverse);
      return;
    }

    const when = ctx.currentTime;
    try {
      state.source.playbackRate.setTargetAtTime(velocity, when, 0.014);
    } catch {
      state.source.playbackRate.value = velocity;
    }
    if (state.gain) {
      state.gain.gain.cancelScheduledValues(when);
      state.gain.gain.setTargetAtTime(0.92, when, 0.01);
    }
  }

  /** VINYL: rilascia il piatto e (opzionalmente) riprende la riproduzione. */
  endScratch(deckKey: DeckKey, resume = true): void {
    const state = this.scratchStates[deckKey];
    if (!state) return;
    const buffer = this.buffers[deckKey];
    const position = buffer
      ? Math.max(0, Math.min(state.position, Math.max(0, buffer.duration - 0.05)))
      : state.position;

    this.stopScratchSource(deckKey, 0.012);
    this.scratchStates[deckKey] = undefined;
    this.setPitchBend(deckKey, 0);
    this.offsets[deckKey] = position;
    if (state.wasPlaying && resume && buffer) {
      // Ripresa morbida dal punto esatto raggiunto con lo scratch.
      this.startSource(deckKey, position);
    }
  }

  setRate(deckKey: DeckKey, rate: number): void {
    this.rates[deckKey] = rate;
    this.applyPlaybackRate(deckKey);
  }

  private applyPlaybackRate(deckKey: DeckKey): void {
    const source = this.sources[deckKey];
    if (!source) return;
    const effective = this.rates[deckKey] * (1 + this.pitchBends[deckKey]);
    try {
      source.playbackRate.setTargetAtTime(Math.max(0.05, Math.min(8, effective)), source.context.currentTime, 0.012);
    } catch {
      source.playbackRate.value = Math.max(0.05, Math.min(8, effective));
    }
  }

  /** CDJ: pitch bend temporaneo senza fermare la traccia (-0.5..+0.5 = ±50%). */
  setPitchBend(deckKey: DeckKey, amount: number): void {
    this.pitchBends[deckKey] = Math.max(-0.5, Math.min(0.5, amount));
    this.applyPlaybackRate(deckKey);
  }

  /** Cuffia MONITOR: manda il segnale pre-fader al bus cue. */
  setMonitor(deckKey: DeckKey, enabled: boolean): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.cueGain.gain.setTargetAtTime(enabled ? 0.9 : 0, ctx.currentTime, 0.02);
  }

  /** EQ grafico 10 bande: gains in dB (-12..+12). */
  setEQ10(deckKey: DeckKey, gains: number[]): void {
    this.applyEQ10(deckKey, gains);
  }

  private applyEQ10(deckKey: DeckKey, gains: number[]): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.eq10.forEach((filter, index) => {
      const gain = Math.max(-12, Math.min(12, gains[index] ?? 0));
      filter.gain.setTargetAtTime(gain, ctx.currentTime, 0.03);
    });
  }

  setVolume(deckKey: DeckKey, volume: number): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.deckGain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume / 100)), ctx.currentTime, 0.02);
  }

  setChannelGain(deckKey: DeckKey, gain: number): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.trimGain.gain.setTargetAtTime(Math.max(0, Math.min(2, gain / 50)), ctx.currentTime, 0.02);
  }

  setFilter(deckKey: DeckKey, value: number): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.fxFilter.frequency.setTargetAtTime(filterFrequency(value), ctx.currentTime, 0.03);
  }

  setFX(deckKey: DeckKey, index: 0 | 1 | 2, value: number): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    if (index === 0) {
      runtime.fxFilter.frequency.setTargetAtTime(filterFrequency(value), ctx.currentTime, 0.03);
    } else if (index === 1) {
      runtime.delayWet.gain.setTargetAtTime((Math.max(0, Math.min(100, value)) / 100) * 0.6, ctx.currentTime, 0.03);
    } else {
      runtime.drive.curve = makeDriveCurve(value / 100);
    }
  }

  // ---- RACK EFFECTS AVANZATI (Web Audio API) ----

  /** Echo: forza mix (dry/wet) del delay. */
  setEchoStrength(deckKey: DeckKey, strength: number): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.delayWet.gain.setTargetAtTime((Math.max(0, Math.min(100, strength)) / 100) * 0.9, ctx.currentTime, 0.02);
  }

  /** Echo: lunghezza in battiti (1/4, 1/2, 3/4 ...). */
  setEchoLength(deckKey: DeckKey, beats: number): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    const bpm = 128 * this.getRate(deckKey);
    runtime.delay.delayTime.setTargetAtTime(Math.max(0.05, beats * 60 / Math.max(bpm, 1)), ctx.currentTime, 0.02);
  }

  /** Echo: filtro audio (Lowpass/Highpass) sul percorso dell'eco. */
  setEchoFilter(deckKey: DeckKey, type: BiquadFilterType, frequency: number): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.echoFilter.type = type;
    runtime.echoFilter.frequency.setTargetAtTime(Math.max(20, Math.min(20000, frequency)), ctx.currentTime, 0.02);
  }

  /** Trailing Stop: tempo di sfumata dell'eco al prossimo stop del deck. */
  setEchoTrailingStop(deckKey: DeckKey, seconds: number): void {
    this.echoTrailing[deckKey] = Math.max(0.05, seconds);
  }

  /** Reverb: room size, brightness (damping) e wet only. */
  setReverb(deckKey: DeckKey, roomSize: number, brightness: number, wetOnly: boolean): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.reverbWet.gain.setTargetAtTime((Math.max(0, Math.min(100, roomSize)) / 100) * 0.9, ctx.currentTime, 0.02);
    runtime.reverbDry.gain.setTargetAtTime(wetOnly ? 0 : 1, ctx.currentTime, 0.02);
    runtime.reverbDamp.frequency.setTargetAtTime(200 + Math.max(0, Math.min(100, brightness)) * 8, ctx.currentTime, 0.02);
  }

  // ---- ESTRAI VOCE (vocal stem isolator istantaneo) ----

  /**
   * Isola istantaneamente lo stem vocale del deck:
   * mid extraction (L+R), high-pass 185Hz, low-pass 6.2kHz, boost presenza
   * e taglio del rumble. Crossfade dry/wet di 30ms per evitare click.
   */
  setVocalIsolation(deckKey: DeckKey, enabled: boolean): void {
    this.vocalIsolation[deckKey] = enabled;
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    const now = ctx.currentTime;
    const ramp = 0.035;
    runtime.vocalDry.gain.setTargetAtTime(enabled ? 0 : 1, now, ramp);
    runtime.vocalWet.gain.setTargetAtTime(enabled ? 1.18 : 0, now, ramp);
    runtime.vocalHighPass.frequency.setTargetAtTime(enabled ? 185 : 20, now, ramp);
    runtime.vocalLowPass.frequency.setTargetAtTime(enabled ? 6200 : 20000, now, ramp);
    runtime.vocalPresence.gain.setTargetAtTime(enabled ? 4.5 : 0, now, ramp);
    runtime.vocalRumble.gain.setTargetAtTime(enabled ? -6 : 0, now, ramp);
  }

  isVocalIsolation(deckKey: DeckKey): boolean {
    return this.vocalIsolation[deckKey];
  }

  /** Noise Generator: scatta un burst di rumore con filtro e intensità. */
  startNoise(deckKey: DeckKey, duration: number, peak: number, type: BiquadFilterType, frequency: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const source = ctx.createBufferSource();
    source.buffer = this.noise();
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    const when = ctx.currentTime + 0.01;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(Math.max(0, peak), when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain as GainNode);
    source.start(when);
    source.stop(when + duration + 0.05);
    const sources = this.noiseSources[deckKey] ?? [];
    sources.push(source);
    this.noiseSources[deckKey] = sources;
  }

  stopNoise(deckKey: DeckKey): void {
    const sources = this.noiseSources[deckKey];
    sources?.forEach((source) => {
      try {
        source.stop();
      } catch {
        // Source may already be stopped
      }
    });
    this.noiseSources[deckKey] = [];
  }

  /** Filter HP/LP dedicato (utilizzato anche dal rack effetti). */
  setHighPass(deckKey: DeckKey, value: number): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.fxFilter.type = 'highpass';
    runtime.fxFilter.frequency.setTargetAtTime(filterFrequency(value), ctx.currentTime, 0.03);
  }

  setLowPass(deckKey: DeckKey, value: number): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.fxFilter.type = 'lowpass';
    runtime.fxFilter.frequency.setTargetAtTime(filterFrequency(value), ctx.currentTime, 0.03);
  }

  private noise(): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const ctx = this.ctx;
    if (!ctx) {
      throw new Error('AudioContext non disponibile');
    }
    const length = Math.floor(ctx.sampleRate * 1);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  setLoop(deckKey: DeckKey, inPoint: number | null, outPoint: number | null, enabled: boolean): void {
    this.loopState[deckKey] = { in: inPoint, out: outPoint, enabled };
    const source = this.sources[deckKey];
    if (!source) return;
    if (enabled && inPoint !== null && outPoint !== null && outPoint - inPoint > 0.1) {
      source.loop = true;
      source.loopStart = inPoint;
      source.loopEnd = outPoint;
    } else {
      source.loop = false;
    }
  }

  setEQ(deckKey: DeckKey, eq: EQBand): void {
    this.applyEQ(deckKey, eq);
  }

  private applyEQ(deckKey: DeckKey, eq: EQBand): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.eqLow.gain.setTargetAtTime(dbToGain(eq.low - 12), ctx.currentTime, 0.02);
    runtime.eqMid.gain.setTargetAtTime(dbToGain(eq.mid - 12), ctx.currentTime, 0.02);
    runtime.eqHigh.gain.setTargetAtTime(dbToGain(eq.high - 12), ctx.currentTime, 0.02);
  }

  private applyCrossGain(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const value = this.crossfaderValue;
    // Lato sinistro = Deck A/C, lato destro = Deck B/D. A centro entrambi aperti.
    const leftGain = value <= 0 ? 1 : Math.max(0, 1 - value);
    const rightGain = value >= 0 ? 1 : Math.max(0, 1 + value);
    const apply = (deckKey: DeckKey, gain: number) => {
      const runtime = this.getRuntime(deckKey);
      runtime.crossGain.gain.setTargetAtTime(Math.max(0, gain), ctx.currentTime, 0.02);
    };
    apply('A', leftGain);
    apply('C', leftGain);
    apply('B', rightGain);
    apply('D', rightGain);
  }

  setCrossfader(value: number): void {
    this.crossfaderValue = value;
    this.applyCrossGain();
  }

  setMasterVolume(volume: number): void {
    this.ensureContext();
    const ctx = this.ctx as AudioContext;
    const masterGain = this.masterGain as GainNode;
    masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume / 100)), ctx.currentTime, 0.02);
  }

  getBpm(deckKey: DeckKey): number {
    return Math.round(BASE_BPM * this.getRate(deckKey));
  }

  getCuePoint(deckKey: DeckKey): number {
    return this.cuePoints[deckKey];
  }

  setCuePoint(deckKey: DeckKey, seconds: number): void {
    this.cuePoints[deckKey] = seconds;
  }

  dispose(): void {
    for (const deckKey of DECK_KEYS) {
      const source = this.sources[deckKey];
      if (source) {
        try {
          source.stop();
        } catch {
          // noop
        }
      }
    }
    if (this.ctx) {
      void this.ctx.close();
    }
  }
}
