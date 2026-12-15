import type { SamplerId } from '@/engine/Sampler';
import type { ClubFxId } from '@/engine/ClubFx';

export type DeckSide = 'A' | 'B';

export type ConsoleMode = 'starter' | 'classic' | 'studio' | 'automix';

export type ThemeId = 'light' | 'dark' | 'club-neon' | 'studio-gold' | 'midnight-blue';

export type CenterTab = 'mixer' | 'waveform' | 'sampler';

export type DeckToolTab = 'turntable' | 'cues' | 'xy' | 'eq' | 'stems';

export type CrossfaderFxId = 'off' | 'filter' | 'echo' | 'riser' | 'brake';

export type ModalId = 'settings' | 'midi' | 'karaoke' | null;

export type StemId = 'drums' | 'harmonic' | 'vocals';

export type XyEffectId =
  | 'macro-up'
  | 'macro-down'
  | 'filtro'
  | 'cut'
  | 'taglia'
  | 'juggle'
  | 'resonate'
  | 'modulate'
  | 'warp';

export type MixTransition = 'cut' | 'fade' | 'filter' | 'echo';

export type StarterFxTab = 'xy' | 'pads' | 'sampler';

export interface ConsoleTrack {
  title: string;
  duration: number;
}

export interface StemState {
  level: number;
  muted: boolean;
}

export interface ConsoleDeckState {
  track: ConsoleTrack | null;
  isPlaying: boolean;
  cueSet: boolean;
  cuePoint: number;
  /** Pitch/Tempo in percent (-16..+16). */
  pitch: number;
  /** BPM effettivo (base 128 * rate). */
  bpm: number;
  /** Fader canale 0..100. */
  volume: number;
  /** EQ 3 bande: 0..24 (12 = neutro, +12dB). */
  eq: { low: number; mid: number; high: number };
  /** Filtro passa-basso 0..100 (0 = aperto, 100 = chiuso). */
  filter: number;
  loopBeats: number;
  loopActive: boolean;
  hotCues: Array<number | null>;
  stems: Record<StemId, StemState>;
  tool: DeckToolTab;
}

export interface AutomixItem {
  id: string;
  file: File;
  title: string;
  duration: number;
  bpm: number;
  status: 'queued' | 'on-air' | 'played';
}

export interface AutomixState {
  queue: AutomixItem[];
  transition: MixTransition;
  beats: number;
  auto: boolean;
  activeDeck: DeckSide;
  transitioning: boolean;
  progress: number;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warn' | 'danger';
}

export const BASE_BPM = 128;
export const PITCH_RANGE = 16;
export const LOOP_BEATS_OPTIONS = [0.5, 1, 2, 4, 8, 16, 32];
export const NEUTRAL_EQ = { low: 12, mid: 12, high: 12 };
export const STEM_IDS: StemId[] = ['drums', 'harmonic', 'vocals'];

