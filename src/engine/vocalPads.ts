export interface VocalPadDefinition {
  index: number;
  id: string;
  label: string;
  hint: string;
  color: string;
  file: string;
  /** BPM nativo del loop acapella di fabbrica. */
  sampleBpm: number;
}

export interface VocalPadSource {
  url: string;
  sampleBpm: number;
  title: string;
  custom: boolean;
  /** File fabbrica (o scelto dal menu) associato al pad. */
  sourceFile?: string;
}

export interface VocalFileOption {
  /** Nome file con estensione, es. "01-pink-floyd-soul.wav". */
  name: string;
  url: string;
  sampleBpm: number;
  label: string;
}

/**
 * Registra tutti gli audio vocali presenti in public/vocals/ (wav + mp3)
 * in modo type-safe con import.meta.glob, così il pannello non deve mai
 * cercare manualmente i file: la lista è sempre in tempo reale.
 */
const VOCAL_FILE_MODULES = import.meta.glob<string>('/public/vocals/*.{mp3,wav}', {
  eager: true,
  import: 'default',
});

function toVocalFileOption(key: string, url: string): VocalFileOption {
  const name = key.split('/').pop() ?? key;
  const stem = name.replace(/\.[^.]+$/, '');
  const label = stem
    .replace(/[_-]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
  return { name, url, sampleBpm: parseBpmFromFileName(name, 128), label };
}

/** Tutti gli acapella vocali disponibili nell'app, in ordine alfabetico. */
export const VOCAL_FILES: VocalFileOption[] = Object.entries(VOCAL_FILE_MODULES)
  .map(([key, url]) => toVocalFileOption(key, url))
  .filter((file) => /\.mp3$/i.test(file.name) || /\.wav$/i.test(file.name))
  .sort((a, b) => a.name.localeCompare(b.name));

/** Alcuni dei nuovi loop .mp3 entrano come default su specifici pad. */
const DEFAULT_PAD_FILES: Record<number, string> = {
  3: 'chrysalyn-mystic-hauntingly-beautiful-choir-ambient-608403.mp3',
  5: 'freesound_community-female-vocal-pad-25888.mp3',
  7: 'openmindaudio-female-vocal-epic-trailer-the-gate-opens-for-no-mercy-preview-492709.mp3',
};

/** Banco 8 Pad Coriste / Acapella. I file vivono in public/vocals/. */
export const VOCAL_PADS: VocalPadDefinition[] = [
  {
    index: 0,
    id: 'pink-floyd-soul',
    label: 'Pink Floyd Soul Vocalize',
    hint: 'melisma espressivo • Aaaah',
    color: '#f472b6',
    file: '01-pink-floyd-soul.wav',
    sampleBpm: 128,
  },
  {
    index: 1,
    id: 'trance-euphoria',
    label: 'Trance Euphoria Anthem',
    hint: 'linea ascendente da festival',
    color: '#c084fc',
    file: '02-trance-euphoria.wav',
    sampleBpm: 128,
  },
  {
    index: 2,
    id: 'progressive_ahoh',
    label: 'Progressive House "Ah-Oh"',
    hint: 'riff ritmico a ottavi',
    color: '#22d3ee',
    file: '03-progressive-ahoh.wav',
    sampleBpm: 128,
  },
  {
    index: 3,
    id: 'celestial_angelic',
    label: 'Celestial Angelic Choir',
    hint: 'accordo sospeso • Oooooh',
    color: '#818cf8',
    file: '04-celestial-angelic.wav',
    sampleBpm: 128,
  },
  {
    index: 4,
    id: 'techno_siren',
    label: 'Deep Techno Hypnotic Siren',
    hint: 'canto ipnotico • eco 3/16',
    color: '#34d399',
    file: '05-techno-siren.wav',
    sampleBpm: 128,
  },
  {
    index: 5,
    id: 'house_harmonies',
    label: 'Melodic House Soul Harmonies',
    hint: 'armonia calda a 3 voci',
    color: '#fbbf24',
    file: '06-house-harmonies.wav',
    sampleBpm: 128,
  },
  {
    index: 6,
    id: 'balearic_soprano',
    label: 'Balearic Sunset Soprano',
    hint: 'solista eterea • ottava alta',
    color: '#f9a8d4',
    file: '07-balearic-soprano.wav',
    sampleBpm: 128,
  },
  {
    index: 7,
    id: 'festival_chop',
    label: 'Festival Drop Vocal Chop',
    hint: 'chop ritmico sulla battuta',
    color: '#fb7185',
    file: '08-festival-chop.wav',
    sampleBpm: 128,
  },
];

/** Restituisce il source fabbrica (o override mp3) per un pad. */
export function defaultSourceForPad(pad: VocalPadDefinition): VocalPadSource {
  const fileName = DEFAULT_PAD_FILES[pad.index] ?? pad.file;
  const found = VOCAL_FILES.find((file) => file.name === fileName);
  if (found) {
    return {
      url: found.url,
      sampleBpm: found.sampleBpm,
      title: pad.label,
      custom: false,
      sourceFile: found.name,
    };
  }
  return { url: vocalSampleUrl(pad.file), sampleBpm: pad.sampleBpm, title: pad.label, custom: false, sourceFile: pad.file };
}

/**
 * URL relativo alla pagina corrente: funziona sia con Vite dev
 * (http://localhost:5173) sia con il build Electron caricato da file://.
 */
export function vocalSampleUrl(fileName: string): string {
  if (typeof window === 'undefined') return `/vocals/${fileName}`;
  return new URL(`vocals/${fileName}`, window.location.href).href;
}

export function createDefaultVocalSources(): Record<number, VocalPadSource> {
  const result: Record<number, VocalPadSource> = {};
  VOCAL_PADS.forEach((pad) => {
    result[pad.index] = defaultSourceForPad(pad);
  });
  return result;
}

/** Estrae il BPM dal nome file (es. "Soul Acapella 124 BPM.wav"). */
export function parseBpmFromFileName(fileName: string, fallback: number): number {
  const match = /(?:^|[^0-9])(\d{2,3})\s*(?:bpm|battiti)/i.exec(fileName);
  if (match) {
    const value = Number(match[1]);
    if (value >= 40 && value <= 220) return value;
  }
  return Math.round(fallback);
}

export function clampPlaybackRate(rate: number): number {
  return Math.max(0.25, Math.min(4, rate));
}
