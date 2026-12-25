/**
 * AI Prompt Set Builder: costruisce una scaletta mix-ready dalla libreria a
 * partire da un prompt in linguaggio naturale (IT/EN), ad esempio:
 *   "Dance anni 90" · "House 125 BPM" · "Warm-up" · "Peak Time" · "Closing"
 *
 * Il motore riconosce:
 *  - generi / parole chiave (anche nei nomi file e nelle cartelle)
 *  - decade ("anni 90", "90s", "1998", "80s"…)
 *  - BPM espliciti ("125 BPM", "a 128", range "124-128")
 *  - ruolo nella serata (warm-up, peak time, closing, chill)
 *
 * Punteggia i brani, seleziona i più pertinenti e li ordina in modo
 * armonico (ruota Camelot) per una transizione fluida.
 */
import type { LibraryTrack } from '@/types';

export interface AiPromptResult {
  prompt: string;
  title: string;
  description: string;
  tracks: LibraryTrack[];
  bpmRange: [number, number] | null;
  tags: string[];
}

export const AI_PROMPT_SUGGESTIONS = [
  'Dance anni 90',
  'House 125 BPM',
  'Warm-up',
  'Peak Time',
  'Techno 130 BPM',
  'Latin',
  'Chill Closing',
] as const;

interface GenreSpec {
  id: string;
  label: string;
  /** Parole chiave (lowercase) che identificano il genere nel prompt. */
  prompt: string[];
  /** Parole chiave cercate nei metadati dei brani. */
  match: string[];
  /** BPM tipico del genere (usato se il prompt non specifica BPM). */
  bpm: number;
  /** Finestra BPM accettata. */
  window: number;
}

const GENRES: GenreSpec[] = [
  { id: 'dance', label: 'Dance', prompt: ['dance', 'dancefloor', 'eurodance', 'anni 90', '90s', '90'], match: ['dance', 'eurodance', '90s', 'anni 90', 'hit', 'party', 'club'], bpm: 126, window: 10 },
  { id: 'house', label: 'House', prompt: ['house'], match: ['house'], bpm: 124, window: 8 },
  { id: 'techhouse', label: 'Tech House', prompt: ['tech house', 'techhouse'], match: ['tech house', 'techhouse', 'tech_house'], bpm: 126, window: 6 },
  { id: 'techno', label: 'Techno', prompt: ['techno'], match: ['techno'], bpm: 132, window: 8 },
  { id: 'edm', label: 'EDM', prompt: ['edm', 'electro', 'big room', 'festival', 'progressive'], match: ['edm', 'electro', 'big room', 'progressive', 'festival'], bpm: 128, window: 8 },
  { id: 'trap', label: 'Trap', prompt: ['trap', 'hip hop', 'hip-hop', 'rap', 'urban'], match: ['trap', 'hip hop', 'hip-hop', 'rap', 'urban', 'drill'], bpm: 140, window: 14 },
  { id: 'latin', label: 'Latin', prompt: ['latin', 'latino', 'bossa', 'salsa', 'merengue', 'reggaeton', 'cumbia'], match: ['latin', 'latino', 'bossa', 'salsa', 'merengue', 'reggaeton', 'cumbia', 'baile'], bpm: 100, window: 12 },
  { id: 'pop', label: 'Pop', prompt: ['pop'], match: ['pop'], bpm: 118, window: 10 },
  { id: 'rock', label: 'Rock', prompt: ['rock', 'indie', 'metal'], match: ['rock', 'indie', 'metal'], bpm: 120, window: 12 },
  { id: 'disco', label: 'Disco', prompt: ['disco', 'nu disco', 'funk', 'boogie'], match: ['disco', 'funk', 'boogie'], bpm: 120, window: 10 },
  { id: 'rnb', label: 'R&B / Soul', prompt: ['r&b', 'rnb', 'soul', 'jazz'], match: ['r&b', 'rnb', 'soul', 'jazz', 'smooth'], bpm: 100, window: 14 },
  { id: 'dnb', label: 'Drum & Bass', prompt: ['drum & bass', 'drum and bass', 'dnb', 'd&b', 'jungle'], match: ['drum & bass', 'drum and bass', 'dnb', 'd&b', 'jungle'], bpm: 174, window: 10 },
  { id: 'afro', label: 'Afro House', prompt: ['afro', 'amapiano', 'afrobeat'], match: ['afro', 'amapiano', 'afrobeat'], bpm: 122, window: 10 },
  { id: 'trance', label: 'Trance', prompt: ['trance', 'hardstyle', 'hardcore'], match: ['trance', 'hardstyle', 'hardcore'], bpm: 138, window: 10 },
];

