export type ViewMode = 'dj-stems' | 'studio-sequencer' | 'ai-copilot';

export interface DeckId {
  id: 'A' | 'B';
}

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
}