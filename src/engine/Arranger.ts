/**
 * Arranger Band: 12 stili musicali (Pop Dance, Club 126, Latin Bossa, Funk,
 * Ballad, Trap, Reggaeton, House, Afro, Rock, Jazz Swing, Disco 80s) × 7
 * sezioni (INTRO, VAR 1–4, FILL, ENDING) su sequencer a 16 step. Ogni
 * sezione definisce lane drum (kick/snare/hihat/clap), basso, comping accordi,
 * lead arpeggiato e FX di sezione; l'utente può attivare/disattivare i
 * singoli step.
 *
 * Modulo puro (nessun audio): PianoContext e il renderer offline dei loop
 * traducono gli eventi in chiamate a SamplerEngine / PianoSynth.
 */
import type { SamplerId } from './Sampler';

export type ArrangerStyleId =
  | 'popdance'
  | 'club126'
  | 'bossanova'
  | 'funk'
  | 'ballad'
  | 'trap'
  | 'reggaeton'
  | 'house'
  | 'afro'
  | 'rock'
  | 'jazzswing'
  | 'disco80s';
export type ArrangerSectionId = 'intro' | 'var1' | 'var2' | 'var3' | 'var4' | 'fill' | 'ending';
export type DrumLaneId = 'kick' | 'snare' | 'hihat' | 'clap';

/** Tipi di accordo supportati (Chord Pads: Maggiore, Minore, 7a, Sus4). */
export type ArrangerChordType = 'major' | 'minor' | 'dom7' | 'sus4';

export interface ChordDef {
  /** Fondamentale in semitoni da C (0..11). */
  root: number;
  minor?: boolean;
  /** Tipo esplicito (ha priorita su `minor`). */
  type?: ArrangerChordType;
}

export interface ArrangerSection {
  drums: Record<DrumLaneId, string>;
  bass: string;
  comp: string;
  /** Lane lead (arpeggio accordi); vuota = arpeggio automatico. */
  lead: string;
  /** Lane FX (crash/spin di sezione); vuota = FX automatico di sezione. */
  fx: string;
  chords: ChordDef[];
}

export interface ArrangerStyle {
  id: ArrangerStyleId;
  label: string;
  bpm: number;
  description: string;
  accent: string;
  sections: Record<ArrangerSectionId, ArrangerSection>;
}

export interface StepEvents {
  drumHits: Array<{ id: SamplerId; velocity: number }>;
  bassMidi: number | null;
  bassVelocity: number;
  compChord: number[] | null;
  compVelocity: number;
  /** Durata dell'accordo in step (per 'L' = pad lungo, altrimenti stab). */
  compHoldSteps: number;
  /** Accordi attivi in questo step (per UI/anteprima). */
  chordRoot: number;
  chordMinor: boolean;
  /** Nota lead (arpeggio accordi un'ottava sopra). */
  leadMidi: number | null;
  leadVelocity: number;
  /** FX di sezione (crash / spin / marker). */
  fxHit: SamplerId | null;
  fxVelocity: number;
}

export const ARRANGER_SECTIONS: Array<{ id: ArrangerSectionId; label: string }> = [
  { id: 'intro', label: 'INTRO' },
  { id: 'var1', label: 'VAR 1' },
  { id: 'var2', label: 'VAR 2' },
  { id: 'var3', label: 'VAR 3' },
  { id: 'var4', label: 'VAR 4' },
  { id: 'fill', label: 'FILL' },
  { id: 'ending', label: 'ENDING' },
];

/* ------------------------------------------------------------------ */
/* Helper pattern 16 step                                              */
/* ------------------------------------------------------------------ */

const EMPTY16 = '................';

function pad16(pattern: string): string {
  return (pattern + EMPTY16).slice(0, 16);
}

function isHit(char: string): boolean {
  return char !== '.' && char !== ' ' && char !== '';
}

function keepSteps(pattern: string, steps: number[]): string {
  const chars = pad16(pattern).split('');
  return chars.map((c, i) => (steps.includes(i) ? c : '.')).join('');
}

function padCompFor(chords: ChordDef[]): string {
  const chordsCount = Math.max(1, chords.length);
  const every = Math.max(1, Math.round(16 / chordsCount));
  const chars = new Array<string>(16).fill('.');
  for (let i = 0; i < 16; i += every) chars[i] = 'L';
  return chars.join('');
}

