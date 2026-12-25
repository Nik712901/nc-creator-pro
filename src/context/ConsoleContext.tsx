/**
 * Contesto della consolle: unica sorgente di verità per motore audio, stato
 * dei 4 deck, mixer (MIXER | VIDEO | SCRATCH | MASTER), libreria e vista UI.
 * Le componenti leggono lo stato e invocano le action; i valori continui
 * (posizione, livelli) vengono campionati direttamente dal motore.
 *
 * Caricamento brani: 100% streaming (nessun arrayBuffer/decodeAudioData).
 * Import cartelle: la tabella viene popolata subito, durate e BPM vengono
 * calcolati in background a piccoli lotti (requestIdleCallback / setTimeout).
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { DJEngine } from '@/engine/DJEngine';
import {
  createLibraryTrack,
  inferBpmFromName,
  inferKeyFromName,
  isAudioFile,
  readAudioDuration,
} from '@/utils/library';
import { buildAutoLyrics, parseLyrics } from '@/utils/lyrics';
import type {
  ChannelState,
  ConsoleView,
  CueMode,
  CustomActionId,
  CustomButton,
  DeckId,
  DeckKey,
  DeckLayout,
  DeckTrack,
  EQBand,
  FxSlotId,
  HotCue,
  LibrarySection,
  LibraryTrack,
  LoopState,
  LyricLine,
  MixerMode,
  PadMode,
  PlayMode,
  RackTab,
  SavedLoop,
  StemId,
  VideoFx,
  VideoTransition,
  WaveColorMode,
} from '@/types';

/** Tutti i deck in ordine (4-DECK PRO). */
export const ALL_DECK_IDS: DeckId[] = ['A', 'B', 'C', 'D'];

/** Lunghezze loop del loop bar (1/32 .. 64 battiti). */
export const LOOP_BAR_BEATS: number[] = [1 / 32, 1 / 16, 1 / 8, 1 / 4, 1 / 2, 1, 2, 4, 8, 16, 32, 64];

/** Range pitch a 9 livelli (in %). */
export const PITCH_RANGES: number[] = [6, 8, 10, 12, 16, 25, 33, 50, 100];

/** Zoom waveform di default (secondi visibili). */
export const DEFAULT_WAVE_ZOOM = 24;

const LAYOUT_STORAGE_KEY = 'spatialdj.deckLayout';

/* ------------------------------------------------------------------ */
/* Stato di un deck                                                    */
/* ------------------------------------------------------------------ */

export interface DeckUIState {
  track: DeckTrack | null;
  channel: ChannelState;
  /** Pitch in percentuale (-range..+range). */
  pitch: number;
  /** Range pitch attivo (6..100). */
  pitchRange: number;
  /** KEY LOCK / Master tempo. */
  keyLock: boolean;
  cuePoint: number;
  hotCues: HotCue[];
  loop: LoopState;
  padMode: PadMode;
  /** FLUID GRID: griglia BPM adattiva a velocita variabile. */
  fluidGrid: boolean;
  /** Testo sincronizzato (LRC/SRT/TXT allegato o auto-generato). */
  lyrics: LyricLine[];
  lyricsSource: 'file' | 'auto' | null;
  lyricsName?: string;
  /** Comportamento pulsante PLAY. */
  playMode: PlayMode;
  /** Comportamento pulsante CUE. */
  cueMode: CueMode;
  /** 4 tasti CUSTOM assegnabili. */
  customButtons: CustomButton[];
  /** 3 slot FX con manopola STR. */
  fxSlots: Array<{ id: FxSlotId; str: number }>;
  /** 8 loop salvati in bank (SAVE / LOAD). */
  savedLoops: Array<SavedLoop | null>;
  /** REVERSE attivo (POI / TRACK EDITOR). */
  reverse: boolean;
  /** Censor latch attivo (POI / TRACK EDITOR). */
  censor: boolean;
  /** Ancora beatgrid (secondi dal inizio brano). */
  beatgridAnchor: number;
}

const NEUTRAL_CHANNEL: ChannelState = {
  volume: 80,
  gain: 50,
  eq: { low: 12, mid: 12, high: 12 },
  filter: 0,
  monitor: false,
  stems: { vocal: false, instru: false, bass: false, drums: false },
  echo: 0,
  reverb: 0,
  flanger: 0,
  spiral: 0,
  vinylBrake: 0,
  trans: 0,
  slipRoll: false,
};

const DEFAULT_CUSTOM_BUTTONS: CustomButton[] = [
  { action: 'hotCue1', label: 'CUE 1' },
  { action: 'loopIn', label: 'IN' },
  { action: 'loopOut', label: 'OUT' },
  { action: 'slip', label: 'SLIP' },
];

const DEFAULT_FX_SLOTS: Array<{ id: FxSlotId; str: number }> = [
  { id: 'echo', str: 55 },
  { id: 'reverb', str: 45 },
  { id: 'trans', str: 70 },
];

function emptyDeck(): DeckUIState {
  return {
    track: null,
    channel: {
      ...NEUTRAL_CHANNEL,
      eq: { ...NEUTRAL_CHANNEL.eq },
      stems: { ...NEUTRAL_CHANNEL.stems },
    },
    pitch: 0,
    pitchRange: 8,
    keyLock: false,
    cuePoint: 0,
    hotCues: Array.from({ length: 8 }, () => null),
    loop: { in: null, out: null, enabled: false, beats: 0 },
    padMode: 'cue',
    fluidGrid: false,
    lyrics: [],
    lyricsSource: null,
    lyricsName: undefined,
    playMode: 'playPause',
    cueMode: 'standard',
    customButtons: DEFAULT_CUSTOM_BUTTONS.map((btn) => ({ ...btn })),
    fxSlots: DEFAULT_FX_SLOTS.map((slot) => ({ ...slot })),
    savedLoops: Array.from({ length: 8 }, () => null),
    reverse: false,
    censor: false,
    beatgridAnchor: 0,
  };
}

/** Esegue un callback quando il thread principale è libero (o dopo un tick). */
function scheduleIdle(callback: () => void, timeout = 300): void {
  const w = window as Window & {
    requestIdleCallback?: (cb: (deadline: IdleDeadline) => void, opts?: { timeout: number }) => number;
  };
  if (typeof w.requestIdleCallback === 'function') {
    w.requestIdleCallback(() => callback(), { timeout });
  } else {
    window.setTimeout(callback, 16);
  }
}

/** Etichetta leggibile per una durata in battiti (1/32 .. 64). */
export function loopBeatsLabel(beats: number): string {
  if (beats <= 0) return '--';
  if (beats >= 1) return String(beats);
  if (beats === 0.5) return '1/2';
  if (beats === 0.25) return '1/4';
  if (beats === 0.125) return '1/8';
  if (beats === 0.0625) return '1/16';
  if (beats === 0.03125) return '1/32';
  return String(beats);
}

/* ------------------------------------------------------------------ */
/* Contesto                                                            */
/* ------------------------------------------------------------------ */

interface ConsoleContextValue {
  engine: DJEngine;
  decks: Record<DeckId, DeckUIState>;
  deckLayout: DeckLayout;
  crossfader: number; // -1 (A) .. +1 (B)
  masterVolume: number; // 0..100
  library: LibraryTrack[];
  librarySection: LibrarySection;
  playlistIds: Set<string>;
  playlistOrder: string[];
  view: ConsoleView;
  rackTab: RackTab;
  loadingDeck: DeckId | null;
  analyzingCount: number;
  automix: boolean;
  recording: boolean;
  recordingSeconds: number;
  sandbox: boolean;
  mixerMode: MixerMode;
  waveColorMode: WaveColorMode;
  waveZoom: number;
  limiterEnabled: boolean;
  videoTransition: VideoTransition;
  videoFx: VideoFx;
  videoCrossfader: number;
  videoLink: boolean;
  scratchBeatlock: boolean;
  scratchMuteReverse: boolean;

