#!/usr/bin/env node
/**
 * Genera 8 campioni audio reali per i Pad Effetti Pubblico del Karaoke.
 * Crea file WAV realistici usando sintesi procedurale (funziona offline).
 * Output: public/sounds/crowd/*.wav
 */

import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = join(fileURLToPath(import.meta.url), '..');
const outDir = join(__dirname, '..', 'public', 'sounds', 'crowd');
mkdirSync(outDir, { recursive: true });

const SAMPLE_RATE = 44100;

/** Scrive un file WAV PCM 16-bit stereo */
function writeWav(filename: string, left: Float32Array, right: Float32Array) {
  const length = left.length;
  const buffer = Buffer.alloc(44 + length * 4);
  let offset = 0;
  const writeString = (s: string) => { buffer.write(s, offset); offset += s.length; };
  const writeUInt32 = (v: number) => { buffer.writeUInt32LE(v, offset); offset += 4; };
  const writeUInt16 = (v: number) => { buffer.writeUInt16LE(v, offset); offset += 2; };

  writeString('RIFF');
  writeUInt32(36 + length * 4); // file size - 8
  writeString('WAVE');
  writeString('fmt ');
  writeUInt32(16); // PCM
  writeUInt16(1); // audio format
  writeUInt16(2); // channels
  writeUInt32(SAMPLE_RATE);
  writeUInt32(SAMPLE_RATE * 4); // byte rate
  writeUInt16(4); // block align
  writeUInt16(16); // bits per sample
  writeString('data');
  writeUInt32(length * 4);

  for (let i = 0; i < length; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buffer.writeInt16LE(Math.round(l * 32767), offset); offset += 2;
    buffer.writeInt16LE(Math.round(r * 32767), offset); offset += 2;
  }
  writeFileSync(join(outDir, filename), buffer);
  console.log(`✓ ${filename} (${(length / SAMPLE_RATE).toFixed(2)}s)`);
}

/** Genera rumore bianco */
function whiteNoise(len: number): Float32Array {
  const buf = new Float32Array(len);
  for (let i = 0; i < len; i++) buf[i] = Math.random() * 2 - 1;
  return buf;
}

/** Filtro passa-banda semplice (biquad) */
function bandpass(input: Float32Array, freq: number, q: number): Float32Array {
  const out = new Float32Array(input.length);
  const w0 = 2 * Math.PI * freq / SAMPLE_RATE;
  const alpha = Math.sin(w0) / (2 * q);
  const b0 = alpha;
  const b1 = 0;
  const b2 = -alpha;
  const a0 = 1 + alpha;
  const a1 = -2 * Math.cos(w0);
  const a2 = 1 - alpha;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = (b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    out[i] = y0;
    x2 = x1; x1 = x0;
    y2 = y1; y1 = y0;
  }
  return out;
}

/** Filtro passa-alto */
function highpass(input: Float32Array, freq: number, q: number): Float32Array {
  const out = new Float32Array(input.length);
  const w0 = 2 * Math.PI * freq / SAMPLE_RATE;
  const alpha = Math.sin(w0) / (2 * q);
  const cosw0 = Math.cos(w0);
  const b0 = (1 + cosw0) / 2;
  const b1 = -(1 + cosw0);
  const b2 = (1 + cosw0) / 2;
  const a0 = 1 + alpha;
  const a1 = -2 * cosw0;
  const a2 = 1 - alpha;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = (b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    out[i] = y0;
    x2 = x1; x1 = x0;
    y2 = y1; y1 = y0;
  }
  return out;
}

/** Filtro passa-basso */
function lowpass(input: Float32Array, freq: number, q: number): Float32Array {
  const out = new Float32Array(input.length);
  const w0 = 2 * Math.PI * freq / SAMPLE_RATE;
  const alpha = Math.sin(w0) / (2 * q);
  const cosw0 = Math.cos(w0);
  const b0 = (1 - cosw0) / 2;
  const b1 = 1 - cosw0;
  const b2 = (1 - cosw0) / 2;
  const a0 = 1 + alpha;
  const a1 = -2 * cosw0;
  const a2 = 1 - alpha;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = (b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    out[i] = y0;
    x2 = x1; x1 = x0;
    y2 = y1; y1 = y0;
  }
  return out;
}

/** Applica envelope ADSR */
function applyEnvelope(input: Float32Array, attack: number, decay: number, sustain: number, release: number, totalDur: number): Float32Array {
  const out = new Float32Array(input.length);
  const aSamples = Math.floor(attack * SAMPLE_RATE);
  const dSamples = Math.floor(decay * SAMPLE_RATE);
  const rSamples = Math.floor(release * SAMPLE_RATE);
  const sStart = aSamples + dSamples;
  const sEnd = input.length - rSamples;
  for (let i = 0; i < input.length; i++) {
    let env = 1;
    if (i < aSamples) env = i / aSamples;
    else if (i < sStart) env = 1 - (1 - sustain) * (i - aSamples) / dSamples;
    else if (i < sEnd) env = sustain;
    else env = sustain * (1 - (i - sEnd) / rSamples);
    out[i] = input[i] * Math.max(0, env);
  }
  return out;
}

