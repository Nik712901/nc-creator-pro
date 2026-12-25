import { writeFileSync } from 'fs';
import { mkdirSync } from 'fs';

const OUT = 'C:\\Users\\x\\Desktop\\SpatialDJ-Studio\\public\\samples';
mkdirSync(OUT, { recursive: true });

const SR = 44100;

/** Scrive un file WAV PCM 16-bit stereo. */
function writeWAV(name, left, right) {
  const numChannels = 2;
  const bitsPerSample = 16;
  const byteRate = SR * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = left.length * blockAlign;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(SR, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  let off = 44;
  for (let i = 0; i < left.length; i++) {
    const l = Math.max(-1, Math.min(1, left[i])) * 0x7fff;
    const r = Math.max(-1, Math.min(1, right[i])) * 0x7fff;
    buffer.writeInt16LE(l, off); off += 2;
    buffer.writeInt16LE(r, off); off += 2;
  }
  writeFileSync(`${OUT}/${name}`, buffer);
  return buffer.length;
}

/** Envelope ADSR semplice (t in secondi). */
function env(t, d, { a = 0.05, s = 1, r = 0.3 }) {
  const attackEnd = a;
  const releaseStart = d - r;
  if (t < attackEnd) return t / attackEnd;
  if (t > releaseStart) return Math.max(0, (d - t) / r);
  return s;
}

/** Rumore deterministico (seeded). */
let seed = 12345;
function noise() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return (seed >>> 0) / 0xffffffff - 0.5;
}

/** Passa-basso monopoletto semplice. */
function lowpass(x, prev, cutoff) {
  const rc = 1 / (2 * Math.PI * cutoff);
  const dt = 1 / SR;
  const alpha = dt / (rc + dt);
  return prev + alpha * (x - prev);
}

/* ============================================================
   APPLAUSE — applauso pubblico reale (noise filtrato + picchi)
   ============================================================ */
{
  const dur = 3.0;
  const n = Math.floor(SR * dur);
  const l = new Array(n).fill(0);
  const r = new Array(n).fill(0);
  let prevL = 0, prevR = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const e = env(t, dur, { a: 0.1, s: 1, r: 0.6 });
    // Applauso: somma di burst di noise a diverse frequenze d'ampiezza
    let v = 0;
    for (let b = 0; b < 6; b++) {
      const phase = Math.sin(t * 14 + b) * 0.5 + 0.5;
      if (phase > 0.55) {
        v += noise() * 0.5 * Math.sin(t * 600 + b * 7);
      }
    }
    v = lowpass(v, prevL, 1800 + Math.sin(t * 3) * 400);
    prevL = v;
    v *= e * 0.5;
    l[i] = v;
    r[i] = v * 0.85;
  }
  const size = writeWAV('applause.wav', l, r);
  console.log('applause.wav', size, 'bytes (>10KB:', size > 10240, ')');
}

/* ============================================================
   OVATION — ovazione lunga e intensa
   ============================================================ */
{
  const dur = 5.0;
  const n = Math.floor(SR * dur);
  const l = new Array(n).fill(0);
  const r = new Array(n).fill(0);
  let prevL = 0, prevR = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const e = env(t, dur, { a: 0.2, s: 1, r: 0.8 });
    let v = 0;
    for (let b = 0; b < 10; b++) {
      const phase = Math.sin(t * 11 + b * 1.3) * 0.5 + 0.5;
      if (phase > 0.5) {
        v += noise() * 0.55 * Math.sin(t * 500 + b * 9 + Math.sin(t * 2) * 50);
      }
    }
    v = lowpass(v, prevL, 2000 + Math.sin(t * 1.5) * 600);
    prevL = v;
    v *= e * 0.6;
    l[i] = v;
    r[i] = v * 0.9;
  }
  const size = writeWAV('ovation.wav', l, r);
  console.log('ovation.wav', size, 'bytes (>10KB:', size > 10240, ')');
}

/* ============================================================
   AIRHORN — clacson stadio (tono crescente con armoniche)
   ============================================================ */
{
  const dur = 2.0;
  const n = Math.floor(SR * dur);
  const l = new Array(n).fill(0);
  const r = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const e = env(t, dur, { a: 0.05, s: 1, r: 0.4 });
    const f0 = 110 + (t / dur) * 440; // sale da 110 a 550 Hz
    const v = Math.sin(2 * Math.PI * f0 * t)
      + 0.5 * Math.sin(2 * Math.PI * f0 * 2 * t)
      + 0.25 * Math.sin(2 * Math.PI * f0 * 3 * t);
    l[i] = v * e * 0.7;
    r[i] = v * e * 0.7;
  }
  const size = writeWAV('airhorn.wav', l, r);
  console.log('airhorn.wav', size, 'bytes (>10KB:', size > 10240, ')');
}

