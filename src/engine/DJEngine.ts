import type { DeckKey, EQBand, StemsState, StemId, VocalMode } from '@/types';
export type { VocalMode } from '@/types';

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
  lastTarget: number;
  lastTime: number;
  position: number;
  velocity: number;
}

interface DeckRuntime {
  audio: HTMLAudioElement;
  mediaSource: MediaElementAudioSourceNode;
  stemDry: GainNode;
  stemSum: GainNode;
  stemVocal: GainNode;
  stemInstru: GainNode;
  stemBass: GainNode;
  stemDrums: GainNode;
  eqLow: BiquadFilterNode;
  eqMid: BiquadFilterNode;
  eqHigh: BiquadFilterNode;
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
  flangerDry: GainNode;
  flangerWet: GainNode;
  flangerMix: GainNode;
  flangerDelay: DelayNode;
  flangerFeedback: GainNode;
  flangerLfo: OscillatorNode;
  flangerLfoGain: GainNode;
  spiralDelay: DelayNode;
  spiralFeedback: GainNode;
  spiralWet: GainNode;
  spiralDamp: BiquadFilterNode;
  transGain: GainNode;
  transLfo: OscillatorNode;
  transDepth: GainNode;
  censorGain: GainNode;
  analyser: AnalyserNode;
}

interface FluidGridState {
  enabled: boolean;
  baseBpm: number;
  phase: number;
  adaptiveBpm: number;
  lastTime: number;
  prevBass: number;
  lastBeatTime: number;
}

interface SlipRollState {
  active: boolean;
  startPosition: number;
  startTime: number;
  rate: number;
}

const DECK_KEYS: DeckKey[] = ['A', 'B', 'C', 'D'];
const BASE_BPM = 128;
const NEUTRAL_EQ: EQBand = { low: 12, mid: 12, high: 12 };
const PEAK_BUCKETS = 2048;
const EMPTY_STEMS: StemsState = { vocal: false, instru: false, bass: false, drums: false };

/** Headroom fisso sul sommatore master prima del limiter. */
const MASTER_HEADROOM = 0.72;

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

/**
 * Curva brickwall del master: trasparente sotto la soglia, saturazione
 * morbida fino a un tetto rigido di 1.0.
 */
function makeBrickwallCurve(): Float32Array {
  const samples = 4096;
  const threshold = 0.82;
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / (samples - 1) - 1;
    const abs = Math.abs(x);
    const y =
      abs <= threshold
        ? x
        : Math.sign(x) * (threshold + (1 - threshold) * Math.tanh((abs - threshold) / (1 - threshold)));
    curve[i] = Math.max(-1, Math.min(1, y));
  }
  return curve;
}

/**
 * Profilo waveform leggero generato al volo dai metadati del brano: nessuna
 * decodifica PCM, nessun byte letto dal file (zero RAM anche su set da 3 ore).
 */
function synthesizePeaks(seedText: string, bucketCount: number = PEAK_BUCKETS): Float32Array {
  const peaks = new Float32Array(bucketCount);
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  let max = 0.0001;
  const phrase = 24;
  for (let i = 0; i < bucketCount; i += 1) {
    const phase = (i % phrase) / phrase;
    const kick = Math.exp(-phase * 6) * 0.35;
    const section = 0.45 + 0.25 * Math.sin((i / bucketCount) * Math.PI * 6 + (hash & 7));
    const groove = 0.55 + 0.45 * Math.sin(i * 0.071 + (hash & 31));
    const value = Math.max(0.08, section * groove * (0.55 + 0.45 * rand()) + kick * (0.6 + 0.4 * rand()));
    peaks[i] = value;
    if (value > max) max = value;
  }
  for (let i = 0; i < bucketCount; i += 1) peaks[i] /= max;
  return peaks;
}

export type DeckEndedListener = (deckKey: DeckKey) => void;