/* ------------------------------------------------------------------ */
/* Definizione stili                                                   */
/* ------------------------------------------------------------------ */

interface StyleBase {
  chords: ChordDef[];
  altChords: ChordDef[];
  introChords?: ChordDef[];
  endingChords?: ChordDef[];
  kick: string;
  snare: string;
  hihat: string;
  clap: string;
  bass: string;
  comp: string;
  lead?: string;
  fx?: string;
  var2Hihat?: string;
  var2Comp?: string;
  var3Hihat?: string;
  var3Bass?: string;
  var4Kick?: string;
  var4Comp?: string;
  fillKick?: string;
  fillSnare?: string;
  fillHihat?: string;
  fillBass?: string;
  fillComp?: string;
}

function buildSections(base: StyleBase): Record<ArrangerSectionId, ArrangerSection> {
  const chords = base.chords;
  const alt = base.altChords;
  const introChords = base.introChords ?? chords;
  const endingChords = base.endingChords ?? chords;

  const introHihat = 'x...x...x...x...';
  const lead = pad16(base.lead ?? '');
  const fx = pad16(base.fx ?? '');

  return {
    intro: {
      drums: {
        kick: keepSteps(base.kick, [0, 8]),
        snare: EMPTY16,
        hihat: introHihat,
        clap: EMPTY16,
      },
      bass: EMPTY16,
      comp: padCompFor(introChords),
      lead,
      fx,
      chords: introChords,
    },
    var1: {
      drums: {
        kick: pad16(base.kick),
        snare: pad16(base.snare),
        hihat: pad16(base.hihat),
        clap: pad16(base.clap),
      },
      bass: pad16(base.bass),
      comp: pad16(base.comp),
      lead,
      fx,
      chords,
    },
    var2: {
      drums: {
        kick: pad16(base.kick),
        snare: pad16(base.snare),
        hihat: pad16(base.var2Hihat ?? base.hihat),
        clap: pad16(base.clap),
      },
      bass: pad16(base.bass),
      comp: pad16(base.var2Comp ?? base.comp),
      lead,
      fx,
      chords: alt,
    },
    var3: {
      drums: {
        kick: pad16(base.kick),
        snare: pad16(base.snare),
        hihat: pad16(base.var3Hihat ?? base.hihat),
        clap: pad16(base.clap),
      },
      bass: pad16(base.var3Bass ?? base.bass),
      comp: pad16(base.comp),
      lead,
      fx,
      chords,
    },
    var4: {
      drums: {
        kick: pad16(base.var4Kick ?? base.kick),
        snare: pad16(base.snare),
        hihat: pad16(base.var3Hihat ?? base.hihat),
        clap: pad16(base.clap),
      },
      bass: pad16(base.var3Bass ?? base.bass),
      comp: pad16(base.var4Comp ?? base.comp),
      lead,
      fx,
      chords: alt,
    },
    fill: {
      drums: {
        kick: pad16(base.fillKick ?? 'x...x...x.......'),
        snare: pad16(base.fillSnare ?? '....x..x....xxxx'),
        hihat: pad16(base.fillHihat ?? 'x.x.x.x.x.x.....'),
        clap: EMPTY16,
      },
      bass: pad16(base.fillBass ?? 'x...x...x.......'),
      comp: pad16(base.fillComp ?? 'x.......x.......'),
      lead,
      fx,
      chords: alt,
    },
    ending: {
      drums: {
        kick: 'x...............',
        snare: EMPTY16,
        hihat: EMPTY16,
        clap: EMPTY16,
      },
      bass: 'x...............',
      comp: padCompFor(endingChords),
      lead,
      fx,
      chords: endingChords,
    },
  };
}

interface RawStyle {
  id: ArrangerStyleId;
  label: string;
  bpm: number;
  description: string;
  accent: string;
  base: StyleBase;
}