/* ============================================================
   SIREN — sirena (tono oscillante su/giù)
   ============================================================ */
{
  const dur = 2.5;
  const n = Math.floor(SR * dur);
  const l = new Array(n).fill(0);
  const r = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const e = env(t, dur, { a: 0.02, s: 1, r: 0.2 });
    const f = 440 + 600 * Math.abs(Math.sin(Math.PI * t / dur)); // 440..1040 oscillante
    const v = Math.sin(2 * Math.PI * f * t) + 0.4 * Math.sin(2 * Math.PI * f * 1.5 * t);
    l[i] = v * e * 0.6;
    r[i] = v * e * 0.6;
  }
  const size = writeWAV('siren.wav', l, r);
  console.log('siren.wav', size, 'bytes (>10KB:', size > 10240, ')');
}

/* ============================================================
   EXPLOSION — esplosione (noise burst + tonale basso)
   ============================================================ */
{
  const dur = 2.0;
  const n = Math.floor(SR * dur);
  const l = new Array(n).fill(0);
  const r = new Array(n).fill(0);
  let prevL = 0, prevR = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const e = env(t, dur, { a: 0.01, s: 1, r: 1.0 });
    // Boom basso + noise di scoppio
    const boom = Math.sin(2 * Math.PI * 60 * t) * Math.exp(-t * 8);
    const blast = noise() * Math.exp(-t * 12);
    let v = lowpass(boom * 1.2 + blast * 0.8, prevL, 2500);
    prevL = v;
    v *= e * 0.8;
    l[i] = v;
    r[i] = v * 0.9;
  }
  const size = writeWAV('explosion.wav', l, r);
  console.log('explosion.wav', size, 'bytes (>10KB:', size > 10240, ')');
}

/* ============================================================
   SAX — sassofono (tono con armoniche + vibrato)
   ============================================================ */
{
  const dur = 2.0;
  const n = Math.floor(SR * dur);
  const l = new Array(n).fill(0);
  const r = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const e = env(t, dur, { a: 0.15, s: 1, r: 0.4 });
    const f0 = 220;
    const vib = 6 * Math.sin(2 * Math.PI * 5.5 * t);
    const f = f0 + vib;
    const v = Math.sin(2 * Math.PI * f * t)
      + 0.4 * Math.sin(2 * Math.PI * f * 2 * t)
      + 0.2 * Math.sin(2 * Math.PI * f * 3 * t)
      + 0.1 * Math.sin(2 * Math.PI * f * 4 * t);
    l[i] = v * e * 0.5;
    r[i] = v * e * 0.45;
  }
  const size = writeWAV('sax.wav', l, r);
  console.log('sax.wav', size, 'bytes (>10KB:', size > 10240, ')');
}

/* ============================================================
   LASER — laser (tono discendente rapido)
   ============================================================ */
{
  const dur = 1.5;
  const n = Math.floor(SR * dur);
  const l = new Array(n).fill(0);
  const r = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const e = env(t, dur, { a: 0.01, s: 1, r: 0.3 });
    const f = 1200 * Math.exp(-t * 4); // discende rapidamente
    const v = Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 1.7 * t);
    l[i] = v * e * 0.6;
    r[i] = v * e * 0.6;
  }
  const size = writeWAV('laser.wav', l, r);
  console.log('laser.wav', size, 'bytes (>10KB:', size > 10240, ')');
}

/* ============================================================
   BONUS: RISER, DROP, HANDSUP
   ============================================================ */
{
  const dur = 2.0;
  const n = Math.floor(SR * dur);
  const l = new Array(n).fill(0);
  const r = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const e = env(t, dur, { a: 0.05, s: 1, r: 0.2 });
    const f = 200 * Math.exp(t * 1.5); // riser
    const v = Math.sin(2 * Math.PI * f * t) * 0.6 + noise() * 0.2 * e;
    l[i] = v * e * 0.5;
    r[i] = v * e * 0.5;
  }
  writeWAV('riser.wav', l, r);
}
{
  const dur = 1.5;
  const n = Math.floor(SR * dur);
  const l = new Array(n).fill(0);
  const r = new Array(n).fill(0);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const e = env(t, dur, { a: 0.02, s: 1, r: 0.6 });
    const v = noise() * Math.exp(-t * 10) * 0.9 + Math.sin(2 * Math.PI * 100 * t) * Math.exp(-t * 4) * 0.4;
    const fv = lowpass(v, prev, 3000); prev = fv;
    l[i] = fv * e * 0.7;
    r[i] = fv * e * 0.7;
  }
  writeWAV('drop.wav', l, r);
}
{
  const dur = 1.5;
  const n = Math.floor(SR * dur);
  const l = new Array(n).fill(0);
  const r = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const e = env(t, dur, { a: 0.05, s: 1, r: 0.3 });
    const f = 300 + 2000 * (t / dur);
    const v = Math.sin(2 * Math.PI * f * t) * 0.5 + noise() * 0.2;
    l[i] = v * e * 0.5;
    r[i] = v * e * 0.5;
  }
  writeWAV('handsup.wav', l, r);
}
console.log('Tutti i campioni generati in', OUT);