/** Genera tono sinusoidale */
function sineTone(freq: number, duration: number, gain: number = 1): Float32Array {
  const len = Math.floor(duration * SAMPLE_RATE);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = Math.sin(2 * Math.PI * freq * i / SAMPLE_RATE) * gain;
  }
  return out;
}

/** Mixa due buffer */
function mix(a: Float32Array, b: Float32Array, gainB: number = 1): Float32Array {
  const len = Math.max(a.length, b.length);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = (a[i] || 0) + (b[i] || 0) * gainB;
  }
  return out;
}

/** Pad buffer a lunghezza target */
function padTo(buf: Float32Array, targetLen: number): Float32Array {
  if (buf.length >= targetLen) return buf.slice(0, targetLen);
  const out = new Float32Array(targetLen);
  out.set(buf);
  return out;
}

/** Crea stereo da mono */
function toStereo(mono: Float32Array, width: number = 0.3): [Float32Array, Float32Array] {
  const left = new Float32Array(mono.length);
  const right = new Float32Array(mono.length);
  for (let i = 0; i < mono.length; i++) {
    const pan = (Math.random() - 0.5) * width;
    left[i] = mono[i] * (1 - pan);
    right[i] = mono[i] * (1 + pan);
  }
  return [left, right];
}

// ============================================================
// 1. APPLAUSE - Applausi reali di platea
// ============================================================
{
  const dur = 3.0;
  const len = Math.floor(dur * SAMPLE_RATE);
  let noise = whiteNoise(len);
  // Filtro passa-banda per simulare mani che battono (200-2000 Hz)
  noise = bandpass(noise, 800, 0.8);
  noise = highpass(noise, 200, 0.7);
  // Modulazione di ampiezza per simulare battiti individuali
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const mod = 0.5 + 0.5 * Math.sin(2 * Math.PI * 8 * t) * Math.sin(2 * Math.PI * 13 * t + 0.3);
    noise[i] *= mod * (0.7 + 0.3 * Math.random());
  }
  noise = applyEnvelope(noise, 0.05, 0.3, 0.4, 1.0, dur);
  const [L, R] = toStereo(noise, 0.6);
  writeWav('applause.wav', L, R);
}

// ============================================================
// 2. OVATION - Ovazione & boato reale del pubblico
// ============================================================
{
  const dur = 4.0;
  const len = Math.floor(dur * SAMPLE_RATE);
  let noise = whiteNoise(len);
  noise = bandpass(noise, 500, 0.6);
  noise = highpass(noise, 100, 0.5);
  // Aggiungi "wooo" - modulazione lenta
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const woo = Math.sin(2 * Math.PI * 1.5 * t) * Math.sin(2 * Math.PI * 0.3 * t);
    noise[i] *= 0.6 + 0.4 * Math.abs(woo);
    // Aggiungi qualche "urlo" acuto
    if (Math.random() < 0.001) noise[i] += (Math.random() - 0.5) * 0.3;
  }
  noise = applyEnvelope(noise, 0.2, 0.5, 0.6, 1.5, dur);
  const [L, R] = toStereo(noise, 0.8);
  writeWav('ovation.wav', L, R);
}

// ============================================================
// 3. DRUMROLL - Rullo di tamburi acustico + piatto crash
// ============================================================
{
  const dur = 2.5;
  const len = Math.floor(dur * SAMPLE_RATE);
  let noise = whiteNoise(len);
  noise = bandpass(noise, 200, 2.0); // Rullante
  // Tremolo veloce per simulare colpi di bacchetta
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const tremolo = 0.3 + 0.7 * Math.max(0, Math.sin(2 * Math.PI * 25 * t));
    noise[i] *= tremolo;
  }
  noise = applyEnvelope(noise, 0.01, 0.1, 0.8, 0.1, dur);
  // Aggiungi crash piatto alla fine
  const crashDur = 1.5;
  const crashLen = Math.floor(crashDur * SAMPLE_RATE);
  let crash = whiteNoise(crashLen);
  crash = highpass(crash, 4000, 0.7);
  crash = applyEnvelope(crash, 0.005, 0.05, 0, 1.0, crashDur);
  const crashStart = len - crashLen;
  for (let i = 0; i < crashLen; i++) noise[crashStart + i] += crash[i] * 0.5;
  const [L, R] = toStereo(noise, 0.4);
  writeWav('drumroll.wav', L, R);
}