const RAW_STYLES: RawStyle[] = [
  {
    id: 'popdance',
    label: 'POP DANCE',
    bpm: 120,
    description: 'Quattro quarti solare, accordi maggiori e synth stab',
    accent: 'var(--deck-a)',
    base: {
      chords: [
        { root: 0 },
        { root: 7 },
        { root: 9, minor: true },
        { root: 5 },
      ],
      altChords: [
        { root: 5 },
        { root: 7 },
        { root: 9, minor: true },
        { root: 0 },
      ],
      kick: 'x...x...x...x...',
      snare: '....x.......x...',
      hihat: '..o...o...o...o.',
      clap: '....x.......x...',
      bass: 'x...x..x.x..x...',
      comp: '..x...x...x...x.',
      var2Hihat: 'x.x.x.x.x.x.x.x.',
      var3Hihat: 'x.x.x.x.x.x.x.x.',
      var3Bass: 'x..xx..x.x.xx...',
      var4Comp: '..x...x..xx...x.',
    },
  },
  {
    id: 'club126',
    label: 'CLUB 126',
    bpm: 126,
    description: 'Four-on-the-floor, clap in levare e stab house',
    accent: 'var(--deck-b)',
    base: {
      chords: [
        { root: 9, minor: true },
        { root: 5 },
        { root: 0 },
        { root: 7 },
      ],
      altChords: [
        { root: 2, minor: true },
        { root: 5 },
        { root: 0 },
        { root: 7 },
      ],
      kick: 'x...x...x...x...',
      snare: '................',
      hihat: '..o...o...o...o.',
      clap: '....x.......x...',
      bass: 'x...x..x..x.x...',
      comp: '..x...x...x...x.',
      var2Hihat: '..o...o...o...o.',
      var2Comp: '..x...x..x.x..x.',
      var3Hihat: 'x.o.x.o.x.o.x.o.',
      var3Bass: 'x..xx..xx..xx..x',
      var4Kick: 'x...x...x...x..x',
      var4Comp: '..x..xx...x..xx.',
      fillSnare: '....x..x...xxxxx',
    },
  },
  {
    id: 'bossanova',
    label: 'LATIN BOSSA',
    bpm: 100,
    description: 'Clave latina, giri di accordi bossa e basso morbido',
    accent: 'var(--deck-a)',
    base: {
      chords: [
        { root: 0 },
        { root: 9, minor: true },
        { root: 2, minor: true },
        { root: 7 },
        { root: 0 },
        { root: 9, minor: true },
        { root: 5 },
        { root: 7 },
      ],
      altChords: [
        { root: 5 },
        { root: 7 },
        { root: 4, minor: true },
        { root: 9, minor: true },
        { root: 2, minor: true },
        { root: 7 },
        { root: 0 },
        { root: 7 },
      ],
      kick: 'x.....x...x.....',
      snare: '..x..x....x..x..',
      hihat: 'x.x.x.x.x.x.x.x.',
      clap: EMPTY16,
      bass: 'x..x.x..x..x.x..',
      comp: 'x..x..x...x..x..',
      var2Hihat: 'x.x.x.x.x.x.x.x.',
      var2Comp: '..x..x.x..x..x.x',
      var3Hihat: 'x.xxx.x.x.xxx.x.',
      var3Bass: 'x..x.x..x.x.x..x',
      var4Comp: 'x..x..x.x.x..x..',
      fillSnare: '..x..x....x.xxxx',
      fillHihat: 'x.x.x.x.x.x.....',
    },
  },
  {
    id: 'funk',
    label: 'FUNK',
    bpm: 108,
    description: 'Groove sincopato, ghost note e basso slap',
    accent: 'var(--deck-b)',
    base: {
      chords: [
        { root: 2, minor: true },
        { root: 7 },
        { root: 0 },
        { root: 9 },
      ],
      altChords: [
        { root: 2, minor: true },
        { root: 7 },
        { root: 5 },
        { root: 9 },
      ],
      kick: 'x..x..x...x..x..',
      snare: '....x..x....x..x',
      hihat: 'x.xxx.xxx.xxx.xx',
      clap: '....x.......x...',
      bass: 'x..x..x.x.x..x.x',
      comp: '..x..x.x..x..x.x',
      var2Hihat: 'x.xxx.xxx.xxx.xx',
      var2Comp: 'x..x.x.x..x.x.x.',
      var3Bass: 'x.x..xx.x.x.xx.x',
      var4Kick: 'x..x..x..xx..x..',
      var4Comp: '..x.x..x..x.x.x.',
      fillSnare: '....x..x...x.xxx',
    },
  },
  {
    id: 'ballad',
    label: 'BALLAD',
    bpm: 72,
    description: 'Lento ed emotivo con arpeggi e pad caldi',
    accent: 'var(--deck-a)',
    base: {
      chords: [
        { root: 0 },
        { root: 7 },
        { root: 9, minor: true },
        { root: 5 },
      ],
      altChords: [
        { root: 9, minor: true },
        { root: 5 },
        { root: 0 },
        { root: 7 },
      ],
      kick: 'x.......x.......',
      snare: '........x.......',
      hihat: 'x...x...x...x...',
      clap: EMPTY16,
      bass: 'x.......x.......',
      comp: 'x...x...x...x...',
      var2Comp: 'x...x...x...x...',
      var4Comp: 'x.x...x.x.x...x.',
      fillSnare: '........x...xxxx',
      fillHihat: 'x...x...x.......',
      fillKick: 'x.......x.......',
      fillBass: 'x.......x.......',
    },
  },
  {
    id: 'trap',
    label: 'TRAP',
    bpm: 140,
    description: '808 half-time, hi-hat roll e stab scure',
    accent: 'var(--deck-b)',
    base: {
      chords: [
        { root: 9, minor: true },
        { root: 5 },
        { root: 9, minor: true },
        { root: 7 },
      ],
      altChords: [
        { root: 9, minor: true },
        { root: 2, minor: true },
        { root: 5 },
        { root: 4, minor: true },
      ],
      kick: 'x.......x..x....',
      snare: '........x.......',
      hihat: 'xxxxxxxxxxxxxxxx',
      clap: '........x.......',
      bass: 'x.......x..x....',
      comp: 'x.......x.......',
      var2Comp: 'x.....x...x.....',
      var2Hihat: 'xxxxxxxxxxxxxxxx',
      var3Hihat: 'x.xxxxx.xxxxxxxx',
      var3Bass: 'x.....x.x.x.....',
      var4Kick: 'x.....x.x..x..x.',
      var4Comp: 'x.......x..x....',
      fillSnare: '....x..x...xxxxx',
      fillHihat: 'x.x.x.x.x.x.....',
      fillBass: 'x.......x.......',
    },
  },
  {
    id: 'reggaeton',
    label: 'REGGAETON',
    bpm: 96,
    description: 'Dembow latino, clap in levare e giri minore oscuri',
    accent: 'var(--deck-b)',
    base: {
      chords: [
        { root: 9, minor: true },
        { root: 5 },
        { root: 7 },
        { root: 9, minor: true },
      ],
      altChords: [
        { root: 9, minor: true },
        { root: 7 },
        { root: 5 },
        { root: 4 },
      ],
      kick: 'x..x..x...x..x..',
      snare: '....x.......x...',
      hihat: '..o...o...o...o.',
      clap: '....x.......x...',
      bass: 'x..x..x...x..x..',
      comp: '..x...x...x...x.',
      var2Comp: '..x..x.x..x..x..',
      var3Bass: 'x..x..xx.x..xx..',
      fillSnare: '....x..x...xxxxx',
      fillHihat: 'x.x.x.x.x.x.....',
    },
  },
  {
    id: 'house',
    label: 'HOUSE',
    bpm: 124,
    description: 'Four-on-the-floor profondo, hat in levare e stab orgel',
    accent: 'var(--deck-a)',
    base: {
      chords: [
        { root: 2, minor: true, type: 'dom7' },
        { root: 7 },
        { root: 0, minor: true },
        { root: 5 },
      ],
      altChords: [
        { root: 2, minor: true },
        { root: 9, minor: true },
        { root: 5 },
        { root: 7 },
      ],
      kick: 'x...x...x...x...',
      snare: '................',
      hihat: '..o...o...o...o.',
      clap: '....x.......x...',
      bass: '.x..x..x.x..x..x',
      comp: '..x...x...x...x.',
      var2Hihat: 'x.o.x.o.x.o.x.o.',
      var2Comp: '..x..xx...x..xx.',
      var3Hihat: 'x.o.x.o.x.o.x.o.',
      var3Bass: '.x.xx..x.x.xx..x',
      var4Comp: '..x...xx.x...xx.',
      fillSnare: '....x..x...xxxxx',
    },
  },
  {
    id: 'afro',
    label: 'AFRO',
    bpm: 104,
    description: 'Shaker sincopato, congas e chitarra afro a palm mute',
    accent: 'var(--deck-b)',
    base: {
      chords: [
        { root: 0 },
        { root: 5 },
        { root: 7 },
        { root: 0 },
        { root: 9, minor: true },
        { root: 5 },
      ],
      altChords: [
        { root: 2 },
        { root: 7 },
        { root: 9, minor: true },
        { root: 0 },
      ],
      kick: 'x..x...x..x...x.',
      snare: '....x.......x...',
      hihat: 'x.xxx.xxx.xxx.xx',
      clap: EMPTY16,
      bass: 'x..x..x..x..x..x',
      comp: '..x...x...x...x.',
      var2Hihat: 'x.xxx.x.x.xxx.x.',
      var3Bass: 'x..xx..x..xx..x.',
      var4Comp: '..x.x...x.x.x...',
      fillSnare: '..x..x....x.xxxx',
      fillHihat: 'x.x.x.x.x.x.....',
    },
  },
  {
    id: 'rock',
    label: 'ROCK',
    bpm: 122,
    description: 'Backbeat potente, ottavi di basso e power chord',
    accent: 'var(--deck-a)',
    base: {
      chords: [
        { root: 0 },
        { root: 5 },
        { root: 7 },
        { root: 0 },
      ],
      altChords: [
        { root: 7 },
        { root: 9 },
        { root: 5 },
        { root: 0 },
      ],
      kick: 'x..x..x...x..x..',
      snare: '....x.......x...',
      hihat: 'x.x.x.x.x.x.x.x.',
      clap: EMPTY16,
      bass: 'x.x.x.x.x.x.x.x.',
      comp: 'x...x...x...x...',
      var2Comp: 'x..x..x...x..x..',
      var3Bass: 'x.x.x.xx.x.x.xx.',
      var4Kick: 'x..x..x..xx..x..',
      var4Comp: 'x...x...xx...x..',
      fillSnare: '....x..x....xxxx',
      fillHihat: 'x.x.x.x.x.x.....',
    },
  },
  {
    id: 'jazzswing',
    label: 'JAZZ SWING',
    bpm: 96,
    description: 'Ride swing, walking bass e comping VII-I-V-VI',
    accent: 'var(--deck-b)',
    base: {
      chords: [
        { root: 2, minor: true, type: 'dom7' },
        { root: 7, type: 'dom7' },
        { root: 0 },
        { root: 5, type: 'dom7' },
      ],
      altChords: [
        { root: 2, minor: true },
        { root: 5 },
        { root: 0 },
        { root: 9, minor: true },
      ],
      kick: 'x.......x.......',
      snare: '....x.......x...',
      hihat: 'x..x..x..x..x..x',
      clap: EMPTY16,
      bass: 'x...x...x...x...',
      comp: '..x...x...x...x.',
      var2Hihat: 'x..x..x..x..x.xx',
      var2Comp: '..x..x.x..x..x..',
      var3Bass: 'x...x.x.x...x.x.',
      var4Comp: '..x.x...x.x.x...',
      fillSnare: '....x..x...x.xxx',
      fillHihat: 'x..x..x..x......',
    },
  },
  {
    id: 'disco80s',
    label: 'DISCO 80s',
    bpm: 118,
    description: 'Four-on-the-floor glitter, basso ottavi e archi stab',
    accent: 'var(--deck-a)',
    base: {
      chords: [
        { root: 9, minor: true },
        { root: 2 },
        { root: 7 },
        { root: 0 },
      ],
      altChords: [
        { root: 9, minor: true },
        { root: 5 },
        { root: 7 },
        { root: 2 },
      ],
      kick: 'x...x...x...x...',
      snare: '....x.......x...',
      hihat: '..o...o...o...o.',
      clap: '....x.......x...',
      bass: '..x...x...x...x.',
      comp: '..x...x...x...x.',
      var2Hihat: 'x.o.x.o.x.o.x.o.',
      var2Comp: '..x..x.x..x..x.x',
      var3Hihat: 'x.o.x.o.x.o.x.o.',
      var3Bass: '..x.x.x.x.x.x.x.',
      var4Comp: '..x...x..xx...x.',
      fillSnare: '....x..x...xxxxx',
      fillHihat: 'x.o.x.o.x.o.....',
    },
  },
];

