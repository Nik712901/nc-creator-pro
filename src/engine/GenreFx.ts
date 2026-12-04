import type { ClubFxId } from './ClubFx';

export interface GenreFx {
  /** Identificatore slug del genere (utilizzato per il pad). */
  id: string;
  /** Etichetta mostrata sul pad. */
  label: string;
  /** Effetto sottostante nel motore club. */
  engineId: ClubFxId;
  color: string;
  blinkMs: number;
}

/**
 * PRO DJ SPATIAL & GENRE FX: 12 effetti di genere per la console desktop.
 * Ogni effetto attiva un suono sintetizzato in tempo reale via Web Audio.
 */
export const GENRE_FX: GenreFx[] = [
  { id: 'techno-rumble', label: 'TECHNO RUMBLE', engineId: 'techno-rumble', color: '#10b981', blinkMs: 1000 },
  { id: 'house-pump', label: 'HOUSE PUMP', engineId: 'house-pump', color: '#f59e0b', blinkMs: 680 },
  { id: 'trance-euphoria', label: 'TRANCE EUPHORIA', engineId: 'euphoria-sweep', color: '#bc13fe', blinkMs: 1200 },
  { id: 'disco-filter-sweep', label: 'DISCO FILTER SWEEP', engineId: 'disco-filter-sweep', color: '#f43f5e', blinkMs: 900 },
  { id: 'progressive-rise', label: 'PROGRESSIVE RISE', engineId: 'progressive-rise', color: '#38bdf8', blinkMs: 1500 },
  { id: 'psy-acid-zap', label: 'PSY-ACID ZAP', engineId: 'acid-zap', color: '#a3e635', blinkMs: 380 },
  { id: 'deep-sub-drop', label: 'DEEP SUB DROP', engineId: 'deep-sub-drop', color: '#f97316', blinkMs: 1100 },
  { id: 'cosmic-dub-echo', label: 'COSMIC DUB ECHO', engineId: 'cosmic-echo', color: '#38bdf8', blinkMs: 950 },
  { id: 'arena-stadium-reverb', label: 'ARENA STADIUM REVERB', engineId: 'arena-stadium-reverb', color: '#fb7185', blinkMs: 1500 },
  { id: 'vinyl-spinback', label: 'VINYL SPINBACK', engineId: 'vinyl-spinback', color: '#f97316', blinkMs: 720 },
  { id: 'stutter-1-16', label: 'STUTTER 1/16', engineId: 'stutter', color: '#e879f9', blinkMs: 700 },
  { id: 'white-noise-blast', label: 'WHITE NOISE BLAST', engineId: 'white-noise', color: '#e2e8f0', blinkMs: 1050 },
];

export const GENRE_FX_LABELS: string[] = GENRE_FX.map((fx) => fx.label);
