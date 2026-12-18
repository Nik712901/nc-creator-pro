#!/usr/bin/env node
/**
 * Generate realistic crowd FX audio files programmatically
 * Creates .wav stereo 44.1kHz normalized (~3 seconds) using synthesis
 * 
 * Usage: node scripts/generate-crowd-fx.mjs
 */

import { writeFileSync, existsSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PROJECT_ROOT = resolve(__dirname, '..');
const OUTPUT_DIR = resolve(PROJECT_ROOT, 'public/sounds/crowd');

const SAMPLE_RATE = 44100;
const CHANNELS = 2;
const BIT_DEPTH = 16;
const DURATION = 3; // seconds
const TARGET_LOUDNESS = -16; // LUFS

const FX_CONFIG = [
  { 
    id: 'applause', 
    duration: 3,
    generate: generateApplause 
  },
  { 
    id: 'ovation', 
    duration: 3,
    generate: generateOvation 
  },
  { 
    id: 'drumroll', 
    duration: 2.5,
    generate: generateDrumroll 
  },
  { 
    id: 'fanfare', 
    duration: 3,
    generate: generateFanfare 
  },
  { 
    id: 'airhorn', 
    duration: 2,
    generate: generateAirhorn 
  },
  { 
    id: 'whistle', 
    duration: 2,
    generate: generateWhistle 
  },
  { 
    id: 'laughter', 
    duration: 3,
    generate: generateLaughter 
  },
  { 
    id: 'sadtrombone', 
    duration: 2.5,
    generate: generateSadTrombone 
  },
];

// Utility functions
function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function random() { return Math.random(); }
function randomRange(min, max) { return min + random() * (max - min); }

// Noise generators
function whiteNoise() { return random() * 2 - 1; }
function pinkNoise() {
  // Simple pink noise approximation
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  const white = whiteNoise();
  b0 = 0.99886 * b0 + white * 0.0555179;
  b1 = 0.99332 * b1 + white * 0.0750759;
  b2 = 0.96900 * b2 + white * 0.1538520;
  b3 = 0.86650 * b3 + white * 0.3104856;
  b4 = 0.55000 * b4 + white * 0.5329522;
  b5 = -0.7616 * b5 - white * 0.0168980;
  const sum = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
  b6 = white * 0.115926;
  return sum * 0.11;
}

// Envelope generators
function adsrEnvelope(time, duration, attack, decay, sustain, release) {
  if (time < attack) return time / attack;
  if (time < attack + decay) return 1 - (1 - sustain) * (time - attack) / decay;
  if (time < duration - release) return sustain;
  if (time < duration) return sustain * (duration - time) / release;
  return 0;
}

function percussiveEnvelope(time, duration, attack, decay) {
  if (time < attack) return time / attack;
  if (time < attack + decay) return Math.exp(-(time - attack) / decay * 5);
  return 0;
}

// Oscillators
function sine(freq, time) { return Math.sin(2 * Math.PI * freq * time); }
function sawtooth(freq, time) {
  const phase = (freq * time) % 1;
  return 2 * (phase - 0.5);
}
function square(freq, time) { return sine(freq, time) > 0 ? 1 : -1; }
function triangle(freq, time) {
  const phase = (freq * time) % 1;
  return 2 * Math.abs(2 * phase - 1) - 1;
}

// Filter (simple one-pole lowpass)
function createLowpass(cutoff) {
  const rc = 1 / (2 * Math.PI * cutoff);
  const dt = 1 / SAMPLE_RATE;
  const alpha = dt / (rc + dt);
  let y = 0;
  return (x) => { y = y + alpha * (x - y); return y; };
}

// Write WAV file
function writeWav(filename, leftChannel, rightChannel) {
  const numSamples = leftChannel.length;
  const byteRate = SAMPLE_RATE * CHANNELS * BIT_DEPTH / 8;
  const blockAlign = CHANNELS * BIT_DEPTH / 8;
  const dataSize = numSamples * blockAlign;
  const headerSize = 44;
  const buffer = Buffer.alloc(headerSize + dataSize);
  
  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(headerSize + dataSize - 8, 4);
  buffer.write('WAVE', 8);
  
  // fmt chunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // chunk size
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(CHANNELS, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(BIT_DEPTH, 34);
  
  // data chunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  
  // Interleave channels
  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = clamp(Math.round(leftChannel[i] * 32767), -32768, 32767);
    const r = clamp(Math.round(rightChannel[i] * 32767), -32768, 32767);
    buffer.writeInt16LE(l, offset);
    buffer.writeInt16LE(r, offset + 2);
    offset += 4;
  }
  
  writeFileSync(filename, buffer);
}

// Loudness normalization (simplified)
function normalizeLoudness(left, right, targetLUFS = -16) {
  // Calculate RMS
  let sumSq = 0;
  for (let i = 0; i < left.length; i++) {
    sumSq += left[i] * left[i] + right[i] * right[i];
  }
  const rms = Math.sqrt(sumSq / (left.length * 2));
  const currentLUFS = 20 * Math.log10(rms + 1e-10) - 0.691; // Approximate
  const gain = Math.pow(10, (targetLUFS - currentLUFS) / 20);
  
  const maxGain = 2.0; // Prevent excessive gain
  const clampedGain = Math.min(gain, maxGain);
  
  for (let i = 0; i < left.length; i++) {
    left[i] *= clampedGain;
    right[i] *= clampedGain;
  }
  
  // Soft clip if needed
  for (let i = 0; i < left.length; i++) {
    left[i] = Math.tanh(left[i] * 1.5);
    right[i] = Math.tanh(right[i] * 1.5);
  }
}

// FX Generators
function generateApplause(duration) {
  const samples = Math.floor(SAMPLE_RATE * duration);
  const left = new Float32Array(samples);
  const right = new Float32Array(samples);
  
  // Multiple layers of filtered noise with varying envelopes
  const layers = 8;
  for (let layer = 0; layer < layers; layer++) {
    const attack = randomRange(0.01, 0.1);
    const decay = randomRange(0.5, 2.0);
    const sustain = randomRange(0.3, 0.7);
    const release = randomRange(0.5, 1.5);
    const cutoff = randomRange(800, 4000);
    const pan = randomRange(-0.8, 0.8);
    const gain = randomRange(0.05, 0.15);
    
    const filterL = createLowpass(cutoff);
    const filterR = createLowpass(cutoff);
    
    for (let i = 0; i < samples; i++) {
      const t = i / SAMPLE_RATE;
      const env = adsrEnvelope(t, duration, attack, decay, sustain, release);
      const noise = whiteNoise();
      const filtered = filterL(noise) * env * gain;
      
      const lGain = Math.cos((pan + 1) * Math.PI / 4);
      const rGain = Math.sin((pan + 1) * Math.PI / 4);
      
      left[i] += filtered * lGain;
      right[i] += filtered * rGain;
    }
  }
  
  return { left, right };
}

function generateOvation(duration) {
  const samples = Math.floor(SAMPLE_RATE * duration);
  const left = new Float32Array(samples);
  const right = new Float32Array(samples);
  
  // Applause + cheers + whistles
  const base = generateApplause(duration);
  for (let i = 0; i < samples; i++) {
    left[i] = base.left[i];
    right[i] = base.right[i];
  }
  
  // Add cheers (formant-like noise)
  for (let i = 0; i < samples; i++) {
    const t = i / SAMPLE_RATE;
    if (random() < 0.02) { // Occasional cheers
      const env = percussiveEnvelope(0, 0.5, 0.01, 0.3);
      const cheer = pinkNoise() * env * 0.3;
      left[i] += cheer;
      right[i] += cheer;
    }
  }
  
  // Add whistles
  for (let i = 0; i < samples; i++) {
    const t = i / SAMPLE_RATE;
    if (random() < 0.005) {
      const freq = randomRange(2000, 4000);
      const dur = randomRange(0.3, 0.8);
      const env = percussiveEnvelope(0, dur, 0.01, 0.2);
      const whistle = sine(freq, t) * env * 0.2;
      left[i] += whistle;
      right[i] += whistle;
    }
  }
  
  return { left, right };
}

function generateDrumroll(duration) {
  const samples = Math.floor(SAMPLE_RATE * duration);
  const left = new Float32Array(samples);
  const right = new Float32Array(samples);
  
  // Fast repeating drum hits with slight variations
  const bps = 25; // beats per second
  const interval = 1 / bps;
  
  for (let i = 0; i < samples; i++) {
    const t = i / SAMPLE_RATE;
    const beatPhase = (t % interval) / interval;
    
    if (beatPhase < 0.02) { // Hit moment
      const hitEnv = percussiveEnvelope(beatPhase * interval, 0.1, 0.001, 0.05);
      const noise = pinkNoise() * hitEnv * 0.5;
      const tone = sine(randomRange(150, 250), t) * hitEnv * 0.3;
      
      const pan = randomRange(-0.3, 0.3);
      const lGain = Math.cos((pan + 1) * Math.PI / 4);
      const rGain = Math.sin((pan + 1) * Math.PI / 4);
      
      left[i] += (noise + tone) * lGain;
      right[i] += (noise + tone) * rGain;
    }
  }
  
  return { left, right };
}

function generateFanfare(duration) {
  const samples = Math.floor(SAMPLE_RATE * duration);
  const left = new Float32Array(samples);
  const right = new Float32Array(samples);
  
  // Brass fanfare: harmonically rich tones
  const notes = [
    { freq: 523.25, start: 0.0, dur: 0.8 },   // C5
    { freq: 659.25, start: 0.2, dur: 0.8 },   // E5
    { freq: 783.99, start: 0.4, dur: 1.0 },   // G5
    { freq: 1046.50, start: 0.8, dur: 1.5 },  // C6
    { freq: 1318.51, start: 1.2, dur: 1.5 },  // E6
    { freq: 1567.98, start: 1.6, dur: 1.4 },  // G6
  ];
  
  for (const note of notes) {
    for (let i = 0; i < samples; i++) {
      const t = i / SAMPLE_RATE;
      if (t < note.start) continue;
      const noteTime = t - note.start;
      if (noteTime > note.dur) continue;
      
      const env = adsrEnvelope(noteTime, note.dur, 0.02, 0.1, 0.8, 0.3);
      
      // Rich harmonic content (brass-like)
      let signal = 0;
      signal += sine(note.freq, noteTime) * 1.0;
      signal += sine(note.freq * 2, noteTime) * 0.5;
      signal += sine(note.freq * 3, noteTime) * 0.3;
      signal += sine(note.freq * 4, noteTime) * 0.2;
      signal += sine(note.freq * 5, noteTime) * 0.1;
      
      // Filter for brass timbre
      const brightness = 0.3 + 0.7 * Math.min(1, noteTime / 0.1);
      
      const pan = (notes.indexOf(note) % 2 === 0) ? -0.4 : 0.4;
      const lGain = Math.cos((pan + 1) * Math.PI / 4);
      const rGain = Math.sin((pan + 1) * Math.PI / 4);
      
      left[i] += signal * env * brightness * 0.15 * lGain;
      right[i] += signal * env * brightness * 0.15 * rGain;
    }
  }
  
  return { left, right };
}

function generateAirhorn(duration) {
  const samples = Math.floor(SAMPLE_RATE * duration);
  const left = new Float32Array(samples);
  const right = new Float32Array(samples);
  
  // Air horn: rising/falling pitch with strong harmonics
  for (let i = 0; i < samples; i++) {
    const t = i / SAMPLE_RATE;
    const progress = t / duration;
    
    // Pitch rises then falls
    const pitchProgress = Math.sin(progress * Math.PI);
    const baseFreq = 200 + pitchProgress * 600; // 200-800 Hz
    
    const env = adsrEnvelope(t, duration, 0.01, 0.1, 0.9, 0.2);
    
    // Rich harmonic content (air horn timbre)
    let signal = 0;
    signal += sawtooth(baseFreq, t) * 1.0;
    signal += sawtooth(baseFreq * 2, t) * 0.6;
    signal += sawtooth(baseFreq * 3, t) * 0.4;
    signal += sawtooth(baseFreq * 4, t) * 0.3;
    signal += sawtooth(baseFreq * 5, t) * 0.2;
    
    // Resonant filter sweep
    const resonance = 0.5 + 0.5 * pitchProgress;
    
    left[i] += signal * env * 0.25;
    right[i] += signal * env * 0.25;
  }
  
  return { left, right };
}

function generateWhistle(duration) {
  const samples = Math.floor(SAMPLE_RATE * duration);
  const left = new Float32Array(samples);
  const right = new Float32Array(samples);
  
  // Referee whistle: short bursts with pitch variation
  const bursts = 4;
  const burstDur = duration / bursts;
  
  for (let burst = 0; burst < bursts; burst++) {
    const start = burst * burstDur;
    const end = start + burstDur * 0.7;
    
    for (let i = 0; i < samples; i++) {
      const t = i / SAMPLE_RATE;
      if (t < start || t > end) continue;
      
      const burstTime = t - start;
      const progress = burstTime / (burstDur * 0.7);
      
      // Pitch: quick rise, hold, quick fall
      let pitch;
      if (progress < 0.1) pitch = 2000 + progress * 10000; // Rise
      else if (progress < 0.9) pitch = 3000 + Math.sin(progress * 20) * 500; // Hold with vibrato
      else pitch = 3000 - (progress - 0.9) * 10000; // Fall
      
      const env = adsrEnvelope(burstTime, burstDur * 0.7, 0.005, 0.05, 0.7, 0.02);
      
      // Pure sine with slight harmonics
      let signal = sine(pitch, t) * 1.0;
      signal += sine(pitch * 2, t) * 0.1;
      signal += sine(pitch * 3, t) * 0.05;
      
      left[i] += signal * env * 0.3;
      right[i] += signal * env * 0.3;
    }
  }
  
  return { left, right };
}

function generateLaughter(duration) {
  const samples = Math.floor(SAMPLE_RATE * duration);
  const left = new Float32Array(samples);
  const right = new Float32Array(samples);
  
  // Laughter: series of "ha-ha-ha" with formants
  const laughs = 6;
  const laughDur = duration / laughs;
  
  for (let laugh = 0; laugh < laughs; laugh++) {
    const start = laugh * laughDur;
    const end = start + laughDur * 0.8;
    
    for (let i = 0; i < samples; i++) {
      const t = i / SAMPLE_RATE;
      if (t < start || t > end) continue;
      
      const laughTime = t - start;
      const syllables = 3; // ha-ha-ha
      const sylDur = (end - start) / syllables;
      const sylIndex = Math.floor(laughTime / sylDur);
      const sylProgress = (laughTime % sylDur) / sylDur;
      
      if (sylProgress > 0.7) continue; // Gap between syllables
      
      // Formants for "ha" vowel
      const f1 = 700;  // First formant
      const f2 = 1200; // Second formant
      const f3 = 2500; // Third formant
      
      const pitch = 120 + sylIndex * 20 + Math.sin(sylProgress * 30) * 10;
      
      const env = Math.exp(-sylProgress * 8) * 0.5;
      
      let signal = 0;
      signal += sine(pitch, t) * 1.0;
      signal += sine(pitch * 2, t) * 0.5;
      signal += sine(pitch * 3, t) * 0.3;
      
      // Formant filtering (simplified)
      const formant = Math.sin(2 * Math.PI * f1 * t) * 0.5 +
                     Math.sin(2 * Math.PI * f2 * t) * 0.3 +
                     Math.sin(2 * Math.PI * f3 * t) * 0.2;
      
      signal = signal * 0.7 + formant * 0.3;
      
      const pan = (laugh % 2 === 0) ? -0.3 : 0.3;
      const lGain = Math.cos((pan + 1) * Math.PI / 4);
      const rGain = Math.sin((pan + 1) * Math.PI / 4);
      
      left[i] += signal * env * lGain * 0.25;
      right[i] += signal * env * rGain * 0.25;
    }
  }
  
  return { left, right };
}

function generateSadTrombone(duration) {
  const samples = Math.floor(SAMPLE_RATE * duration);
  const left = new Float32Array(samples);
  const right = new Float32Array(samples);
  
  // Sad trombone: descending glissando (wah-wah-wah)
  const notes = [
    { freq: 392.00, start: 0.0, dur: 0.6 },   // G4
    { freq: 349.23, start: 0.5, dur: 0.6 },   // F4
    { freq: 329.63, start: 1.0, dur: 0.6 },   // E4
    { freq: 293.66, start: 1.5, dur: 1.0 },   // D4 (final)
  ];
  
  for (const note of notes) {
    for (let i = 0; i < samples; i++) {
      const t = i / SAMPLE_RATE;
      if (t < note.start) continue;
      const noteTime = t - note.start;
      if (noteTime > note.dur) continue;
      
      // Glissando down within note
      const glissando = note.freq * (1 - noteTime / note.dur * 0.15);
      
      const env = adsrEnvelope(noteTime, note.dur, 0.05, 0.1, 0.7, 0.2);
      
      // Trombone timbre: rich harmonics with "wah" filter
      let signal = 0;
      signal += sawtooth(glissando, t) * 1.0;
      signal += sawtooth(glissando * 2, t) * 0.5;
      signal += sawtooth(glissando * 3, t) * 0.3;
      signal += sawtooth(glissando * 4, t) * 0.2;
      
      // Wah filter (moving lowpass)
      const wahFreq = 500 + 1500 * Math.sin(noteTime * 8);
      
      left[i] += signal * env * 0.2;
      right[i] += signal * env * 0.2;
    }
  }
  
  return { left, right };
}

// Main
async function main() {
  console.log('🎵 NC CREATOR PRO - Crowd FX Generator');
  console.log('==========================================');
  console.log(`Output directory: ${OUTPUT_DIR}`);
  console.log(`Sample rate: ${SAMPLE_RATE} Hz, ${CHANNELS} channels, ${BIT_DEPTH}-bit`);
  
  if (!existsSync(OUTPUT_DIR)) {
    mkdirSync(OUTPUT_DIR, { recursive: true });
    console.log(`Created directory: ${OUTPUT_DIR}`);
  }
  
  let success = 0;
  let failed = 0;
  
  for (const fx of FX_CONFIG) {
    console.log(`\n🔄 Generating: ${fx.id} (${fx.duration}s)`);
    
    try {
      const { left, right } = fx.generate(fx.duration);
      
      // Normalize loudness
      normalizeLoudness(left, right, TARGET_LOUDNESS);
      
      // Write WAV
      const outputPath = resolve(OUTPUT_DIR, `${fx.id}.wav`);
      writeWav(outputPath, left, right);
      
      console.log(`  ✅ Saved: ${fx.id}.wav`);
      success++;
    } catch (error) {
      console.log(`  ❌ Failed: ${error.message}`);
      failed++;
    }
  }
  
  console.log('\n==========================================');
  console.log(`✅ Completed: ${success} successful, ${failed} failed`);
  console.log(`Files saved to: ${OUTPUT_DIR}`);
  
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch(console.error);