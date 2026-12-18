/**
 * Motore sintetizzatore dello Studio Tastiera (NC CREATOR PRO).
 * 20+ banchi strumentali, catena FX spaziali, vocoder/auto-tune live,
 * drum kit elettronico e uscita verso un AnalyserNode per il visualizzatore.
 * 
 * SAFETY DSP CHAIN (pre-master output):
 * HighPassFilter (30Hz) -> LowPassFilter (18000Hz) -> WaveShaperNode (soft-clipper tanh) -> DynamicsCompressorNode Brickwall Limiter
 * Auto-Gain Polifonico & Voice Stealing Rigido: max 8 voci, gain scaling 1/sqrt(activeVoices)
 */

export interface SynthPreset {
  id: string;
  label: string;
  group: string;
  oscs: Array<{ wave: OscillatorType; detune: number; octave: number; gain: number }>;
  noise?: number;
  cutoff: number;
  q: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  filterEnv: number;
  drive?: number;
  formant?: [number, number, number];
  percussive?: boolean;
  drums?: boolean;
  chorus?: number;
  vibrato?: number;
  celestial?: boolean;
}

export const SYNTH_PRESETS: SynthPreset[] = [
  // PAGE 1: SINTETIZZATORI & STRUMENTI
  {
    id: 'trance-supersaw',
    label: 'Trance Supersaw',
    group: 'Lead',
    oscs: [
      { wave: 'sawtooth', detune: -18, octave: 0, gain: 0.28 },
      { wave: 'sawtooth', detune: -9, octave: 0, gain: 0.28 },
      { wave: 'sawtooth', detune: 0, octave: 0, gain: 0.3 },
      { wave: 'sawtooth', detune: 9, octave: 0, gain: 0.28 },
      { wave: 'sawtooth', detune: 18, octave: 0, gain: 0.28 },
      { wave: 'square', detune: 0, octave: -1, gain: 0.16 },
    ],
    cutoff: 5200,
    q: 5,
    attack: 0.012,
    decay: 0.18,
    sustain: 0.82,
    release: 0.28,
    filterEnv: 5200,
  },
  {
    id: 'eurodance-lead',
    label: 'Eurodance Lead',
    group: 'Lead',
    oscs: [
      { wave: 'sawtooth', detune: -12, octave: 0, gain: 0.3 },
      { wave: 'sawtooth', detune: 12, octave: 0, gain: 0.3 },
      { wave: 'square', detune: 0, octave: 1, gain: 0.16 },
      { wave: 'square', detune: 0, octave: -1, gain: 0.18 },
    ],
    cutoff: 3800,
    q: 4,
    attack: 0.006,
    decay: 0.16,
    sustain: 0.7,
    release: 0.22,
    filterEnv: 4200,
  },
  {
    id: 'deep-house-chord',
    label: 'Deep House Chord',
    group: 'Keys',
    oscs: [
      { wave: 'sine', detune: 0, octave: 0, gain: 0.34 },
      { wave: 'triangle', detune: 7, octave: 1, gain: 0.22 },
      { wave: 'sawtooth', detune: -8, octave: 0, gain: 0.16 },
      { wave: 'sine', detune: 0, octave: 2, gain: 0.12 },
    ],
    cutoff: 3200,
    q: 2,
    attack: 0.008,
    decay: 0.2,
    sustain: 0.85,
    release: 0.18,
    filterEnv: 1200,
  },
  {
    id: 'tech-house-bass',
    label: 'Tech House Bass',
    group: 'Bass',
    oscs: [
      { wave: 'sine', detune: 0, octave: -1, gain: 0.55 },
      { wave: 'sawtooth', detune: 0, octave: -1, gain: 0.22 },
    ],
    cutoff: 420,
    q: 3,
    attack: 0.008,
    decay: 0.24,
    sustain: 0.72,
    release: 0.16,
    filterEnv: 800,
  },
  {
    id: 'acid-303',
    label: 'Acid 303',
    group: 'Bass',
    oscs: [
      { wave: 'sawtooth', detune: 0, octave: -1, gain: 0.42 },
      { wave: 'square', detune: 0, octave: -1, gain: 0.18 },
    ],
    cutoff: 520,
    q: 16,
    attack: 0.005,
    decay: 0.2,
    sustain: 0.45,
    release: 0.12,
    filterEnv: 3200,
  },
  {
    id: 'rock-overdrive-guitar',
    label: 'Rock Overdrive Guitar',
    group: 'Guitar',
    oscs: [
      { wave: 'sawtooth', detune: -5, octave: 0, gain: 0.4 },
      { wave: 'square', detune: 6, octave: 0, gain: 0.26 },
      { wave: 'sawtooth', detune: 0, octave: -1, gain: 0.18 },
    ],
    cutoff: 2600,
    q: 2.5,
    attack: 0.008,
    decay: 0.26,
    sustain: 0.76,
    release: 0.22,
    filterEnv: 2600,
    drive: 22,
  },
  {
    id: 'concert-grand-piano',
    label: 'Concert Grand Piano',
    group: 'Keys',
    oscs: [
      { wave: 'triangle', detune: 0, octave: 0, gain: 0.42 },
      { wave: 'sine', detune: 0, octave: 1, gain: 0.2 },
      { wave: 'sine', detune: 0, octave: 2, gain: 0.08 },
      { wave: 'sawtooth', detune: 0, octave: 0, gain: 0.08 },
    ],
    cutoff: 6400,
    q: 1,
    attack: 0.004,
    decay: 1.5,
    sustain: 0.28,
    release: 0.9,
    filterEnv: 3800,
    percussive: true,
  },
  {
    id: 'rhodes-e-piano',
    label: 'Rhodes E-Piano',
    group: 'Keys',
    oscs: [
      { wave: 'sine', detune: 0, octave: 0, gain: 0.4 },
      { wave: 'triangle', detune: 0, octave: 1, gain: 0.25 },
      { wave: 'sine', detune: 0, octave: 2, gain: 0.12 },
      { wave: 'sawtooth', detune: 0, octave: 0, gain: 0.06 },
    ],
    cutoff: 4200,
    q: 1.5,
    attack: 0.01,
    decay: 1.2,
    sustain: 0.35,
    release: 0.7,
    filterEnv: 2800,
    percussive: true,
  },
  {
    id: 'orchestral-strings',
    label: 'Orchestral Strings',
    group: 'Orchestral',
    oscs: [
      { wave: 'sawtooth', detune: -10, octave: 0, gain: 0.22 },
      { wave: 'sawtooth', detune: 0, octave: 0, gain: 0.25 },
      { wave: 'sawtooth', detune: 10, octave: 0, gain: 0.22 },
      { wave: 'triangle', detune: -5, octave: 1, gain: 0.15 },
      { wave: 'sine', detune: 0, octave: -1, gain: 0.12 },
    ],
    cutoff: 2800,
    q: 3,
    attack: 0.45,
    decay: 0.8,
    sustain: 0.85,
    release: 1.5,
    filterEnv: 1600,
  },
  {
    id: 'brass-section',
    label: 'Brass Section',
    group: 'Orchestral',
    oscs: [
      { wave: 'sawtooth', detune: -8, octave: 0, gain: 0.3 },
      { wave: 'square', detune: 0, octave: 0, gain: 0.25 },
      { wave: 'sawtooth', detune: 8, octave: 0, gain: 0.2 },
      { wave: 'triangle', detune: 0, octave: 1, gain: 0.15 },
    ],
    cutoff: 3200,
    q: 4,
    attack: 0.08,
    decay: 0.3,
    sustain: 0.78,
    release: 0.4,
    filterEnv: 2400,
  },
  {
    id: 'cosmic-pad',
    label: 'Cosmic Pad',
    group: 'Pad',
    oscs: [
      { wave: 'sawtooth', detune: -14, octave: 0, gain: 0.22 },
      { wave: 'sawtooth', detune: 0, octave: 0, gain: 0.22 },
      { wave: 'sawtooth', detune: 14, octave: 0, gain: 0.22 },
      { wave: 'triangle', detune: -7, octave: 1, gain: 0.16 },
      { wave: 'sine', detune: 0, octave: -1, gain: 0.16 },
    ],
    cutoff: 1900,
    q: 3,
    attack: 0.65,
    decay: 1.2,
    sustain: 0.8,
    release: 1.8,
    filterEnv: 1600,
  },
  {
    id: 'sub-808',
    label: 'Sub 808',
    group: 'Bass',
    oscs: [
      { wave: 'sine', detune: 0, octave: -2, gain: 0.65 },
      { wave: 'triangle', detune: 0, octave: -1, gain: 0.2 },
    ],
    cutoff: 200,
    q: 2,
    attack: 0.01,
    decay: 0.3,
    sustain: 0.6,
    release: 0.5,
    filterEnv: 600,
  },

  // PAGE 2: VOCALIST DONNE REALI (formant synthesis)
  {
    id: 'angelic-soprano-choir',
    label: 'Angelic Soprano Choir',
    group: 'Vocals',
    oscs: [
      { wave: 'sawtooth', detune: -19, octave: 0, gain: 0.16 },
      { wave: 'sawtooth', detune: -8, octave: 0, gain: 0.17 },
      { wave: 'sawtooth', detune: 0, octave: 0, gain: 0.17 },
      { wave: 'sawtooth', detune: 9, octave: 0, gain: 0.17 },
      { wave: 'sawtooth', detune: 20, octave: 0, gain: 0.16 },
      { wave: 'triangle', detune: -6, octave: 1, gain: 0.12 },
      { wave: 'triangle', detune: 7, octave: 1, gain: 0.12 },
      { wave: 'sine', detune: 0, octave: 2, gain: 0.09 },
    ],
    cutoff: 2800,
    q: 3.2,
    attack: 0.42,
    decay: 0.65,
    sustain: 0.88,
    release: 1.6,
    filterEnv: 1400,
    formant: [820, 1280, 2960],
    chorus: 0.78,
    vibrato: 14,
    celestial: true,
  },
  {
    id: 'trance-diva-ah',
    label: 'Trance Diva "Ah"',
    group: 'Vocals',
    oscs: [
      { wave: 'sawtooth', detune: -13, octave: 0, gain: 0.24 },
      { wave: 'sawtooth', detune: 12, octave: 0, gain: 0.24 },
      { wave: 'square', detune: 0, octave: 0, gain: 0.1 },
      { wave: 'sine', detune: 0, octave: 1, gain: 0.18 },
      { wave: 'triangle', detune: 7, octave: 1, gain: 0.12 },
    ],
    cutoff: 4300,
    q: 5,
    attack: 0.055,
    decay: 0.28,
    sustain: 0.82,
    release: 0.55,
    filterEnv: 3400,
    formant: [680, 1180, 2840],
    chorus: 0.58,
    vibrato: 22,
  },
  {
    id: 'soulful-house-oh',
    label: 'Soulful House "Oh"',
    group: 'Vocals',
    oscs: [
      { wave: 'sawtooth', detune: -11, octave: 0, gain: 0.22 },
      { wave: 'sawtooth', detune: 11, octave: 0, gain: 0.22 },
      { wave: 'triangle', detune: 0, octave: 0, gain: 0.18 },
      { wave: 'sine', detune: 0, octave: 1, gain: 0.15 },
    ],
    cutoff: 3200,
    q: 4.5,
    attack: 0.12,
    decay: 0.35,
    sustain: 0.8,
    release: 0.65,
    filterEnv: 2200,
    formant: [450, 850, 2400],
    chorus: 0.45,
    vibrato: 18,
  },
  {
    id: 'ethereal-female-harmony',
    label: 'Ethereal Female Harmony',
    group: 'Vocals',
    oscs: [
      { wave: 'sine', detune: -12, octave: 0, gain: 0.25 },
      { wave: 'sine', detune: 12, octave: 0, gain: 0.25 },
      { wave: 'triangle', detune: -8, octave: 1, gain: 0.18 },
      { wave: 'triangle', detune: 8, octave: 1, gain: 0.18 },
      { wave: 'sawtooth', detune: -16, octave: 0, gain: 0.12 },
      { wave: 'sawtooth', detune: 16, octave: 0, gain: 0.12 },
    ],
    cutoff: 2200,
    q: 3,
    attack: 0.85,
    decay: 1.1,
    sustain: 0.88,
    release: 2.2,
    filterEnv: 1200,
    formant: [580, 1080, 2700],
    chorus: 0.85,
    vibrato: 10,
    celestial: true,
  },
  {
    id: 'heavenly-vocal-pad',
    label: 'Heavenly Vocal Pad',
    group: 'Vocals',
    oscs: [
      { wave: 'sine', detune: -12, octave: 0, gain: 0.2 },
      { wave: 'sine', detune: 12, octave: 0, gain: 0.2 },
      { wave: 'sawtooth', detune: -16, octave: 0, gain: 0.12 },
      { wave: 'sawtooth', detune: 16, octave: 0, gain: 0.12 },
      { wave: 'triangle', detune: -7, octave: 1, gain: 0.16 },
      { wave: 'triangle', detune: 7, octave: 1, gain: 0.16 },
      { wave: 'sine', detune: 0, octave: 2, gain: 0.1 },
    ],
    cutoff: 1700,
    q: 2.6,
    attack: 1.15,
    decay: 1.4,
    sustain: 0.9,
    release: 2.6,
    filterEnv: 900,
    formant: [620, 1020, 2620],
    chorus: 0.92,
    vibrato: 8,
    celestial: true,
  },
  // PAGE 3: ORCHESTRA & BASS (12 strumenti)
  {
    id: 'orch-strings-ensemble',
    label: 'Strings Ensemble',
    group: 'Orchestral',
    oscs: [
      { wave: 'sawtooth', detune: -12, octave: 0, gain: 0.2 },
      { wave: 'sawtooth', detune: 12, octave: 0, gain: 0.2 },
      { wave: 'sawtooth', detune: -5, octave: 1, gain: 0.12 },
      { wave: 'sawtooth', detune: 6, octave: 1, gain: 0.12 },
    ],
    cutoff: 2600,
    q: 1.6,
    attack: 0.24,
    decay: 0.6,
    sustain: 0.88,
    release: 1.5,
    filterEnv: 1100,
    chorus: 0.5,
    vibrato: 5,
  },
  {
    id: 'orch-brass-hit',
    label: 'Brass Hit',
    group: 'Orchestral',
    oscs: [
      { wave: 'sawtooth', detune: -9, octave: 0, gain: 0.3 },
      { wave: 'sawtooth', detune: 9, octave: 0, gain: 0.3 },
      { wave: 'square', detune: 0, octave: 0, gain: 0.14 },
    ],
    cutoff: 2400,
    q: 4,
    attack: 0.02,
    decay: 0.3,
    sustain: 0.7,
    release: 0.35,
    filterEnv: 2600,
    drive: 0.35,
  },
  {
    id: 'orch-sub-808',
    label: 'Sub 808',
    group: 'Bass',
    oscs: [
      { wave: 'sine', detune: 0, octave: -1, gain: 0.6 },
      { wave: 'triangle', detune: 0, octave: -1, gain: 0.18 },
    ],
    cutoff: 320,
    q: 2,
    attack: 0.004,
    decay: 0.32,
    sustain: 0.6,
    release: 0.22,
    filterEnv: 400,
    drive: 0.2,
  },
  {
    id: 'fm-electric-bass',
    label: 'FM Electric Bass',
    group: 'Bass',
    oscs: [
      { wave: 'square', detune: 0, octave: -1, gain: 0.34 },
      { wave: 'sine', detune: 0, octave: 0, gain: 0.3 },
      { wave: 'sawtooth', detune: 7, octave: -1, gain: 0.14 },
    ],
    cutoff: 900,
    q: 6,
    attack: 0.006,
    decay: 0.24,
    sustain: 0.55,
    release: 0.16,
    filterEnv: 2200,
    percussive: true,
  },
  {
    id: 'slap-bass',
    label: 'Slap Bass',
    group: 'Bass',
    oscs: [
      { wave: 'sawtooth', detune: 0, octave: -1, gain: 0.3 },
      { wave: 'square', detune: 5, octave: -1, gain: 0.16 },
      { wave: 'sine', detune: 0, octave: 0, gain: 0.2 },
    ],
    cutoff: 1500,
    q: 9,
    attack: 0.003,
    decay: 0.16,
    sustain: 0.34,
    release: 0.14,
    filterEnv: 4200,
    percussive: true,
    drive: 0.3,
  },
  {
    id: 'acoustic-guitar',
    label: 'Acoustic Guitar',
    group: 'Guitar',
    oscs: [
      { wave: 'triangle', detune: 0, octave: 0, gain: 0.3 },
      { wave: 'sawtooth', detune: 4, octave: 0, gain: 0.14 },
      { wave: 'sine', detune: 0, octave: 1, gain: 0.16 },
    ],
    cutoff: 3400,
    q: 2.4,
    attack: 0.004,
    decay: 0.4,
    sustain: 0.3,
    release: 0.5,
    filterEnv: 1800,
    percussive: true,
  },
  {
    id: 'crystal-bell',
    label: 'Crystal Bell',
    group: 'Keys',
    oscs: [
      { wave: 'sine', detune: 0, octave: 1, gain: 0.24 },
      { wave: 'sine', detune: 3, octave: 2, gain: 0.16 },
      { wave: 'triangle', detune: -7, octave: 1, gain: 0.12 },
      { wave: 'sine', detune: 0, octave: 3, gain: 0.08 },
    ],
    cutoff: 7200,
    q: 1.2,
    attack: 0.002,
    decay: 1.1,
    sustain: 0.12,
    release: 1.4,
    filterEnv: 2600,
    percussive: true,
    chorus: 0.4,
    celestial: true,
  },
  {
    id: 'trance-gate-pad',
    label: 'Trance Gate Pad',
    group: 'Pad',
    oscs: [
      { wave: 'sawtooth', detune: -14, octave: 0, gain: 0.2 },
      { wave: 'sawtooth', detune: 14, octave: 0, gain: 0.2 },
      { wave: 'sawtooth', detune: 0, octave: 1, gain: 0.12 },
    ],
    cutoff: 2000,
    q: 3,
    attack: 0.004,
    decay: 0.22,
    sustain: 0.5,
    release: 0.4,
    filterEnv: 3000,
    percussive: true,
    chorus: 0.7,
  },
  {
    id: 'analog-brass',
    label: 'Analog Brass',
    group: 'Orchestral',
    oscs: [
      { wave: 'sawtooth', detune: -7, octave: 0, gain: 0.26 },
      { wave: 'sawtooth', detune: 7, octave: 0, gain: 0.26 },
      { wave: 'square', detune: 0, octave: -1, gain: 0.12 },
    ],
    cutoff: 1900,
    q: 3.4,
    attack: 0.05,
    decay: 0.4,
    sustain: 0.74,
    release: 0.4,
    filterEnv: 2800,
    drive: 0.28,
  },
  {
    id: 'marimba',
    label: 'Marimba',
    group: 'Keys',
    oscs: [
      { wave: 'sine', detune: 0, octave: 0, gain: 0.34 },
      { wave: 'triangle', detune: 0, octave: 1, gain: 0.16 },
      { wave: 'sine', detune: 5, octave: 2, gain: 0.08 },
    ],
    cutoff: 4200,
    q: 1.4,
    attack: 0.002,
    decay: 0.28,
    sustain: 0.06,
    release: 0.32,
    filterEnv: 1400,
    percussive: true,
  },
  {
    id: 'sax-lead',
    label: 'Sax Lead',
    group: 'Lead',
    oscs: [
      { wave: 'sawtooth', detune: -5, octave: 0, gain: 0.24 },
      { wave: 'square', detune: 6, octave: 0, gain: 0.14 },
      { wave: 'sine', detune: 0, octave: 0, gain: 0.18 },
    ],
    cutoff: 2600,
    q: 4.2,
    attack: 0.03,
    decay: 0.3,
    sustain: 0.8,
    release: 0.4,
    filterEnv: 2400,
    formant: [740, 1240, 2500],
    vibrato: 12,
  },
  {
    id: 'choir-pad',
    label: 'Choir Pad',
    group: 'Pad',
    oscs: [
      { wave: 'sawtooth', detune: -9, octave: 0, gain: 0.18 },
      { wave: 'sawtooth', detune: 9, octave: 0, gain: 0.18 },
      { wave: 'triangle', detune: 0, octave: 1, gain: 0.14 },
    ],
    cutoff: 2100,
    q: 2.4,
    attack: 0.5,
    decay: 0.8,
    sustain: 0.86,
    release: 1.9,
    filterEnv: 900,
    formant: [700, 1080, 2650],
    chorus: 0.72,
    vibrato: 6,
  },
  // Legacy presets for compatibility
  {
    id: 'choir',
    label: 'Choir',
    group: 'Pad',
    oscs: [
      { wave: 'sawtooth', detune: -10, octave: 0, gain: 0.26 },
      { wave: 'sawtooth', detune: 10, octave: 0, gain: 0.26 },
      { wave: 'triangle', detune: 0, octave: 1, gain: 0.14 },
    ],
    cutoff: 1800,
    q: 4,
    attack: 0.32,
    decay: 0.5,
    sustain: 0.86,
    release: 1.1,
    filterEnv: 900,
    formant: [760, 1150, 2900],
  },
  {
    id: 'ethereal-heavenly-pad',
    label: 'Ethereal Heavenly Pad',
    group: 'Pad',
    oscs: [
      { wave: 'sine', detune: -12, octave: 0, gain: 0.2 },
      { wave: 'sine', detune: 12, octave: 0, gain: 0.2 },
      { wave: 'sawtooth', detune: -16, octave: 0, gain: 0.12 },
      { wave: 'sawtooth', detune: 16, octave: 0, gain: 0.12 },
      { wave: 'triangle', detune: -7, octave: 1, gain: 0.16 },
      { wave: 'triangle', detune: 7, octave: 1, gain: 0.16 },
      { wave: 'sine', detune: 0, octave: 2, gain: 0.1 },
    ],
    cutoff: 1700,
    q: 2.6,
    attack: 1.15,
    decay: 1.4,
    sustain: 0.9,
    release: 2.6,
    filterEnv: 900,
    formant: [620, 1020, 2620],
    chorus: 0.92,
    vibrato: 8,
    celestial: true,
  },
  {
    id: 'angelic-female-choir',
    label: 'Angelic Female Choir',
    group: 'Vocals',
    oscs: [
      { wave: 'sawtooth', detune: -19, octave: 0, gain: 0.16 },
      { wave: 'sawtooth', detune: -8, octave: 0, gain: 0.17 },
      { wave: 'sawtooth', detune: 0, octave: 0, gain: 0.17 },
      { wave: 'sawtooth', detune: 9, octave: 0, gain: 0.17 },
      { wave: 'sawtooth', detune: 20, octave: 0, gain: 0.16 },
      { wave: 'triangle', detune: -6, octave: 1, gain: 0.12 },
      { wave: 'triangle', detune: 7, octave: 1, gain: 0.12 },
      { wave: 'sine', detune: 0, octave: 2, gain: 0.09 },
    ],
    cutoff: 2800,
    q: 3.2,
    attack: 0.42,
    decay: 0.65,
    sustain: 0.88,
    release: 1.6,
    filterEnv: 1400,
    formant: [820, 1280, 2960],
    chorus: 0.78,
    vibrato: 14,
    celestial: true,
  },
  {
    id: 'trance-diva-vocal',
    label: 'Trance Diva Vocal',
    group: 'Vocals',
    oscs: [
      { wave: 'sawtooth', detune: -13, octave: 0, gain: 0.24 },
      { wave: 'sawtooth', detune: 12, octave: 0, gain: 0.24 },
      { wave: 'square', detune: 0, octave: 0, gain: 0.1 },
      { wave: 'sine', detune: 0, octave: 1, gain: 0.18 },
      { wave: 'triangle', detune: 7, octave: 1, gain: 0.12 },
    ],
    cutoff: 4300,
    q: 5,
    attack: 0.055,
    decay: 0.28,
    sustain: 0.82,
    release: 0.55,
    filterEnv: 3400,
    formant: [680, 1180, 2840],
    chorus: 0.58,
    vibrato: 22,
  },
  {
    id: 'house-organ',
    label: 'House Organ',
    group: 'Keys',
    oscs: [
      { wave: 'sine', detune: 0, octave: 0, gain: 0.34 },
      { wave: 'triangle', detune: 7, octave: 1, gain: 0.22 },
      { wave: 'sawtooth', detune: -8, octave: 0, gain: 0.16 },
      { wave: 'sine', detune: 0, octave: 2, gain: 0.12 },
    ],
    cutoff: 3200,
    q: 2,
    attack: 0.008,
    decay: 0.2,
    sustain: 0.85,
    release: 0.18,
    filterEnv: 1200,
  },
  {
    id: 'tech-sub',
    label: 'Tech Sub',
    group: 'Bass',
    oscs: [
      { wave: 'sine', detune: 0, octave: -1, gain: 0.55 },
      { wave: 'sawtooth', detune: 0, octave: -1, gain: 0.22 },
    ],
    cutoff: 420,
    q: 3,
    attack: 0.008,
    decay: 0.24,
    sustain: 0.72,
    release: 0.16,
    filterEnv: 800,
  },
  {
    id: 'drum-kit',
    label: 'Electronic Drum Kit',
    group: 'Drums',
    oscs: [],
    cutoff: 12000,
    q: 1,
    attack: 0.002,
    decay: 0.2,
    sustain: 0,
    release: 0.12,
    filterEnv: 0,
    drums: true,
  },
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function makeReverbImpulse(ctx: AudioContext, seconds = 2.4): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      const decay = Math.pow(1 - i / length, 2.6);
      data[i] = (Math.random() * 2 - 1) * decay;
    }
  }
  return buffer;
}

function makeNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 2);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function makeDriveCurve(amount: number): Float32Array {
  const samples = 256;
  const curve = new Float32Array(samples);
  const k = Math.max(0.1, amount);
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
  }
  return curve;
}

function makeBitCurve(bits: number): Float32Array {
  const samples = 1024;
  const curve = new Float32Array(samples);
  const steps = Math.pow(2, bits);
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.round(x * steps) / steps;
  }
  return curve;
}

/** Soft clipper tanh curve for safety DSP chain */
function makeSoftClipCurve(): Float32Array {
  const samples = 4096;
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    // Soft clipping with tanh - smooth saturation
    curve[i] = Math.tanh(x * 1.5) / Math.tanh(1.5);
  }
  return curve;
}

interface ActiveVoice {
  oscs: OscillatorNode[];
  gain: GainNode;
  filter: BiquadFilterNode;
  release: number;
  stopped: boolean;
  isDrum?: boolean;
  extras?: AudioScheduledSourceNode[];
  modGain?: GainNode;
  seq: number;
  startedAt: number;
}

const MAX_VOICES = 8; // Rigido: max 8 voci attive per voice stealing
const VOICE_GAIN_BASE = 0.14;

export type PianoFxName = 'reverb' | 'delay' | 'phaser' | 'flanger' | 'bitcrush' | 'formant';

