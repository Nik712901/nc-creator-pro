/**
 * Parser universale testi sincronizzati: LRC, SRT, TXT/KAR.
 * Restituisce righe ordinate per tempo (secondi). Per i TXT senza timestamp
 * distribuisce le righe in modo uniforme su una durata stimata.
 */
import type { LyricLine } from '@/types';

function toSeconds(minutes: number, seconds: number, frac = 0): number {
  return minutes * 60 + seconds + frac;
}

function parseFraction(frac: string | undefined): number {
  if (!frac) return 0;
  const value = Number(`0.${frac}`);
  return Number.isFinite(value) ? value : 0;
}

/** Parsing LRC: [mm:ss.xx] testo, piu righe di timestamp sulla stessa riga. */
export function parseLrc(text: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const rawLines = text.split(/\r?\n/);
  for (const raw of rawLines) {
    const timeMatches = Array.from(raw.matchAll(/\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g));
    if (timeMatches.length === 0) continue;
    const body = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const match of timeMatches) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const frac = parseFraction(match[3]);
      if (!Number.isFinite(minutes) || !Number.isFinite(seconds)) continue;
      lines.push({ time: toSeconds(minutes, seconds, frac), text: body || '♪' });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

/** Parsing SRT: indici, timecode HH:MM:SS,mmm --> HH:MM:SS,mmm, testo. */
export function parseSrt(text: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const blocks = text.replace(/\r/g, '').split(/\n{2,}/);
  for (const block of blocks) {
    const rows = block.split('\n').map((row) => row.trim()).filter(Boolean);
    if (rows.length === 0) continue;
    const timeRow = rows.find((row) => row.includes('-->'));
    if (!timeRow) continue;
    const match = timeRow.match(/(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/);
    if (!match) continue;
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    const seconds = Number(match[3]);
    const millis = Number(match[4].padEnd(3, '0'));
    const time = hours * 3600 + minutes * 60 + seconds + millis / 1000;
    const body = rows.filter((row) => row !== timeRow && !/^\d+$/.test(row)).join(' ');
    if (body) lines.push({ time, text: body });
  }
  return lines.sort((a, b) => a.time - b.time);
}

/** Parsing testo semplice: righe distribuite su `duration` secondi. */
export function parsePlainLyrics(text: string, duration = 180): LyricLine[] {
  const rows = text
    .split(/\r?\n/)
    .map((row) => row.trim())
    .filter(Boolean);
  if (rows.length === 0) return [];
  const step = Math.max(2, duration / rows.length);
  return rows.map((row, index) => ({ time: index * step, text: row }));
}

/** Rileva automaticamente il formato e restituisce le righe sincronizzate. */
export function parseLyrics(text: string, fileName = '', duration = 180): LyricLine[] {
  const lower = fileName.toLowerCase();
  const source = text.replace(/^\uFEFF/, '');
  if (lower.endsWith('.srt') || /-->/.test(source)) {
    const srt = parseSrt(source);
    if (srt.length > 0) return srt;
  }
  if (lower.endsWith('.lrc') || /\[\d{1,3}:\d{1,2}/.test(source)) {
    const lrc = parseLrc(source);
    if (lrc.length > 0) return lrc;
  }
  return parsePlainLyrics(source, duration);
}

/** Indice della riga attiva al tempo `time` (-1 se prima della prima). */
export function findLyricIndex(lines: LyricLine[], time: number): number {
  if (lines.length === 0) return -1;
  let low = 0;
  let high = lines.length - 1;
  let result = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lines[mid].time <= time + 0.05) {
      result = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return result;
}

export interface DemoLyricTrack {
  lines: LyricLine[];
}

/**
 * Testo dimostrativo sincronizzato generato dal titolo/artista: usato sopra
 * le waveform quando il brano non ha un file LRC/SRT allegato.
 */
export function buildAutoLyrics(title: string, artist: string, duration: number, bpm = 124): LyricLine[] {
  const safeDuration = duration > 20 ? duration : 180;
  const beat = 60 / Math.max(60, bpm);
  const bar = beat * 4;
  const phrases = [
    `${title || 'SpatialDJ'} — ${artist || 'NC CREATOR PRO'}`,
    'Alza le mani, il groove e gia partito',
    'La cassa pulsa, il cielo si accende',
    'Segui il beat, lascia che il suono ti guidi',
    'Neon nella notte, luci sulla pelle',
    'Ancora una strofa, ancora un giro',
    'Il drop sta arrivando, prepara il salto',
    'Questa e la nostra notte, non finisce mai',
  ];
  const step = bar * 4; // una frase ogni 4 battute
  const lines: LyricLine[] = [];
  const intro = Math.min(bar * 2, safeDuration * 0.05);
  let time = intro;
  let index = 0;
  while (time < safeDuration - 2) {
    lines.push({ time, text: phrases[index % phrases.length] });
    time += step;
    index += 1;
  }
  return lines;
}
