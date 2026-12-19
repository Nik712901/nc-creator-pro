export type ViewMode = 'dj-stems' | 'studio-sequencer' | 'ai-copilot';

export interface DeckId {
  id: 'A' | 'B';
}

export type DeckKeyValue = 'A' | 'B' | 'C' | 'D';
export type DeckKey = DeckKeyValue;

export interface StemType {
  id: 'vocals' | 'drums' | 'bass' | 'melody';
  label: string;
  color: 'cyan' | 'purple' | 'emerald' | 'rose';
}

export interface EQBand {
  low: number;
  mid: number;
  high: number;
}

export interface DeckState {
  isPlaying: boolean;
  isCue: boolean;
  pitch: number;
  bpm: number;
  volume: number;
  eq: EQBand;
  crossfaderPosition: number; // -1 (A) to 1 (B)
  cueOffset: number; // secondi, punto di partenza per Cue
}

/** Fisica del piatto: VINYL (ferma e scratch) oppure CDJ (pitch bend). */
export type JogMode = 'vinyl' | 'cdj';

/** Modalità della griglia 8 pad neon. */
export type PadMode = 'cue' | 'loop' | 'slicer' | 'smpl';

/** Vibe della modalità AI DJ. */
export type AIDjVibe = 'party' | 'chill' | 'trance' | 'club';

/** Tipo di transizione automatica AI DJ. */
export type TransitionMode = 'bass-swap' | 'filter' | 'echo';

/** Stato completo di un deck della consolle Pro (2/4 deck). */
export interface ProDeckState {
  isPlaying: boolean;
  isCue: boolean;
  pitch: number;
  volume: number; // fader canale 0..100
  gain: number; // manopola gain 0..100 (50 = unità)
  eq: EQBand; // 0..24 per banda (12 = neutro)
  eq10: number[]; // 10 bande in dB (-12..+12), 0 = neutro
  filter: number; // 0..100 (0 = aperto)
  fx: [number, number, number]; // 3 slot effetti rapidi 0..100
  cueOffset: number;
  loopIn: number | null;
  loopOut: number | null;
  isLooping: boolean;
  loopBeats: number;
  hotCues: (number | null)[];
  padMode: PadMode;
  jogMode: JogMode;
  monitor: boolean;
  stems: Record<string, boolean>;
  /** PRE-TRIG: quantizza avvio PLAY/STEMS al prossimo beat 1. */
  preTrig: boolean;
  /** Angolo di rotazione del jog wheel (gradi) per animazione visiva. */
  jogAngle: number;
}

/** Modalità di transizione video per il MASTER VIDEO OUT. */
export type VideoTransition = 'dissolve' | 'cube' | 'zoom' | 'strobe' | 'spatial-ai';

/** Configurazione effetto di un pad del Sampler (Sample Editor). */
export interface SamplePadConfig {
  mode: 'drop' | 'loop';
  sync: 'flat' | 'pitched' | 'sync-start' | 'sync-lock';
  trigger: 'on' | 'off' | 'hold' | 'stutter';
}

/** Punto di interesse musicale (BPM / POI Editor). */
export interface POI {
  id: 'intro' | 'verse' | 'chorus' | 'drop';
  label: string;
  beat: number;
  enabled: boolean;
}

/** Metadati del brano caricato su un deck. */
export interface DeckTrack {
  title: string;
  duration: number;
  bpm: number;
  key: string;
}

/** Brano presente nel browser musicale. */
export interface LibraryTrack {
  id: string;
  file: File;
  title: string;
  artist: string;
  bpm: number;
  key: string;
  duration: number;
}
