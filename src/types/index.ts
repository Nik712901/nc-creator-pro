/**
 * Tipi condivisi della consolle NC CREATOR PRO.
 * Solo il necessario: motore audio + stato UI.
 */

/** Canale deck supportato dal motore (4 deck in consolle Pro). */
export type DeckKey = 'A' | 'B' | 'C' | 'D';

/** Tutti i deck console (A-D): 2-DECK PRO usa A/B, 4-DECK PRO usa A-D. */
export type DeckId = 'A' | 'B' | 'C' | 'D';

/** Layout consolle: 2 deck grandi oppure 4 deck compatti. */
export type DeckLayout = '2' | '4';

/** Bande EQ (0..24, 12 = neutro). */
export interface EQBand {
  low: number;
  mid: number;
  high: number;
}

/** Modalita stem vocali del canale (compatibilita motore). */
export type VocalMode = 'off' | 'isolate' | 'remove';

/** I 4 stem separabili in tempo reale sul canale. */
export type StemId = 'vocal' | 'instru' | 'bass' | 'drums';

/** Stato on/off (solo) dei 4 stem di un canale. */
export type StemsState = Record<StemId, boolean>;

/** Skin fluorescenti notturne. */
export type ThemeId = 'neon' | 'cyber' | 'solar' | 'crimson';

/** Modalita della griglia performance pad. */
export type PadMode = 'cue' | 'loop' | 'roll' | 'slicer';

/** Vista principale della consolle. */
export type ConsoleView = 'decks' | 'piano' | 'karaoke' | 'vj';

/** Scheda del rack laterale. */
export type RackTab = 'sampler' | 'piano' | 'karaoke' | 'shoutout';

/** Sezione della libreria (albero cartelle). */
export type LibrarySection = 'local' | 'folders' | 'playlist' | 'demo';

/** Brano nella libreria. */
export interface LibraryTrack {
  id: string;
  file: File;
  title: string;
  artist: string;
  bpm: number;
  key: string;
  duration: number;
  /** Sezione di provenienza (albero cartelle). */
  section: LibrarySection;
  /** Percorso cartella (per la sezione "Cartelle"). */
  folder?: string;
}

/** Modalita colore waveform (FULL 3-band, 2-COLOR, ULTRABLUE, INFRARED). */
export type WaveColorMode = 'full' | 'twocolor' | 'ultrablue' | 'infrared';

/** Modalita del pulsante PLAY (Play/Pause classico oppure Stutter). */
export type PlayMode = 'playPause' | 'stutter';

/** Modalita del pulsante CUE (Standard, Hold-To-Play, CUP). */
export type CueMode = 'standard' | 'hold' | 'cup';

/** Modalita del mixer centrale (4 modalita + SANDBOX nel MASTER). */
export type MixerMode = 'mixer' | 'video' | 'scratch' | 'master';

/** Transizioni video del banco VIDEO. */
export type VideoTransition = 'doubleWindow' | 'doors' | 'crossfade' | 'wipe' | 'zoom';

/** Effetti video del banco VIDEO. */
export type VideoFx = 'none' | 'colorize' | 'strobe' | 'negative' | 'boom';

/** ID degli slot FX per deck (3 slot con manopola STR). */
export type FxSlotId = 'echo' | 'reverb' | 'flanger' | 'filter' | 'spiral' | 'brake' | 'trans' | 'drive';

/** Tasti CUSTOM assegnabili (4 per deck). */
export type CustomActionId =
  | 'cue'
  | 'play'
  | 'sync'
  | 'loopIn'
  | 'loopOut'
  | 'loopDouble'
  | 'loopHalf'
  | 'roll'
  | 'slip'
  | 'censor'
  | 'reverse'
  | 'keyLock'
  | 'beatLoop1'
  | 'beatLoop2'
  | 'beatLoop4'
  | 'hotCue1'
  | 'hotCue2'
  | 'none';

/** Azione assegnata a un tasto CUSTOM. */
export interface CustomButton {
  action: CustomActionId;
  label: string;
}

/** Loop salvati in bank (SAVE/LOAD del loop bar). */
export interface SavedLoop {
  beats: number;
  /** Offset relativo all'inizio del brano (secondi), null se assente. */
  offset: number | null;
}

/** Stato di un loop attivo su un deck. */
export interface LoopState {
  in: number | null;
  out: number | null;
  enabled: boolean;
  /** Lunghezza in battiti (0 se manuale). */
  beats: number;
}

/** Hot cue memorizzati su un deck. */
export type HotCue = { at: number; label: string } | null;

/** Banchi FX del canale (0..100). */
export interface ChannelFX {
  echo: number;
  reverb: number;
  flanger: number;
  filter: number;
  spiral: number;
  vinylBrake: number;
  trans: number;
}

/** Valori di mixing di un canale deck. */
export interface ChannelState {
  volume: number; // fader 0..100
  gain: number; // trim 0..100 (50 = unita)
  eq: EQBand; // 0..24
  filter: number; // 0..100 (0 = aperto)
  monitor: boolean; // cuffia CUE
  stems: StemsState; // solo dei 4 stem (tutti false = mix completo)
  echo: number; // 0..100
  reverb: number; // 0..100
  flanger: number; // 0..100
  spiral: number; // 0..100
  vinylBrake: number; // 0..100
  trans: number; // 0..100
  slipRoll?: boolean; // SLIP ROLL attivo
}

/** Traccia caricata su un deck. */
export interface DeckTrack {
  title: string;
  artist: string;
  bpm: number;
  key: string;
  duration: number;
  file: File;
  /** Id della voce di libreria (per Automix playlist). */
  libraryId?: string;
}

/** Riga di testo sincronizzata (LRC/SRT/TAR). */
export interface LyricLine {
  time: number;
  text: string;
}

/** Stato del pannello SHOUTOUT. */
export type ShoutMode = 'shout' | 'sing' | 'talkover';

/** Stili ritmici della workstation Arranger (12 stili). */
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

/** Tipi di accordo dei Chord Pads (Maggiore, Minore, 7a, Sus4). */
export type ChordType = 'major' | 'minor' | 'dom7' | 'sus4';

/** Tracce del mixer interno dell'Arranger. */
export type ArrangerTrackId = 'drums' | 'bass' | 'chord' | 'lead' | 'fx';

/** Volumi (0..100) del mixer interno Arranger. */
export type ArrangerTrackMix = Record<ArrangerTrackId, number>;