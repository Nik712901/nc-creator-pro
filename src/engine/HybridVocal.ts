import type { DJEngine } from './DJEngine';
import { ChoirSynth, type ChoirStyle } from './ChoirSynth';
import { VocalSpatialChain } from './VocalSpatialChain';

/**
 * Architettura vocale ibrida:
 *  - DESKTOP (>= 1024px, non touch): kokoro-js caricato SOLO on-demand con
 *    import('kokoro-js') e voci femminili neurali af_heart / af_sky / if_sara.
 *  - SMARTPHONE / TABLET: nessun modello in RAM, voce femminile nativa
 *    leggera (formanti Web Audio) istantanea. Il motore neurale può essere
 *    attivato manualmente dall'utente ("ATTIVA MOTORE NEURALE").
 *
 * Tutte le voci passano nella stessa catena Eco Stereo 3/16 + Space Reverb.
 */

export type NeuralVoiceId = 'af_heart' | 'af_sky' | 'if_sara';
export type VocalEngineMode = 'neural' | 'native';

export interface NeuralVoiceOption {
  id: NeuralVoiceId;
  label: string;
  language: string;
  character: string;
  color: string;
}

export const NEURAL_VOICES: NeuralVoiceOption[] = [
  { id: 'af_heart', label: 'AF HEART', language: 'EN', character: 'Inglese calda', color: '#f472b6' },
  { id: 'af_sky', label: 'AF SKY', language: 'EN', character: 'Eterea', color: '#22d3ee' },
  { id: 'if_sara', label: 'IF SARA', language: 'IT', character: 'Italiana', color: '#34d399' },
];

export const KOKORO_MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';

export type NeuralLoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface NeuralProgressInfo {
  status: string;
  progress?: number;
  file?: string;
}

export interface SpeakOptions {
  text: string;
  mode: VocalEngineMode;
  voice: NeuralVoiceId;
  style: ChoirStyle;
  key?: string;
  bpm?: number;
  loop?: boolean;
  onProgress?: (info: NeuralProgressInfo) => void;
  onEnded?: () => void;
}

/** Unico punto in cui decidiamo se il dispositivo può usare il motore neurale. */
export function canUseNeuralEngine(isTouchMode: boolean): boolean {
  if (typeof window === 'undefined') return false;
  return !isTouchMode && window.innerWidth >= 1024;
}

type KokoroModule = typeof import('kokoro-js');

export class HybridVocalEngine {
  private readonly engine: DJEngine;
  private chain: VocalSpatialChain | null = null;
  private native: ChoirSynth | null = null;
  private tts: import('kokoro-js').KokoroTTS | null = null;
  private currentSource: AudioBufferSourceNode | null = null;
  private loading: Promise<void> | null = null;
  private readonly cache = new Map<string, AudioBuffer>();
  private bpm = 128;
  private echo = 0.34;
  private reverb = 0.42;
  private pitch = 0;
  private formant = 0;
  private vibrato = 55;
  private status: NeuralLoadStatus = 'idle';
  private lastError: string | null = null;

  constructor(engine: DJEngine) {
    this.engine = engine;
  }

  getStatus(): NeuralLoadStatus {
    return this.status;
  }

  getLastError(): string | null {
    return this.lastError;
  }

  isNeuralReady(): boolean {
    return this.tts !== null;
  }

  getChain(): VocalSpatialChain {
    if (!this.chain) {
      const ctx = this.engine.getContext();
      this.chain = new VocalSpatialChain(ctx, this.engine.getMasterInput(), {
        bpm: this.bpm,
        echo: this.echo,
        reverb: this.reverb,
      });
    }
    return this.chain;
  }

  setBpm(bpm: number): void {
    if (Number.isFinite(bpm) && bpm > 0) this.bpm = bpm;
    this.chain?.setBpm(this.bpm);
  }

  setEcho(amount: number): void {
    this.echo = Math.max(0, Math.min(1, amount));
    this.chain?.setEcho(this.echo);
  }

  setReverb(amount: number): void {
    this.reverb = Math.max(0, Math.min(1, amount));
    this.chain?.setReverb(this.reverb);
  }

  setPitch(semitones: number): void {
    this.pitch = Math.max(-12, Math.min(12, semitones));
    this.native?.setPitch(this.pitch);
  }

  setFormant(value: number): void {
    this.formant = Math.max(-3, Math.min(3, value));
    this.native?.setFormantShift(Math.pow(2, this.formant / 12));
  }

  setVibrato(value: number): void {
    this.vibrato = Math.max(0, Math.min(100, value));
    this.native?.setVibrato(this.vibrato / 100);
  }

