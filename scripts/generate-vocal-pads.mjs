/**
 * Genera gli 8 loop acapella di fabbrica in public/vocals/.
 * Sono vocalizzi sintetici a formanti (A/E/I/O/U) pensati come demo
 * sostituibili: l'utente può caricare i propri .mp3/.wav su ogni pad.
 *
 * Uso: node scripts/generate-vocal-pads.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(__dirname, '..', 'public', 'vocals');
const SR = 44100;
const BPM = 128;
const BEATS = 8;
const DURATION = (BEATS * 60) / BPM;
const TOTAL = Math.round(DURATION * SR);

const SCALE_MINOR = [0, 2, 3, 5, 7, 8, 10];

const FORMANTI = {
  A: [
    [800, 1, 11],
    [1150, 0.62, 13],
    [2900, 0.32, 15],
  ],
  E: [
    [520, 1, 11],
    [1780, 0.66, 13],
    [2600, 0.34, 15],
  ],
  I: [
    [330, 1, 11],
    [2180, 0.6, 13],
    [2960, 0.3, 15],
  ],
  O: [
    [460, 1, 11],
    [820, 0.7, 13],
    [2820, 0.26, 15],
  ],
  U: [
    [340, 1, 11],
    [720, 0.68, 13],
    [2500, 0.24, 15],
  ],
};

function degreeToFreq(degree, root = 220) {
  const octave = Math.floor(degree / 7);
  const index = ((degree % 7) + 7) % 7;
  return root * Math.pow(2, (SCALE_MINOR[index] + octave * 12) / 12);
}

function biquadBandpass(freq, q) {
  const w0 = (2 * Math.PI * freq) / SR;
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: alpha / a0,
    b1: 0,
    b2: -alpha / a0,
    a1: (-2 * Math.cos(w0)) / a0,
    a2: (1 - alpha) / a0,
    x1: 0,
    x2: 0,
    y1: 0,
    y2: 0,
  };
}

function processBandpass(state, input) {
  const y = state.b0 * input + state.b1 * state.x1 + state.b2 * state.x2 - state.a1 * state.y1 - state.a2 * state.y2;
  state.x2 = state.x1;
  state.x1 = input;
  state.y2 = state.y1;
  state.y1 = y;
  return y;
}

function renderNote({ frequency, duration, vowel, pan, gain, root, vibratoDepth = 6 }) {
  const length = Math.max(1, Math.round(duration * SR));
  const buffer = new Float32Array(length);
  const formants = FORMANTI[vowel];
  const filters = formants.map(([freq, , q]) => biquadBandpass(freq, q));
  const formantGains = formants.map(([, g]) => g);
  const detune = 2 ** (((Math.random() - 0.5) * 8) / 1200);
  const vibratoRate = 4.6 + Math.random() * 0.8;
  const attack = Math.max(0.025, Math.min(0.09, duration * 0.25));
  const release = Math.min(0.2, duration * 0.35);
  const hold = Math.max(attack, duration - release);

  for (let i = 0; i < length; i += 1) {
    const t = i / SR;
    const envelope =
      t < attack
        ? t / attack
        : t < hold
          ? 1
          : Math.max(0, 1 - (t - hold) / Math.max(1e-4, release));
    const vibratoCents = Math.sin(2 * Math.PI * vibratoRate * t + pan * 3) * vibratoDepth;
    const f = frequency * detune * 2 ** (vibratoCents / 1200);
    let source = 0;
    for (let harmonic = 1; harmonic <= 8; harmonic += 1) {
      source += Math.sin(2 * Math.PI * f * harmonic * t + harmonic * 0.13) / harmonic;
    }
    let shaped = 0;
    for (let formant = 0; formant < filters.length; formant += 1) {
      shaped += processBandpass(filters[formant], source) * formantGains[formant];
    }
    shaped += (Math.random() * 2 - 1) * 0.008;
    buffer[i] = shaped * envelope * gain;
  }
  return { buffer, pan };
}

function addToStereo(left, right, note, offsetSamples) {
  const pan = Math.max(-0.85, Math.min(0.85, note.pan));
  const gainLeft = Math.sqrt((1 - pan) / 2);
  const gainRight = Math.sqrt((1 + pan) / 2);
  for (let i = 0; i < note.buffer.length; i += 1) {
    const index = offsetSamples + i;
    if (index < 0 || index >= left.length) continue;
    left[index] += note.buffer[i] * gainLeft;
    right[index] += note.buffer[i] * gainRight;
  }
}

function renderPad(patterns, { root = 220, voices = 3, gate = 0.92, vowels = ['A', 'O', 'E'] } = {}) {
  const left = new Float32Array(TOTAL);
  const right = new Float32Array(TOTAL);
  const beat = 60 / BPM;
  let cursor = 0;

  patterns.forEach((step, index) => {
    const stepDuration = step.beats * beat;
    const notes = step.notes ?? [step.degree];
    notes.forEach((degree, noteIndex) => {
      const spread = notes.length > 1 ? (noteIndex - (notes.length - 1) / 2) * 0.5 : 0;
      for (let voice = 0; voice < voices; voice += 1) {
        const pan = spread + (voices > 1 ? (voice / (voices - 1) - 0.5) * 0.65 : 0);
        const note = renderNote({
          frequency: degreeToFreq(degree, root),
          duration: stepDuration * gate,
          vowel: step.vowel ?? vowels[index % vowels.length],
          pan,
          gain: (step.gain ?? 1) * (0.42 / Math.sqrt(voices * notes.length)),
          root,
        });
        addToStereo(left, right, note, Math.round(cursor * SR));
      }
    });
    cursor += stepDuration;
  });

  // Normalizzazione + micro fade per evitare click sul loop.
  let peak = 0;
  for (let i = 0; i < TOTAL; i += 1) {
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  const norm = peak > 0 ? 0.86 / peak : 1;
  const fadeSamples = Math.round(SR * 0.004);
  for (let i = 0; i < TOTAL; i += 1) {
    let fade = 1;
    if (i < fadeSamples) fade = i / fadeSamples;
    else if (i > TOTAL - fadeSamples) fade = (TOTAL - i) / fadeSamples;
    left[i] *= norm * fade;
    right[i] *= norm * fade;
  }
  return { left, right };
}

function writeWav(path, left, right) {
  const frames = left.length;
  const dataSize = frames * 4;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(2, 22);
  buffer.writeUInt32LE(SR, 24);
  buffer.writeUInt32LE(SR * 4, 28);
  buffer.writeUInt16LE(4, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < frames; i += 1) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buffer.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
    buffer.writeInt16LE(Math.round(r * 32767), 46 + i * 4);
  }
  writeFileSync(path, buffer);
}

const PADS = [
  {
    file: '01-pink-floyd-soul.wav',
    root: 220,
    voices: 3,
    patterns: [
      { degree: 7, beats: 1.5, vowel: 'A' },
      { degree: 9, beats: 0.5, vowel: 'O' },
      { degree: 11, beats: 1, vowel: 'A' },
      { degree: 9, beats: 1.5, vowel: 'E' },
      { degree: 7, beats: 0.5, vowel: 'O' },
      { degree: 5, beats: 1, vowel: 'A' },
      { notes: [3, 7], beats: 1, vowel: 'O' },
    ],
  },
  {
    file: '02-trance-euphoria.wav',
    root: 261.63,
    voices: 3,
    patterns: [3, 5, 7, 9, 11, 14, 11, 9, 7, 5, 3, 5, 7, 9, 11, 14].map((degree, i) => ({
      degree,
      beats: 0.5,
      vowel: ['A', 'E', 'O', 'A'][i % 4],
      gain: i % 4 === 0 ? 1.08 : 0.9,
    })),
  },
  {
    file: '03-progressive-ahoh.wav',
    root: 220,
    voices: 3,
    patterns: [7, 7, 5, 5, 3, 3, 7, 7, 7, 7, 5, 5, 3, 3, 7, 9].map((degree, i) => ({
      degree,
      beats: 0.5,
      vowel: i % 2 === 0 ? 'A' : 'O',
      gain: i % 2 === 0 ? 1.05 : 0.82,
    })),
  },
  {
    file: '04-celestial-angelic.wav',
    root: 220,
    voices: 4,
    patterns: [
      { notes: [0, 3, 7], beats: 2, vowel: 'O' },
      { notes: [3, 7, 10], beats: 2, vowel: 'A' },
      { notes: [5, 8, 12], beats: 2, vowel: 'E' },
      { notes: [0, 7, 12], beats: 2, vowel: 'O' },
    ],
  },
  {
    file: '05-techno-siren.wav',
    root: 261.63,
    voices: 2,
    patterns: [10, 9, 7, 9, 10, 9, 7, 9, 10, 9, 7, 9, 10, 9, 7, 9].map((degree) => ({
      degree,
      beats: 0.5,
      vowel: 'E',
      gain: 0.9,
    })),
  },
  {
    file: '06-house-harmonies.wav',
    root: 220,
    voices: 4,
    patterns: [
      { notes: [0, 3, 7], beats: 1, vowel: 'O' },
      { notes: [5, 8, 12], beats: 1, vowel: 'A' },
      { notes: [3, 7, 10], beats: 1, vowel: 'O' },
      { notes: [0, 5, 7], beats: 1, vowel: 'E' },
      { notes: [0, 3, 7], beats: 1, vowel: 'O' },
      { notes: [5, 8, 12], beats: 1, vowel: 'A' },
      { notes: [3, 7, 10], beats: 1, vowel: 'O' },
      { notes: [0, 7, 12], beats: 1, vowel: 'A' },
    ],
  },
  {
    file: '07-balearic-soprano.wav',
    root: 440,
    voices: 2,
    patterns: [14, 12, 11, 9, 7, 9, 11, 14].map((degree) => ({
      degree,
      beats: 1,
      vowel: 'A',
      gain: 0.95,
    })),
  },
  {
    file: '08-festival-chop.wav',
    root: 261.63,
    voices: 3,
    gate: 0.55,
    patterns: [7, 7, 9, 7, 5, 5, 7, 5, 3, 3, 5, 3, 7, 7, 9, 7].map((degree, i) => ({
      degree,
      beats: 0.5,
      vowel: 'A',
      gain: i % 4 === 0 ? 1.1 : 0.84,
    })),
  },
];

mkdirSync(OUT_DIR, { recursive: true });
PADS.forEach((pad) => {
  const { left, right } = renderPad(pad.patterns, {
    root: pad.root,
    voices: pad.voices,
    gate: pad.gate ?? 0.92,
  });
  const output = join(OUT_DIR, pad.file);
  writeWav(output, left, right);
  console.log(`✔ ${pad.file} (${(DURATION).toFixed(2)}s @ ${BPM} BPM)`);
});
console.log(`\nCreati ${PADS.length} loop vocali in ${OUT_DIR}`);