export class PianoEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private input: GainNode | null = null;
  private voices = new Map<number, ActiveVoice[]>();
  private noiseBuffer: AudioBuffer | null = null;
  private activeNodes: AudioScheduledSourceNode[] = [];
  private voiceSeq = 0;
  private lastFreq = 0;
  private lastNoteAt = -10;
  private analyserL: AnalyserNode | null = null;
  private analyserR: AnalyserNode | null = null;
  
  // FX nodes
  private reverbWet: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private delayL: DelayNode | null = null;
  private delayR: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayMerge: GainNode | null = null;
  private phaserDry: GainNode | null = null;
  private phaserWet: GainNode | null = null;
  private phaserLfo: OscillatorNode | null = null;
  private flangerDry: GainNode | null = null;
  private flangerWet: GainNode | null = null;
  private bitDry: GainNode | null = null;
  private bitWet: GainNode | null = null;
  private formantDry: GainNode | null = null;
  private formantWet: GainNode | null = null;

  // SAFETY DSP CHAIN NODES
  private safetyHighPass: BiquadFilterNode | null = null;
  private safetyLowPass: BiquadFilterNode | null = null;
  private safetyWaveShaper: WaveShaperNode | null = null;
  private safetyLimiter: DynamicsCompressorNode | null = null;
  private masterOut: GainNode | null = null;

  // Sub-bus nodes (anti-clipping architecture)
  private synthBus: GainNode | null = null;
  private arrangerBus: GainNode | null = null;
  private padsBus: GainNode | null = null;
  private fxReturnBus: GainNode | null = null;

  private preset: SynthPreset = SYNTH_PRESETS[0];
  private cutoff = 55;
  private resonance = 20;
  private adsr = { attack: 0.012, decay: 0.18, sustain: 0.82, release: 0.28 };
  private pitchBend = 0;
  private modulation = 0;
  private glide = 0;
  private unison = 0;
  private sustainOn = false;
  private sustained = new Set<number>();
  private fx: Record<PianoFxName, number> = {
    reverb: 0.25,
    delay: 0.18,
    phaser: 0,
    flanger: 0,
    bitcrush: 0,
    formant: 0,
  };
  // Mic
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micDry: GainNode | null = null;
  private vocoderGain: GainNode | null = null;
  private carrierOsc: OscillatorNode | null = null;
  private carrierGain: GainNode | null = null;
  private eqLow: BiquadFilterNode | null = null;
  private eqMid: BiquadFilterNode | null = null;
  private eqHigh: BiquadFilterNode | null = null;
  private volume = 0.75;
  private velocityScale = 1;
  private eq = { low: 0, mid: 0, high: 0 };
  micError: string | null = null;
  micReady = false;
  vocoderOn = false;

  ensure(): AudioContext {
    if (this.ctx) return this.ctx;
    const Ctor: typeof AudioContext =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctor();
    this.ctx = ctx;
    this.noiseBuffer = makeNoiseBuffer(ctx);

    // ============================================================
    // MASTER ANTI-CLIPPING DSP CHAIN — Professional Grade
    // Sub-bus attenuation -> HPF 35Hz -> LPF 17500Hz -> WaveShaper tanh -> Limiter (-8dB, 20:1) -> MasterGain 0.85
    // ============================================================
    
    // Sub-bus gains (pre-summing attenuation)
    const synthBus = ctx.createGain();
    synthBus.gain.value = 0.26; // max 6 voices scaled
    this.synthBus = synthBus;
    
    const arrangerBus = ctx.createGain();
    arrangerBus.gain.value = 0.25;
    this.arrangerBus = arrangerBus;
    
    const padsBus = ctx.createGain();
    padsBus.gain.value = 0.26;
    this.padsBus = padsBus;
    
    const fxReturnBus = ctx.createGain();
    fxReturnBus.gain.value = 0.20;
    this.fxReturnBus = fxReturnBus;

    // Master gain (post-summing, pre-safety chain)
    const master = ctx.createGain();
    master.gain.value = this.volume;
    this.master = master;

    // Mini-EQ 3 bande (neutro a 0 dB)
    const eqLow = ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 160;
    eqLow.gain.value = this.eq.low;
    const eqMid = ctx.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = 1000;
    eqMid.Q.value = 0.9;
    eqMid.gain.value = this.eq.mid;
    const eqHigh = ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 5200;
    eqHigh.gain.value = this.eq.high;
    this.eqLow = eqLow;
    this.eqMid = eqMid;
    this.eqHigh = eqHigh;

    // SAFETY CHAIN: HighPass 35Hz (elimina subsonico DC + rumore)
    const safetyHighPass = ctx.createBiquadFilter();
    safetyHighPass.type = 'highpass';
    safetyHighPass.frequency.value = 35;
    safetyHighPass.Q.value = 0.707;
    this.safetyHighPass = safetyHighPass;

    // LowPass 17500Hz (anti-aliasing, protezione tweeter, headroom)
    const safetyLowPass = ctx.createBiquadFilter();
    safetyLowPass.type = 'lowpass';
    safetyLowPass.frequency.value = 17500;
    safetyLowPass.Q.value = 0.707;
    this.safetyLowPass = safetyLowPass;

    // WaveShaper soft-clipper tanh (soft saturation, musical warmth)
    const safetyWaveShaper = ctx.createWaveShaper();
    safetyWaveShaper.curve = makeSoftClipCurve();
    safetyWaveShaper.oversample = '4x'; // 4x oversampling per qualità
    this.safetyWaveShaper = safetyWaveShaper;

    // Brickwall Limiter (DynamicsCompressorNode) - threshold -8dB, ratio 20:1
    const safetyLimiter = ctx.createDynamicsCompressor();
    safetyLimiter.threshold.value = -8; // dB
    safetyLimiter.knee.value = 0; // hard knee
    safetyLimiter.ratio.value = 20; // 20:1 brickwall
    safetyLimiter.attack.value = 0.001; // 1ms attack
    safetyLimiter.release.value = 0.12; // 120ms release
    this.safetyLimiter = safetyLimiter;

    // Master output gain (final attenuation 0.85 = -1.4dB headroom)
    const masterOut = ctx.createGain();
    masterOut.gain.value = 0.85;
    this.masterOut = masterOut;

    // Connect sub-buses to master (summing node)
    synthBus.connect(master);
    arrangerBus.connect(master);
    padsBus.connect(master);
    fxReturnBus.connect(master);

    // Safety chain: master -> EQ -> HPF -> LPF -> WaveShaper -> Limiter -> MasterOut -> Analyser -> Destination
    master.connect(eqLow);
    eqLow.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(safetyHighPass);
    safetyHighPass.connect(safetyLowPass);
    safetyLowPass.connect(safetyWaveShaper);
    safetyWaveShaper.connect(safetyLimiter);
    safetyLimiter.connect(masterOut);

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.78;
    safetyLimiter.connect(analyser);
    analyser.connect(ctx.destination);
    this.analyser = analyser;

    // Stereo analysers per oscilloscopio
    const splitter = ctx.createChannelSplitter(2);
    safetyLimiter.connect(splitter);
    const analyserL = ctx.createAnalyser();
    analyserL.fftSize = 1024;
    analyserL.smoothingTimeConstant = 0.72;
    const analyserR = ctx.createAnalyser();
    analyserR.fftSize = 1024;
    analyserR.smoothingTimeConstant = 0.72;
    splitter.connect(analyserL, 0);
    splitter.connect(analyserR, 1);
    const silentSink = ctx.createGain();
    silentSink.gain.value = 0;
    analyserL.connect(silentSink);
    analyserR.connect(silentSink);
    silentSink.connect(ctx.destination);
    this.analyserL = analyserL;
    this.analyserR = analyserR;

    const input = ctx.createGain();
    input.gain.value = 1;
    this.input = input;

    // Dry path -> synthBus (main synth voices)
    const dry = ctx.createGain();
    dry.gain.value = 1;
    input.connect(dry);
    dry.connect(synthBus);

    // Reverb -> fxReturnBus
    const convolver = ctx.createConvolver();
    convolver.buffer = makeReverbImpulse(ctx);
    const reverbWet = ctx.createGain();
    reverbWet.gain.value = this.fx.reverb * 0.6;
    input.connect(convolver);
    convolver.connect(reverbWet);
    reverbWet.connect(fxReturnBus);
    this.reverbWet = reverbWet;

    // Ping-pong delay -> fxReturnBus
    const delaySend = ctx.createGain();
    delaySend.gain.value = 1;
    input.connect(delaySend);
    const delayL = ctx.createDelay(1.5);
    delayL.delayTime.value = 0.28;
    const delayR = ctx.createDelay(1.5);
    delayR.delayTime.value = 0.42;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.35;
    const delayMerge = ctx.createGain();
    const delayWet = ctx.createGain();
    delayWet.gain.value = this.fx.delay * 0.6;
    delaySend.connect(delayL);
    delayL.connect(delayR);
    delayR.connect(delayFeedback);
    delayFeedback.connect(delayL);
    const dl = ctx.createChannelSplitter(2);
    const mr = ctx.createChannelMerger(2);
    delayL.connect(dl);
    delayR.connect(delayMerge);
    dl.connect(mr, 0, 0);
    delayMerge.connect(mr, 0, 1);
    mr.connect(delayWet);
    delayWet.connect(fxReturnBus);
    this.delayL = delayL;
    this.delayR = delayR;
    this.delayFeedback = delayFeedback;
    this.delayMerge = delayMerge;
    this.delayWet = delayWet;

    // Phaser -> fxReturnBus
    const phaserDry = ctx.createGain();
    phaserDry.gain.value = 1;
    const phaserWet = ctx.createGain();
    phaserWet.gain.value = this.fx.phaser * 0.5;
    input.connect(phaserDry);
    phaserDry.connect(synthBus);
    let node: AudioNode = input;
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.35;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 700;
    lfo.connect(lfoGain);
    for (let i = 0; i < 4; i += 1) {
      const ap = ctx.createBiquadFilter();
      ap.type = 'allpass';
      ap.frequency.value = 500 + i * 480;
      ap.Q.value = 0.8;
      lfoGain.connect(ap.frequency);
      node.connect(ap);
      node = ap;
    }
    node.connect(phaserWet);
    phaserWet.connect(fxReturnBus);
    lfo.start();
    this.phaserDry = phaserDry;
    this.phaserWet = phaserWet;
    this.phaserLfo = lfo;

    // Flanger -> fxReturnBus
    const flangerDry = ctx.createGain();
    flangerDry.gain.value = 1;
    input.connect(flangerDry);
    flangerDry.connect(synthBus);
    const flangerDelay = ctx.createDelay(0.1);
    flangerDelay.delayTime.value = 0.003;
    const flangerWet = ctx.createGain();
    flangerWet.gain.value = this.fx.flanger * 0.5;
    const flangerLfo = ctx.createOscillator();
    flangerLfo.type = 'sine';
    flangerLfo.frequency.value = 0.25;
    const flangerLfoGain = ctx.createGain();
    flangerLfoGain.gain.value = 0.0015;
    flangerLfo.connect(flangerLfoGain);
    flangerLfoGain.connect(flangerDelay.delayTime);
    input.connect(flangerDelay);
    flangerDelay.connect(flangerWet);
    flangerWet.connect(fxReturnBus);
    flangerLfo.start();
    this.flangerDry = flangerDry;
    this.flangerWet = flangerWet;

    // Bitcrusher -> fxReturnBus
    const bitDry = ctx.createGain();
    bitDry.gain.value = 1;
    input.connect(bitDry);
    bitDry.connect(synthBus);
    const shaper = ctx.createWaveShaper();
    shaper.curve = makeBitCurve(4);
    const bitWet = ctx.createGain();
    bitWet.gain.value = this.fx.bitcrush * 0.5;
    input.connect(shaper);
    shaper.connect(bitWet);
    bitWet.connect(fxReturnBus);
    this.bitDry = bitDry;
    this.bitWet = bitWet;

    // Formant shifter -> fxReturnBus
    const formantDry = ctx.createGain();
    formantDry.gain.value = 1;
    input.connect(formantDry);
    formantDry.connect(synthBus);
    const formantWet = ctx.createGain();
    formantWet.gain.value = this.fx.formant * 0.6;
    [620, 1100, 2600].forEach((freq, index) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq;
      bp.Q.value = 4.5;
      const g = ctx.createGain();
      g.gain.value = index === 0 ? 0.8 : 0.5;
      input.connect(bp);
      bp.connect(g);
      g.connect(formantWet);
    });
    formantWet.connect(fxReturnBus);
    this.formantDry = formantDry;
    this.formantWet = formantWet;

    // Vocoder chain -> fxReturnBus
    const vocoderGain = ctx.createGain();
    vocoderGain.gain.value = 0;
    vocoderGain.connect(fxReturnBus);
    this.vocoderGain = vocoderGain;
    const carrierOsc = ctx.createOscillator();
    carrierOsc.type = 'sawtooth';
    carrierOsc.frequency.value = 220;
    const carrierGain = ctx.createGain();
    carrierGain.gain.value = 0.12;
    carrierOsc.connect(carrierGain);
    carrierGain.connect(vocoderGain);
    carrierOsc.start();
    this.carrierOsc = carrierOsc;
    this.carrierGain = carrierGain;

    return ctx;
  }

  async resume(): Promise<void> {
    const ctx = this.ensure();
    if (ctx.state === 'suspended') {
      try { await ctx.resume(); } catch { /* ignored */ }
    }
  }

  getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  getStereoAnalysers(): { left: AnalyserNode; right: AnalyserNode } | null {
    if (!this.analyserL || !this.analyserR) return null;
    return { left: this.analyserL, right: this.analyserR };
  }

  getContext(): AudioContext | null {
    return this.ctx;
  }

  /** Volume generale (0..1). */
  setVolume(value: number): void {
    this.volume = clamp(value, 0, 1);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  getVolume(): number {
    return this.volume;
  }

  /** Velocity globale (0..1.5). */
  setVelocity(value: number): void {
    this.velocityScale = clamp(value, 0, 1.5);
  }

  /** Mini-EQ 3 bande in dB (-12..+12). */
  setEq(band: 'low' | 'mid' | 'high', db: number): void {
    const value = clamp(db, -12, 12);
    this.eq[band] = value;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const node = band === 'low' ? this.eqLow : band === 'mid' ? this.eqMid : this.eqHigh;
    node?.gain.setTargetAtTime(value, now, 0.03);
  }

  getEq(): { low: number; mid: number; high: number } {
    return { ...this.eq };
  }

  setPreset(id: string): void {
    const found = SYNTH_PRESETS.find((p) => p.id === id);
    if (!found) return;
    this.allNotesOff();
    this.preset = found;
    this.adsr = {
      attack: found.attack,
      decay: found.decay,
      sustain: found.sustain,
      release: found.release,
    };
    this.cutoff = clamp((Math.log2(found.cutoff / 120) / Math.log2(14000 / 120)) * 100, 0, 100);
    this.resonance = clamp((found.q / 20) * 100, 0, 100);
    this.applyFormantPreset();
    if (found.celestial && this.ctx && this.reverbWet) {
      this.reverbWet.gain.setTargetAtTime(Math.max(this.fx.reverb, 0.62), this.ctx.currentTime, 0.06);
    }
  }

  getPreset(): SynthPreset {
    return this.preset;
  }

  private applyFormantPreset(): void {
    if (this.preset.formant && this.ctx && this.formantWet) {
      this.formantWet.gain.setTargetAtTime(0.28, this.ctx.currentTime, 0.03);
    }
  }

  private cutoffHz(): number {
    const t = clamp(this.cutoff, 0, 100) / 100;
    return 120 * Math.pow(14000 / 120, t);
  }

  private qValue(): number {
    return 0.6 + (clamp(this.resonance, 0, 100) / 100) * 19;
  }

  setCutoff(value: number): void {
    this.cutoff = clamp(value, 0, 100);
  }

  setResonance(value: number): void {
    this.resonance = clamp(value, 0, 100);
  }

  setAdsr(patch: Partial<{ attack: number; decay: number; sustain: number; release: number }>): void {
    this.adsr = { ...this.adsr, ...patch };
  }

  getAdsr() {
    return { ...this.adsr };
  }

  setPitchBend(semitones: number): void {
    this.pitchBend = clamp(semitones, -2, 2);
  }

  setModulation(value: number): void {
    this.modulation = clamp(value, 0, 1);
    if (this.ctx) {
      const now = this.ctx.currentTime;
      this.voices.forEach((list) => {
        list.forEach((voice) => {
          voice.modGain?.gain.setTargetAtTime(this.modulation * 45, now, 0.03);
        });
      });
      if (this.carrierOsc) {
        this.carrierOsc.frequency.setTargetAtTime(110 + this.modulation * 330, now, 0.02);
      }
    }
  }

  getModulation(): number {
    return this.modulation;
  }

  setGlide(seconds: number): void {
    this.glide = clamp(seconds, 0, 1);
  }

  getGlide(): number {
    return this.glide;
  }

  setUnison(amount: number): void {
    this.unison = clamp(amount, 0, 1);
  }

  getUnison(): number {
    return this.unison;
  }

  private synthEnabled = true;

  setSynthEnabled(on: boolean): void {
    this.synthEnabled = on;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(on ? this.volume : 0, this.ctx.currentTime, 0.01);
    }
  }

  getSynthEnabled(): boolean {
    return this.synthEnabled;
  }

  setSustain(on: boolean): void {
    this.sustainOn = on;
    if (!on) {
      this.sustained.forEach((midi) => this.releaseVoice(midi));
      this.sustained.clear();
    }
  }

  setFx(name: PianoFxName, value: number): void {
    const v = clamp(value, 0, 1);
    this.fx[name] = v;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    switch (name) {
      case 'reverb':
        this.reverbWet?.gain.setTargetAtTime(v * 0.6, now, 0.03);
        break;
      case 'delay':
        this.delayWet?.gain.setTargetAtTime(v * 0.6, now, 0.03);
        break;
      case 'phaser':
        this.phaserWet?.gain.setTargetAtTime(v * 0.5, now, 0.03);
        break;
      case 'flanger':
        this.flangerWet?.gain.setTargetAtTime(v * 0.5, now, 0.03);
        break;
      case 'bitcrush':
        this.bitWet?.gain.setTargetAtTime(v * 0.5, now, 0.03);
        break;
      case 'formant':
        this.formantWet?.gain.setTargetAtTime(v * 0.6, now, 0.03);
        break;
      default:
        break;
    }
  }

  getFx(name: PianoFxName): number {
    return this.fx[name];
  }

  /** Calcola il gain per voce con auto-scaling: 1 / sqrt(activeVoices) */
  private calculateVoiceGain(velocity: number): number {
    let activeCount = 0;
    this.voices.forEach((list) => {
      list.forEach((v) => { if (!v.stopped) activeCount++; });
    });
    activeCount = Math.max(1, Math.min(activeCount, MAX_VOICES));
    const scale = 1 / Math.sqrt(activeCount);
    return Math.max(0.001, velocity * 0.32 * this.velocityScale * scale * VOICE_GAIN_BASE);
  }

  /** Voice Stealing: rimuove la voce più vecchia se superiamo MAX_VOICES */
  private enforceVoiceLimit(): void {
    let totalActive = 0;
    const allVoices: Array<{ midi: number; voice: ActiveVoice }> = [];
    this.voices.forEach((list, midi) => {
      list.forEach((voice) => {
        if (!voice.stopped) {
          totalActive++;
          allVoices.push({ midi, voice });
        }
      });
    });
    if (totalActive > MAX_VOICES) {
      // Ordina per sequenza (più vecchie prima)
      allVoices.sort((a, b) => a.voice.seq - b.voice.seq);
      const toRemove = totalActive - MAX_VOICES;
      for (let i = 0; i < toRemove; i++) {
        const { midi, voice } = allVoices[i];
        this.releaseVoice(midi);
      }
    }
  }

  noteOn(midi: number, velocity = 0.8): void {
    const ctx = this.ensure();
    void this.resume();
    
    // Voice stealing check prima di creare nuova voce
    this.enforceVoiceLimit();
    
    if (this.preset.drums) {
      this.triggerDrum(midi, velocity);
      return;
    }
    const existing = this.voices.get(midi) ?? [];
    const now = ctx.currentTime;
    const preset = this.preset;
    const freq = midiToFreq(midi);

    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = this.qValue();
    const baseCutoff = preset.formant ? Math.max(this.cutoffHz(), 800) : this.cutoffHz();
    const envTop = Math.min(18000, baseCutoff + preset.filterEnv);
    filter.frequency.setValueAtTime(Math.min(18000, baseCutoff + preset.filterEnv * 0.6), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, Math.min(18000, baseCutoff + preset.filterEnv * 1.4)), now + Math.max(0.01, this.adsr.attack));
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, baseCutoff), now + this.adsr.attack + this.adsr.decay);

    // Auto-gain polifonico
    const peak = this.calculateVoiceGain(velocity);
    const a = Math.max(0.002, this.adsr.attack);
    const d = Math.max(0.01, this.adsr.decay);
    const s = clamp(this.adsr.sustain, 0, 1);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + a);
    if (preset.percussive) {
      gain.gain.exponentialRampToValueAtTime(0.0001, now + a + d * 2.4);
    } else {
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * s), now + a + d);
    }

    const formants: BiquadFilterNode[] = [];
    if (preset.formant) {
      preset.formant.forEach((f, idx) => {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = f * (0.75 + (midi - 60) / 120 + idx * 0.02);
        bp.Q.value = 6;
        const bg = ctx.createGain();
        bg.gain.value = idx === 0 ? 1 : 0.55;
        filter.connect(bp);
        bp.connect(bg);
        bg.connect(gain);
        formants.push(bp);
      });
    }

    const oscs: OscillatorNode[] = [];
    const extras: AudioScheduledSourceNode[] = [];
    const bendRatio = Math.pow(2, this.pitchBend / 12);
    
    let vibratoDepth: GainNode | null = null;
    if (preset.vibrato) {
      const vibLfo = ctx.createOscillator();
      vibLfo.type = 'sine';
      vibLfo.frequency.value = 5.1 + (preset.vibrato / 100) * 0.9;
      vibratoDepth = ctx.createGain();
      vibratoDepth.gain.value = preset.vibrato;
      vibLfo.connect(vibratoDepth);
      vibLfo.start(now);
      extras.push(vibLfo);
    }
    
    preset.oscs.forEach((spec) => {
      const osc = ctx.createOscillator();
      osc.type = spec.wave;
      osc.frequency.value = freq * Math.pow(2, spec.octave) * bendRatio;
      osc.detune.value = spec.detune + this.modulation * 12;
      if (vibratoDepth) vibratoDepth.connect(osc.detune);
      const g = ctx.createGain();
      g.gain.value = spec.gain;
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      oscs.push(osc);
    });

    if (preset.noise && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const ng = ctx.createGain();
      ng.gain.value = preset.noise;
      src.connect(ng);
      ng.connect(filter);
      src.start(now);
      this.activeNodes.push(src);
    }

    if (!preset.formant) {
      filter.connect(gain);
    }

    // Overdrive per chitarra / acid
    let output: AudioNode = gain;
    if (preset.drive) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = makeDriveCurve(preset.drive);
      const driveOut = ctx.createGain();
      driveOut.gain.value = 0.55;
      gain.connect(shaper);
      shaper.connect(driveOut);
      output = driveOut;
    }

    // Coriste trance: chorus stereo ampio
    if (preset.chorus && preset.chorus > 0) {
      const bus = this.synthBus!;
      const dry = ctx.createGain();
      dry.gain.value = 0.7;
      output.connect(dry);
      dry.connect(bus);
      const wet = ctx.createGain();
      wet.gain.value = 0.55 * preset.chorus + 0.12;
      wet.connect(bus);
      const lines: Array<[number, number, number, number]> = [
        [0.017, 0.32, 0.0042, -0.82],
        [0.026, 0.43, 0.0056, 0.82],
        [0.011, 0.27, 0.003, -0.35],
      ];
      lines.forEach(([baseDelay, lfoRate, depth, pan]) => {
        const delay = ctx.createDelay(0.09);
        delay.delayTime.value = baseDelay;
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = lfoRate;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = depth;
        lfo.connect(lfoGain);
        lfoGain.connect(delay.delayTime);
        lfo.start(now);
        extras.push(lfo);
        const panner = ctx.createStereoPanner();
        panner.pan.value = pan;
        output.connect(delay);
        delay.connect(panner);
        panner.connect(wet);
      });
    } else {
      output.connect(this.synthBus!);
    }

    const voice: ActiveVoice = {
      oscs,
      gain,
      filter,
      release: Math.max(0.03, this.adsr.release),
      stopped: false,
      extras,
      seq: this.voiceSeq++,
      startedAt: now,
    };
    existing.push(voice);
    this.voices.set(midi, existing);

    if (preset.percussive) {
      const stopAt = a + d * 2.4 + 0.08;
      window.setTimeout(() => {
        this.cleanupVoice(midi, voice, stopAt);
      }, stopAt * 1000);
    }
  }

  private triggerDrum(midi: number, velocity: number): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const kind = ((midi % 12) + 12) % 12;
    const out = this.padsBus!;
    const peak = 0.55 * velocity;

    const noiseBurst = (duration: number, filterFreq: number, type: BiquadFilterType = 'highpass') => {
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = filterFreq;
      f.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(peak, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(f);
      f.connect(g);
      g.connect(out);
      src.start(now);
      src.stop(now + duration + 0.03);
      this.activeNodes.push(src);
    };

    if (kind === 0 || kind === 7) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(kind === 0 ? 150 : 110, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(peak, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.36);
      this.activeNodes.push(osc);
    } else if (kind === 2 || kind === 4) {
      noiseBurst(0.18, 1400, 'bandpass');
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.1);
      const g = ctx.createGain();
      g.gain.setValueAtTime(peak * 0.6, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.18);
      this.activeNodes.push(osc);
    } else if (kind >= 5 && kind <= 9) {
      noiseBurst(kind === 9 ? 0.09 : 0.05, kind === 9 ? 7500 : 8500, 'highpass');
    } else {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140 + kind * 8, now);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.2);
      const g = ctx.createGain();
      g.gain.setValueAtTime(peak * 0.7, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.26);
      this.activeNodes.push(osc);
    }
  }

  noteOff(midi: number): void {
    if (this.sustainOn) {
      this.sustained.add(midi);
      return;
    }
    this.releaseVoice(midi);
  }

  private releaseVoice(midi: number): void {
    const list = this.voices.get(midi);
    if (!list) return;
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    list.forEach((voice) => {
      if (voice.stopped) return;
      voice.stopped = true;
      const r = voice.release;
      try {
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), now);
        voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + r);
        voice.oscs.forEach((osc) => osc.stop(now + r + 0.05));
        voice.extras?.forEach((node) => {
          try { node.stop(now + r + 0.05); } catch { /* already stopped */ }
        });
      } catch { /* voice already stopped */ }
    });
    this.voices.delete(midi);
    window.setTimeout(() => {
      list.forEach((voice) => {
        try {
          voice.oscs.forEach((osc) => osc.disconnect());
          voice.gain.disconnect();
          voice.filter.disconnect();
        } catch { /* ignored */ }
      });
    }, 1800);
  }

  private cleanupVoice(midi: number, voice: ActiveVoice, _stopAt: number): void {
    if (voice.stopped) {
      const list = this.voices.get(midi);
      if (list) {
        const next = list.filter((v) => v !== voice);
        if (next.length === 0) this.voices.delete(midi);
        else this.voices.set(midi, next);
      }
    }
  }

  allNotesOff(): void {
    Array.from(this.voices.keys()).forEach((midi) => this.releaseVoice(midi));
    this.sustained.clear();
  }

  async startMic(): Promise<boolean> {
    if (this.micReady) return true;
    this.micError = null;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.micError = 'Microfono non supportato da questo browser.';
      return false;
    }
    try {
      const ctx = this.ensure();
      await this.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      this.micStream = stream;
      const source = ctx.createMediaStreamSource(stream);
      this.micSource = source;
      const micDry = ctx.createGain();
      micDry.gain.value = 0.9;
      source.connect(micDry);
      micDry.connect(this.master!);
      this.micDry = micDry;
      const mod = ctx.createGain();
      mod.gain.value = 1;
      source.connect(mod);
      mod.connect(this.vocoderGain!.gain);
      const an = ctx.createAnalyser();
      an.fftSize = 2048;
      source.connect(an);
      this.micAnalyser = an;
      this.micReady = true;
      this.setVocoder(this.vocoderOn);
      return true;
    } catch (error) {
      this.micError = error instanceof Error ? error.message : 'Accesso al microfono negato.';
      return false;
    }
  }

  private micAnalyser: AnalyserNode | null = null;

  getMicAnalyser(): AnalyserNode | null {
    return this.micAnalyser;
  }

  setMicGain(value: number): void {
    if (this.micDry && this.ctx) this.micDry.gain.setTargetAtTime(clamp(value, 0, 1.5), this.ctx.currentTime, 0.02);
  }

  setVocoder(on: boolean): void {
    this.vocoderOn = on;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.micDry?.gain.setTargetAtTime(on ? 0.1 : 0.8, now, 0.03);
    this.vocoderGain?.gain.setTargetAtTime(on ? 0.6 : 0, now, 0.05);
  }

  stopMic(): void {
    this.micStream?.getTracks().forEach((track) => track.stop());
    this.micStream = null;
    try {
      this.micSource?.disconnect();
      this.micDry?.disconnect();
    } catch { /* ignored */ }
    this.micSource = null;
    this.micDry = null;
    this.micAnalyser = null;
    this.micReady = false;
  }

  dispose(): void {
    this.allNotesOff();
    this.stopMic();
    this.activeNodes.forEach((node) => {
      try { node.stop(); } catch { /* ignored */ }
    });
    this.activeNodes = [];
    try { this.phaserLfo?.stop(); } catch { /* ignored */ }
    try { this.carrierOsc?.stop(); } catch { /* ignored */ }
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}