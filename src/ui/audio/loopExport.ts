/**
 * Rendering offline del loop registrato nello Studio Tastiera in un file WAV,
 * per trasferirlo direttamente su un deck della consolle DJ.
 */

export interface LoopNoteEvent {
  midi: number;
  velocity: number;
  /** Offset in ms dall'inizio del loop. */
  start: number;
  /** Durata in ms. */
  duration: number;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function encodeWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch += 1) channels.push(buffer.getChannelData(ch));

  let offset = 44;
  for (let i = 0; i < length; i += 1) {
    for (let ch = 0; ch < numChannels; ch += 1) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += bytesPerSample;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

/** Renderizza gli eventi del loop in un File WAV pronto per loadTrack(). */
export async function renderLoopToWavFile(
  events: LoopNoteEvent[],
  durationMs: number,
  fileName: string,
): Promise<File> {
  const tail = 0.9;
  const durationSec = Math.max(0.8, durationMs / 1000) + tail;
  const sampleRate = 44100;
  const OfflineCtx: typeof OfflineAudioContext =
    window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  const ctx = new OfflineCtx(2, Math.ceil(durationSec * sampleRate), sampleRate);

  const master = ctx.createGain();
  master.gain.value = 0.82;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.ratio.value = 12;
  master.connect(limiter).connect(ctx.destination);

  const loopSec = Math.max(0.4, durationMs / 1000);

  for (const event of events) {
    const startSec = (event.start / 1000) % loopSec;
    const durSec = Math.max(0.05, Math.min(loopSec, event.duration / 1000));
    const freq = midiToFreq(event.midi);
    const vel = Math.max(0.05, Math.min(1, event.velocity));

    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.min(16000, freq * 9 + 900);
    filter.Q.value = 1.2;
    gain.connect(filter).connect(master);

    gain.gain.setValueAtTime(0.0001, startSec);
    gain.gain.exponentialRampToValueAtTime(0.32 * vel, startSec + 0.012);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.2 * vel), startSec + Math.min(durSec, 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, startSec + durSec + 0.24);

    for (const [wave, detune, level] of [
      ['sawtooth', -6, 0.6],
      ['sawtooth', 6, 0.6],
      ['sine', 0, 0.5],
      ['sine', 0, 0.3],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.value = freq * (wave === 'sine' ? 2 : 1);
      osc.detune.value = detune;
      const voiceGain = ctx.createGain();
      voiceGain.gain.value = level;
      osc.connect(voiceGain).connect(gain);
      osc.start(startSec);
      osc.stop(startSec + durSec + 0.3);
    }
  }

  const rendered = await ctx.startRendering();
  return new File([encodeWav(rendered)], fileName, { type: 'audio/wav' });
}