export class DJEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private masterLeftAnalyser: AnalyserNode | null = null;
  private masterRightAnalyser: AnalyserNode | null = null;
  private recordingDestination: MediaStreamAudioDestinationNode | null = null;
  private levelBuffer: Float32Array | null = null;
  private levelBufferL: Float32Array | null = null;
  private levelBufferR: Float32Array | null = null;
  private waveformBuffer: Float32Array | null = null;
  private deckLevelBuffers: Partial<Record<DeckKey, Float32Array>> = {};
  private deckFreqBuffers: Partial<Record<DeckKey, Uint8Array>> = {};
  private deckPulseStates: Partial<Record<DeckKey, PulseState>> = {};
  private masterFreqBuffer: Uint8Array | null = null;
  private masterPulseState: PulseState = { bass: 0, prevBass: 0, beat: 0, last: 0 };
  private runtimes: Partial<Record<DeckKey, DeckRuntime>> = {};
  private peaks: Record<DeckKey, Float32Array> = {
    A: new Float32Array(0),
    B: new Float32Array(0),
    C: new Float32Array(0),
    D: new Float32Array(0),
  };
  private objectUrls: Record<DeckKey, string | null> = { A: null, B: null, C: null, D: null };
  private durations: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  private rates: Record<DeckKey, number> = { A: 1, B: 1, C: 1, D: 1 };
  private offsets: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  private cuePoints: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  private playing: Record<DeckKey, boolean> = { A: false, B: false, C: false, D: false };
  private endedFlags: Record<DeckKey, boolean> = { A: false, B: false, C: false, D: false };
  private crossfaderValue = 0;
  private echoTrailing: Record<DeckKey, number> = { A: 0.8, B: 0.8, C: 0.8, D: 0.8 };
  private loopState: Record<DeckKey, { in: number | null; out: number | null; enabled: boolean }> = {
    A: { in: null, out: null, enabled: false },
    B: { in: null, out: null, enabled: false },
    C: { in: null, out: null, enabled: false },
    D: { in: null, out: null, enabled: false },
  };
  private pitchBends: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  private spirals: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  private vinylBrakes: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  private transValues: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  private slipRolls: Record<DeckKey, SlipRollState> = {
    A: { active: false, startPosition: 0, startTime: 0, rate: 1 },
    B: { active: false, startPosition: 0, startTime: 0, rate: 1 },
    C: { active: false, startPosition: 0, startTime: 0, rate: 1 },
    D: { active: false, startPosition: 0, startTime: 0, rate: 1 },
  };
  private fluidGrids: Record<DeckKey, FluidGridState> = {
    A: { enabled: false, baseBpm: 0, phase: 0, adaptiveBpm: 0, lastTime: 0, prevBass: 0, lastBeatTime: 0 },
    B: { enabled: false, baseBpm: 0, phase: 0, adaptiveBpm: 0, lastTime: 0, prevBass: 0, lastBeatTime: 0 },
    C: { enabled: false, baseBpm: 0, phase: 0, adaptiveBpm: 0, lastTime: 0, prevBass: 0, lastBeatTime: 0 },
    D: { enabled: false, baseBpm: 0, phase: 0, adaptiveBpm: 0, lastTime: 0, prevBass: 0, lastBeatTime: 0 },
  };
  private fluidFreqBuffers: Partial<Record<DeckKey, Uint8Array>> = {};
  private masterVolume = 0.85;
  private ducked = false;
  private sandbox = false;
  private limiter: DynamicsCompressorNode | null = null;
  private limiterEnabled = true;
  private keyLocks: Record<DeckKey, boolean> = { A: false, B: false, C: false, D: false };
  private censors: Record<DeckKey, boolean> = { A: false, B: false, C: false, D: false };
  private reverses: Record<DeckKey, boolean> = { A: false, B: false, C: false, D: false };
  private beatgridAnchors: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  private roomGain: GainNode | null = null;
  private sandboxGain: GainNode | null = null;
  private scratches: Partial<Record<DeckKey, ScratchState>> = {};
  private stems: Record<DeckKey, StemsState> = {
    A: { ...EMPTY_STEMS },
    B: { ...EMPTY_STEMS },
    C: { ...EMPTY_STEMS },
    D: { ...EMPTY_STEMS },
  };
  private loadTokens: Record<DeckKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  private noiseSources: Partial<Record<DeckKey, AudioBufferSourceNode[]>> = {};
  private noiseBuffer: AudioBuffer | null = null;
  private tickerId: number | null = null;
  private endListeners = new Set<DeckEndedListener>();

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctor();

      // Sommatore master: pre-gain headroom -> limiter -> brickwall shaper -> out.
      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.85;

      const headroom = ctx.createGain();
      headroom.gain.value = MASTER_HEADROOM;

      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -2.5;
      limiter.knee.value = 0;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.08;
      this.limiter = limiter;

      const brickwall = ctx.createWaveShaper();
      brickwall.curve = makeBrickwallCurve();
      brickwall.oversample = '2x';

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const splitter = ctx.createChannelSplitter(2);
      const leftAnalyser = ctx.createAnalyser();
      const rightAnalyser = ctx.createAnalyser();
      leftAnalyser.fftSize = 256;
      rightAnalyser.fftSize = 256;

      // Destinazione di registrazione live (MediaRecorder): pesca il master
      // dopo limiter/brickwall, quindi registra esattamente quello che si sente.
      const recordingDestination = ctx.createMediaStreamDestination();

      // Due uscite separate:
      //  - roomGain  : uscita sala / master live + registrazione
      //  - sandboxOut: preascolto locale (attivo solo in SANDBOX, sala muta)
      const roomGain = ctx.createGain();
      roomGain.gain.value = 1;
      const sandboxOut = ctx.createGain();
      sandboxOut.gain.value = 0;

      masterGain.connect(headroom);
      headroom.connect(limiter);
      limiter.connect(brickwall);
      brickwall.connect(analyser);
      brickwall.connect(roomGain);
      roomGain.connect(ctx.destination);
      roomGain.connect(recordingDestination);
      brickwall.connect(sandboxOut);
      sandboxOut.connect(ctx.destination);
      brickwall.connect(splitter);
      splitter.connect(leftAnalyser, 0);
      splitter.connect(rightAnalyser, 1);

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.analyser = analyser;
      this.masterLeftAnalyser = leftAnalyser;
      this.masterRightAnalyser = rightAnalyser;
      this.recordingDestination = recordingDestination;
      this.roomGain = roomGain;
      this.sandboxGain = sandboxOut;
      this.tickerId = window.setInterval(() => this.tick(), 40);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /** Controllo periodico leggero: loop point, fine traccia, fluid grid. */
  private tick(): void {
    const now = performance.now();
    for (const key of DECK_KEYS) {
      const runtime = this.runtimes[key];
      if (!runtime) continue;
      const audio = runtime.audio;
      const loop = this.loopState[key];
      if (
        this.playing[key] &&
        loop.enabled &&
        loop.in !== null &&
        loop.out !== null &&
        loop.out - loop.in > 0.05 &&
        audio.currentTime >= loop.out
      ) {
        const length = loop.out - loop.in;
        const overshoot = (audio.currentTime - loop.out) % length;
        try {
          audio.currentTime = loop.in + Math.max(0, overshoot);
        } catch {
          // seek non disponibile in questo istante
        }
      }
      // REVERSE (POI / TRACK EDITOR): riavvolgimento reale del brano in
      // streaming — ogni tick sposta il punto di lettura all'indietro.
      if (this.playing[key] && this.reverses[key] && !this.scratches[key]) {
        const step = 0.04 * this.effectiveRate(key);
        const next = audio.currentTime - step;
        if (next <= 0) {
          this.playing[key] = false;
          this.endedFlags[key] = false;
          try {
            audio.pause();
            audio.currentTime = 0;
          } catch {
            // ignorato
          }
          this.offsets[key] = 0;
        } else {
          this.offsets[key] = next;
          try {
            audio.currentTime = next;
          } catch {
            // seek non disponibile in questo istante
          }
        }
      }
      this.stepFluidGrid(key, runtime, now);
    }
  }

  /**
   * FLUID GRID: griglia BPM adattiva a velocita variabile. La fase di battuta
   * avanza col BPM effettivo e viene richiusa dolcemente sui colpi di cassa
   * rilevati dall'analyser, compensando derive e variazioni di tempo.
   */
  private stepFluidGrid(deckKey: DeckKey, runtime: DeckRuntime, now: number): void {
    const state = this.fluidGrids[deckKey];
    if (!state.enabled) {
      state.lastTime = now;
      return;
    }
    if (!this.playing[deckKey] || state.baseBpm <= 0) {
      state.lastTime = now;
      state.prevBass = 0;
      return;
    }
    if (state.adaptiveBpm <= 0) state.adaptiveBpm = state.baseBpm;
    const dt = state.lastTime > 0 ? Math.min(0.25, Math.max(0, (now - state.lastTime) / 1000)) : 0.04;
    state.lastTime = now;
    const rateMul = this.effectiveRate(deckKey);
    const bpmNow = state.adaptiveBpm * rateMul;
    state.phase += (dt * bpmNow) / 60;
    if (state.phase >= 1) state.phase -= Math.floor(state.phase);

    // Analisi energia bassa per agganciare la griglia al beat reale.
    let data = this.fluidFreqBuffers[deckKey];
    if (!data || data.length !== runtime.analyser.frequencyBinCount) {
      data = new Uint8Array(runtime.analyser.frequencyBinCount);
      this.fluidFreqBuffers[deckKey] = data;
    }
    runtime.analyser.getByteFrequencyData(data);
    const bins = Math.min(4, data.length);
    let sum = 0;
    for (let i = 0; i < bins; i += 1) sum += data[i];
    const bass = bins > 0 ? sum / (bins * 255) : 0;
    const rising = bass - state.prevBass > 0.06 && bass > 0.3;
    state.prevBass += (bass - state.prevBass) * 0.35;
    if (rising) {
      if (state.lastBeatTime > 0) {
        const interval = (now - state.lastBeatTime) / 1000;
        if (interval > 0.25 && interval < 1.4) {
          const measured = 60 / interval;
          // Correzione morbida del BPM adattivo (max +/- 1.2% per beat).
          const target = state.baseBpm + (measured / Math.max(0.2, rateMul) - state.baseBpm) * 0.08;
          const clamped = Math.max(state.baseBpm * 0.94, Math.min(state.baseBpm * 1.06, target));
          state.adaptiveBpm += (clamped - state.adaptiveBpm) * 0.25;
        }
      }
      state.lastBeatTime = now;
      // Richiusura di fase: il beat rilevato riporta la griglia verso 0.
      if (state.phase > 0.08 && state.phase < 0.92) {
        state.phase = state.phase > 0.5 ? 0 : state.phase * 0.35;
      } else if (state.phase >= 0.92) {
        state.phase = 0;
      }
    }
  }

  /** Abilita/disabilita FLUID GRID sul deck con BPM di riferimento del brano. */
  setFluidGrid(deckKey: DeckKey, enabled: boolean, baseBpm = 0): void {
    const state = this.fluidGrids[deckKey];
    state.enabled = enabled;
    if (baseBpm > 0) state.baseBpm = baseBpm;
    state.adaptiveBpm = state.baseBpm;
    state.phase = 0;
    state.lastTime = performance.now();
    state.prevBass = 0;
    state.lastBeatTime = 0;
  }

  /** Info griglia fluida: fase 0..1, BPM adattivo, stato. */
  getFluidGrid(deckKey: DeckKey): { enabled: boolean; phase: number; bpm: number } {
    const state = this.fluidGrids[deckKey];
    return {
      enabled: state.enabled,
      phase: state.phase,
      bpm: state.adaptiveBpm > 0 ? state.adaptiveBpm * this.effectiveRate(deckKey) : state.baseBpm * this.effectiveRate(deckKey),
    };
  }

  /** SANDBOX: isola il preascolto locale, protegge l'uscita sala/registrazione. */
  setSandbox(enabled: boolean): void {
    this.sandbox = enabled;
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    this.roomGain?.gain.setTargetAtTime(enabled ? 0 : 1, now, 0.015);
    this.sandboxGain?.gain.setTargetAtTime(enabled ? 1 : 0, now, 0.015);
  }

  isSandbox(): boolean {
    return this.sandbox;
  }

  /** Talkover / Shoutout: ducking automatico del volume musica. */
  setDuck(active: boolean): void {
    this.ducked = active;
    this.applyMasterVolume();
  }

  isDucked(): boolean {
    return this.ducked;
  }

  getContext(): AudioContext {
    return this.ensureContext();
  }

  /** Stream master per la registrazione live (MediaStreamDestination + MediaRecorder). */
  getRecordingStream(): MediaStream | null {
    this.ensureContext();
    return this.recordingDestination?.stream ?? null;
  }

  /** Registra un listener invocato a fine brano (per Automix). */
  onDeckEnded(listener: DeckEndedListener): () => void {
    this.endListeners.add(listener);
    return () => {
      this.endListeners.delete(listener);
    };
  }

  /**
   * Sblocca l'AudioContext (Chrome/Safari/iOS/Android lo tengono in stato
   * "suspended" finché non riceve un gesto utente).
   */
  async unlock(): Promise<AudioContext> {
    const ctx = this.ensureContext();
    if (ctx.state !== 'running') {
      try {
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

  isContextRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  isDeckPlaying(deckKey: DeckKey): boolean {
    return this.playing[deckKey];
  }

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

  /**
   * Copia lo spettro FFT in dB (0..255, 128 bin) del master in `target`.
   * Usata dall'analizzatore a barre LED dello STUDIO FX RACK.
   * Restituisce false se il motore audio non e ancora sbloccato.
   */
  getMasterSpectrum(target: Uint8Array): boolean {
    if (!this.analyser) return false;
    if (target.length !== this.analyser.frequencyBinCount) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  /**
   * Copia la forma d'onda time-domain del master (post limiter) in `target`,
   * ricampionandola sulla lunghezza richiesta. Restituisce il picco 0..1.
   * Usata dall'oscilloscopio neon del display live in PianoView.
   */
  getMasterWaveform(target: Float32Array): number {
    const n = target.length;
    if (n === 0) return 0;
    if (!this.analyser) {
      target.fill(0);
      return 0;
    }
    const size = this.analyser.fftSize;
    if (!this.waveformBuffer || this.waveformBuffer.length !== size) {
      this.waveformBuffer = new Float32Array(size);
    }
    this.analyser.getFloatTimeDomainData(this.waveformBuffer);
    let peak = 0;
    for (let i = 0; i < n; i += 1) {
      const src = Math.min(size - 1, Math.floor((i * size) / n));
      const value = this.waveformBuffer[src];
      target[i] = value;
      const abs = Math.abs(value);
      if (abs > peak) peak = abs;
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
    const bins = Math.min(4, data.length);
    let sum = 0;
    for (let i = 0; i < bins; i += 1) sum += data[i];
    const average = bins > 0 ? sum / (bins * 255) : 0;
    return { bass: Math.min(1, average * 1.9), buf: data };
  }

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

    // Elemento <audio> in streaming puro: preload metadata + object URL.
    // Nessun byte PCM viene mai tenuto in memoria.
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.setAttribute('playsinline', '');
    audio.crossOrigin = null;
    const mediaSource = ctx.createMediaElementSource(audio);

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

    // ---- Rack Effetti - Reverb ----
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

    // Censor: gain dedicato per il muto istantaneo (POI / TRACK EDITOR).
    const censorGain = ctx.createGain();
    censorGain.gain.value = 1;

    const crossGain = ctx.createGain();
    crossGain.gain.value = 1;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.7;

    const cueGain = ctx.createGain();
    cueGain.gain.value = 0;

    // ---- STEMS SEPARATION REALI (Web Audio filters) ----
    // 4 rami paralleli dedicati sul segnale in streaming:
    //  - VOCAL  : estrazione centro (L+R) + passa-banda voce + presenza
    //  - INSTRU : estrazione side (L-R) + passa-alto (rimuove il centro/voce)
    //  - BASS   : lowpass dedicato sul sub/basso
    //  - DRUMS  : split cassa (lowpass) + transienti/hat (highpass) + snare
    // Di default il mix passa dal ramo DRY (bit-perfect); attivando uno o più
    // tasti si ascoltano solo gli stem selezionati (solo/mute istantaneo).
    const stemSum = ctx.createGain();
    stemSum.gain.value = 1;
    const stemDry = ctx.createGain();
    stemDry.gain.value = 1;
    const stemVocalOut = ctx.createGain();
    stemVocalOut.gain.value = 0;
    const stemInstruOut = ctx.createGain();
    stemInstruOut.gain.value = 0;
    const stemBassOut = ctx.createGain();
    stemBassOut.gain.value = 0;
    const stemDrumsOut = ctx.createGain();
    stemDrumsOut.gain.value = 0;

    // VOCAL branch
    const vocalSplit = ctx.createChannelSplitter(2);
    const vocalL = ctx.createGain();
    vocalL.gain.value = 0.5;
    const vocalR = ctx.createGain();
    vocalR.gain.value = 0.5;
    const vocalMid = ctx.createGain();
    const vocalHp = ctx.createBiquadFilter();
    vocalHp.type = 'highpass';
    vocalHp.frequency.value = 190;
    vocalHp.Q.value = 0.75;
    const vocalLp = ctx.createBiquadFilter();
    vocalLp.type = 'lowpass';
    vocalLp.frequency.value = 6200;
    vocalLp.Q.value = 0.75;
    const vocalPresence = ctx.createBiquadFilter();
    vocalPresence.type = 'peaking';
    vocalPresence.frequency.value = 2800;
    vocalPresence.Q.value = 1.1;
    vocalPresence.gain.value = 4;
    mediaSource.connect(vocalSplit);
    vocalSplit.connect(vocalL, 0);
    vocalSplit.connect(vocalR, 1);
    vocalL.connect(vocalMid);
    vocalR.connect(vocalMid);
    vocalMid.connect(vocalHp);
    vocalHp.connect(vocalLp);
    vocalLp.connect(vocalPresence);
    vocalPresence.connect(stemVocalOut);
    stemVocalOut.connect(stemSum);

    // INSTRU branch (side extraction: cancella il centro/voce)
    const sideSplit = ctx.createChannelSplitter(2);
    const sideL = ctx.createGain();
    sideL.gain.value = 1;
    const sideR = ctx.createGain();
    sideR.gain.value = -1;
    const sideSum = ctx.createGain();
    const instruHp = ctx.createBiquadFilter();
    instruHp.type = 'highpass';
    instruHp.frequency.value = 110;
    instruHp.Q.value = 0.7;
    const instruLp = ctx.createBiquadFilter();
    instruLp.type = 'lowpass';
    instruLp.frequency.value = 18000;
    instruLp.Q.value = 0.7;
    mediaSource.connect(sideSplit);
    sideSplit.connect(sideL, 0);
    sideSplit.connect(sideR, 1);
    sideL.connect(sideSum);
    sideR.connect(sideSum);
    sideSum.connect(instruHp);
    instruHp.connect(instruLp);
    instruLp.connect(stemInstruOut);
    stemInstruOut.connect(stemSum);

    // BASS branch
    const bassLp = ctx.createBiquadFilter();
    bassLp.type = 'lowpass';
    bassLp.frequency.value = 180;
    bassLp.Q.value = 0.9;
    const bassLp2 = ctx.createBiquadFilter();
    bassLp2.type = 'lowpass';
    bassLp2.frequency.value = 220;
    bassLp2.Q.value = 0.7;
    mediaSource.connect(bassLp);
    bassLp.connect(bassLp2);
    bassLp2.connect(stemBassOut);
    stemBassOut.connect(stemSum);

    // DRUMS branch (cassa + corpo snare + hats/transienti)
    const drumKickLp = ctx.createBiquadFilter();
    drumKickLp.type = 'lowpass';
    drumKickLp.frequency.value = 160;
    drumKickLp.Q.value = 0.8;
    const drumKickGain = ctx.createGain();
    drumKickGain.gain.value = 0.85;
    const drumBodyHp = ctx.createBiquadFilter();
    drumBodyHp.type = 'highpass';
    drumBodyHp.frequency.value = 170;
    drumBodyHp.Q.value = 0.7;
    const drumBodyLp = ctx.createBiquadFilter();
    drumBodyLp.type = 'lowpass';
    drumBodyLp.frequency.value = 650;
    drumBodyLp.Q.value = 0.9;
    const drumSnare = ctx.createBiquadFilter();
    drumSnare.type = 'peaking';
    drumSnare.frequency.value = 1900;
    drumSnare.Q.value = 0.8;
    drumSnare.gain.value = 5;
    const drumHighHp = ctx.createBiquadFilter();
    drumHighHp.type = 'highpass';
    drumHighHp.frequency.value = 3600;
    drumHighHp.Q.value = 0.7;
    const drumHighGain = ctx.createGain();
    drumHighGain.gain.value = 0.8;
    mediaSource.connect(drumKickLp);
    drumKickLp.connect(drumKickGain);
    drumKickGain.connect(stemDrumsOut);
    mediaSource.connect(drumBodyHp);
    drumBodyHp.connect(drumBodyLp);
    drumBodyLp.connect(drumSnare);
    drumSnare.connect(stemDrumsOut);
    mediaSource.connect(drumHighHp);
    drumHighHp.connect(drumHighGain);
    drumHighGain.connect(stemDrumsOut);
    stemDrumsOut.connect(stemSum);

    mediaSource.connect(stemDry);
    stemDry.connect(stemSum);

    stemSum.connect(eqLow);

    eqLow.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(fxFilter);
    eqHigh.connect(echoFilter);
    echoFilter.connect(delay);
    delay.connect(delayFeedback);
    delayFeedback.connect(delay);
    delay.connect(delayWet);
    delayWet.connect(trimGain);

    // Percorso FX del canale: filtro -> flanger -> trim.
    fxFilter.connect(trimGain);
    fxFilter.connect(reverbDry);
    reverbDry.connect(reverbMix);
    fxFilter.connect(reverbDelay);
    reverbDelay.connect(reverbFeedback);
    reverbFeedback.connect(reverbDelay);
    reverbDelay.connect(reverbDamp);
    reverbDamp.connect(reverbWet);
    reverbWet.connect(reverbMix);
    reverbMix.connect(trimGain);

    // Flanger in parallelo
    const flangerDry = ctx.createGain();
    flangerDry.gain.value = 1;
    const flangerWet = ctx.createGain();
    flangerWet.gain.value = 0;
    const flangerMix = ctx.createGain();
    flangerMix.gain.value = 1;
    const flangerDelay = ctx.createDelay(0.05);
    flangerDelay.delayTime.value = 0.005;
    const flangerFeedback = ctx.createGain();
    flangerFeedback.gain.value = 0.45;
    const flangerLfo = ctx.createOscillator();
    flangerLfo.type = 'sine';
    flangerLfo.frequency.value = 0.35;
    const flangerLfoGain = ctx.createGain();
    flangerLfoGain.gain.value = 0.0015;
    // Inserimento flanger tra eq e trim (dry/wet bilanciato)
    flangerLfo.connect(flangerLfoGain);
    flangerLfoGain.connect(flangerDelay.delayTime);
    flangerLfo.start();
    trimGain.disconnect();
    trimGain.connect(flangerDry);
    flangerDry.connect(flangerMix);
    trimGain.connect(flangerDelay);
    flangerDelay.connect(flangerFeedback);
    flangerFeedback.connect(flangerDelay);
    flangerDelay.connect(flangerWet);
    flangerWet.connect(flangerMix);

    // ---- SPIRAL: delay ascendente con feedback e filtro ----
    const spiralWet = ctx.createGain();
    spiralWet.gain.value = 0;
    const spiralDelay = ctx.createDelay(1.5);
    spiralDelay.delayTime.value = 0.2;
    const spiralFeedback = ctx.createGain();
    spiralFeedback.gain.value = 0.4;
    const spiralDamp = ctx.createBiquadFilter();
    spiralDamp.type = 'bandpass';
    spiralDamp.frequency.value = 1200;
    spiralDamp.Q.value = 0.8;
    fxFilter.connect(spiralDelay);
    spiralDelay.connect(spiralDamp);
    spiralDamp.connect(spiralFeedback);
    spiralFeedback.connect(spiralDelay);
    spiralDamp.connect(spiralWet);
    spiralWet.connect(trimGain);

    // ---- TRANS: gate ritmico (square LFO sul gain) ----
    const transGain = ctx.createGain();
    transGain.gain.value = 1;
    const transLfo = ctx.createOscillator();
    transLfo.type = 'square';
    transLfo.frequency.value = 8;
    const transDepth = ctx.createGain();
    transDepth.gain.value = 0;
    transLfo.connect(transDepth);
    transDepth.connect(transGain.gain);
    transLfo.start();
    flangerMix.connect(transGain);
    transGain.connect(drive);

    drive.connect(deckGain);
    deckGain.connect(censorGain);
    censorGain.connect(crossGain);
    crossGain.connect(analyser);
    analyser.connect(this.masterGain as GainNode);
    flangerMix.connect(cueGain);
    cueGain.connect(this.masterGain as GainNode);

    // Eventi elemento audio (streaming)
    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        this.durations[deckKey] = audio.duration;
      }
    });
    audio.addEventListener('durationchange', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        this.durations[deckKey] = audio.duration;
      }
    });
    audio.addEventListener('ended', () => {
      if (!this.playing[deckKey] && !this.endedFlags[deckKey]) {
        // fine naturale: notifica solo se il deck era in riproduzione
        return;
      }
      this.playing[deckKey] = false;
      this.endedFlags[deckKey] = false;
      if (this.scratches[deckKey]) return;
      this.endListeners.forEach((listener) => {
        try {
          listener(deckKey);
        } catch {
          // listener non critico
        }
      });
    });

    const runtime: DeckRuntime = {
      audio,
      mediaSource,
      stemDry,
      stemSum,
      stemVocal: stemVocalOut,
      stemInstru: stemInstruOut,
      stemBass: stemBassOut,
      stemDrums: stemDrumsOut,
      eqLow,
      eqMid,
      eqHigh,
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
      flangerDry,
      flangerWet,
      flangerMix,
      flangerDelay,
      flangerFeedback,
      flangerLfo,
      flangerLfoGain,
      spiralDelay,
      spiralFeedback,
      spiralWet,
      spiralDamp,
      transGain,
      transLfo,
      transDepth,
      censorGain,
      analyser,
    };
    this.runtimes[deckKey] = runtime;
    return runtime;
  }

  /**
   * Carica un brano in streaming puro: nessun arrayBuffer()/decodeAudioData(),
   * solo URL.createObjectURL(file) su <audio preload="metadata">. Il vecchio
   * object URL viene revocato immediatamente al cambio traccia.
   */
  async loadFile(deckKey: DeckKey, file: File): Promise<TrackMeta> {
    const token = (this.loadTokens[deckKey] += 1);
    await this.unlock();
    const runtime = this.getRuntime(deckKey);
    const audio = runtime.audio;

    // Ferma e scollega la traccia precedente, revocando il vecchio URL.
    this.playing[deckKey] = false;
    this.endedFlags[deckKey] = false;
    this.scratches[deckKey] = undefined;
    try {
      audio.pause();
    } catch {
      // ignorato
    }
    audio.removeAttribute('src');
    try {
      audio.load();
    } catch {
      // ignorato
    }
    const oldUrl = this.objectUrls[deckKey];
    if (oldUrl) {
      URL.revokeObjectURL(oldUrl);
      this.objectUrls[deckKey] = null;
    }
    if (this.loadTokens[deckKey] !== token) {
      return { title: formatTitle(file.name), duration: 0 };
    }

    const url = URL.createObjectURL(file);
    this.objectUrls[deckKey] = url;

    this.durations[deckKey] = 0;
    this.peaks[deckKey] = synthesizePeaks(`${file.name}:${file.size}`);
    this.offsets[deckKey] = 0;
    this.rates[deckKey] = 1;
    this.pitchBends[deckKey] = 0;
    this.spirals[deckKey] = 0;
    this.vinylBrakes[deckKey] = 0;
    this.transValues[deckKey] = 0;
    this.slipRolls[deckKey] = { active: false, startPosition: 0, startTime: 0, rate: 1 };
    this.loopState[deckKey] = { in: null, out: null, enabled: false };
    this.cuePoints[deckKey] = 0;
    this.reverses[deckKey] = false;
    this.beatgridAnchors[deckKey] = 0;
    if (this.censors[deckKey]) {
      this.censors[deckKey] = false;
      runtime.censorGain.gain.value = 1;
    }

    audio.preload = 'metadata';
    audio.playbackRate = 1;
    audio.src = url;
    audio.load();

    this.applyEQ(deckKey, NEUTRAL_EQ);
    this.setMonitor(deckKey, false);
    this.setSpiral(deckKey, 0);
    this.setVinylBrake(deckKey, 0);
    this.setTrans(deckKey, 0);
    this.setKeyLock(deckKey, false);
    this.applyCrossGain();
    // Gli stem vengono riapplicati dal contesto subito dopo il load.

    return await new Promise<TrackMeta>((resolve) => {
      let settled = false;
      let timer = 0;
      const cleanup = () => {
        window.clearTimeout(timer);
        audio.removeEventListener('loadedmetadata', onMeta);
        audio.removeEventListener('error', onError);
      };
      const finish = (duration: number) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (this.loadTokens[deckKey] === token && duration > 0) {
          this.durations[deckKey] = duration;
        }
        resolve({
          title: formatTitle(file.name),
          duration: duration > 0 ? duration : this.durations[deckKey],
        });
      };
      const onMeta = () => {
        finish(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0);
      };
      const onError = () => finish(0);
      audio.addEventListener('loadedmetadata', onMeta, { once: true });
      audio.addEventListener('error', onError, { once: true });
      timer = window.setTimeout(() => {
        finish(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0);
      }, 6000);
      if (audio.readyState >= 1 && Number.isFinite(audio.duration) && audio.duration > 0) {
        finish(audio.duration);
      }
    });
  }

  getDuration(deckKey: DeckKey): number {
    const runtime = this.runtimes[deckKey];
    if (runtime && Number.isFinite(runtime.audio.duration) && runtime.audio.duration > 0) {
      this.durations[deckKey] = runtime.audio.duration;
    }
    return this.durations[deckKey];
  }

  getPeaks(deckKey: DeckKey): Float32Array {
    return this.peaks[deckKey];
  }

  /** Non più basato su AudioBuffer: mantenuto per compatibilità (null). */
  getBuffer(_deckKey: DeckKey): AudioBuffer | null {
    return null;
  }

  getPosition(deckKey: DeckKey): number {
    const runtime = this.runtimes[deckKey];
    if (!runtime) return 0;
    const scratch = this.scratches[deckKey];
    if (scratch) return scratch.position;
    const position = runtime.audio.currentTime;
    return Number.isFinite(position) ? Math.max(0, position) : 0;
  }

  getRate(deckKey: DeckKey): number {
    return this.rates[deckKey];
  }

  private effectiveRate(deckKey: DeckKey): number {
    const spiral = this.spirals[deckKey];
    const brake = this.vinylBrakes[deckKey];
    const mul = (1 + this.pitchBends[deckKey]) * (1 + spiral * 0.22) * (1 - brake * 0.96);
    return Math.max(0.05, Math.min(8, this.rates[deckKey] * mul));
  }

  private applyPlaybackRate(deckKey: DeckKey): void {
    const runtime = this.runtimes[deckKey];
    if (!runtime) return;
    try {
      runtime.audio.playbackRate = this.effectiveRate(deckKey);
    } catch {
      // rate non supportato
    }
  }

  async play(deckKey: DeckKey): Promise<boolean> {
    const runtime = this.runtimes[deckKey];
    if (!runtime || !runtime.audio.src) return false;
    await this.unlock();
    const audio = runtime.audio;
    this.applyPlaybackRate(deckKey);
    if (audio.ended || (Number.isFinite(audio.duration) && audio.duration > 0 && audio.currentTime >= audio.duration - 0.05)) {
      try {
        audio.currentTime = this.offsets[deckKey] || 0;
      } catch {
        try {
          audio.currentTime = 0;
        } catch {
          // ignorato
        }
      }
    }
    try {
      this.endedFlags[deckKey] = true;
      await audio.play();
      this.playing[deckKey] = true;
      return true;
    } catch {
      this.endedFlags[deckKey] = false;
      return false;
    }
  }

  pause(deckKey: DeckKey): void {
    const runtime = this.runtimes[deckKey];
    if (!runtime || !this.playing[deckKey]) return;
    try {
      runtime.audio.pause();
    } catch {
      // ignorato
    }
    this.playing[deckKey] = false;
    this.endedFlags[deckKey] = false;
  }

  stop(deckKey: DeckKey): void {
    const runtime = this.runtimes[deckKey];
    this.scratches[deckKey] = undefined;
    this.playing[deckKey] = false;
    this.endedFlags[deckKey] = false;
    if (runtime) {
      try {
        runtime.audio.pause();
        runtime.audio.currentTime = 0;
      } catch {
        // ignorato
      }
    }
    this.offsets[deckKey] = 0;
    this.rates[deckKey] = 1;
    this.pitchBends[deckKey] = 0;
    this.spirals[deckKey] = 0;
    this.vinylBrakes[deckKey] = 0;
    this.transValues[deckKey] = 0;
    this.slipRolls[deckKey].active = false;
    this.applyPlaybackRate(deckKey);
  }

  seek(deckKey: DeckKey, seconds: number): void {
    const runtime = this.runtimes[deckKey];
    if (!runtime) return;
    const duration = this.getDuration(deckKey);
    const max = duration > 0 ? Math.max(0, duration - 0.05) : Math.max(0, seconds);
    const clamped = Math.max(0, Math.min(seconds, max));
    this.offsets[deckKey] = clamped;
    try {
      runtime.audio.currentTime = clamped;
    } catch {
      // ignorato
    }
  }

  /** VINYL: lo scratch usa il media element in streaming (seek + rate). */
  beginScratch(deckKey: DeckKey): boolean {
    const runtime = this.runtimes[deckKey];
    if (!runtime || !runtime.audio.src) return false;
    if (this.scratches[deckKey]) this.endScratch(deckKey, false);
    const wasPlaying = this.playing[deckKey];
    const position = this.getPosition(deckKey);
    if (wasPlaying) this.pause(deckKey);
    this.scratches[deckKey] = {
      wasPlaying,
      lastTarget: position,
      lastTime: performance.now(),
      position,
      velocity: 1,
    };
    return wasPlaying;
  }

  scratchTo(deckKey: DeckKey, seconds: number, _direction = 0): void {
    const scratch = this.scratches[deckKey];
    const runtime = this.runtimes[deckKey];
    if (!scratch || !runtime) return;
    const duration = this.getDuration(deckKey);
    const clamped = Math.max(0, Math.min(seconds, Math.max(0, duration - 0.05)));
    const now = performance.now();
    const dt = Math.max(0.004, (now - scratch.lastTime) / 1000);
    const delta = clamped - scratch.lastTarget;
    scratch.lastTime = now;
    scratch.lastTarget = clamped;
    scratch.position = clamped;
    scratch.velocity = Math.max(0.25, Math.min(4, Math.abs(delta) / dt));
    this.offsets[deckKey] = clamped;
    try {
      runtime.audio.currentTime = clamped;
    } catch {
      // ignorato
    }
  }

  endScratch(deckKey: DeckKey, resume = true): void {
    const scratch = this.scratches[deckKey];
    if (!scratch) return;
    const position = scratch.position;
    this.scratches[deckKey] = undefined;
    this.offsets[deckKey] = position;
    const runtime = this.runtimes[deckKey];
    if (runtime) {
      try {
        runtime.audio.currentTime = position;
      } catch {
        // ignorato
      }
    }
    if (scratch.wasPlaying && resume) {
      void this.play(deckKey);
    }
  }

  setRate(deckKey: DeckKey, rate: number): void {
    this.rates[deckKey] = rate;
    this.applyPlaybackRate(deckKey);
  }

  setPitchBend(deckKey: DeckKey, amount: number): void {
    this.pitchBends[deckKey] = Math.max(-0.5, Math.min(0.5, amount));
    this.applyPlaybackRate(deckKey);
  }

  setMonitor(deckKey: DeckKey, enabled: boolean): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.cueGain.gain.setTargetAtTime(enabled ? 0.9 : 0, ctx.currentTime, 0.02);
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

  setEchoStrength(deckKey: DeckKey, strength: number): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.delayWet.gain.setTargetAtTime((Math.max(0, Math.min(100, strength)) / 100) * 0.9, ctx.currentTime, 0.02);
  }

  setEchoLength(deckKey: DeckKey, beats: number): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    const bpm = 128 * this.getRate(deckKey);
    runtime.delay.delayTime.setTargetAtTime(Math.max(0.05, (beats * 60) / Math.max(bpm, 1)), ctx.currentTime, 0.02);
  }

  setEchoFilter(deckKey: DeckKey, type: BiquadFilterType, frequency: number): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.echoFilter.type = type;
    runtime.echoFilter.frequency.setTargetAtTime(Math.max(20, Math.min(20000, frequency)), ctx.currentTime, 0.02);
  }

  setEchoTrailingStop(deckKey: DeckKey, seconds: number): void {
    this.echoTrailing[deckKey] = Math.max(0.05, seconds);
  }

  setReverb(deckKey: DeckKey, roomSize: number, brightness: number, wetOnly: boolean): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    runtime.reverbWet.gain.setTargetAtTime((Math.max(0, Math.min(100, roomSize)) / 100) * 0.9, ctx.currentTime, 0.02);
    runtime.reverbDry.gain.setTargetAtTime(wetOnly ? 0 : 1, ctx.currentTime, 0.02);
    runtime.reverbDamp.frequency.setTargetAtTime(200 + Math.max(0, Math.min(100, brightness)) * 8, ctx.currentTime, 0.02);
  }

  setFlanger(deckKey: DeckKey, amount: number): void {
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    const now = ctx.currentTime;
    const value = Math.max(0, Math.min(100, amount)) / 100;
    runtime.flangerWet.gain.setTargetAtTime(value * 0.9, now, 0.02);
    runtime.flangerDry.gain.setTargetAtTime(1 - value * 0.35, now, 0.02);
    runtime.flangerLfo.frequency.setTargetAtTime(0.2 + value * 1.4, now, 0.03);
    runtime.flangerLfoGain.gain.setTargetAtTime(0.0012 + value * 0.0028, now, 0.03);
    runtime.flangerFeedback.gain.setTargetAtTime(0.35 + value * 0.35, now, 0.03);
  }

  /** SPIRAL: delay risonante + pitch ascendente progressivo. */
  setSpiral(deckKey: DeckKey, amount: number): void {
    const value = Math.max(0, Math.min(100, amount)) / 100;
    this.spirals[deckKey] = value;
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    const now = ctx.currentTime;
    runtime.spiralWet.gain.setTargetAtTime(value * 0.75, now, 0.03);
    runtime.spiralFeedback.gain.setTargetAtTime(0.36 + value * 0.42, now, 0.03);
    runtime.spiralDelay.delayTime.setTargetAtTime(0.14 + value * 0.22, now, 0.04);
    runtime.spiralDamp.frequency.setTargetAtTime(700 + value * 3800, now, 0.04);
    this.applyPlaybackRate(deckKey);
  }

  /** VINYL BRAKE: freno progressivo del piatto (0 = veloce, 100 = fermo). */
  setVinylBrake(deckKey: DeckKey, amount: number): void {
    this.vinylBrakes[deckKey] = Math.max(0, Math.min(100, amount)) / 100;
    this.applyPlaybackRate(deckKey);
  }

  /** TRANS: gate ritmico con LFO square (frequenza derivata dal BPM). */
  setTrans(deckKey: DeckKey, amount: number, bpm = 120, rate = 1): void {
    const value = Math.max(0, Math.min(100, amount)) / 100;
    this.transValues[deckKey] = value;
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    const now = ctx.currentTime;
    runtime.transGain.gain.setTargetAtTime(value > 0 ? 0.5 : 1, now, 0.01);
    runtime.transDepth.gain.setTargetAtTime(value * 0.5, now, 0.01);
    runtime.transLfo.frequency.setTargetAtTime(Math.max(0.5, (Math.max(60, bpm) / 60) * 4 * Math.max(0.5, rate)), now, 0.02);
  }

  /** SLIP ROLL: loop momentaneo di 1 battito; al rilascio riprende dal punto virtuale. */
  setSlipRoll(deckKey: DeckKey, active: boolean, beatSeconds = 0.5): void {
    const state = this.slipRolls[deckKey];
    if (active) {
      if (state.active) return;
      const position = this.getPosition(deckKey);
      const length = Math.max(0.08, beatSeconds);
      const snapped = Math.floor(position / length) * length;
      state.active = true;
      state.startPosition = position;
      state.startTime = performance.now();
      state.rate = this.effectiveRate(deckKey);
      this.setLoop(deckKey, snapped, snapped + length, true);
      if (!this.playing[deckKey]) void this.play(deckKey);
    } else if (state.active) {
      state.active = false;
      this.loopState[deckKey] = { in: null, out: null, enabled: false };
      const duration = this.getDuration(deckKey);
      const elapsed = (performance.now() - state.startTime) / 1000;
      let virtualPos = state.startPosition + elapsed * state.rate;
      if (duration > 0) virtualPos = Math.max(0, Math.min(duration - 0.05, virtualPos));
      this.seek(deckKey, virtualPos);
    }
  }

  clearStems(deckKey: DeckKey): void {
    this.setStems(deckKey, { ...EMPTY_STEMS });
  }

  // ---- STEMS (VOCAL / INSTRU / BASS / DRUMS) ----

  /**
   * Applica lo stato degli stem del canale: se nessuno è attivo suona il mix
   * completo (dry); se uno o più sono attivi si ascoltano solo quei rami
   * filtrati (solo). Crossfade click-free di 20ms.
   */
  setStems(deckKey: DeckKey, stems: StemsState): void {
    this.stems[deckKey] = { ...stems };
    const runtime = this.getRuntime(deckKey);
    const ctx = this.ctx as AudioContext;
    const now = ctx.currentTime;
    const ramp = 0.02;
    const any = stems.vocal || stems.instru || stems.bass || stems.drums;
    runtime.stemDry.gain.setTargetAtTime(any ? 0 : 1, now, ramp);
    runtime.stemVocal.gain.setTargetAtTime(stems.vocal ? 1.05 : 0, now, ramp);
    runtime.stemInstru.gain.setTargetAtTime(stems.instru ? 1.05 : 0, now, ramp);
    runtime.stemBass.gain.setTargetAtTime(stems.bass ? 1.1 : 0, now, ramp);
    runtime.stemDrums.gain.setTargetAtTime(stems.drums ? 1.0 : 0, now, ramp);
  }

  getStems(deckKey: DeckKey): StemsState {
    return { ...this.stems[deckKey] };
  }

  toggleStem(deckKey: DeckKey, stem: StemId): void {
    const current = this.stems[deckKey];
    this.setStems(deckKey, { ...current, [stem]: !current[stem] });
  }

  /** Compatibilità con la vecchia modalità vocalica: off / isolate / remove. */
  setVocalMode(deckKey: DeckKey, mode: VocalMode): void {
    if (mode === 'isolate') this.setStems(deckKey, { ...EMPTY_STEMS, vocal: true });
    else if (mode === 'remove') this.setStems(deckKey, { ...EMPTY_STEMS, instru: true });
    else this.setStems(deckKey, { ...EMPTY_STEMS });
  }

  getVocalMode(deckKey: DeckKey): VocalMode {
    const s = this.stems[deckKey];
    if (s.vocal && !s.instru && !s.bass && !s.drums) return 'isolate';
    if (s.instru && !s.vocal && !s.bass && !s.drums) return 'remove';
    return 'off';
  }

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
        // già fermo
      }
    });
    this.noiseSources[deckKey] = [];
  }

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
    if (!ctx) throw new Error('AudioContext non disponibile');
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
    if (enabled && inPoint !== null && outPoint !== null) {
      this.seek(deckKey, inPoint);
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
    const leftGain = value <= 0 ? 1 : Math.max(0, 1 - value);
    const rightGain = value >= 0 ? 1 : Math.max(0, 1 + value);
    const apply = (deckKey: DeckKey, gain: number) => {
      const runtime = this.getRuntime(deckKey);
      runtime.crossGain.gain.setTargetAtTime(Math.max(0, gain), ctx.currentTime, 0.02);
    };
    // Il crossfader governa la coppia A/B; i deck C/D (banchi centrali)
    // restano sempre indipendenti dal crossfader.
    apply('A', leftGain);
    apply('B', rightGain);
    apply('C', 1);
    apply('D', 1);
  }

  setCrossfader(value: number): void {
    this.crossfaderValue = Math.max(-1, Math.min(1, value));
    this.applyCrossGain();
  }

  private applyMasterVolume(): void {
    const ctx = this.ensureContext();
    const masterGain = this.masterGain as GainNode;
    const duckFactor = this.ducked ? 0.24 : 1;
    masterGain.gain.setTargetAtTime(this.masterVolume * duckFactor, ctx.currentTime, this.ducked ? 0.05 : 0.12);
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume / 100));
    this.applyMasterVolume();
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

  // ---- KEY LOCK / MASTER TEMPO ----

  /** KEY LOCK: mantiene il tono della voce anche variando il pitch. */
  setKeyLock(deckKey: DeckKey, enabled: boolean): void {
    this.keyLocks[deckKey] = enabled;
    const runtime = this.runtimes[deckKey];
    if (!runtime) return;
    const audio = runtime.audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    try {
      if (audio.preservesPitch !== undefined) audio.preservesPitch = enabled;
      if (audio.mozPreservesPitch !== undefined) audio.mozPreservesPitch = enabled;
      if (audio.webkitPreservesPitch !== undefined) audio.webkitPreservesPitch = enabled;
    } catch {
      // proprieta non supportata dal browser
    }
  }

  isKeyLock(deckKey: DeckKey): boolean {
    return this.keyLocks[deckKey];
  }

  // ---- CENSOR / REVERSE (POI / TRACK EDITOR) ----

  /** Censor: muto istantaneo del canale (tieni premuto per censurare). */
  setCensor(deckKey: DeckKey, enabled: boolean): void {
    this.censors[deckKey] = enabled;
    const runtime = this.runtimes[deckKey];
    if (!runtime || !this.ctx) return;
    runtime.censorGain.gain.setTargetAtTime(enabled ? 0 : 1, this.ctx.currentTime, 0.008);
  }

  isCensored(deckKey: DeckKey): boolean {
    return this.censors[deckKey];
  }

  /** Reverse: riavvolgimento reale del brano (il tick sposta il playhead indietro). */
  setReverse(deckKey: DeckKey, enabled: boolean): void {
    this.reverses[deckKey] = enabled;
  }

  isReverse(deckKey: DeckKey): boolean {
    return this.reverses[deckKey];
  }

  // ---- BEATGRID ANCHOR ----

  /** Ancora la griglia battute a un punto del brano (POI / TRACK EDITOR). */
  setBeatgridAnchor(deckKey: DeckKey, seconds: number): void {
    this.beatgridAnchors[deckKey] = Math.max(0, seconds);
  }

  getBeatgridAnchor(deckKey: DeckKey): number {
    return this.beatgridAnchors[deckKey];
  }

  // ---- LIMITER MASTER ANTI-CLIPPING ----

  /** Limiter anti-clipping del master (on/off, trasparente quando off). */
  setLimiterEnabled(enabled: boolean): void {
    this.limiterEnabled = enabled;
    const limiter = this.limiter;
    if (!limiter) return;
    const now = (this.ctx ?? this.ensureContext()).currentTime;
    if (enabled) {
      limiter.threshold.setTargetAtTime(-2.5, now, 0.02);
      limiter.ratio.setTargetAtTime(20, now, 0.02);
      limiter.knee.value = 0;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.08;
    } else {
      limiter.threshold.setTargetAtTime(0, now, 0.02);
      limiter.ratio.setTargetAtTime(1, now, 0.02);
      limiter.knee.value = 0;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.1;
    }
  }

  isLimiterEnabled(): boolean {
    return this.limiterEnabled;
  }

  dispose(): void {
    if (this.tickerId !== null) {
      window.clearInterval(this.tickerId);
      this.tickerId = null;
    }
    for (const deckKey of DECK_KEYS) {
      const runtime = this.runtimes[deckKey];
      if (runtime) {
        try {
          runtime.audio.pause();
          runtime.audio.removeAttribute('src');
          runtime.audio.load();
        } catch {
          // ignorato
        }
      }
      const url = this.objectUrls[deckKey];
      if (url) {
        URL.revokeObjectURL(url);
        this.objectUrls[deckKey] = null;
      }
    }
    if (this.ctx) {
      void this.ctx.close();
    }
  }
}
