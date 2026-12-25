/**
 * Generatore di loop demo: sintetizza pattern house/trance con Web Audio
 * (OfflineAudioContext), codifica in WAV e restituisce voci di libreria
 * pronte da caricare sui deck. Rende la demo immediatamente utilizzabile.
 */
import type { LibraryTrack } from '@/types';

interface DemoSpec {
  name: string;
  artist: string;
  bpm: number;
  bars: number;
  /** Accordi (note MIDI) per battuta, in ciclo. */
  progression: number[][];
  /** Root MIDI del basso. */
  bassRoot: number;
  key: string;
}

const DEMO_SPECS: DemoSpec[] = [
  {
    name: 'Neon Pulse',
    artist: 'NC Creator Demo',
    bpm: 124,
    bars: 8,
    key: '8A',
    bassRoot: 45, // A2
    progression: [
      [57, 60, 64], // Am
      [53, 57, 60], // F
      [48, 52, 55], // C
      [55, 59, 62], // G
    ],
  },
  {
    name: 'Midnight Drive',
    artist: 'NC Creator Demo',
    bpm: 128,
    bars: 8,
    key: '11A',
    bassRoot: 42, // F#2
    progression: [
      [54, 57, 61], // F#m
      [50, 54, 57], // D
      [45, 49, 52], // A
      [52, 55, 59], // E
    ],
  },
  {
    name: 'Solar Rise',
    artist: 'NC Creator Demo',
    bpm: 140,
    bars: 8,
    key: '9B',
    bassRoot: 43, // G2
    progression: [
      [55, 59, 62], // G
      [60, 64, 67], // C
      [57, 60, 65], // Am/F -> F
      [53, 57, 60], // F
    ],
  },
];

/** Frequenza da nota MIDI. */
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Cassa: sweep sinusoidale con envelope rapido. */
function kick(ctx: BaseAudioContext, out: AudioNode, time: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, time);
  osc.frequency.exponentialRampToValueAtTime(45, time + 0.12);
  gain.gain.setValueAtTime(0.9, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);
  osc.connect(gain);
  gain.connect(out);
  osc.start(time);
  osc.stop(time + 0.3);
}

/** Hi-hat: burst di rumore filtrato high-pass. */
function hat(ctx: BaseAudioContext, out: AudioNode, time: number, open = false): void {
  const duration = open ? 0.18 : 0.05;
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 8000;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(open ? 0.25 : 0.2, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  noise.start(time);
  noise.stop(time + duration + 0.02);
}

/** Clap: rumore band-pass con coda. */
function clap(ctx: BaseAudioContext, out: AudioNode, time: number): void {
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1500;
  filter.Q.value = 1.2;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.5, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  noise.start(time);
  noise.stop(time + 0.2);
}

/** Basso: saw filtrato con envelope. */
function bass(ctx: BaseAudioContext, out: AudioNode, time: number, freq: number, duration: number): void {
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = freq;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(600, time);
  filter.frequency.exponentialRampToValueAtTime(180, time + duration);
  filter.Q.value = 4;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(0.4, time + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  osc.start(time);
  osc.stop(time + duration + 0.05);
}

/** Accordo: saw detuned in unisono con low-pass e envelope. */
function chord(ctx: BaseAudioContext, out: AudioNode, time: number, notes: number[], duration: number): void {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 2200;
  filter.Q.value = 0.7;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(0.16, time + 0.03);
  gain.gain.setValueAtTime(0.16, time + duration * 0.7);
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
  filter.connect(gain);
  gain.connect(out);
  for (const note of notes) {
    for (const detune of [-6, 6]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = midiToFreq(note);
      osc.detune.value = detune;
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.05);
    }
  }
}

let sharedNoise: AudioBuffer | null = null;
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (!sharedNoise || sharedNoise.sampleRate !== ctx.sampleRate) {
    const length = Math.floor(ctx.sampleRate * 0.5);
    sharedNoise = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = sharedNoise.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  return sharedNoise;
}

/** Renderizza un loop demo e lo codifica in WAV. */
async function renderDemo(spec: DemoSpec): Promise<File> {
  const beat = 60 / spec.bpm;
  const bar = beat * 4;
  const totalBars = spec.bars;
  const duration = bar * totalBars + 1; // coda per il riverbero
  const sampleRate = 44100;

  const OfflineCtor =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  const ctx = new OfflineCtor(2, Math.ceil(sampleRate * duration), sampleRate);

  const master = ctx.createGain();
  master.gain.value = 0.8;
  // Compressor leggero per il glue.
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.ratio.value = 3;
  master.connect(comp);
  comp.connect(ctx.destination);

  for (let b = 0; b < totalBars; b += 1) {
    const barTime = b * bar;
    const chordNotes = spec.progression[b % spec.progression.length];

    for (let beatIndex = 0; beatIndex < 4; beatIndex += 1) {
      const t = barTime + beatIndex * beat;
      // Cassa four-on-the-floor.
      kick(ctx, master, t);
      // Hat chiuso/aperto sull'ottavo.
      hat(ctx, master, t + beat * 0.5, beatIndex === 3);
      if (beatIndex === 0 || beatIndex === 2) hat(ctx, master, t + beat * 0.25);
      // Clap su 2 e 4.
      if (beatIndex === 1 || beatIndex === 3) clap(ctx, master, t);
      // Basso ottavi sulla root.
      bass(ctx, master, t, midiToFreq(spec.bassRoot), beat * 0.45);
      bass(ctx, master, t + beat * 0.5, midiToFreq(spec.bassRoot + (beatIndex === 3 ? 12 : 0)), beat * 0.4);
    }
    // Accordo sostenuto per la battuta.
    chord(ctx, master, barTime, chordNotes, bar * 0.95);
  }

  const buffer = await ctx.startRendering();
  const wav = audioBufferToWav(buffer);
  return new File([wav], `${spec.name} - ${spec.artist}.wav`, { type: 'audio/wav' });
}

/** Codifica AudioBuffer in WAV PCM 16-bit. */
function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockSize = numChannels * bytesPerSample;
  const dataSize = length * blockSize;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockSize, true);
  view.setUint16(32, blockSize, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  // Interleave + clamp 16-bit.
  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c += 1) channels.push(buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < length; i += 1) {
    for (let c = 0; c < numChannels; c += 1) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

let counter = 0;

/** Genera tutte le demo e restituisce le voci di libreria. */
export async function createDemoTracks(): Promise<LibraryTrack[]> {
  const tracks: LibraryTrack[] = [];
  for (const spec of DEMO_SPECS) {
    const file = await renderDemo(spec);
    counter += 1;
    tracks.push({
      id: `demo-${counter}-${spec.bpm}`,
      file,
      title: spec.name,
      artist: spec.artist,
      bpm: spec.bpm,
      key: spec.key,
      duration: (60 / spec.bpm) * 4 * spec.bars,
      section: 'demo',
    });
  }
  return tracks;
}