export function createDeckState(): ConsoleDeckState {
  return {
    track: null,
    isPlaying: false,
    cueSet: false,
    cuePoint: 0,
    pitch: 0,
    bpm: BASE_BPM,
    volume: 85,
    eq: { ...NEUTRAL_EQ },
    filter: 0,
    loopBeats: 4,
    loopActive: false,
    hotCues: Array.from({ length: 8 }, () => null),
    stems: {
      drums: { level: 100, muted: false },
      harmonic: { level: 100, muted: false },
      vocals: { level: 100, muted: false },
    },
    tool: 'turntable',
  };
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatRecTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatLoopBeats(beats: number): string {
  if (beats === 0.5) return '½';
  return String(beats);
}

export interface SamplerPadDef {
  id: SamplerId;
  label: string;
  color: string;
}

export const SAMPLER_PADS: SamplerPadDef[] = [
  { id: 'kick', label: 'KICK', color: '#38bdf8' },
  { id: 'clap', label: 'CLAP', color: '#f59e0b' },
  { id: 'hihat1', label: 'HAT', color: '#a3e635' },
  { id: 'vox', label: 'VOX', color: '#e879f9' },
  { id: 'siren', label: 'SIREN', color: '#fb7185' },
  { id: 'riser', label: 'RISER', color: '#22d3ee' },
  { id: 'drop', label: 'DROP', color: '#a78bfa' },
  { id: 'laser', label: 'LASER', color: '#facc15' },
];

export interface ClubPadDef {
  id: ClubFxId;
  label: string;
  color: string;
}

export const CLUB_FX_PADS: ClubPadDef[] = [
  { id: 'trance-riser', label: 'RISER', color: '#22d3ee' },
  { id: 'house-pump', label: 'PUMP', color: '#f59e0b' },
  { id: 'techno-rumble', label: 'RUMBLE', color: '#34d399' },
  { id: 'euphoria-sweep', label: 'SWEEP', color: '#a78bfa' },
  { id: 'sub-impact', label: 'SUB', color: '#38bdf8' },
  { id: 'white-noise', label: 'NOISE', color: '#f472b6' },
  { id: 'stutter', label: 'STUTTER', color: '#fb7185' },
  { id: 'vinyl-brake', label: 'BRAKE', color: '#facc15' },
];

export const XY_EFFECTS: Array<{ id: XyEffectId; label: string; hint: string; color: string }> = [
  { id: 'macro-up', label: 'Macro Up', hint: 'Energia crescente', color: '#f59e0b' },
  { id: 'macro-down', label: 'Macro Down', hint: 'Discesa profonda', color: '#38bdf8' },
  { id: 'filtro', label: 'Filtro', hint: 'Passa-basso X', color: '#22d3ee' },
  { id: 'cut', label: 'Cut', hint: 'Taglio netto', color: '#fb7185' },
  { id: 'taglia', label: 'Taglia', hint: 'Filtro + delay', color: '#facc15' },
  { id: 'juggle', label: 'Juggle', hint: 'Pitch + eco', color: '#a78bfa' },
  { id: 'resonate', label: 'Resonate', hint: 'Eco risonante', color: '#e879f9' },
  { id: 'modulate', label: 'Modulate', hint: 'Drive + filtro', color: '#34d399' },
  { id: 'warp', label: 'Warp', hint: 'Bend + filtro', color: '#60a5fa' },
];

export const MODE_CARDS: Array<{
  id: ConsoleMode;
  label: string;
  subtitle: string;
  hint: string;
  accent: string;
}> = [
  {
    id: 'starter',
    label: 'STARTER',
    subtitle: '2 piatti essenziali',
    hint: 'Piatti grandi, crossfader e Pad X/Y centrale',
    accent: '#f5c542',
  },
  {
    id: 'classic',
    label: 'CLASSIC PRO',
    subtitle: 'Mixer · Waveform · Sampler',
    hint: 'Consolle classica a due deck con colonna centrale',
    accent: '#3b82f6',
  },
  {
    id: 'studio',
    label: 'STUDIO REGIA',
    subtitle: 'Console completa di regia',
    hint: 'Mixer completo, VU meter e controllo avanato',
    accent: '#8b5cf6',
  },
  {
    id: 'automix',
    label: 'AUTOMIX',
    subtitle: 'Coda automatica',
    hint: 'Transizioni intelligenti e Mix adesso',
    accent: '#f97316',
  },
];

export const THEME_OPTIONS: Array<{
  id: ThemeId;
  label: string;
  swatch: [string, string];
}> = [
  { id: 'light', label: 'Chiaro', swatch: ['#f4f6fb', '#2563eb'] },
  { id: 'dark', label: 'Scuro', swatch: ['#0b1020', '#38bdf8'] },
  { id: 'club-neon', label: 'Club Neon', swatch: ['#0a0418', '#ff2bd6'] },
  { id: 'studio-gold', label: 'Studio Gold', swatch: ['#1a120b', '#e0b45a'] },
  { id: 'midnight-blue', label: 'Midnight Blue', swatch: ['#081a33', '#5eb3ff'] },
];

export const CROSSFADER_FX_OPTIONS: Array<{ id: CrossfaderFxId; label: string }> = [
  { id: 'off', label: 'OFF' },
  { id: 'filter', label: 'FILTER' },
  { id: 'echo', label: 'ECHO' },
  { id: 'riser', label: 'RISER' },
  { id: 'brake', label: 'BRAKE' },
];

export const MIX_TRANSITIONS: Array<{ id: MixTransition; label: string; hint: string }> = [
  { id: 'cut', label: 'CUT', hint: 'Taglio immediato' },
  { id: 'fade', label: 'FADE', hint: 'Dissolvenza lineare' },
  { id: 'filter', label: 'FILTER', hint: 'Filtro passa-basso' },
  { id: 'echo', label: 'ECHO', hint: 'Coda con eco' },
];

export const AUTOMIX_BEATS_OPTIONS = [4, 8, 16, 32];
