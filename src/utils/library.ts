import type { LibraryTrack } from '@/types';

const CAMELOT_KEYS = [
  '01A', '02A', '03A', '04A', '05A', '06A', '07A', '08A', '09A', '10A', '11A', '12A',
  '01B', '02B', '03B', '04B', '05B', '06B', '07B', '08B', '09B', '10B', '11B', '12B',
];

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function titleCase(value: string): string {
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function readAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    let settled = false;
    const finish = (duration: number) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(duration) && duration > 0 ? duration : 0);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(0);
    audio.src = url;
    window.setTimeout(() => finish(audio.duration || 0), 4000);
  });
}

/** Costruisce una voce di libreria con BPM/Key deterministici e durata reale del file. */
export async function createLibraryTrack(file: File): Promise<LibraryTrack> {
  const base = file.name.replace(/\.[^/.]+$/, '').trim();
  const [maybeArtist, maybeTitle] = base.includes(' - ') ? base.split(' - ') : [null, base];
  const hash = hashString(base.toLowerCase());
  const bpm = 120 + (hash % 17) + ((hash >> 4) % 100) / 100;
  const key = CAMELOT_KEYS[hash % CAMELOT_KEYS.length];
  const duration = await readAudioDuration(file);

  return {
    id: `${hash.toString(36)}-${file.size.toString(36)}`,
    file,
    title: titleCase(maybeTitle || base || 'Brano senza titolo'),
    artist: maybeArtist ? titleCase(maybeArtist) : 'Artista sconosciuto',
    bpm: Math.round(bpm * 100) / 100,
    key,
    duration,
  };
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function parseCamelot(key: string): { num: number; mode: 'A' | 'B' } | null {
  const match = /^(\d{1,2})\s*([AB])$/i.exec(key.trim());
  if (!match) return null;
  const num = Number(match[1]);
  if (num < 1 || num > 12) return null;
  return { num, mode: match[2].toUpperCase() as 'A' | 'B' };
}

/** Punteggio 0..1: 1 = perfetta compatibilità armonica Camelot. */
export function harmonicCompatibilityScore(sourceKey: string, candidateKey: string): number {
  const a = parseCamelot(sourceKey);
  const b = parseCamelot(candidateKey);
  if (!a || !b) return 0.35;
  if (a.num === b.num && a.mode === b.mode) return 1;
  if (a.num === b.num && a.mode !== b.mode) return 0.92; // relativa maggiore/minore
  const dist = Math.min(Math.abs(a.num - b.num), 12 - Math.abs(a.num - b.num));
  if (a.mode === b.mode && dist === 1) return 0.86; // ±1 stessa modalità
  if (a.mode === b.mode && dist === 2) return 0.62;
  if (a.mode !== b.mode && dist === 1) return 0.55;
  return Math.max(0.1, 0.45 - dist * 0.04);
}

/** Punteggio 0..1 per vicinanza BPM (considera anche half/double tempo). */
export function bpmCompatibilityScore(sourceBpm: number, candidateBpm: number): number {
  const a = Math.max(1, sourceBpm);
  const candidates = [candidateBpm, candidateBpm * 2, candidateBpm / 2];
  let best = Infinity;
  for (const c of candidates) {
    best = Math.min(best, Math.abs(a - c) / a);
  }
  if (best <= 0.01) return 1;
  if (best <= 0.03) return 0.92;
  if (best <= 0.06) return 0.78;
  if (best <= 0.1) return 0.55;
  if (best <= 0.16) return 0.3;
  return 0.1;
}

export interface TrackSuggestion {
  track: LibraryTrack;
  score: number;
  harmonic: number;
  bpmScore: number;
}

/** Trova il brano più compatibile per BPM e tonalità, escludendo gli ID forniti. */
export function suggestCompatibleTrack(
  source: { bpm: number; key: string },
  library: LibraryTrack[],
  excludeIds: Set<string> = new Set(),
): TrackSuggestion | null {
  let best: TrackSuggestion | null = null;
  for (const track of library) {
    if (excludeIds.has(track.id)) continue;
    const harmonic = harmonicCompatibilityScore(source.key, track.key);
    const bpmScore = bpmCompatibilityScore(source.bpm, track.bpm);
    const score = harmonic * 0.58 + bpmScore * 0.42;
    if (!best || score > best.score) {
      best = { track, score, harmonic, bpmScore };
    }
  }
  return best;
}