interface RoleSpec {
  id: string;
  label: string;
  prompt: string[];
  bpmCenter: number;
  bpmWindow: number;
  tags: string[];
}

const ROLES: RoleSpec[] = [
  { id: 'warmup', label: 'Warm-up', prompt: ['warm up', 'warm-up', 'warmup', 'apertura', 'riscaldamento', 'start', 'opening', 'soft'], bpmCenter: 116, bpmWindow: 10, tags: ['Energia progressiva', 'BPM contenuti'] },
  { id: 'peak', label: 'Peak Time', prompt: ['peak', 'peak time', 'peaktime', 'punta', 'clou', 'main', 'banger', 'hype', 'party'], bpmCenter: 128, bpmWindow: 7, tags: ['Massima energia'] },
  { id: 'closing', label: 'Closing', prompt: ['closing', 'close', 'chiusura', 'finale', 'last', 'end', 'after'], bpmCenter: 122, bpmWindow: 10, tags: ['Chiusura fluida'] },
  { id: 'chill', label: 'Chill', prompt: ['chill', 'chillout', 'lounge', 'relax', 'soft', 'slow', 'lento', 'lenta'], bpmCenter: 96, bpmWindow: 16, tags: ['Atmosfera rilassata'] },
];

interface ParsedPrompt {
  genres: GenreSpec[];
  decade: { label: string; words: string[] } | null;
  explicitBpm: number | null;
  bpmRange: [number, number] | null;
  role: RoleSpec | null;
  keywords: string[];
  tags: string[];
}

