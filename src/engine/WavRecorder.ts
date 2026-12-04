import type { DJEngine } from './DJEngine';

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
}

/** Codifica PCM 16-bit stereo in un Blob WAV standard. */
export function encodeWav(left: Float32Array, right: Float32Array, sampleRate: number): Blob {
  const frames = Math.min(left.length, right.length);
  const dataLength = frames * 2 * 2;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2 * 2, true);
  view.setUint16(32, 2 * 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataLength, true);
  let offset = 44;
  for (let i = 0; i < frames; i += 1) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Registratore WAV del mix master.
 * Cattura il bus master con uno ScriptProcessor (tap silenzioso) e produce un
 * file WAV stereo 16-bit pronto per il download.
 */
export class WavRecorder {
  private node: ScriptProcessorNode | null = null;
  private sink: GainNode | null = null;
  private leftChunks: Float32Array[] = [];
  private rightChunks: Float32Array[] = [];
  private frames = 0;

  constructor(private readonly engine: DJEngine) {}

  get isRecording(): boolean {
    return this.node !== null;
  }

  get capturedFrames(): number {
    return this.frames;
  }

  start(): void {
    if (this.node) return;
    const ctx = this.engine.getContext();
    void this.engine.unlock();
    this.leftChunks = [];
    this.rightChunks = [];
    this.frames = 0;

    const node = ctx.createScriptProcessor(2048, 2, 2);
    const sink = ctx.createGain();
    sink.gain.value = 0;

    node.onaudioprocess = (event: AudioProcessingEvent) => {
      const input = event.inputBuffer;
      const length = input.length;
      const left = new Float32Array(length);
      const right = new Float32Array(length);
      left.set(input.getChannelData(0));
      right.set(input.numberOfChannels > 1 ? input.getChannelData(1) : input.getChannelData(0));
      this.leftChunks.push(left);
      this.rightChunks.push(right);
      this.frames += length;
    };

    this.engine.getMasterInput().connect(node);
    node.connect(sink);
    sink.connect(ctx.destination);
    this.node = node;
    this.sink = sink;
  }

  stop(): Blob | null {
    const node = this.node;
    if (!node) return null;
    node.onaudioprocess = null;
    try {
      this.engine.getMasterInput().disconnect(node);
    } catch {
      // già scollegato
    }
    try {
      node.disconnect();
    } catch {
      // già scollegato
    }
    try {
      this.sink?.disconnect();
    } catch {
      // già scollegato
    }
    this.node = null;
    this.sink = null;

    if (this.frames <= 0) return null;
    const left = new Float32Array(this.frames);
    const right = new Float32Array(this.frames);
    let offset = 0;
    for (let i = 0; i < this.leftChunks.length; i += 1) {
      left.set(this.leftChunks[i], offset);
      right.set(this.rightChunks[i], offset);
      offset += this.leftChunks[i].length;
    }
    return encodeWav(left, right, this.engine.getContext().sampleRate);
  }

  cancel(): void {
    this.stop();
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
