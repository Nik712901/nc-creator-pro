import type { SamplerId } from '@/engine/Sampler';
import type { ClubFxId } from '@/engine/ClubFx';

export type DeckSide = 'A' | 'B';

export type ConsoleMode = 'starter' | 'classic' | 'studio' | 'automix';

/** Estetica commutabile dei deck: giradischi in vinile o jog CDJ club. */
export type DeckStyle = 'vinyl' | 'cdj';

/** Finiture metalliche di lusso per la firma DJ/Producer sui deck. */
export type SignatureColorId = 'gold24k' | 'platinum' | 'rosegold' | 'diamond' | 'fluo';

export interface SignatureColorOption {
  id: SignatureColorId;
  label: string;
  swatch: [string, string];
}

export const DEFAULT_SIGNATURE_NAME = 'DJ-NCAY PRO';

export const SIGNATURE_COLORS: SignatureColorOption[] = [
  { id: 'gold24k', label: 'Oro Brillante 24K', swatch: ['#fff6b8', '#d4a017'] },
  { id: 'platinum', label: 'Argento Platino', swatch: ['#ffffff', '#8b97a8'] },
  { id: 'rosegold', label: 'Oro Rosa', swatch: ['#ffd9cf', '#c47a6a'] },
  { id: 'diamond', label: 'Bianco Diamante', swatch: ['#ffffff', '#b9e3ff'] },
  { id: 'fluo', label: 'Verde/Giallo Fluo', swatch: ['#f2ff00', '#00ff7f'] },
];

export type ThemeId = 'light' | 'dark' | 'club-neon' | 'studio-gold' | 'midnight-blue' | 'acid-rave';

export type CenterTab = 'mixer' | 'waveform' | 'sampler';

export type DeckToolTab = 'turntable' | 'cues' | 'xy' | 'eq' | 'stems' | 'vocal' | 'loop';

export type CrossfaderFxId = 'off' | 'filter' | 'echo' | 'riser' | 'brake';

export type ModalId = 'settings' | 'midi' | 'karaoke' | 'tastiera' | null;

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

export type MixTransition =
  | 'smooth'
  | 'filter'
  | 'eq'
  | 'echo'
  | 'dissolve'
  | 'tremolo'
  | 'neural'
  | 'neural-echo'
  | 'neural-cut-vocal'
  | 'neural-cut-drum';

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
  /** Punto di mix: percentuale del brano in cui avviare la transizione. */
  mixPoint: number;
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

export const VOCAL_CLUB_PADS: SamplerPadDef[] = [
  { id: 'voxChop', label: 'VOX CHOP', color: '#d9ff00' },
  { id: 'voxHey', label: 'HEY!', color: '#00ff66' },
  { id: 'voxYeah', label: 'YEAH!', color: '#ff2bd6' },
  { id: 'voxOh', label: 'OH!', color: '#38bdf8' },
  { id: 'siren', label: 'SIREN', color: '#fb7185' },
  { id: 'riser', label: 'RISER', color: '#22d3ee' },
  { id: 'drop', label: 'DROP', color: '#a78bfa' },
  { id: 'laser', label: 'LASER', color: '#f59e0b' },
];

/** Banco coriste trance: sintesi formantica stereo, chorus e riverbero celestiale. */
export const CHOIR_PADS: SamplerPadDef[] = [
  { id: 'choirAngelic', label: 'ANGELIC CHOIR', color: '#f2ff00' },
  { id: 'tranceDiva', label: 'TRANCE DIVA', color: '#ff5ad1' },
  { id: 'etherealPad', label: 'ETHEREAL PAD', color: '#67e8f9' },
  { id: 'choirSoprano', label: 'SOPRANO SKYLINE', color: '#7dd3fc' },
  { id: 'choirEuphoria', label: 'EUPHORIA ANTHEM', color: '#a3e635' },
  { id: 'choirGospel', label: 'GOSPEL REVIVAL', color: '#fbbf24' },
  { id: 'choirCelestial', label: 'CELESTIAL HALLELUJAH', color: '#c4b5fd' },
  { id: 'choirAnthem', label: 'TRANCE CATHEDRAL', color: '#fb7185' },
];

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
  { id: 'studio-gold', label: 'Studio Gold', swatch: ['#070605', '#ffd700'] },
  { id: 'midnight-blue', label: 'Midnight Blue', swatch: ['#081a33', '#5eb3ff'] },
  { id: 'acid-rave', label: 'Acid Rave Fluo', swatch: ['#060a05', '#f2ff00'] },
];

export const CROSSFADER_FX_OPTIONS: Array<{ id: CrossfaderFxId; label: string }> = [
  { id: 'off', label: 'OFF' },
  { id: 'filter', label: 'FILTER' },
  { id: 'echo', label: 'ECHO' },
  { id: 'riser', label: 'RISER' },
  { id: 'brake', label: 'BRAKE' },
];

export const MIX_TRANSITIONS: Array<{ id: MixTransition; label: string; hint: string }> = [
  { id: 'smooth', label: 'Sfumatura', hint: 'Dissolvenza morbida' },
  { id: 'filter', label: 'Filter', hint: 'Filtro passa-basso' },
  { id: 'eq', label: 'EQ', hint: 'Scambio bande EQ' },
  { id: 'echo', label: 'Echo', hint: 'Coda con eco' },
  { id: 'dissolve', label: 'Dissolve', hint: 'Dissolvenza con coda' },
  { id: 'tremolo', label: 'Tremolo', hint: 'Pulsazione ritmica' },
  { id: 'neural', label: 'Neural Mix Fade', hint: 'Dissolvenza stems neurale' },
  { id: 'neural-echo', label: 'Neural Mix Echo Out', hint: 'Eco con isolamento voce' },
  { id: 'neural-cut-vocal', label: 'Neural Mix Cut Vocal', hint: 'Taglio voce progressivo' },
  { id: 'neural-cut-drum', label: 'Neural Mix Cut Drum', hint: 'Taglio batteria progressivo' },
];

export const AUTOMIX_BEATS_OPTIONS = [2, 4, 8, 16];

export const AUTOMIX_MIX_POINT_OPTIONS = [50, 65, 80, 90];