function parsePrompt(rawPrompt: string): ParsedPrompt {
  const prompt = rawPrompt.toLowerCase().replace(/\s+/g, ' ').trim();
  const genres: GenreSpec[] = [];
  for (const genre of GENRES) {
    if (genre.prompt.some((word) => containsWord(prompt, word))) genres.push(genre);
  }

  // Decade (es. "anni 90", "90s", "1996").
  let decade: ParsedPrompt['decade'] = null;
  const decadeMatch = prompt.match(/(?:anni|years?|decade)\s*['’]?\s*(60|70|80|90)\b|\b(60|70|80|90)'?s\b|\b(19(?:6|7|8|9)\d)\b/i);
  if (decadeMatch) {
    const token = decadeMatch[1] ?? decadeMatch[2] ?? decadeMatch[3] ?? '';
    const twoDigit = token.length === 4 ? token.slice(2, 4) : token;
    const decadeNum = `${twoDigit[0]}0`;
    decade = {
      label: `Anni '${decadeNum}`,
      words: [`${decadeNum}s`, `anni ${decadeNum}`, `anni '${decadeNum}`, `${twoDigit}s`, `${twoDigit}'s`, token],
    };
    // Se cita "anni 90" senza altro genere, il genere implicito è Dance.
    if (genres.length === 0 && decadeNum === '90') genres.push(GENRES[0]);
  }

  let role: RoleSpec | null = null;
  for (const candidate of ROLES) {
    if (candidate.prompt.some((word) => containsWord(prompt, word))) {
      role = candidate;
      break;
    }
  }

  // BPM espliciti: range "124-128 bpm", "125 BPM", "bpm 125", "a 126 bpm", "128bpm".
  let explicitBpm: number | null = null;
  let bpmRange: [number, number] | null = null;
  const rangeMatch = prompt.match(/\b(\d{2,3})\s*(?:-|–|to|a|al)\s*(\d{2,3})\s*(?:bpm|b\.p\.m\.?)?\b/);
  if (rangeMatch) {
    const low = Number(rangeMatch[1]);
    const high = Number(rangeMatch[2]);
    if (low >= 50 && high <= 220 && low <= high) {
      bpmRange = [low, high];
      explicitBpm = (low + high) / 2;
    }
  }
  if (explicitBpm === null) {
    const single =
      prompt.match(/\b(\d{2,3}(?:[.,]\d{1,2})?)\s*(?:bpm|b\.p\.m\.?)\b/) ??
      prompt.match(/\b(?:bpm|b\.p\.m\.?)\s*(\d{2,3}(?:[.,]\d{1,2})?)\b/) ??
      prompt.match(/\b(?:a|at|around|circa|intorno)\s+(\d{2,3})\s*(?:bpm)?\b/);
    if (single) {
      const value = Number(single[1].replace(',', '.'));
      if (Number.isFinite(value) && value >= 50 && value <= 220) explicitBpm = value;
    }
  }

  // Parole chiave residue (token > 2 caratteri, esclusi stopword/numeri/ruoli).
  const stop = new Set([
    'set', 'mix', 'playlist', 'brano', 'brani', 'canzoni', 'musica', 'music', 'track', 'tracks',
    'con', 'per', 'del', 'della', 'dei', 'gli', 'una', 'uno', 'che', 'non', 'piu', 'più',
    'and', 'the', 'for', 'with', 'from', 'into', 'bpm', 'beat', 'beats', 'song', 'songs',
  ]);
  const roleWords = new Set(ROLES.flatMap((r) => r.prompt.flatMap((w) => w.split(' '))));
  const genreWords = new Set(GENRES.flatMap((g) => g.prompt.flatMap((w) => w.split(' '))));
  const keywords = Array.from(
    new Set(
      prompt
        .replace(/[^\p{L}\p{N}&'\- ]+/gu, ' ')
        .split(/\s+/)
        .filter(
          (word) =>
            word.length >= 3 &&
            !/^\d+(?:[.,]\d+)?$/.test(word) &&
            !stop.has(word) &&
            !roleWords.has(word) &&
            !genreWords.has(word),
        ),
    ),
  ).slice(0, 8);

  const tags: string[] = [];
  genres.forEach((g) => tags.push(g.label));
  if (decade) tags.push(decade.label);
  if (role) tags.push(role.label);
  if (explicitBpm !== null) tags.push(`${Math.round(explicitBpm)} BPM`);

  return { genres, decade, explicitBpm, bpmRange, role, keywords, tags };
}

/** Word-boundary match che funziona anche con accenti/apostrofi. */
function containsWord(haystack: string, word: string): boolean {
  if (!word) return false;
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, 'i');
  return re.test(haystack);
}

function haystackOf(track: LibraryTrack): string {
  return `${track.title} ${track.artist} ${track.folder ?? ''} ${track.file.name}`.toLowerCase().replace(/[_]+/g, ' ');
}

function gauss(distance: number, width: number): number {
  return Math.exp(-0.5 * Math.pow(distance / width, 2));
}

/** Converte una key Camelot (es. "8A") in coordinate per l'ordine armonico. */
function camelotOf(key: string): { number: number; letter: 'A' | 'B' } | null {
  const match = key.trim().toUpperCase().match(/^(1[0-2]|[1-9])([AB])$/);
  if (!match) return null;
  return { number: Number(match[1]), letter: match[2] as 'A' | 'B' };
}

function harmonicDistance(a: LibraryTrack, b: LibraryTrack): number {
  const ka = camelotOf(a.key);
  const kb = camelotOf(b.key);
  if (!ka || !kb) return 2.5; // chiave sconosciuta: neutro
  const diff = Math.abs(ka.number - kb.number);
  const wheel = Math.min(diff, 12 - diff);
  return wheel + (ka.letter === kb.letter ? 0 : 0.5);
}

/**
 * Ordina i brani in modo armonico (Camelot) partendo dal più pertinente,
 * privilegiando i vicini compatibili senza perdere i brani migliori.
 */
function arrangeHarmonic(entries: Array<{ track: LibraryTrack; score: number }>): LibraryTrack[] {
  if (entries.length <= 2) return entries.map((e) => e.track);
  const remaining = [...entries];
  remaining.sort((a, b) => b.score - a.score);
  const ordered: Array<{ track: LibraryTrack; score: number }> = [remaining.shift()!];
  while (remaining.length > 0) {
    const last = ordered[ordered.length - 1].track;
    let bestIndex = 0;
    let bestValue = Number.POSITIVE_INFINITY;
    for (let i = 0; i < remaining.length; i += 1) {
      const candidate = remaining[i];
      const dist = harmonicDistance(last, candidate.track);
      // Il punteggio normalizzato influenza leggermente la scelta del vicino.
      const value = dist - Math.min(0.6, candidate.score / 150);
      if (value < bestValue) {
        bestValue = value;
        bestIndex = i;
      }
    }
    ordered.push(remaining.splice(bestIndex, 1)[0]);
  }
  return ordered.map((e) => e.track);
}

/**
 * Costruisce il set mix-ready per il prompt dato.
 * Restituisce titolo, descrizione, tag, range BPM e brani ordinati.
 */
export function buildAiSet(rawPrompt: string, library: LibraryTrack[]): AiPromptResult {
  const prompt = rawPrompt.trim();
  const parsed = parsePrompt(prompt);
  const tags = [...parsed.tags];

  // BPM bersaglio e finestra.
  const genreBpm = parsed.genres.length > 0 ? parsed.genres[0].bpm : null;
  const roleBpm = parsed.role?.bpmCenter ?? null;
  const targetBpm = parsed.explicitBpm ?? roleBpm ?? genreBpm ?? null;
  const windowBpm = parsed.bpmRange
    ? Math.max(3, (parsed.bpmRange[1] - parsed.bpmRange[0]) / 2)
    : parsed.explicitBpm !== null
      ? 6
      : parsed.role
        ? parsed.role.bpmWindow
        : parsed.genres.length > 0
          ? parsed.genres[0].window
          : 12;

  const hasFilters =
    parsed.genres.length > 0 ||
    parsed.decade !== null ||
    parsed.explicitBpm !== null ||
    parsed.role !== null ||
    parsed.keywords.length > 0;

  const candidates = library.filter((t) => t.section !== 'demo');

  const scored = candidates.map((track) => {
    const hay = haystackOf(track);
    let score = 0;

    // Generi
    let genreHits = 0;
    for (const genre of parsed.genres) {
      const hit = genre.match.some((word) => containsWord(hay, word.toLowerCase()));
      if (hit) {
        genreHits += 1;
        score += 42;
      }
    }
    if (parsed.genres.length > 0 && genreHits === 0) score -= 14;

    // Decade
    if (parsed.decade) {
      if (parsed.decade.words.some((word) => hay.includes(word.toLowerCase()))) score += 34;
      else score -= 8;
    }

    // Parole chiave libere
    for (const word of parsed.keywords) {
      if (hay.includes(word.toLowerCase())) score += 20;
    }

    // BPM
    if (targetBpm !== null) {
      if (track.bpm > 0) {
        const dist = Math.abs(track.bpm - targetBpm);
        if (parsed.bpmRange) {
          const inRange = track.bpm >= parsed.bpmRange[0] - 1 && track.bpm <= parsed.bpmRange[1] + 1;
          score += inRange ? 32 : -8 * Math.min(3, Math.max(0, dist - windowBpm) / windowBpm);
        } else {
          score += 30 * gauss(dist, Math.max(4, windowBpm)) - (dist > windowBpm * 2 ? 14 : 0);
        }
      } else if (!hasFilters) {
        // Senza BPM misurato: neutro ma non penalizzato.
        score += 4;
      }
    }

    // Ruolo nella serata: reward per energia coerente.
    if (parsed.role && track.bpm > 0 && !parsed.explicitBpm) {
      const dist = Math.abs(track.bpm - parsed.role.bpmCenter);
      score += 18 * gauss(dist, parsed.role.bpmWindow);
      if (parsed.role.id === 'warmup' && track.bpm > 128) score -= 10;
      if (parsed.role.id === 'peak' && track.bpm < 118) score -= 10;
    }

    // Piccolo bonus per metadati completi (analisi già disponibile).
    if (track.bpm > 0) score += 2;
    if (track.key !== '--') score += 2;

    return { track, score };
  });

  // Soglia di selezione: con filtri teniamo i brani pertinenti; senza filtri tutti.
  let selected = hasFilters ? scored.filter((s) => s.score >= 12) : scored;
  if (selected.length === 0) {
    // Fallback: i migliori disponibili per non restituire un set vuoto.
    selected = [...scored].sort((a, b) => b.score - a.score).slice(0, Math.min(10, Math.max(1, scored.length)));
  }
  // Limite set: massimo 24 brani, i migliori per punteggio.
  if (selected.length > 24) {
    selected = [...selected].sort((a, b) => b.score - a.score).slice(0, 24);
  }

  const tracks = arrangeHarmonic(selected);

  const bpms = tracks.map((t) => t.bpm).filter((bpm) => bpm > 0);
  const bpmRange: [number, number] | null =
    bpms.length > 0 ? [Math.round(Math.min(...bpms)), Math.round(Math.max(...bpms))] : null;

  // Titolo e descrizione leggibili.
  const cleanPrompt = prompt || 'Mix libero';
  const title = hasFilters ? `SET «${cleanPrompt}»` : `SET «${cleanPrompt}»`;
  const parts: string[] = [];
  parts.push(`${tracks.length} ${tracks.length === 1 ? 'brano' : 'brani'}`);
  if (bpmRange) {
    parts.push(bpmRange[0] === bpmRange[1] ? `${bpmRange[0]} BPM` : `${bpmRange[0]}–${bpmRange[1]} BPM`);
  } else if (targetBpm !== null) {
    parts.push(`target ${Math.round(targetBpm)} BPM`);
  }
  parts.push('ordine armonico Camelot');
  if (parsed.role) parts.push(parsed.role.tags[0]);
  if (parsed.keywords.length > 0) tags.push(...parsed.keywords.map((k) => `#${k}`));

  const description = parts.join(' · ');

  if (tags.length === 0) tags.push('Mix libero');

  return { prompt: cleanPrompt, title, description, tracks, bpmRange, tags };
}