  setView: (view: ConsoleView) => void;
  setRackTab: (tab: RackTab) => void;
  setLibrarySection: (section: LibrarySection) => void;
  setDeckLayout: (layout: DeckLayout) => void;
  setMixerMode: (mode: MixerMode) => void;
  setWaveColorMode: (mode: WaveColorMode) => void;
  setWaveZoom: (seconds: number) => void;
  saveWaveZoom: () => void;
  resetWaveZoom: () => void;
  recallWaveZoom: () => void;
  togglePlaylist: (id: string) => void;
  setPlaylist: (ids: string[]) => void;

  addFiles: (files: FileList | File[], section?: LibrarySection) => Promise<void>;
  addDemoTracks: () => Promise<void>;
  loadTrackToDeck: (deckId: DeckId, track: LibraryTrack) => Promise<void>;
  loadLoopToDeck: (deckId: DeckId, file: File, title: string, bpm: number) => Promise<void>;
  cloneDeck: (from: DeckId, to: DeckId) => Promise<void>;
  togglePlay: (deckId: DeckId) => void;
  stutterStart: (deckId: DeckId) => void;
  stutterEnd: (deckId: DeckId) => void;
  stopDeck: (deckId: DeckId) => void;
  seekDeck: (deckId: DeckId, seconds: number) => void;
  fireCue: (deckId: DeckId) => void;
  cueHoldStart: (deckId: DeckId) => void;
  cueHoldEnd: (deckId: DeckId) => void;
  setPitch: (deckId: DeckId, pitch: number) => void;
  setPitchRange: (deckId: DeckId, range: number) => void;
  toggleKeyLock: (deckId: DeckId) => void;
  syncDeck: (deckId: DeckId) => void;
  setChannel: (deckId: DeckId, patch: Partial<ChannelState>) => void;
  setEQ: (deckId: DeckId, band: keyof EQBand, value: number) => void;
  toggleStem: (deckId: DeckId, stem: StemId) => void;
  clearStems: (deckId: DeckId) => void;
  setPadMode: (deckId: DeckId, mode: PadMode) => void;
  setPlayMode: (deckId: DeckId, mode: PlayMode) => void;
  setCueMode: (deckId: DeckId, mode: CueMode) => void;
  setCustomButton: (deckId: DeckId, index: number, action: CustomActionId, label: string) => void;
  fireCustomButton: (deckId: DeckId, index: number) => void;
  setFxSlot: (deckId: DeckId, slotIndex: number, fxId: FxSlotId) => void;
  setFxStrength: (deckId: DeckId, slotIndex: number, value: number) => void;
  triggerHotCue: (deckId: DeckId, index: number) => void;
  clearHotCue: (deckId: DeckId, index: number) => void;
  toggleLoop: (deckId: DeckId, beats: number) => void;
  setLoopBeats: (deckId: DeckId, beats: number) => void;
  stepLoopBar: (deckId: DeckId, direction: -1 | 1) => void;
  setLoopIn: (deckId: DeckId) => void;
  setLoopOut: (deckId: DeckId) => void;
  rollLoopStart: (deckId: DeckId) => void;
  rollLoopEnd: (deckId: DeckId) => void;
  saveLoopToBank: (deckId: DeckId, index: number) => void;
  loadLoopFromBank: (deckId: DeckId, index: number) => void;
  setBeatgridAnchor: (deckId: DeckId, seconds: number) => void;
  toggleCensor: (deckId: DeckId) => void;
  toggleReverse: (deckId: DeckId) => void;
  toggleSlipRoll: (deckId: DeckId) => void;
  setMonitor: (deckId: DeckId, enabled: boolean) => void;
  setFluidGrid: (deckId: DeckId, enabled: boolean) => void;
  setTrackLyrics: (deckId: DeckId, text: string, fileName?: string) => void;
  clearLyrics: (deckId: DeckId) => void;
  toggleSandbox: () => void;
  toggleLimiter: () => void;
  duckMusic: (active: boolean) => void;
  setCrossfader: (value: number) => void;
  setMasterVolume: (value: number) => void;
  setVideoTransition: (transition: VideoTransition) => void;
  setVideoFx: (fx: VideoFx) => void;
  setVideoCrossfader: (value: number) => void;
  toggleVideoLink: () => void;
  setScratchBeatlock: (enabled: boolean) => void;
  setScratchMuteReverse: (enabled: boolean) => void;
  toggleAutomix: () => void;
  toggleRecording: () => void;
}

const ConsoleContext = createContext<ConsoleContextValue | null>(null);

function readStoredLayout(): DeckLayout {
  try {
    const stored = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (stored === '2' || stored === '4') return stored;
  } catch {
    // storage non disponibile
  }
  return '2';
}