export const ARRANGER_STYLES: ArrangerStyle[] = RAW_STYLES.map((raw) => ({
  id: raw.id,
  label: raw.label,
  bpm: raw.bpm,
  description: raw.description,
  accent: raw.accent,
  sections: buildSections(raw.base),
}));

const STYLE_MAP = new Map(ARRANGER_STYLES.map((style) => [style.id, style]));

export function getArrangerStyle(id: ArrangerStyleId): ArrangerStyle {
  return STYLE_MAP.get(id) ?? ARRANGER_STYLES[0];
}

export function getArrangerSection(styleId: ArrangerStyleId, sectionId: ArrangerSectionId): ArrangerSection {
  return getArrangerStyle(styleId).sections[sectionId];
}

/* ------------------------------------------------------------------ */
/* Accordi                                                             */
/* ------------------------------------------------------------------ */

export function chordAtStep(chords: ChordDef[], step: number): ChordDef {
  if (chords.length === 0) return { root: 0 };
  const safeStep = ((step % 16) + 16) % 16;
  const index = Math.min(chords.length - 1, Math.floor((safeStep * chords.length) / 16));
  return chords[index];
}

/** Intervalli del tipo di accordo (Maggiore, Minore, 7a, Sus4). */
export function chordIntervals(chord: ChordDef): number[] {
  const type = chord.type ?? (chord.minor ? 'minor' : 'major');
  switch (type) {
    case 'minor':
      return [0, 3, 7];
    case 'dom7':
      return [0, 4, 7, 10];
    case 'sus4':
      return [0, 5, 7];
    case 'major':
    default:
      return [0, 4, 7];
  }
}

