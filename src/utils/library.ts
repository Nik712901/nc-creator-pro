/**
 * Utility libreria: parsing metadati dai nomi file, creazione voci libreria
 * e formattazione tempo.
 */
import type { LibrarySection, LibraryTrack } from '@/types';

/** Estensioni audio riconosciute dal browser/WebView. */
export const AUDIO_EXTENSIONS = [
  '.mp3', '.wav', '.ogg', '.oga', '.m4a', '.aac', '.flac', '.opus', '.webm', '.aiff', '.aif',
];

/** Estensioni video per il karaoke. */
export const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov', '.mkv', '.m4v'];

/** true se il file è un audio supportato. */
export function isAudioFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  if (AUDIO_EXTENSIONS.some((ext) => lower.endsWith(ext))) return true;
  return file.type.startsWith('audio/');
}

/** true se il file è un video supportato (karaoke). */
export function isVideoFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  if (VIDEO_EXTENSIONS.some((ext) => lower.endsWith(ext))) return true;
  return file.type.startsWith('video/');
}

/** Estrae il percorso cartella da webkitRelativePath (se presente). */
export function folderOf(file: File): string | undefined {
  const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
  if (!rel) return undefined;
  const parts = rel.split('/');
  parts.pop();
  return parts.join('/');
}

/** Rimuove l'estensione e normalizza gli spazi. */
function cleanName(name: string): string {
  return name.replace(/\.[^/.]+$/, '').replace(/[_]+/g, ' ').trim();
}

/** Title-case di una stringa. */
function titleCase(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Parsing "Artista - Titolo" dal nome file. Se non presente, tutto è titolo.
 */
export function parseTrackName(fileName: string): { title: string; artist: string } {
  const base = cleanName(fileName);
  const dash = base.indexOf(' - ');
  if (dash > 0) {
    const artist = base.slice(0, dash).trim();
    const title = base.slice(dash + 3).trim();
    if (artist && title) return { title: titleCase(title), artist: titleCase(artist) };
  }
  return { title: titleCase(base) || 'Brano senza titolo', artist: '' };
}

let trackCounter = 0;

/** Crea una voce di libreria da un File (BPM/KEY/durata arricchiti dopo). */
export function createLibraryTrack(file: File, section: LibrarySection): LibraryTrack {
  const { title, artist } = parseTrackName(file.name);
  trackCounter += 1;
  const folder = folderOf(file);
  return {
    id: `${file.name}-${file.size}-${trackCounter}`,
    file,
    title,
    artist,
    bpm: 0,
    key: '--',
    duration: 0,
    section: folder ? 'folders' : section,
    folder,
  };
}

/** Legge la durata reale di un file audio via elemento Audio (solo metadati, zero RAM). */
export function readAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    let settled = false;
    let timer = 0;
    const finish = (duration: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      try {
        audio.removeAttribute('src');
        audio.load();
      } catch {
        // ignorato
      }
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(duration) && duration > 0 ? duration : 0);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(0);
    audio.src = url;
    timer = window.setTimeout(() => finish(audio.duration || 0), 6000);
  });
}

/** Candidati Camelot (es. 8A, 11B) presenti nel nome file. */
export function inferKeyFromName(fileName: string): string {
  const match = fileName.match(/(?:^|[\s_\-\[\(])(1[0-2]|[1-9])([AB])(?=$|[\s_\-\]\)\.])/);
  if (!match) return '--';
  return `${match[1]}${match[2]}`;
}

/** Stima BPM dal nome file (es. "Track - 128 BPM", "128bpm", "[124]"). 0 se assente. */
export function inferBpmFromName(fileName: string): number {
  const explicit = fileName.match(/(\d{2,3}(?:[.,]\d{1,2})?)\s*(?:bpm|b\.p\.m\.?)/i);
  if (explicit) {
    const value = Number(explicit[1].replace(',', '.'));
    if (Number.isFinite(value) && value >= 50 && value <= 220) return Math.round(value * 10) / 10;
  }
  const bracketed = fileName.match(/[\[\(]\s*(\d{2,3}(?:[.,]\d{1,2})?)\s*[\]\)]/);
  if (bracketed) {
    const value = Number(bracketed[1].replace(',', '.'));
    if (Number.isFinite(value) && value >= 80 && value <= 190) return Math.round(value * 10) / 10;
  }
  return 0;
}

/** Formatta i secondi in m:ss (o h:mm:ss per tracce lunghe). */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Formatta il tempo trascorso/rimanente in mm:ss.s. */
export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00.0';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