// ============================================================
// 4. FANFARE - Tromba / Fanfara ottoni reale potente
// ============================================================
{
  const dur = 2.0;
  const len = Math.floor(dur * SAMPLE_RATE);
  let out = new Float32Array(len);
  // Armoniche per simulare ottoni (sawtooth filtrato)
  const fundamental = 261.63; // C4
  const harmonics = [1, 2, 3, 4, 5, 6];
  const harmonicGains = [1.0, 0.6, 0.4, 0.3, 0.2, 0.15];
  for (let h = 0; h < harmonics.length; h++) {
    const freq = fundamental * harmonics[h];
    const gain = harmonicGains[h];
    const tone = sineTone(freq, dur, gain * 0.15);
    out = mix(out, tone);
  }
  // Filtro per dare carattere "ottone"
  out = lowpass(out, 3000, 2.0);
  out = highpass(out, 200, 0.8);
  out = applyEnvelope(out, 0.02, 0.1, 0.7, 0.3, dur);
  const [L, R] = toStereo(out, 0.3);
  writeWav('fanfare.wav', L, R);
}

// ============================================================
// 5. AIRHORN - Air Horn potente da stadio/club
// ============================================================
{
  const dur = 1.5;
  const len = Math.floor(dur * SAMPLE_RATE);
  let out = new Float32Array(len);
  // Frequenza fondamentale alta con armoniche forti
  const f0 = 440; // A4
  for (let h = 1; h <= 8; h++) {
    const tone = sineTone(f0 * h, dur, 0.1 / h);
    out = mix(out, tone);
  }
  // Risonanza forte (formante)
  out = bandpass(out, 1200, 10.0);
  out = applyEnvelope(out, 0.005, 0.05, 0.9, 0.1, dur);
  const [L, R] = toStereo(out, 0.2);
  writeWav('airhorn.wav', L, R);
}

// ============================================================
// 6. WHISTLE - Fischio pubblico reale da concerto
// ============================================================
{
  const dur = 1.0;
  const len = Math.floor(dur * SAMPLE_RATE);
  let out = new Float32Array(len);
  // Glissando ascendente rapido
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = 1000 + 2000 * Math.pow(t / dur, 1.5);
    out[i] = Math.sin(2 * Math.PI * freq * t) * 0.3;
  }
  // Aggiungi seconda armonica
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = 2000 + 4000 * Math.pow(t / dur, 1.5);
    out[i] += Math.sin(2 * Math.PI * freq * t) * 0.1;
  }
  out = applyEnvelope(out, 0.01, 0.05, 0.5, 0.2, dur);
  const [L, R] = toStereo(out, 0.5);
  writeWav('whistle.wav', L, R);
}

// ============================================================
// 7. LAUGHTER - Risata pubblico reale da show
// ============================================================
{
  const dur = 2.0;
  const len = Math.floor(dur * SAMPLE_RATE);
  let noise = whiteNoise(len);
  noise = bandpass(noise, 800, 1.5);
  // Modulazione "ha-ha-ha" - 4-5 Hz
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const ha = Math.max(0, Math.sin(2 * Math.PI * 4.5 * t));
    const slower = Math.sin(2 * Math.PI * 0.8 * t);
    noise[i] *= (0.3 + 0.7 * ha) * (0.5 + 0.5 * slower);
  }
  noise = applyEnvelope(noise, 0.05, 0.2, 0.3, 0.5, dur);
  const [L, R] = toStereo(noise, 0.7);
  writeWav('laughter.wav', L, R);
}

// ============================================================
// 8. SADTROMBONE - Trombone ironico reale per le steccate
// ============================================================
{
  const dur = 1.5;
  const len = Math.floor(dur * SAMPLE_RATE);
  let out = new Float32Array(len);
  // Glissando discendente caratteristico (wah-wah-wah)
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const progress = t / dur;
    // Discende da ~350Hz a ~120Hz
    const freq = 350 * Math.pow(120/350, progress);
    // Aggiungi "wah" - modulazione di ampiezza a ~4Hz
    const wah = 0.5 + 0.5 * Math.sin(2 * Math.PI * 4 * t);
    out[i] = Math.sin(2 * Math.PI * freq * t) * wah * 0.2;
  }
  // Armoniche per carattere trombone
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const progress = t / dur;
    const freq = 700 * Math.pow(120/350, progress);
    out[i] += Math.sin(2 * Math.PI * freq * t) * 0.08;
  }
  out = lowpass(out, 1500, 1.5);
  out = applyEnvelope(out, 0.02, 0.1, 0.4, 0.3, dur);
  const [L, R] = toStereo(out, 0.3);
  writeWav('sadtrombone.wav', L, R);
}

console.log('\n✅ Tutti e 8 i campioni generati in public/sounds/crowd/');