/** Voicing di comping (C3–C5) per un accordo, con tipo esteso. */
export function compVoicing(chord: ChordDef): number[] {
  const intervals = chordIntervals(chord);
  const voicing = intervals.map((interval) => 48 + chord.root + interval);
  // Aggiunge la fondamentale un'ottava sopra per ampiezza (come il voicing classico).
  voicing.push(60 + chord.root);
  return voicing;
}

/** Nota di basso (C2 base, +12 se octaveUp). */
export function bassMidi(chord: ChordDef, octaveUp = false): number {
  return 36 + chord.root + (octaveUp ? 12 : 0);
}

/* ------------------------------------------------------------------ */
/* Eventi per step                                                     */
/* ------------------------------------------------------------------ */

/** Step attivi di default per una sezione (qualsiasi evento presente). */
export function getSectionSteps(styleId: ArrangerStyleId, sectionId: ArrangerSectionId): boolean[] {
  const section = getArrangerSection(styleId, sectionId);
  const chars = [
    section.drums.kick,
    section.drums.snare,
    section.drums.hihat,
    section.drums.clap,
    section.bass,
    section.comp,
    section.lead,
    section.fx,
  ].map(pad16);
  return Array.from({ length: 16 }, (_, step) => chars.some((lane) => isHit(lane[step])));
}