export function ConsoleProvider({ children }: { children: ReactNode }) {
  const engineRef = useRef<DJEngine | null>(null);
  if (!engineRef.current) engineRef.current = new DJEngine();
  const engine = engineRef.current;

  const [decks, setDecks] = useState<Record<DeckId, DeckUIState>>({
    A: emptyDeck(),
    B: emptyDeck(),
    C: emptyDeck(),
    D: emptyDeck(),
  });
  const [deckLayout, setDeckLayoutState] = useState<DeckLayout>(readStoredLayout);
  const [crossfader, setCrossfaderState] = useState(0);
  const [masterVolume, setMasterVolumeState] = useState(85);
  const [library, setLibrary] = useState<LibraryTrack[]>([]);
  const [librarySection, setLibrarySection] = useState<LibrarySection>('local');
  const [playlistIds, setPlaylistIds] = useState<Set<string>>(new Set());
  const [playlistOrder, setPlaylistOrder] = useState<string[]>([]);
  const [view, setView] = useState<ConsoleView>('decks');
  const [rackTab, setRackTab] = useState<RackTab>('sampler');
  const [loadingDeck, setLoadingDeck] = useState<DeckId | null>(null);
  const [analyzingCount, setAnalyzingCount] = useState(0);
  const [automix, setAutomix] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [sandbox, setSandboxState] = useState(false);
  const [mixerMode, setMixerMode] = useState<MixerMode>('mixer');
  const [waveColorMode, setWaveColorMode] = useState<WaveColorMode>('full');
  const [waveZoom, setWaveZoomState] = useState(DEFAULT_WAVE_ZOOM);
  const [limiterEnabled, setLimiterEnabled] = useState(true);
  const [videoTransition, setVideoTransition] = useState<VideoTransition>('crossfade');
  const [videoFx, setVideoFxState] = useState<VideoFx>('none');
  const [videoCrossfader, setVideoCrossfaderState] = useState(0);
  const [videoLink, setVideoLink] = useState(true);
  const [scratchBeatlock, setScratchBeatlock] = useState(false);
  const [scratchMuteReverse, setScratchMuteReverse] = useState(false);
  const demoGeneratedRef = useRef(false);
  const savedZoomRef = useRef<number | null>(null);

  // Refs specchi per Automix / listener senza closure stantie.
  const decksRef = useRef(decks);
  decksRef.current = decks;
  const libraryRef = useRef(library);
  libraryRef.current = library;
  const playlistIdsRef = useRef(playlistIds);
  playlistIdsRef.current = playlistIds;
  const playlistOrderRef = useRef(playlistOrder);
  playlistOrderRef.current = playlistOrder;
  const crossfaderRef = useRef(crossfader);
  crossfaderRef.current = crossfader;
  const automixRef = useRef(automix);
  automixRef.current = automix;
  const sandboxRef = useRef(sandbox);
  sandboxRef.current = sandbox;

  /* ---- Sblocco AudioContext al primo gesto (web/Vercel, Android) ---- */
  useEffect(() => {
    const unlock = () => {
      void engine.unlock();
    };
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'touchstart', 'keydown'];
    events.forEach((event) => window.addEventListener(event, unlock, { passive: true }));
    return () => events.forEach((event) => window.removeEventListener(event, unlock));
  }, [engine]);

  /* ---- Applica lo stato canale al motore quando cambia ---- */
  const channelRef = useRef(decks);
  channelRef.current = decks;
  const applyChannel = useCallback(
    (deckId: DeckId, channel: ChannelState) => {
      const key = deckId as DeckKey;
      const deck = channelRef.current[deckId];
      const baseBpm = deck?.track?.bpm ?? 120;
      const rate = 1 + (deck?.pitch ?? 0) / 100;
      engine.setVolume(key, channel.volume);
      engine.setChannelGain(key, channel.gain);
      engine.setEQ(key, channel.eq);
      engine.setFilter(key, channel.filter);
      engine.setMonitor(key, channel.monitor);
      engine.setStems(key, channel.stems);
      engine.setEchoStrength(key, channel.echo);
      engine.setReverb(key, channel.reverb, 60, false);
      engine.setFlanger(key, channel.flanger);
      engine.setSpiral(key, channel.spiral);
      engine.setVinylBrake(key, channel.vinylBrake);
      engine.setTrans(key, channel.trans, baseBpm, rate);
      const beatSeconds = 60 / Math.max(1, baseBpm * rate);
      engine.setSlipRoll(key, Boolean(channel.slipRoll), beatSeconds);
    },
    [engine],
  );

  useEffect(() => {
    ALL_DECK_IDS.forEach((id) => {
      const deck = channelRef.current[id];
      if (deck.track) applyChannel(id, deck.channel);
    });
  }, [decks, applyChannel]);

  /* ---- Libreria: analisi metadati in background a piccoli lotti ---- */
  const analysisQueueRef = useRef<Array<{ id: string; file: File }>>([]);
  const analysisRunningRef = useRef(false);
  const runBatchRef = useRef<() => void>(() => undefined);

  const runAnalysisBatch = useCallback(() => {
    if (analysisRunningRef.current) return;
    if (analysisQueueRef.current.length === 0) {
      setAnalyzingCount(0);
      return;
    }
    analysisRunningRef.current = true;
    const batch = analysisQueueRef.current.splice(0, 4);
    setAnalyzingCount(analysisQueueRef.current.length + batch.length);

    void Promise.all(
      batch.map(async (job) => {
        const duration = await readAudioDuration(job.file);
        return {
          id: job.id,
          duration,
          bpm: inferBpmFromName(job.file.name),
          key: inferKeyFromName(job.file.name),
        };
      }),
    )
      .then((results) => {
        const patches = new Map(results.map((entry) => [entry.id, entry]));
        setLibrary((prev) =>
          prev.map((item) => {
            const patch = patches.get(item.id);
            if (!patch) return item;
            return {
              ...item,
              duration: patch.duration > 0 ? patch.duration : item.duration,
              bpm: patch.bpm > 0 ? patch.bpm : item.bpm,
              key: patch.key !== '--' ? patch.key : item.key,
            };
          }),
        );
      })
      .catch(() => {
        // ignora errori di lettura metadati
      })
      .finally(() => {
        analysisRunningRef.current = false;
        setAnalyzingCount(analysisQueueRef.current.length);
        if (analysisQueueRef.current.length > 0) {
          scheduleIdle(() => runBatchRef.current());
        }
      });
  }, []);
  runBatchRef.current = runAnalysisBatch;

  const addFiles = useCallback(
    async (files: FileList | File[], section: LibrarySection = 'local') => {
      const list = Array.from(files).filter(isAudioFile);
      if (list.length === 0) return;
      // 1) Popola IMMEDIATAMENTE la tabella playlist (nessun I/O bloccante).
      const tracks = list.map((file) => createLibraryTrack(file, section));
      setLibrary((prev) => [...prev, ...tracks]);
      // 2) Durata/BPM/KEY in background, a lotti di 4, mai sul thread UI.
      analysisQueueRef.current.push(...tracks.map((track) => ({ id: track.id, file: track.file })));
      setAnalyzingCount(analysisQueueRef.current.length);
      scheduleIdle(() => runBatchRef.current());
    },
    [],
  );

  const togglePlaylist = useCallback((id: string) => {
    setPlaylistIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setPlaylistOrder((prev) => (prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id]));
  }, []);

  /** Sostituisce l'intera playlist mantenendo l'ordine del setlist generato. */
  const setPlaylist = useCallback((ids: string[]) => {
    const unique = Array.from(new Set(ids));
    setPlaylistIds(new Set(unique));
    setPlaylistOrder(unique);
  }, []);

  /** Genera (una sola volta) e aggiunge i loop demo alla libreria. */
  const addDemoTracks = useCallback(async () => {
    if (demoGeneratedRef.current) return;
    demoGeneratedRef.current = true;
    try {
      const { createDemoTracks } = await import('@/utils/demoTracks');
      const demos = await createDemoTracks();
      setLibrary((prev) => [...prev, ...demos]);
    } catch {
      demoGeneratedRef.current = false;
    }
  }, []);

  /* ---- Layout consolle 2-DECK / 4-DECK ---- */
  const setDeckLayout = useCallback((layout: DeckLayout) => {
    setDeckLayoutState(layout);
    try {
      window.localStorage.setItem(LAYOUT_STORAGE_KEY, layout);
    } catch {
      // storage non disponibile
    }
  }, []);

  /* ---- Waveform: zoom + modalita colore ---- */
  const setWaveZoom = useCallback((seconds: number) => {
    setWaveZoomState(Math.max(4, Math.min(120, seconds)));
  }, []);
  const saveWaveZoom = useCallback(() => {
    savedZoomRef.current = waveZoom;
  }, [waveZoom]);
  const resetWaveZoom = useCallback(() => {
    setWaveZoomState(DEFAULT_WAVE_ZOOM);
  }, []);
  const recallWaveZoom = useCallback(() => {
    if (savedZoomRef.current !== null) setWaveZoomState(savedZoomRef.current);
  }, []);

  /* ---- Crossfader (con animazione fluida per Automix) ---- */
  const crossfaderRafRef = useRef<number | null>(null);
  const applyCrossfader = useCallback(
    (value: number) => {
      const clamped = Math.max(-1, Math.min(1, value));
      engine.setCrossfader(clamped);
      setCrossfaderState(clamped);
    },
    [engine],
  );
  const setCrossfader = useCallback(
    (value: number) => {
      if (crossfaderRafRef.current !== null) {
        cancelAnimationFrame(crossfaderRafRef.current);
        crossfaderRafRef.current = null;
      }
      applyCrossfader(value);
    },
    [applyCrossfader],
  );
  const animateCrossfader = useCallback(
    (from: number, to: number, durationMs: number) => {
      if (crossfaderRafRef.current !== null) cancelAnimationFrame(crossfaderRafRef.current);
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / durationMs);
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        applyCrossfader(from + (to - from) * eased);
        if (t < 1) crossfaderRafRef.current = requestAnimationFrame(step);
        else crossfaderRafRef.current = null;
      };
      crossfaderRafRef.current = requestAnimationFrame(step);
    },
    [applyCrossfader],
  );
  useEffect(
    () => () => {
      if (crossfaderRafRef.current !== null) cancelAnimationFrame(crossfaderRafRef.current);
    },
    [],
  );

  /* ---- Caricamento brano su deck (streaming puro) ---- */

  /** Carica un file generico su un deck e aggiorna lo stato UI. */
  const loadFileToDeck = useCallback(
    async (
      deckId: DeckId,
      file: File,
      overrides: { title?: string; artist?: string; bpm?: number; key?: string; libraryId?: string } = {},
    ): Promise<DeckTrack | null> => {
      const key = deckId as DeckKey;
      setLoadingDeck(deckId);
      try {
        const meta = await engine.loadFile(key, file);
        const deckTrack: DeckTrack = {
          title: overrides.title || meta.title,
          artist: overrides.artist ?? '',
          bpm: overrides.bpm ?? 0,
          key: overrides.key ?? '--',
          duration: meta.duration,
          file,
          libraryId: overrides.libraryId,
        };
        const autoLyrics = buildAutoLyrics(deckTrack.title, deckTrack.artist, deckTrack.duration, deckTrack.bpm || 124);
        setDecks((prev) => {
          const next = { ...prev };
          next[deckId] = {
            ...emptyDeck(),
            track: deckTrack,
            channel: {
              ...prev[deckId].channel,
              slipRoll: false,
              eq: { ...prev[deckId].channel.eq },
              stems: { ...prev[deckId].channel.stems },
            },
            fluidGrid: false,
            lyrics: autoLyrics,
            lyricsSource: 'auto',
            lyricsName: 'Auto-sync',
          };
          return next;
        });
        engine.setFluidGrid(deckId, false, deckTrack.bpm || 0);
        applyChannel(deckId, channelRef.current[deckId].channel);
        engine.setRate(key, 1);
        // Il nuovo track riparte con KEY LOCK off (lo stato UI e allineato).
        engine.setKeyLock(key, false);
        return deckTrack;
      } catch {
        // Formato non supportato: mantieni il deck precedente.
        return null;
      } finally {
        setLoadingDeck(null);
      }
    },
    [engine, applyChannel],
  );

  const loadTrackToDeck = useCallback(
    async (deckId: DeckId, track: LibraryTrack) => {
      await loadFileToDeck(deckId, track.file, {
        title: track.title,
        artist: track.artist,
        bpm: track.bpm,
        key: track.key,
        libraryId: track.id,
      });
    },
    [loadFileToDeck],
  );

  /**
   * Carica un loop/pattern registrato dal LIVE LOOP RECORDER direttamente su
   * un deck come traccia pronta per il mix. Aggiunge anche una voce in
   * libreria (sezione Demo) per poterlo ricaricare in seguito.
   */
  const loadLoopToDeck = useCallback(
    async (deckId: DeckId, file: File, title: string, bpm: number) => {
      const safeBpm = bpm > 0 ? bpm : 120;
      const loaded = await loadFileToDeck(deckId, file, {
        title,
        artist: 'LIVE LOOP · NC CREATOR',
        bpm: safeBpm,
        key: '--',
      });
      if (loaded) {
        const libraryTrack: LibraryTrack = {
          id: `loop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          title,
          artist: 'Live Loop',
          bpm: safeBpm,
          key: '--',
          duration: loaded.duration,
          section: 'demo',
        };
        setLibrary((prev) => [...prev, libraryTrack]);
      }
    },
    [loadFileToDeck],
  );

  /** CLONE DECK (banco SCRATCH): copia il brano del deck sorgente su un altro. */
  const cloneDeck = useCallback(
    async (from: DeckId, to: DeckId) => {
      if (from === to) return;
      const source = decksRef.current[from].track;
      if (!source) return;
      await loadFileToDeck(to, source.file, {
        title: source.title,
        artist: source.artist,
        bpm: source.bpm,
        key: source.key,
        libraryId: source.libraryId,
      });
    },
    [loadFileToDeck],
  );

  /* ---- Automix playlist ---- */
  const automixBusyRef = useRef(false);
  const handleDeckEnded = useCallback(
    async (endedKey: DeckKey) => {
      if (!automixRef.current || automixBusyRef.current) return;
      automixBusyRef.current = true;
      try {
        const lib = libraryRef.current;
        const ids = playlistIdsRef.current;
        const orderIndex = new Map(playlistOrderRef.current.map((id, index) => [id, index]));
        const playlist = lib
          .filter((track) => ids.has(track.id))
          .sort((a, b) => (orderIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (orderIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER));
        if (playlist.length === 0) return;

        const endedDeck: DeckId = endedKey;
        const targetDeck: DeckId =
          endedDeck === 'A' ? 'B' : endedDeck === 'B' ? 'A' : endedDeck === 'C' ? 'D' : 'C';
        const outgoing = decksRef.current[endedDeck];
        const current = outgoing.track;

        let nextIndex = 0;
        if (current) {
          const index = playlist.findIndex(
            (track) =>
              (current.libraryId && track.id === current.libraryId) ||
              track.file === current.file ||
              (track.title === current.title && track.artist === current.artist),
          );
          if (index >= 0) nextIndex = (index + 1) % playlist.length;
        }
        const nextTrack = playlist[nextIndex];
        if (!nextTrack) return;

        const sourceBpm = current ? current.bpm * (1 + outgoing.pitch / 100) : 0;
        await loadTrackToDeck(targetDeck, nextTrack);

        // Allinea i BPM del nuovo deck al BPM effettivo del deck uscente.
        if (sourceBpm > 0 && nextTrack.bpm > 0) {
          const rate = Math.max(0.5, Math.min(2, sourceBpm / nextTrack.bpm));
          const pitch = Math.round((rate - 1) * 1000) / 10;
          engine.setRate(targetDeck, rate);
          setDecks((prev) => ({
            ...prev,
            [targetDeck]: { ...prev[targetDeck], pitch },
          }));
        } else {
          engine.setRate(targetDeck, 1);
        }

        const started = await engine.play(targetDeck);
        if (!started) return;
        // Sposta fluidamente il crossfader verso il deck entrante (solo A/B).
        if (targetDeck === 'A' || targetDeck === 'B') {
          const from = crossfaderRef.current;
          const to = targetDeck === 'A' ? -1 : 1;
          animateCrossfader(from, to, 2200);
        }
      } finally {
        automixBusyRef.current = false;
      }
    },
    [animateCrossfader, engine, loadTrackToDeck],
  );

  useEffect(() => {
    const unsubscribe = engine.onDeckEnded((key) => {
      void handleDeckEnded(key);
    });
    return unsubscribe;
  }, [engine, handleDeckEnded]);

  const toggleAutomix = useCallback(() => {
    setAutomix((prev) => {
      const next = !prev;
      automixRef.current = next;
      return next;
    });
  }, []);

  /* ---- Registrazione live (MediaRecorder sul master) ---- */
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recorderChunksRef = useRef<Blob[]>([]);
  const recorderTimerRef = useRef<number | null>(null);
  const recorderStartRef = useRef(0);

  const stopRecording = useCallback(() => {
    if (recorderTimerRef.current !== null) {
      window.clearInterval(recorderTimerRef.current);
      recorderTimerRef.current = null;
    }
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        recorderRef.current = null;
        setRecording(false);
        setRecordingSeconds(0);
      }
    }
  }, []);

  const startRecording = useCallback(async () => {
    if (recorderRef.current) return;
    try {
      await engine.unlock();
      const stream = engine.getRecordingStream();
      if (!stream || typeof MediaRecorder === 'undefined') return;
      const candidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const mimeType = candidates.find((type) =>
        typeof MediaRecorder.isTypeSupported === 'function' ? MediaRecorder.isTypeSupported(type) : false,
      );
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 192000 })
        : new MediaRecorder(stream);
      recorderChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) recorderChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const chunks = recorderChunksRef.current;
        recorderChunksRef.current = [];
        recorderRef.current = null;
        setRecording(false);
        setRecordingSeconds(0);
        if (chunks.length === 0) return;
        const finalType = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunks, { type: finalType });
        const ext = finalType.includes('mp4') ? 'm4a' : finalType.includes('ogg') ? 'ogg' : 'webm';
        const url = URL.createObjectURL(blob);
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `SpatialDJ-Live-Mix-${stamp}.${ext}`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      };
      recorder.onerror = () => {
        if (recorderTimerRef.current !== null) {
          window.clearInterval(recorderTimerRef.current);
          recorderTimerRef.current = null;
        }
        recorderRef.current = null;
        setRecording(false);
        setRecordingSeconds(0);
      };
      recorder.start(1000);
      recorderRef.current = recorder;
      recorderStartRef.current = performance.now();
      setRecording(true);
      setRecordingSeconds(0);
      recorderTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((performance.now() - recorderStartRef.current) / 1000);
      }, 250);
    } catch {
      recorderRef.current = null;
      setRecording(false);
      setRecordingSeconds(0);
    }
  }, [engine]);

  const toggleRecording = useCallback(() => {
    if (recorderRef.current) stopRecording();
    else void startRecording();
  }, [startRecording, stopRecording]);

  useEffect(
    () => () => {
      if (recorderTimerRef.current !== null) window.clearInterval(recorderTimerRef.current);
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignorato
        }
      }
    },
    [],
  );

  /* ---- Trasporto ---- */
  const togglePlay = useCallback(
    (deckId: DeckId) => {
      const key = deckId as DeckKey;
      if (engine.isDeckPlaying(key)) {
        engine.pause(key);
      } else {
        void engine.play(key);
      }
    },
    [engine],
  );

  /** STUTTER: loop momentaneo 1/16 di battito tenendo premuto PLAY. */
  const stutterStart = useCallback(
    (deckId: DeckId) => {
      const key = deckId as DeckKey;
      const deck = decksRef.current[deckId];
      const bpm = (deck.track?.bpm ?? 120) * (1 + deck.pitch / 100);
      const beatSeconds = 60 / Math.max(1, bpm);
      const len = Math.max(0.02, beatSeconds / 4);
      const position = engine.getPosition(key);
      const snapped = Math.floor(position / len) * len;
      engine.setLoop(key, snapped, snapped + len, true);
      if (!engine.isDeckPlaying(key)) void engine.play(key);
    },
    [engine],
  );

  const stutterEnd = useCallback(
    (deckId: DeckId) => {
      engine.setLoop(deckId as DeckKey, null, null, false);
    },
    [engine],
  );

  const stopDeck = useCallback(
    (deckId: DeckId) => {
      engine.stop(deckId as DeckKey);
    },
    [engine],
  );

  const seekDeck = useCallback(
    (deckId: DeckId, seconds: number) => {
      engine.seek(deckId as DeckKey, seconds);
    },
    [engine],
  );

  /** CUE Standard: da fermo imposta il cue; in riproduzione pausa + torna al cue. */
  const fireCue = useCallback(
    (deckId: DeckId) => {
      const key = deckId as DeckKey;
      if (engine.isDeckPlaying(key)) {
        engine.pause(key);
        engine.seek(key, engine.getCuePoint(key));
      } else {
        engine.setCuePoint(key, engine.getPosition(key));
      }
    },
    [engine],
  );

  /* CUE Hold-To-Play / CUP: tieni premuto per ascoltare dal cue. */
  const cueHoldStart = useCallback(
    (deckId: DeckId) => {
      const key = deckId as DeckKey;
      if (engine.isDeckPlaying(key)) return;
      engine.seek(key, engine.getCuePoint(key));
      void engine.play(key);
    },
    [engine],
  );

  const cueHoldEnd = useCallback(
    (deckId: DeckId) => {
      const key = deckId as DeckKey;
      const mode = decksRef.current[deckId].cueMode;
      engine.pause(key);
      // CUP: il playback riprende dalla posizione raggiunta (catch-up).
      if (mode !== 'cup') engine.seek(key, engine.getCuePoint(key));
    },
    [engine],
  );

  /* ---- Pitch / sync ---- */
  const setPitch = useCallback(
    (deckId: DeckId, pitch: number) => {
      const range = decksRef.current[deckId].pitchRange;
      const clamped = Math.max(-range, Math.min(range, pitch));
      const rate = 1 + clamped / 100;
      engine.setRate(deckId as DeckKey, rate);
      setDecks((prev) => ({ ...prev, [deckId]: { ...prev[deckId], pitch: clamped } }));
    },
    [engine],
  );

  /** Range pitch a 9 livelli: riadatta il fader e ricentra se serve. */
  const setPitchRange = useCallback(
    (deckId: DeckId, range: number) => {
      const safe = PITCH_RANGES.includes(range) ? range : 8;
      setDecks((prev) => {
        const deck = prev[deckId];
        const pitch = Math.max(-safe, Math.min(safe, deck.pitch));
        const rate = 1 + pitch / 100;
        engine.setRate(deckId as DeckKey, rate);
        return { ...prev, [deckId]: { ...deck, pitchRange: safe, pitch } };
      });
    },
    [engine],
  );

  const toggleKeyLock = useCallback(
    (deckId: DeckId) => {
      setDecks((prev) => {
        const deck = prev[deckId];
        const next = !deck.keyLock;
        engine.setKeyLock(deckId as DeckKey, next);
        return { ...prev, [deckId]: { ...deck, keyLock: next } };
      });
    },
    [engine],
  );

  /** SYNC: si allinea al deck in riproduzione (o al primo caricato) diverso da sé. */
  const syncDeck = useCallback(
    (deckId: DeckId) => {
      const all = channelRef.current;
      const target = all[deckId];
      if (!target?.track) return;
      let sourceId: DeckId | null = null;
      for (const id of ALL_DECK_IDS) {
        if (id === deckId) continue;
        if (all[id]?.track && engine.isDeckPlaying(id)) {
          sourceId = id;
          break;
        }
      }
      if (!sourceId) {
        for (const id of ALL_DECK_IDS) {
          if (id === deckId) continue;
          if (all[id]?.track) {
            sourceId = id;
            break;
          }
        }
      }
      if (!sourceId) return;
      const source = all[sourceId];
      if (!source?.track) return;
      const sourceBpm = source.track.bpm * (1 + source.pitch / 100);
      if (target.track.bpm <= 0 || sourceBpm <= 0) return;
      const range = target.pitchRange;
      let rate = sourceBpm / target.track.bpm;
      rate = Math.max(1 - range / 100, Math.min(1 + range / 100, rate));
      const pitch = Math.round((rate - 1) * 1000) / 10;
      engine.setRate(deckId as DeckKey, rate);
      setDecks((prev) => ({ ...prev, [deckId]: { ...prev[deckId], pitch } }));
    },
    [engine],
  );

  /* ---- Controlli canale ---- */
  const setChannel = useCallback(
    (deckId: DeckId, patch: Partial<ChannelState>) => {
      setDecks((prev) => {
        const channel = { ...prev[deckId].channel, ...patch };
        applyChannel(deckId, channel);
        return { ...prev, [deckId]: { ...prev[deckId], channel } };
      });
    },
    [applyChannel],
  );

  const setEQ = useCallback(
    (deckId: DeckId, band: keyof EQBand, value: number) => {
      setDecks((prev) => {
        const eq = { ...prev[deckId].channel.eq, [band]: value };
        const channel = { ...prev[deckId].channel, eq };
        applyChannel(deckId, channel);
        return { ...prev, [deckId]: { ...prev[deckId], channel } };
      });
    },
    [applyChannel],
  );

  const toggleStem = useCallback(
    (deckId: DeckId, stem: StemId) => {
      setDecks((prev) => {
        const current = prev[deckId].channel.stems;
        const stems = { ...current, [stem]: !current[stem] };
        const channel = { ...prev[deckId].channel, stems };
        applyChannel(deckId, channel);
        return { ...prev, [deckId]: { ...prev[deckId], channel } };
      });
    },
    [applyChannel],
  );

  /** Stems 2.0: azzera il solo dei 4 stem (ritorna al mix completo). */
  const clearStems = useCallback(
    (deckId: DeckId) => {
      setChannel(deckId, { stems: { vocal: false, instru: false, bass: false, drums: false } });
    },
    [setChannel],
  );

  const setMonitor = useCallback(
    (deckId: DeckId, enabled: boolean) => {
      setChannel(deckId, { monitor: enabled });
    },
    [setChannel],
  );

  /* ---- Modalita PLAY / CUE ---- */
  const setPlayMode = useCallback((deckId: DeckId, mode: PlayMode) => {
    setDecks((prev) => ({ ...prev, [deckId]: { ...prev[deckId], playMode: mode } }));
  }, []);

  const setCueMode = useCallback((deckId: DeckId, mode: CueMode) => {
    setDecks((prev) => ({ ...prev, [deckId]: { ...prev[deckId], cueMode: mode } }));
  }, []);

  /* ---- Tasti CUSTOM (4 per deck) ---- */
  const setCustomButton = useCallback(
    (deckId: DeckId, index: number, action: CustomActionId, label: string) => {
      setDecks((prev) => {
        const customButtons = prev[deckId].customButtons.map((btn, i) =>
          i === index ? { action, label } : btn,
        );
        return { ...prev, [deckId]: { ...prev[deckId], customButtons } };
      });
    },
    [],
  );

  const fireCustomButton = useCallback(
    (deckId: DeckId, index: number) => {
      const button = decksRef.current[deckId].customButtons[index];
      if (!button || button.action === 'none') return;
      const key = deckId as DeckKey;
      switch (button.action) {
        case 'cue':
          fireCue(deckId);
          break;
        case 'play':
          togglePlay(deckId);
          break;
        case 'sync':
          syncDeck(deckId);
          break;
        case 'loopIn':
          setLoopIn(deckId);
          break;
        case 'loopOut':
          setLoopOut(deckId);
          break;
        case 'loopDouble':
          setLoopBeats(deckId, Math.max(LOOP_BAR_BEATS[0], (decksRef.current[deckId].loop.beats || 1) * 2));
          break;
        case 'loopHalf':
          setLoopBeats(deckId, Math.max(LOOP_BAR_BEATS[0], (decksRef.current[deckId].loop.beats || 2) / 2));
          break;
        case 'roll':
          rollLoopStart(deckId);
          window.setTimeout(() => rollLoopEnd(deckId), 350);
          break;
        case 'slip':
          toggleSlipRoll(deckId);
          break;
        case 'censor':
          toggleCensor(deckId);
          break;
        case 'reverse':
          toggleReverse(deckId);
          break;
        case 'keyLock':
          toggleKeyLock(deckId);
          break;
        case 'beatLoop1':
          toggleLoop(deckId, 1);
          break;
        case 'beatLoop2':
          toggleLoop(deckId, 2);
          break;
        case 'beatLoop4':
          toggleLoop(deckId, 4);
          break;
        case 'hotCue1':
          triggerHotCue(deckId, 0);
          break;
        case 'hotCue2':
          triggerHotCue(deckId, 1);
          break;
        default:
          break;
      }
      void key;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [engine],
  );

  /* ---- Slot FX (3 per deck, con manopola STR) ---- */
  const setFxSlot = useCallback((deckId: DeckId, slotIndex: number, fxId: FxSlotId) => {
    setDecks((prev) => {
      const fxSlots = prev[deckId].fxSlots.map((slot, i) => (i === slotIndex ? { ...slot, id: fxId } : slot));
      return { ...prev, [deckId]: { ...prev[deckId], fxSlots } };
    });
  }, []);

  const setFxStrength = useCallback(
    (deckId: DeckId, slotIndex: number, value: number) => {
      const clamped = Math.max(0, Math.min(100, value));
      const slot = decksRef.current[deckId].fxSlots[slotIndex];
      if (!slot) return;
      const key = deckId as DeckKey;
      if (slot.id === 'drive') {
        engine.setFX(key, 2, clamped);
      } else if (slot.id === 'filter') {
        setChannel(deckId, { filter: clamped });
      } else if (slot.id === 'echo') {
        setChannel(deckId, { echo: clamped });
      } else if (slot.id === 'reverb') {
        setChannel(deckId, { reverb: clamped });
      } else if (slot.id === 'flanger') {
        setChannel(deckId, { flanger: clamped });
      } else if (slot.id === 'spiral') {
        setChannel(deckId, { spiral: clamped });
      } else if (slot.id === 'brake') {
        setChannel(deckId, { vinylBrake: clamped });
      } else if (slot.id === 'trans') {
        setChannel(deckId, { trans: clamped });
      }
      setDecks((prev) => {
        const fxSlots = prev[deckId].fxSlots.map((item, i) => (i === slotIndex ? { ...item, str: clamped } : item));
        return { ...prev, [deckId]: { ...prev[deckId], fxSlots } };
      });
    },
    [engine, setChannel],
  );

  /* ---- FLUID GRID / testi / SLIP ROLL / SANDBOX / DUCK ---- */
  const setFluidGrid = useCallback(
    (deckId: DeckId, enabled: boolean) => {
      setDecks((prev) => {
        const deck = prev[deckId];
        engine.setFluidGrid(deckId, enabled, deck.track?.bpm ?? 0);
        return { ...prev, [deckId]: { ...deck, fluidGrid: enabled } };
      });
    },
    [engine],
  );

  const setTrackLyrics = useCallback((deckId: DeckId, text: string, fileName = '') => {
    setDecks((prev) => {
      const deck = prev[deckId];
      const duration = deck.track?.duration ?? 180;
      const lines = parseLyrics(text, fileName, duration);
      if (lines.length === 0) return prev;
      return {
        ...prev,
        [deckId]: { ...deck, lyrics: lines, lyricsSource: 'file', lyricsName: fileName || 'Testo allegato' },
      };
    });
  }, []);

  const clearLyrics = useCallback((deckId: DeckId) => {
    setDecks((prev) => ({
      ...prev,
      [deckId]: { ...prev[deckId], lyrics: [], lyricsSource: null, lyricsName: undefined },
    }));
  }, []);

  const toggleSlipRoll = useCallback(
    (deckId: DeckId) => {
      setDecks((prev) => {
        const deck = prev[deckId];
        const channel = { ...deck.channel, slipRoll: !deck.channel.slipRoll };
        applyChannel(deckId, channel);
        return { ...prev, [deckId]: { ...deck, channel } };
      });
    },
    [applyChannel],
  );

  const toggleSandbox = useCallback(() => {
    const next = !sandboxRef.current;
    sandboxRef.current = next;
    engine.setSandbox(next);
    setSandboxState(next);
  }, [engine]);

  const toggleLimiter = useCallback(() => {
    setLimiterEnabled((prev) => {
      const next = !prev;
      engine.setLimiterEnabled(next);
      return next;
    });
  }, [engine]);

  const duckMusic = useCallback(
    (active: boolean) => {
      engine.setDuck(active);
    },
    [engine],
  );

  /* ---- Video / Scratch / Master ---- */
  const setVideoFx = useCallback((fx: VideoFx) => setVideoFxState(fx), []);
  const setVideoCrossfader = useCallback((value: number) => {
    setVideoCrossfaderState(Math.max(-1, Math.min(1, value)));
  }, []);
  const toggleVideoLink = useCallback(() => setVideoLink((prev) => !prev), []);

  /* ---- Pad / loop ---- */
  const setPadMode = useCallback((deckId: DeckId, mode: PadMode) => {
    setDecks((prev) => ({ ...prev, [deckId]: { ...prev[deckId], padMode: mode } }));
  }, []);

  const triggerHotCue = useCallback(
    (deckId: DeckId, index: number) => {
      const key = deckId as DeckKey;
      setDecks((prev) => {
        const hotCues = [...prev[deckId].hotCues];
        const existing = hotCues[index];
        if (existing) {
          engine.seek(key, existing.at);
        } else {
          hotCues[index] = { at: engine.getPosition(key), label: String(index + 1) };
        }
        return { ...prev, [deckId]: { ...prev[deckId], hotCues } };
      });
    },
    [engine],
  );

  const clearHotCue = useCallback((deckId: DeckId, index: number) => {
    setDecks((prev) => {
      const hotCues = [...prev[deckId].hotCues];
      hotCues[index] = null;
      return { ...prev, [deckId]: { ...prev[deckId], hotCues } };
    });
  }, []);

  const toggleLoop = useCallback(
    (deckId: DeckId, beats: number) => {
      const key = deckId as DeckKey;
      setDecks((prev) => {
        const deck = prev[deckId];
        const loop = deck.loop;
        if (loop.enabled && Math.abs(loop.beats - beats) < 0.001) {
          engine.setLoop(key, null, null, false);
          return { ...prev, [deckId]: { ...deck, loop: { in: null, out: null, enabled: false, beats: 0 } } };
        }
        const bpm = (deck.track?.bpm ?? 120) * (1 + deck.pitch / 100);
        const beatSeconds = 60 / Math.max(1, bpm);
        const loopLength = beats * beatSeconds;
        const position = engine.getPosition(key);
        const start = Math.floor(position / beatSeconds) * beatSeconds;
        const end = start + loopLength;
        engine.setLoop(key, start, end, true);
        return {
          ...prev,
          [deckId]: { ...deck, loop: { in: start, out: end, enabled: true, beats } },
        };
      });
    },
    [engine],
  );

  /** Impone (o aggiorna) un loop di lunghezza in battiti al playhead. */
  const setLoopBeats = useCallback(
    (deckId: DeckId, beats: number) => {
      const safe = Math.max(LOOP_BAR_BEATS[0], Math.min(64, beats));
      const current = decksRef.current[deckId].loop;
      if (current.enabled && Math.abs(current.beats - safe) < 0.001) {
        toggleLoop(deckId, safe);
        return;
      }
      toggleLoop(deckId, safe);
    },
    [toggleLoop],
  );

  /** Loop bar: < e > scorrono le lunghezze 1/32 .. 64 battiti. */
  const stepLoopBar = useCallback(
    (deckId: DeckId, direction: -1 | 1) => {
      const current = decksRef.current[deckId].loop;
      const activeIndex = current.enabled
        ? LOOP_BAR_BEATS.findIndex((beats) => Math.abs(beats - current.beats) < 0.001)
        : -1;
      let nextIndex: number;
      if (activeIndex >= 0) {
        nextIndex = activeIndex + direction;
      } else {
        nextIndex = direction === 1 ? LOOP_BAR_BEATS.findIndex((beats) => beats >= 1) : LOOP_BAR_BEATS.length - 1;
      }
      nextIndex = Math.max(0, Math.min(LOOP_BAR_BEATS.length - 1, nextIndex));
      setLoopBeats(deckId, LOOP_BAR_BEATS[nextIndex]);
    },
    [setLoopBeats],
  );

  /** IN: memorizza il punto di ingresso del loop manuale al playhead. */
  const setLoopIn = useCallback(
    (deckId: DeckId) => {
      const key = deckId as DeckKey;
      const deck = decksRef.current[deckId];
      const bpm = (deck.track?.bpm ?? 120) * (1 + deck.pitch / 100);
      const beatSeconds = 60 / Math.max(1, bpm);
      const position = engine.getPosition(key);
      const snapped = Math.floor(position / beatSeconds) * beatSeconds;
      setDecks((prev) => {
        const loop = { ...prev[deckId].loop, in: snapped };
        const enabled = loop.in !== null && loop.out !== null && loop.out > loop.in;
        if (enabled) {
          engine.setLoop(key, loop.in, loop.out, true);
          return { ...prev, [deckId]: { ...prev[deckId], loop: { ...loop, enabled: true } } };
        }
        return { ...prev, [deckId]: { ...prev[deckId], loop } };
      });
    },
    [engine],
  );

  /** OUT: memorizza il punto di uscita; con IN attivo avvia il loop manuale. */
  const setLoopOut = useCallback(
    (deckId: DeckId) => {
      const key = deckId as DeckKey;
      const deck = decksRef.current[deckId];
      const bpm = (deck.track?.bpm ?? 120) * (1 + deck.pitch / 100);
      const beatSeconds = 60 / Math.max(1, bpm);
      const position = engine.getPosition(key);
      const snapped = Math.ceil(position / beatSeconds) * beatSeconds;
      setDecks((prev) => {
        const loop = { ...prev[deckId].loop, out: snapped };
        const enabled = loop.in !== null && loop.out !== null && loop.out > loop.in;
        if (enabled) {
          engine.setLoop(key, loop.in, loop.out, true);
          return { ...prev, [deckId]: { ...prev[deckId], loop: { ...loop, enabled: true } } };
        }
        return { ...prev, [deckId]: { ...prev[deckId], loop } };
      });
    },
    [engine],
  );

  /** ROLL: loop momentaneo della lunghezza battuti corrente (tieni premuto). */
  const rollLoopStart = useCallback(
    (deckId: DeckId) => {
      const key = deckId as DeckKey;
      const deck = decksRef.current[deckId];
      const beats = deck.loop.enabled && deck.loop.beats > 0 ? deck.loop.beats : 1;
      const bpm = (deck.track?.bpm ?? 120) * (1 + deck.pitch / 100);
      const beatSeconds = 60 / Math.max(1, bpm);
      const position = engine.getPosition(key);
      const snapped = Math.floor(position / (beats * beatSeconds)) * (beats * beatSeconds);
      engine.setLoop(key, snapped, snapped + beats * beatSeconds, true);
      if (!engine.isDeckPlaying(key)) void engine.play(key);
    },
    [engine],
  );

  const rollLoopEnd = useCallback(
    (deckId: DeckId) => {
      const deck = decksRef.current[deckId];
      // Mantiene il loop manuale IN/OUT se già impostato, altrimenti lo rimuove.
      if (deck.loop.in !== null && deck.loop.out !== null && deck.loop.out > deck.loop.in) {
        engine.setLoop(deckId as DeckKey, deck.loop.in, deck.loop.out, true);
      } else {
        engine.setLoop(deckId as DeckKey, null, null, false);
      }
    },
    [engine],
  );

  /** SAVE: salva il loop corrente (battuti + offset dal inizio) in bank. */
  const saveLoopToBank = useCallback((deckId: DeckId, index: number) => {
    setDecks((prev) => {
      const deck = prev[deckId];
      const savedLoops = [...deck.savedLoops];
      const position = engine.getPosition(deckId as DeckKey);
      savedLoops[index] = deck.loop.enabled
        ? { beats: deck.loop.beats, offset: deck.loop.in !== null ? deck.loop.in : position }
        : { beats: 1, offset: position };
      return { ...prev, [deckId]: { ...deck, savedLoops } };
    });
  }, [engine]);

  /** LOAD: richiama un loop salvato in bank e lo attiva. */
  const loadLoopFromBank = useCallback(
    (deckId: DeckId, index: number) => {
      const saved = decksRef.current[deckId].savedLoops[index];
      if (!saved) return;
      const key = deckId as DeckKey;
      const deck = decksRef.current[deckId];
      const bpm = (deck.track?.bpm ?? 120) * (1 + deck.pitch / 100);
      const beatSeconds = 60 / Math.max(1, bpm);
      const start = saved.offset !== null ? saved.offset : engine.getPosition(key);
      const end = start + saved.beats * beatSeconds;
      engine.setLoop(key, start, end, true);
      setDecks((prev) => ({
        ...prev,
        [deckId]: { ...prev[deckId], loop: { in: start, out: end, enabled: true, beats: saved.beats } },
      }));
    },
    [engine],
  );

  /** Beatgrid Anchor: ancora la griglia battute a un punto del brano. */
  const setBeatgridAnchor = useCallback(
    (deckId: DeckId, seconds: number) => {
      engine.setBeatgridAnchor(deckId as DeckKey, seconds);
      setDecks((prev) => ({ ...prev, [deckId]: { ...prev[deckId], beatgridAnchor: seconds } }));
    },
    [engine],
  );

  /** Censor latch: muto istantaneo del canale (POI / TRACK EDITOR). */
  const toggleCensor = useCallback(
    (deckId: DeckId) => {
      setDecks((prev) => {
        const deck = prev[deckId];
        const next = !deck.censor;
        engine.setCensor(deckId as DeckKey, next);
        return { ...prev, [deckId]: { ...deck, censor: next } };
      });
    },
    [engine],
  );

  /** Reverse: riavvolgimento reale del brano (POI / TRACK EDITOR). */
  const toggleReverse = useCallback(
    (deckId: DeckId) => {
      setDecks((prev) => {
        const deck = prev[deckId];
        const next = !deck.reverse;
        engine.setReverse(deckId as DeckKey, next);
        return { ...prev, [deckId]: { ...deck, reverse: next } };
      });
    },
    [engine],
  );

  /* ---- Mixer master ---- */
  const setMasterVolume = useCallback(
    (value: number) => {
      const clamped = Math.max(0, Math.min(100, value));
      engine.setMasterVolume(clamped);
      setMasterVolumeState(clamped);
    },
    [engine],
  );

  const value = useMemo<ConsoleContextValue>(
    () => ({
      engine,
      decks,
      deckLayout,
      crossfader,
      masterVolume,
      library,
      librarySection,
      playlistIds,
      playlistOrder,
      view,
      rackTab,
      loadingDeck,
      analyzingCount,
      automix,
      recording,
      recordingSeconds,
      sandbox,
      mixerMode,
      waveColorMode,
      waveZoom,
      limiterEnabled,
      videoTransition,
      videoFx,
      videoCrossfader,
      videoLink,
      scratchBeatlock,
      scratchMuteReverse,
      setView,
      setRackTab,
      setLibrarySection,
      setDeckLayout,
      setMixerMode,
      setWaveColorMode,
      setWaveZoom,
      saveWaveZoom,
      resetWaveZoom,
      recallWaveZoom,
      togglePlaylist,
      setPlaylist,
      addFiles,
      addDemoTracks,
      loadTrackToDeck,
      loadLoopToDeck,
      cloneDeck,
      togglePlay,
      stutterStart,
      stutterEnd,
      stopDeck,
      seekDeck,
      fireCue,
      cueHoldStart,
      cueHoldEnd,
      setPitch,
      setPitchRange,
      toggleKeyLock,
      syncDeck,
      setChannel,
      setEQ,
      toggleStem,
      clearStems,
      setPadMode,
      setPlayMode,
      setCueMode,
      setCustomButton,
      fireCustomButton,
      setFxSlot,
      setFxStrength,
      triggerHotCue,
      clearHotCue,
      toggleLoop,
      setLoopBeats,
      stepLoopBar,
      setLoopIn,
      setLoopOut,
      rollLoopStart,
      rollLoopEnd,
      saveLoopToBank,
      loadLoopFromBank,
      setBeatgridAnchor,
      toggleCensor,
      toggleReverse,
      toggleSlipRoll,
      setMonitor,
      setFluidGrid,
      setTrackLyrics,
      clearLyrics,
      toggleSandbox,
      toggleLimiter,
      duckMusic,
      setCrossfader,
      setMasterVolume,
      setVideoTransition,
      setVideoFx,
      setVideoCrossfader,
      toggleVideoLink,
      setScratchBeatlock,
      setScratchMuteReverse,
      toggleAutomix,
      toggleRecording,
    }),
    [
      engine,
      decks,
      deckLayout,
      crossfader,
      masterVolume,
      library,
      librarySection,
      playlistIds,
      playlistOrder,
      view,
      rackTab,
      loadingDeck,
      analyzingCount,
      automix,
      recording,
      recordingSeconds,
      sandbox,
      mixerMode,
      waveColorMode,
      waveZoom,
      limiterEnabled,
      videoTransition,
      videoFx,
      videoCrossfader,
      videoLink,
      scratchBeatlock,
      scratchMuteReverse,
      addFiles,
      addDemoTracks,
      togglePlaylist,
      setPlaylist,
      setDeckLayout,
      setWaveZoom,
      saveWaveZoom,
      resetWaveZoom,
      recallWaveZoom,
      loadTrackToDeck,
      loadLoopToDeck,
      cloneDeck,
      togglePlay,
      stutterStart,
      stutterEnd,
      stopDeck,
      seekDeck,
      fireCue,
      cueHoldStart,
      cueHoldEnd,
      setPitch,
      setPitchRange,
      toggleKeyLock,
      syncDeck,
      setChannel,
      setEQ,
      toggleStem,
      clearStems,
      setPadMode,
      setPlayMode,
      setCueMode,
      setCustomButton,
      fireCustomButton,
      setFxSlot,
      setFxStrength,
      triggerHotCue,
      clearHotCue,
      toggleLoop,
      setLoopBeats,
      stepLoopBar,
      setLoopIn,
      setLoopOut,
      rollLoopStart,
      rollLoopEnd,
      saveLoopToBank,
      loadLoopFromBank,
      setBeatgridAnchor,
      toggleCensor,
      toggleReverse,
      toggleSlipRoll,
      setMonitor,
      setFluidGrid,
      setTrackLyrics,
      clearLyrics,
      toggleSandbox,
      toggleLimiter,
      duckMusic,
      setCrossfader,
      setMasterVolume,
      setVideoTransition,
      setVideoFx,
      setVideoCrossfader,
      toggleVideoLink,
      setScratchBeatlock,
      setScratchMuteReverse,
      toggleAutomix,
      toggleRecording,
    ],
  );

  return <ConsoleContext.Provider value={value}>{children}</ConsoleContext.Provider>;
}

/** Hook di accesso alla consolle. */
export function useConsole(): ConsoleContextValue {
  const ctx = useContext(ConsoleContext);
  if (!ctx) throw new Error('useConsole deve essere usato dentro ConsoleProvider');
  return ctx;
}