  /** Carica kokoro-js on-demand. Non viene MAI chiamato su smartphone/tablet
   *  a meno che l'utente non prema "ATTIVA MOTORE NEURALE". */
  async loadNeural(onProgress?: (info: NeuralProgressInfo) => void): Promise<void> {
    if (this.tts) {
      this.status = 'ready';
      return;
    }
    if (this.loading) return this.loading;
    this.status = 'loading';
    this.lastError = null;
    this.loading = (async () => {
      const module: KokoroModule = await import('kokoro-js');
      try {
        // onnxruntime-web scarica i propri WASM dal CDN di transformers.js
        // (kokoro-js espone `env.wasmPaths` come proxy di backends.onnx.wasm).
        module.env.wasmPaths =
          'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/';
      } catch {
        // Le versioni future potrebbero non esporre wasmPaths.
      }
      const tts = await module.KokoroTTS.from_pretrained(KOKORO_MODEL, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (info: { status: string; progress?: number; file?: string }) => {
          onProgress?.({ status: info.status, progress: info.progress, file: info.file });
        },
      });
      this.patchItalianVoice(tts);
      this.tts = tts;
      this.status = 'ready';
    })();
    try {
      await this.loading;
    } catch (error) {
      this.status = 'error';
      this.lastError = error instanceof Error ? error.message : String(error);
      throw error;
    } finally {
      this.loading = null;
    }
  }

  /**
   * kokoro-js 1.2.x include il file voce if_sara.bin ma non la espone nella
   * mappa VOICES: abilitiamo la voce italiana senza toccare le altre.
   */
  private patchItalianVoice(tts: import('kokoro-js').KokoroTTS): void {
    const target = tts as unknown as {
      _validate_voice: (voice: string) => string;
    };
    const original = target._validate_voice.bind(tts);
    target._validate_voice = (voice: string) => (voice === 'if_sara' ? 'i' : original(voice));
  }

  async speak(options: SpeakOptions): Promise<number> {
    const text = options.text.trim().slice(0, 320);
    if (!text) return 0;
    this.setBpm(options.bpm ?? 128);
    this.stopCurrent();
    if (options.mode === 'neural') {
      return this.speakNeural(text, options);
    }
    return this.speakNative(text, options);
  }

  private async speakNeural(text: string, options: SpeakOptions): Promise<number> {
    await this.loadNeural(options.onProgress);
    const tts = this.tts;
    if (!tts) throw new Error('Motore neurale non disponibile');
    const ctx = this.engine.getContext();
    const key = `${options.voice}|${text}`;
    let buffer = this.cache.get(key);
    if (!buffer) {
      let raw: { toWav: () => ArrayBuffer };
      try {
        raw = await tts.generate(text, { voice: options.voice as never, speed: 0.98 });
      } catch {
        // Se la voce italiana non è disponibile nel modello scaricato,
        // ripieghiamo sulla voce calda af_heart senza interrompere il live.
        raw = await tts.generate(text, { voice: 'af_heart' });
      }
      const wav = raw.toWav();
      buffer = await ctx.decodeAudioData(wav.slice(0));
      this.cache.set(key, buffer);
      if (this.cache.size > 6) {
        const oldest = this.cache.keys().next().value;
        if (oldest) this.cache.delete(oldest);
      }
    }

    await this.engine.unlock();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = Boolean(options.loop);
    source.connect(this.getChain().input);
    source.onended = () => {
      if (this.currentSource !== source) return;
      this.currentSource = null;
      if (!options.loop) options.onEnded?.();
    };
    source.start(ctx.currentTime + 0.02);
    this.currentSource = source;
    return buffer.duration;
  }

  private speakNative(text: string, options: SpeakOptions): number {
    const choir = this.getNative();
    choir.setDestination(this.getChain().input);
    choir.setPitch(this.pitch);
    choir.setFormantShift(Math.pow(2, this.formant / 12));
    choir.setVibrato(this.vibrato / 100);
    const config = { key: options.key, bpm: options.bpm };
    if (options.loop) {
      choir.startTextLoop(text, options.style, config);
      return 0;
    }
    const duration = choir.singText(text, options.style, config);
    if (duration > 0) {
      window.setTimeout(() => options.onEnded?.(), Math.max(500, duration * 1000));
    }
    return duration;
  }

  private getNative(): ChoirSynth {
    if (!this.native) {
      this.native = new ChoirSynth(this.engine);
      this.native.setDestination(this.getChain().input);
      this.native.setPitch(this.pitch);
      this.native.setFormantShift(Math.pow(2, this.formant / 12));
      this.native.setVibrato(this.vibrato / 100);
    }
    return this.native;
  }

  stopCurrent(): void {
    if (this.currentSource) {
      const source = this.currentSource;
      this.currentSource = null;
      source.onended = null;
      try {
        source.stop();
      } catch {
        // già fermo
      }
      try {
        source.disconnect();
      } catch {
        // già scollegato
      }
    }
    this.native?.stopLoop();
  }

  dispose(): void {
    this.stopCurrent();
    this.native?.dispose();
    this.native = null;
    this.chain?.dispose();
    this.chain = null;
    this.tts = null;
    this.cache.clear();
  }
}