const LANE_ORDER: DrumLaneId[] = ['kick', 'snare', 'hihat', 'clap'];

/**
 * Eventi musicali per uno step. Se `enabled` è false lo step è mutato.
 * Se lo step è forzato attivo ma la sezione non ha eventi, suona un
 * kick + accordo di riferimento per dare feedback immediato.
 */
export function getStepEvents(
  styleId: ArrangerStyleId,
  sectionId: ArrangerSectionId,
  step: number,
  enabled: boolean,
): StepEvents {
  const section = getArrangerSection(styleId, sectionId);
  const safeStep = ((step % 16) + 16) % 16;
  const chord = chordAtStep(section.chords, safeStep);
  const empty: StepEvents = {
    drumHits: [],
    bassMidi: null,
    bassVelocity: 0.8,
    compChord: null,
    compVelocity: 0.8,
    compHoldSteps: 1.8,
    chordRoot: chord.root,
    chordMinor: Boolean(chord.minor),
    leadMidi: null,
    leadVelocity: 0.5,
    fxHit: null,
    fxVelocity: 0.6,
  };
  if (!enabled) return empty;

  const events: StepEvents = { ...empty, drumHits: [] };
  let hadBaseEvent = false;

  for (const lane of LANE_ORDER) {
    const char = pad16(section.drums[lane])[safeStep];
    if (!isHit(char)) continue;
    hadBaseEvent = true;
    const accent = char === 'X';
    const velocity = accent ? 1 : 0.85;
    if (lane === 'kick') {
      events.drumHits.push({ id: accent ? 'kickHard' : 'kick', velocity });
    } else if (lane === 'snare') {
      events.drumHits.push({ id: 'kickSnare', velocity });
    } else if (lane === 'clap') {
      events.drumHits.push({ id: 'clap', velocity });
    } else {
      const id: SamplerId = char === 'o' ? 'hihat4' : accent ? 'hihat2' : 'hihat1';
      events.drumHits.push({ id, velocity: char === 'o' ? 0.8 : velocity });
    }
  }

  const bassChar = pad16(section.bass)[safeStep];
  if (isHit(bassChar)) {
    hadBaseEvent = true;
    events.bassMidi = bassMidi(chord, bassChar === 'o' || bassChar === 'X');
    events.bassVelocity = bassChar === 'X' ? 0.95 : 0.82;
  }

  const compChar = pad16(section.comp)[safeStep];
  if (isHit(compChar)) {
    hadBaseEvent = true;
    events.compChord = compVoicing(chord);
    events.compVelocity = compChar === 'X' ? 0.9 : 0.72;
    events.compHoldSteps = compChar === 'L' ? 16 / Math.max(1, section.chords.length) * 0.98 : 1.8;
  }

  // Step forzato attivo su una battuta vuota: feedback immediato.
  if (!hadBaseEvent) {
    events.drumHits.push({ id: 'kick', velocity: 0.85 });
    events.compChord = compVoicing(chord);
    events.compVelocity = 0.7;
    events.compHoldSteps = 1.8;
  }

  /* ---- LEAD: arpeggio accordi un'ottava sopra sui step pari ---- */
  const leadChar = pad16(section.lead)[safeStep];
  const voicing = compVoicing(chord);
  if (isHit(leadChar)) {
    hadBaseEvent = true;
    const degree = leadChar === 'o' ? 2 : leadChar === 'X' ? voicing.length - 1 : (safeStep >> 1) % voicing.length;
    events.leadMidi = voicing[Math.min(voicing.length - 1, degree)] + 12;
    events.leadVelocity = leadChar === 'X' ? 0.62 : 0.5;
  } else if (safeStep % 2 === 0 && section.lead === EMPTY16) {
    // Arpeggio automatico di default (lane lead vuota): toni dell'accordo.
    events.leadMidi = voicing[(safeStep >> 1) % voicing.length] + 12;
    events.leadVelocity = 0.42;
  }

  /* ---- FX: lane dedicata + marker automatici di sezione ---- */
  const fxChar = pad16(section.fx)[safeStep];
  if (isHit(fxChar)) {
    hadBaseEvent = true;
    events.fxHit = fxChar === 'o' ? 'spin' : fxChar === 'X' ? 'explosion' : 'hihat4';
    events.fxVelocity = fxChar === 'X' ? 0.85 : 0.6;
  } else if (section.fx === EMPTY16) {
    // Marker automatici: crash a inizio sezione, spin a inizio fill.
    if (safeStep === 0 && (sectionId === 'intro' || sectionId === 'var1')) {
      events.fxHit = 'hihat4';
      events.fxVelocity = 0.45;
    } else if (safeStep === 0 && sectionId === 'fill') {
      events.fxHit = 'spin';
      events.fxVelocity = 0.4;
    }
  }

  return events;
}

/** Nome file loop leggibile. */
export function loopTitle(styleId: ArrangerStyleId, sectionId: ArrangerSectionId): string {
  const style = getArrangerStyle(styleId);
  const section = ARRANGER_SECTIONS.find((s) => s.id === sectionId);
  return `Arranger ${style.label} ${section?.label ?? sectionId}`;
}
