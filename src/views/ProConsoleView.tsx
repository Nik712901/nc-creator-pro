import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ProDeck from '@/components/pro/ProDeck';
import MiniDeck from '@/components/pro/MiniDeck';
import ProMixer, { DECK_ACCENTS } from '@/components/pro/ProMixer';
import WaveformRow from '@/components/pro/WaveformRow';
import TrackBrowser from '@/components/pro/TrackBrowser';
import SamplerPanel from '@/components/pro/SamplerPanel';
import VideoOutWindow from '@/components/pro/VideoOutWindow';
import VideoCommandPanel, { type VideoCommandAction } from '@/components/pro/VideoCommandPanel';
import VideoPreview from '@/components/pro/VideoPreview';
import VideoDeckScreen from '@/components/pro/VideoDeckScreen';
import BpmPoiEditor from '@/components/pro/BpmPoiEditor';
import AutoFitStage from '@/components/layout/AutoFitStage';
import EQ10Panel from '@/components/pro/EQ10Panel';
import PianoSynthBar from '@/components/pro/PianoSynthBar';
import AiCopilotBar from '@/components/pro/AiCopilotBar';
import ConsoleDock, { type DockTab } from '@/components/pro/ConsoleDock';
import { FullBrowser } from '@/components/pro/BrowserContent';
import VocalPanel from '@/components/pro/VocalPanel';
import TouchConsole from '@/components/touch/TouchConsole';
import StarterView from '@/components/touch/StarterView';
import ClassicProView from '@/components/touch/ClassicProView';
import Modal from '@/components/common/Modal';
import { useDJEngine } from '@/context/DJEngineContext';
import { useProject } from '@/context/ProjectContext';
import { useInterfaceMode } from '@/context/InterfaceModeContext';
import { usePerformanceMode } from '@/context/PerformanceModeContext';
import { setDeckTitles } from '@/utils/deckTitleStore';
import { useMasterVolume } from '@/context/MasterVolumeContext';
import { useBreakpoint } from '@/hooks/useMediaQuery';
import { createLibraryTrack, suggestCompatibleTrack } from '@/utils/library';
import { NEUTRAL_EQ10 } from '@/utils/eq';
import { getVocalSettings, replaceVocalSettings } from '@/engine/vocalSettingsStore';
import type { NCProjectFile } from '@/utils/projectFile';
import { WavRecorder, downloadBlob } from '@/engine/WavRecorder';
import { cn } from '@/utils/cn';
import type {
  AIDjVibe,
  DeckKey,
  DeckTrack,
  LibraryTrack,
  POI,
  ProDeckState,
  TransitionMode,
  VideoTransition,
} from '@/types';

const ALL_DECKS: DeckKey[] = ['A', 'B', 'C', 'D'];
const FALLBACK_BPM = 128;
const NEUTRAL_EQ = { low: 12, mid: 12, high: 12 };
/** Diametro JogWheel: 240px su 2 Deck, 130px su 4 Deck (default PIATTI 100%). */
const JOG_SIZE_4_DECK = 110;
const JOG_SIZE_2_DECK = 240;

function createDeckState(): ProDeckState {
  return {
    isPlaying: false,
    isCue: false,
    pitch: 0,
    volume: 85,
    gain: 50,
    eq: { ...NEUTRAL_EQ },
    eq10: [...NEUTRAL_EQ10],
    filter: 0,
    fx: [0, 0, 0],
    cueOffset: 0,
    loopIn: null,
    loopOut: null,
    isLooping: false,
    loopBeats: 4,
    hotCues: Array.from({ length: 8 }, () => null),
    padMode: 'cue',
    jogMode: 'vinyl',
    monitor: false,
    stems: { vocal: true, instr: true, bass: true, kick: true, hihat: true },
    preTrig: false,
  };
}

const INITIAL_DECK_STATES: Record<DeckKey, ProDeckState> = {
  A: createDeckState(),
  B: createDeckState(),
  C: createDeckState(),
  D: createDeckState(),
};

const INITIAL_TRACKS: Record<DeckKey, DeckTrack | null> = {
  A: null,
  B: null,
  C: null,
  D: null,
};

const INITIAL_LOADING: Record<DeckKey, boolean> = { A: false, B: false, C: false, D: false };

interface ProConsoleViewProps {
  layout: '2' | '4';
  video?: boolean;
  automix?: boolean;
}

export default function ProConsoleView({ layout, video = false, automix = false }: ProConsoleViewProps) {
  const engine = useDJEngine();
  const project = useProject();
  const { isFullConsole } = useBreakpoint();
  const { resolved, deviceClass } = useInterfaceMode();
  const { mode } = usePerformanceMode();
  const { volume: masterVolume, setVolume: setMasterVolume } = useMasterVolume();
  const is4Deck = layout === '4';
  const activeKeys = useMemo<DeckKey[]>(() => (is4Deck ? ALL_DECKS : ['A', 'B']), [is4Deck]);

  const [deckStates, setDeckStates] = useState<Record<DeckKey, ProDeckState>>(INITIAL_DECK_STATES);
  const [tracks, setTracks] = useState<Record<DeckKey, DeckTrack | null>>(INITIAL_TRACKS);
  const [loadingDecks, setLoadingDecks] = useState<Record<DeckKey, boolean>>(INITIAL_LOADING);
  const [library, setLibrary] = useState<LibraryTrack[]>([]);
  const [targetDeck, setTargetDeck] = useState<DeckKey>('A');
  const [crossfader, setCrossfader] = useState(0);
  const [videoCrossfader, setVideoCrossfader] = useState(0);
  const [videoTransition, setVideoTransition] = useState<VideoTransition>('dissolve');
  const [bpmEditorDeck, setBpmEditorDeck] = useState<DeckKey | null>(null);
  const [videoOutOpen, setVideoOutOpen] = useState(false);
  const [videoPositions, setVideoPositions] = useState<Record<DeckKey, number>>({ A: 0, B: 0, C: 0, D: 0 });
  const [bpmOverrides, setBpmOverrides] = useState<Partial<Record<DeckKey, number>>>({});
  const [micLevel, setMicLevel] = useState(60);
  const [vocalDelay, setVocalDelay] = useState(25);
  const [vocalReverb, setVocalReverb] = useState(30);
  const [harmonizer, setHarmonizer] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [browserOpen, setBrowserOpen] = useState(false);
  const [browserPreset, setBrowserPreset] = useState<{ tab?: 'recenti' | 'brani' | 'artisti' | 'album' | 'cartelle' | 'playlist'; playlist?: string } | null>(null);
  const [eqOpen, setEqOpen] = useState(false);
  const [vocalOpen, setVocalOpen] = useState(false);
  const [eqDeck, setEqDeck] = useState<DeckKey>('A');
  // Scheda attiva della dock inferiore: AUTOMIX apre direttamente l'AI auto-mix.
  const [dockTab, setDockTab] = useState<DockTab>(automix ? 'ai' : 'library');
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [aiDjEnabled, setAiDjEnabled] = useState(false);
  const [vibe, setVibe] = useState<AIDjVibe>('party');
  const [transitionMode, setTransitionMode] = useState<TransitionMode>('bass-swap');
  const [transitionBeats, setTransitionBeats] = useState<8 | 16>(8);
  const [transitionProgress, setTransitionProgress] = useState(0);
  const recorderRef = useRef<WavRecorder | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const crossfaderRef = useRef(crossfader);
  crossfaderRef.current = crossfader;
  const autoMixTimerRef = useRef<number | null>(null);
  const handleAutoMixRef = useRef<() => void>(() => {});
  const transitionIdRef = useRef(0);

  const deckStatesRef = useRef(deckStates);
  const tracksRef = useRef(tracks);
  deckStatesRef.current = deckStates;
  tracksRef.current = tracks;

  useEffect(() => {
    ALL_DECKS.forEach((deckKey) => {
      engine.setVolume(deckKey, 85);
      engine.setChannelGain(deckKey, 50);
      engine.setEQ(deckKey, NEUTRAL_EQ);
      engine.setEQ10(deckKey, NEUTRAL_EQ10);
      engine.setFilter(deckKey, 0);
    });
  }, [engine]);

  // Il TopBar touch mostra i titoli dei deck A/B senza conoscere lo stato
  // interno di questa vista.
  useEffect(() => {
    setDeckTitles({
      A: tracks.A?.title ?? null,
      B: tracks.B?.title ?? null,
      C: tracks.C?.title ?? null,
      D: tracks.D?.title ?? null,
    });
  }, [tracks]);

  // La vista AUTOMIX apre la scheda AI AUTO-MIX della dock.
  useEffect(() => {
    if (automix) setDockTab('ai');
  }, [automix]);

  // Quando si torna a 2 deck, ferma i deck C/D per evitare audio fantasma.
  useEffect(() => {
    if (is4Deck) return;
    (['C', 'D'] as DeckKey[]).forEach((deckKey) => engine.pause(deckKey));
    setDeckStates((prev) => ({
      ...prev,
      C: prev.C.isPlaying ? { ...prev.C, isPlaying: false } : prev.C,
      D: prev.D.isPlaying ? { ...prev.D, isPlaying: false } : prev.D,
    }));
  }, [is4Deck, engine]);

  // Su laptop/tablet (sotto i 1440px) i due pannelli non possono stare aperti
  // insieme senza schiacciare i piatti: aprendone uno si richiude l'altro.
  useEffect(() => {
    return () => {
      ALL_DECKS.forEach((deckKey) => engine.pause(deckKey));
    };
  }, [engine]);

  const handleDeckChange = useCallback(
    (deckKey: DeckKey, patch: Partial<ProDeckState>) => {
      setDeckStates((prev) => ({
        ...prev,
        [deckKey]: { ...prev[deckKey], ...patch },
      }));

      if (patch.volume !== undefined) engine.setVolume(deckKey, patch.volume);
      if (patch.gain !== undefined) engine.setChannelGain(deckKey, patch.gain);
      if (patch.eq) engine.setEQ(deckKey, patch.eq);
      if (patch.eq10) engine.setEQ10(deckKey, patch.eq10);
      if (patch.monitor !== undefined) engine.setMonitor(deckKey, patch.monitor);
      if (patch.filter !== undefined) engine.setFilter(deckKey, patch.filter);
      if (patch.fx) {
        engine.setFX(deckKey, 0, patch.fx[0]);
        engine.setFX(deckKey, 1, patch.fx[1]);
        engine.setFX(deckKey, 2, patch.fx[2]);
      }
      if (patch.pitch !== undefined) engine.setRate(deckKey, 1 + patch.pitch / 100);
    },
    [engine],
  );

  const handleSync = useCallback(
    (deckKey: DeckKey) => {
      const current = deckStatesRef.current;
      const currentTracks = tracksRef.current;
      const reference =
        activeKeys.find((key) => key !== deckKey && current[key].isPlaying) ??
        activeKeys.find((key) => key !== deckKey && currentTracks[key] !== null);

      if (!reference) return;

      const referenceBpm =
        (currentTracks[reference]?.bpm ?? FALLBACK_BPM) * (1 + current[reference].pitch / 100);
      const ownBpm = currentTracks[deckKey]?.bpm ?? FALLBACK_BPM;
      const pitch = Math.max(-16, Math.min(16, (referenceBpm / ownBpm - 1) * 100));
      handleDeckChange(deckKey, { pitch: Math.round(pitch * 10) / 10 });
    },
    [activeKeys, handleDeckChange],
  );

  const handlePhraseSync = useCallback(
    (deckKey: DeckKey) => {
      // Prima allinea il tempo come SYNC, poi riallinea la fase di frase (8 battute).
      handleSync(deckKey);
      const current = deckStatesRef.current;
      const currentTracks = tracksRef.current;
      const reference =
        activeKeys.find((key) => key !== deckKey && current[key].isPlaying) ??
        activeKeys.find((key) => key !== deckKey && currentTracks[key] !== null);
      if (!reference) return;

      const refTrack = currentTracks[reference];
      const refBaseBpm = refTrack?.bpm ?? FALLBACK_BPM;
      const refBpm = refBaseBpm * (1 + current[reference].pitch / 100);
      // Dopo il sync il pitch del deck e' stato aggiornato: usa il bpm di riferimento.
      const ownBpm = refBpm;
      const refPos = engine.getPosition(reference);
      const ownPos = engine.getPosition(deckKey);
      const refBeatSec = 60 / Math.max(1, refBpm);
      const ownBeatSec = 60 / Math.max(1, ownBpm);
      const phraseBeats = 32; // 8 bars (frase musicale standard)

      const refPhase = ((refPos / refBeatSec) % phraseBeats + phraseBeats) % phraseBeats;
      const ownPhase = ((ownPos / ownBeatSec) % phraseBeats + phraseBeats) % phraseBeats;
      let deltaBeats = refPhase - ownPhase;
      // scegli l'allineamento piu' vicino (avanti o indietro)
      if (deltaBeats > phraseBeats / 2) deltaBeats -= phraseBeats;
      if (deltaBeats < -phraseBeats / 2) deltaBeats += phraseBeats;
      const target = ownPos + deltaBeats * ownBeatSec;
      if (Number.isFinite(target)) {
        engine.seek(deckKey, Math.max(0, target));
      }
    },
    [activeKeys, engine, handleSync],
  );

  const handleKeyShift = useCallback(
    (deckKey: DeckKey, semitones: number) => {
      handleDeckChange(deckKey, {
        pitch: Math.max(-48, Math.min(48, (deckStatesRef.current[deckKey]?.pitch ?? 0) + semitones * 100)),
      });
    },
    [handleDeckChange],
  );

  const handleSpeedAdjust = useCallback(
    (deckKey: DeckKey, direction: 'up' | 'down') => {
      const rate =
        direction === 'up'
          ? Math.min(4, (1 + (deckStatesRef.current[deckKey]?.pitch ?? 0) / 100) * 1.05)
          : Math.max(0.25, (1 + (deckStatesRef.current[deckKey]?.pitch ?? 0) / 100) / 1.05);
      handleDeckChange(deckKey, { pitch: Math.round((rate * 100 - 100) * 10) / 10 });
    },
    [handleDeckChange],
  );

  const handleMicChange = useCallback((_deckKey: DeckKey, value: number) => {
    setMicLevel(value);
  }, []);

  const handleVocalDelayChange = useCallback(
    (deckKey: DeckKey, value: number) => {
      setVocalDelay(value);
      engine.setEchoStrength(deckKey, value);
    },
    [engine],
  );

  const handleVocalReverbChange = useCallback(
    (deckKey: DeckKey, value: number) => {
      setVocalReverb(value);
      engine.setReverb(deckKey, value, 50, false);
    },
    [engine],
  );

  const handleHarmonizerChange = useCallback((_deckKey: DeckKey, value: boolean) => {
    setHarmonizer(value);
  }, []);

  const handleOpenVideoOut = useCallback(() => {
    setVideoOutOpen(true);
  }, []);

  // Il pannello Impostazioni & Connettività può aprire lo schermo esterno
  // Karaoke/Video senza conoscere lo stato locale di questa vista.
  useEffect(() => {
    const openVideoOut = () => setVideoOutOpen(true);
    window.addEventListener('nc:open-video-out', openVideoOut);
    return () => window.removeEventListener('nc:open-video-out', openVideoOut);
  }, []);

  useEffect(() => {
    if (!video || is4Deck) return;
    const id = window.setInterval(() => {
      setVideoPositions({
        A: engine.getPosition('A'),
        B: engine.getPosition('B'),
        C: engine.getPosition('C'),
        D: engine.getPosition('D'),
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [video, is4Deck, engine]);

  const handleVocalMute = useCallback(
    (deckKey: DeckKey) => {
      const current = deckStatesRef.current[deckKey];
      handleDeckChange(deckKey, { stems: { ...current.stems, vocal: !current.stems.vocal } });
    },
    [handleDeckChange],
  );

  const handleCueControl = useCallback(
    async (deckKey: DeckKey) => {
      const current = deckStatesRef.current[deckKey];
      if (!current.isCue) {
        const cuePoint = engine.getPosition(deckKey);
        engine.setCuePoint(deckKey, cuePoint);
        handleDeckChange(deckKey, { isCue: true, cueOffset: cuePoint });
        if (!current.isPlaying && engine.getDuration(deckKey) > 0) {
          engine.seek(deckKey, cuePoint);
          const started = await engine.play(deckKey);
          if (started) handleDeckChange(deckKey, { isPlaying: true });
        }
      } else {
        const cuePoint = engine.getCuePoint(deckKey);
        handleDeckChange(deckKey, { isCue: false });
        if (current.isPlaying) {
          engine.seek(deckKey, cuePoint);
          await engine.unlock();
        }
      }
    },
    [engine, handleDeckChange],
  );

  const handleVideoCommand = useCallback(
    async (deckKey: DeckKey, action: VideoCommandAction) => {
      if (action === 'autoMix') {
        handleAutoMixRef.current();
        return;
      }
      const current = deckStatesRef.current[deckKey];
      if (action === 'play') {
        if (current.isPlaying) {
          engine.pause(deckKey);
          handleDeckChange(deckKey, { isPlaying: false });
        } else if (engine.getDuration(deckKey) > 0) {
          const started = await engine.play(deckKey);
          if (started) handleDeckChange(deckKey, { isPlaying: true });
        }
      } else if (action === 'pause') {
        engine.pause(deckKey);
        handleDeckChange(deckKey, { isPlaying: false });
      } else if (action === 'stop') {
        engine.stop(deckKey);
        handleDeckChange(deckKey, { isPlaying: false, isCue: false });
      } else if (action === 'cue') {
        await handleCueControl(deckKey);
      } else if (action === 'sync') {
        handleSync(deckKey);
      } else if (action.startsWith('back')) {
        // Salta all'indietro di N beat (⏮ −4X, ⏪ −2X, ◀ INDIETRO).
        const beats = Number(action.replace('back', ''));
        const beatSeconds = 60 / Math.max(1, engine.getBpm(deckKey) || 128);
        const target = Math.max(0, engine.getPosition(deckKey) - beats * beatSeconds);
        engine.seek(deckKey, target);
        if (!deckStatesRef.current[deckKey].isPlaying && engine.getDuration(deckKey) > 0) {
          const started = await engine.play(deckKey);
          if (started) handleDeckChange(deckKey, { isPlaying: true, isCue: false });
        }
      } else if (action.startsWith('fwd')) {
        // Salta in avanti di N beat (▶ AVANTI, ⏩ +2X, ⏭ +4X).
        const beats = Number(action.replace('fwd', ''));
        const beatSeconds = 60 / Math.max(1, engine.getBpm(deckKey) || 128);
        const duration = engine.getDuration(deckKey);
        const target = Math.min(Math.max(0, duration || engine.getPosition(deckKey)), engine.getPosition(deckKey) + beats * beatSeconds);
        engine.seek(deckKey, target);
        if (!deckStatesRef.current[deckKey].isPlaying && engine.getDuration(deckKey) > 0) {
          const started = await engine.play(deckKey);
          if (started) handleDeckChange(deckKey, { isPlaying: true, isCue: false });
        }
      }
    },
    [engine, handleCueControl, handleDeckChange, handleSync],
  );

  const handleVideoCuePad = useCallback(
    (deckKey: DeckKey, index: number) => {
      const track = tracksRef.current[deckKey];
      const bpm = bpmOverrides[deckKey] ?? (track?.bpm ?? FALLBACK_BPM) * (1 + deckStatesRef.current[deckKey].pitch / 100);
      const beatSeconds = 60 / Math.max(1, bpm);
      const cuePoint = Math.max(0, engine.getPosition(deckKey) + index * beatSeconds);
      engine.setCuePoint(deckKey, cuePoint);
      handleDeckChange(deckKey, { isCue: true, cueOffset: cuePoint });
      if (!deckStatesRef.current[deckKey].isPlaying && engine.getDuration(deckKey) > 0) {
        void engine.play(deckKey).then((started) => {
          if (started) handleDeckChange(deckKey, { isPlaying: true });
        });
      }
    },
    [engine, handleDeckChange, bpmOverrides],
  );

  const handleCrossfaderChange = useCallback(
    (value: number) => {
      setCrossfader(value);
      engine.setCrossfader(value);
    },
    [engine],
  );

  const handleMasterVolumeChange = useCallback(
    (value: number) => {
      setMasterVolume(value);
    },
    [setMasterVolume],
  );

  const handleBpmPoiSave = useCallback(
    (deckKey: DeckKey, bpm: number, pois: POI[]) => {
      const next = { ...bpmOverrides };
      next[deckKey] = bpm;
      setBpmOverrides(next);
      // BPM applicato al deck (pitch coerente con la nuova cadenza)
      const baseBpm = tracks[deckKey]?.bpm ?? FALLBACK_BPM;
      const pitch = Math.round(((bpm / baseBpm) - 1) * 1000) / 10;
      handleDeckChange(deckKey, { pitch });
      console.info(`Deck ${deckKey} aggiornato: BPM ${bpm} - POI salvate`, pois);
    },
    [handleDeckChange, tracks, bpmOverrides],
  );

  const handleEQChange = useCallback(
    (deckKey: DeckKey, gains: number[]) => {
      handleDeckChange(deckKey, { eq10: [...gains] });
    },
    [handleDeckChange],
  );

  const handleToggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]));
  }, []);

  const handleAutoMix = useCallback(() => {
    const leftDeck: DeckKey = 'A';
    const rightDeck: DeckKey = 'B';
    const leftState = deckStatesRef.current[leftDeck];
    const rightState = deckStatesRef.current[rightDeck];
    const leftBase = tracksRef.current[leftDeck]?.bpm ?? FALLBACK_BPM;
    const rightBase = tracksRef.current[rightDeck]?.bpm ?? FALLBACK_BPM;
    const leftBpm = leftBase * (1 + leftState.pitch / 100);
    const rightBpm = rightBase * (1 + rightState.pitch / 100);
    const targetBpm = Math.max(40, Math.min(240, (leftBpm + rightBpm) / 2));
    handleDeckChange(leftDeck, { pitch: Math.round(((targetBpm / leftBase) - 1) * 1000) / 10 });
    handleDeckChange(rightDeck, { pitch: Math.round(((targetBpm / rightBase) - 1) * 1000) / 10 });

    // Scegli il deck uscente (quello attualmente udibile) in base al crossfader.
    const outgoing: DeckKey = crossfaderRef.current >= 0 ? rightDeck : leftDeck;
    const incoming: DeckKey = outgoing === leftDeck ? rightDeck : leftDeck;

    // Effetto di transizione coerente con la modalità scelta nell'AI DJ panel.
    if (transitionMode === 'filter') {
      engine.setFilter(outgoing, 62);
      engine.setFilter(incoming, 0);
    } else if (transitionMode === 'echo') {
      engine.setEchoStrength(outgoing, 60);
      engine.setReverb(outgoing, 38, 55, false);
    } else {
      engine.setEQ(outgoing, { ...deckStatesRef.current[outgoing].eq, low: 0 });
      engine.setEQ(incoming, { ...deckStatesRef.current[incoming].eq, low: 16 });
    }

    const startValue = crossfaderRef.current;
    const endValue = startValue < 0 ? 1 : -1;
    const seconds = Math.max(1, (transitionBeats * 60) / Math.max(targetBpm, 1));
    const durationMs = seconds * 1000;
    const startAt = performance.now();
    const transitionId = ++transitionIdRef.current;
    setTransitionProgress(0);

    const finish = () => {
      if (transitionIdRef.current !== transitionId) return;
      engine.setFilter(leftDeck, 0);
      engine.setFilter(rightDeck, 0);
      engine.setEchoStrength(leftDeck, 0);
      engine.setEchoStrength(rightDeck, 0);
      engine.setEQ(leftDeck, deckStatesRef.current[leftDeck].eq);
      engine.setEQ(rightDeck, deckStatesRef.current[rightDeck].eq);
      window.setTimeout(() => {
        if (transitionIdRef.current === transitionId) setTransitionProgress(0);
      }, 700);
    };

    const step = () => {
      if (transitionIdRef.current !== transitionId) return;
      const t = (performance.now() - startAt) / durationMs;
      const eased = t >= 1 ? 1 : t <= 0 ? 0 : t * t * (3 - 2 * t);
      const value = startValue + (endValue - startValue) * eased;
      handleCrossfaderChange(Math.round(value * 100) / 100);
      setTransitionProgress(Math.min(1, Math.max(0, eased)));
      if (t < 1) autoMixTimerRef.current = window.setTimeout(step, 60);
      else finish();
    };
    window.clearTimeout(autoMixTimerRef.current ?? undefined);
    autoMixTimerRef.current = window.setTimeout(step, 60);
  }, [
    engine,
    handleCrossfaderChange,
    handleDeckChange,
    transitionMode,
    transitionBeats,
  ]);
  handleAutoMixRef.current = handleAutoMix;

  const loadTrack = useCallback(
    async (deckKey: DeckKey, track: LibraryTrack) => {
      setLoadingDecks((prev) => ({ ...prev, [deckKey]: true }));
      try {
        await engine.loadFile(deckKey, track.file);
        const state = deckStatesRef.current[deckKey];
        engine.setVolume(deckKey, state.volume);
        engine.setChannelGain(deckKey, state.gain);
        engine.setEQ(deckKey, state.eq);
        engine.setFilter(deckKey, state.filter);
        engine.setFX(deckKey, 0, state.fx[0]);
        engine.setFX(deckKey, 1, state.fx[1]);
        engine.setFX(deckKey, 2, state.fx[2]);
        engine.setRate(deckKey, 1);
        engine.setLoop(deckKey, null, null, false);

        setTracks((prev) => ({
          ...prev,
          [deckKey]: {
            title: track.title,
            duration: engine.getDuration(deckKey),
            bpm: track.bpm,
            key: track.key,
          },
        }));
        setDeckStates((prev) => ({
          ...prev,
          [deckKey]: {
            ...prev[deckKey],
            isPlaying: false,
            isCue: false,
            pitch: 0,
            cueOffset: 0,
            loopIn: null,
            loopOut: null,
            isLooping: false,
            loopBeats: 4,
            hotCues: Array.from({ length: 8 }, () => null),
            eq10: [...NEUTRAL_EQ10],
            monitor: false,
          },
        }));
        setTargetDeck(deckKey);
      } catch (error) {
        console.error(`Impossibile decodificare "${track.title}"`, error);
      } finally {
        setLoadingDecks((prev) => ({ ...prev, [deckKey]: false }));
      }
    },
    [engine],
  );

  const handleAddFiles = useCallback(async (files: File[]) => {
    const parsed = await Promise.all(files.map((file) => createLibraryTrack(file)));
    setLibrary((prev) => {
      const existing = new Set(prev.map((track) => track.id));
      return [...prev, ...parsed.filter((track) => !existing.has(track.id))];
    });
  }, []);

  const handleOpenLibrary = useCallback(() => {
    setBrowserPreset({ tab: 'brani' });
    setBrowserOpen(true);
  }, []);

  const handleOpenFavorites = useCallback(() => {
    setBrowserPreset({ tab: 'playlist', playlist: 'Preferiti' });
    setBrowserOpen(true);
  }, []);

  const handleSuggestTrack = useCallback(() => {
    const sourceDeck =
      activeKeys.find((k) => deckStatesRef.current[k].isPlaying && tracksRef.current[k]) ??
      activeKeys.find((k) => tracksRef.current[k]) ??
      activeKeys[0] ??
      'A';
    const sourceTrack = tracksRef.current[sourceDeck];
    const sourceBpm = sourceTrack
      ? sourceTrack.bpm * (1 + deckStatesRef.current[sourceDeck].pitch / 100)
      : FALLBACK_BPM;
    const sourceKey = sourceTrack?.key ?? '08A';
    const loadedTitles = new Set(
      activeKeys
        .map((k) => tracksRef.current[k]?.title)
        .filter((t): t is string => Boolean(t)),
    );
    const suggestion = suggestCompatibleTrack(
      { bpm: sourceBpm, key: sourceKey },
      library,
      new Set(library.filter((t) => loadedTitles.has(t.title)).map((t) => t.id)),
    );
    if (!suggestion) return;
    const freeDeck =
      activeKeys.find((k) => !tracksRef.current[k]) ??
      activeKeys.find((k) => !deckStatesRef.current[k].isPlaying && k !== sourceDeck) ??
      activeKeys.find((k) => k !== sourceDeck) ??
      sourceDeck;
    void loadTrack(freeDeck, suggestion.track);
  }, [activeKeys, library, loadTrack]);

  const handleLoadFromFile = useCallback(
    async (deckKey: DeckKey, file: File) => {
      const track = await createLibraryTrack(file);
      setLibrary((prev) => (prev.some((item) => item.id === track.id) ? prev : [...prev, track]));
      await loadTrack(deckKey, track);
    },
    [loadTrack],
  );

  // Timer live della registrazione REC (00:00 in alto al centro).
  useEffect(() => {
    if (!recording) return;
    const interval = window.setInterval(() => setRecordSeconds((value) => value + 0.1), 100);
    return () => window.clearInterval(interval);
  }, [recording]);

  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      recorderRef.current = null;
      window.clearTimeout(autoMixTimerRef.current ?? undefined);
    };
  }, []);

  const handleToggleRecord = useCallback(() => {
    if (!recording) {
      if (!recorderRef.current) recorderRef.current = new WavRecorder(engine);
      recorderRef.current.start();
      setRecordSeconds(0);
      setRecording(true);
      return;
    }
    const blob = recorderRef.current?.stop() ?? null;
    setRecording(false);
    if (blob) {
      downloadBlob(blob, `NC-CREATOR-PRO-MIX-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.wav`);
    }
  }, [engine, recording]);

  const handleTakeOver = useCallback(() => {
    transitionIdRef.current += 1;
    window.clearTimeout(autoMixTimerRef.current ?? undefined);
    setAiDjEnabled(false);
    setTransitionProgress(0);
  }, []);

  const handleAiDjToggle = useCallback(() => {
    setAiDjEnabled((current) => {
      if (current) {
        transitionIdRef.current += 1;
        window.clearTimeout(autoMixTimerRef.current ?? undefined);
        setTransitionProgress(0);
      }
      return !current;
    });
  }, []);

  /** Applica al motore audio lo stato di un deck (usato dal caricamento progetto). */
  const applyDeckStateToEngine = useCallback(
    (deckKey: DeckKey, state: ProDeckState) => {
      engine.setVolume(deckKey, state.volume);
      engine.setChannelGain(deckKey, state.gain);
      engine.setEQ(deckKey, state.eq);
      engine.setEQ10(deckKey, state.eq10);
      engine.setFilter(deckKey, state.filter);
      engine.setMonitor(deckKey, state.monitor);
      engine.setFX(deckKey, 0, state.fx[0]);
      engine.setFX(deckKey, 1, state.fx[1]);
      engine.setFX(deckKey, 2, state.fx[2]);
      engine.setRate(deckKey, 1 + state.pitch / 100);
    },
    [engine],
  );

  const buildProject = useCallback(
    (): NCProjectFile => ({
      format: 'ncpro',
      version: 1,
      savedAt: new Date().toISOString(),
      layout: is4Deck ? '4' : '2',
      tracks,
      deckStates,
      bpmOverrides,
      crossfader,
      masterVolume,
      favorites,
      videoTransition,
      vocal: getVocalSettings(),
    }),
    [is4Deck, tracks, deckStates, bpmOverrides, crossfader, masterVolume, favorites, videoTransition],
  );

  const applyProject = useCallback(
    (incoming: NCProjectFile) => {
      if (incoming.deckStates) {
        const next = { ...deckStatesRef.current };
        (Object.keys(incoming.deckStates) as DeckKey[]).forEach((deckKey) => {
          const saved = incoming.deckStates?.[deckKey];
          if (!saved) return;
          next[deckKey] = { ...deckStatesRef.current[deckKey], ...saved };
          applyDeckStateToEngine(deckKey, next[deckKey]);
        });
        deckStatesRef.current = next;
        setDeckStates(next);
      }
      if (incoming.tracks) {
        const nextTracks = { ...tracksRef.current };
        (Object.keys(incoming.tracks) as DeckKey[]).forEach((deckKey) => {
          const saved = incoming.tracks?.[deckKey];
          if (saved !== undefined) nextTracks[deckKey] = saved;
        });
        tracksRef.current = nextTracks;
        setTracks(nextTracks);
      }
      if (incoming.bpmOverrides) setBpmOverrides({ ...incoming.bpmOverrides });
      if (typeof incoming.crossfader === 'number') {
        setCrossfader(incoming.crossfader);
        engine.setCrossfader(incoming.crossfader);
      }
      if (typeof incoming.masterVolume === 'number') {
        setMasterVolume(incoming.masterVolume);
        engine.setMasterVolume(incoming.masterVolume);
      }
      if (incoming.favorites) setFavorites([...incoming.favorites]);
      if (incoming.videoTransition) setVideoTransition(incoming.videoTransition);
      replaceVocalSettings(incoming.vocal);
    },
    [applyDeckStateToEngine, engine],
  );

  // Collega SALVA / APRI del TopBar alla sessione corrente.
  useEffect(() => {
    return project.register({ getProject: buildProject, applyProject });
  }, [project, buildProject, applyProject]);

  const bpmFor = (deckKey: DeckKey) =>
    bpmOverrides[deckKey] ?? (tracks[deckKey]?.bpm ?? FALLBACK_BPM) * (1 + deckStates[deckKey].pitch / 100);

  // Key/BPM "live" per il pannello Vocal & Epic: preferisce il deck in play,
  // poi il primo deck con un brano caricato, infine il fallback 08A / 128 BPM.
  const performanceDeck =
    activeKeys.find((deckKey) => deckStates[deckKey].isPlaying && tracks[deckKey] !== null) ??
    activeKeys.find((deckKey) => tracks[deckKey] !== null) ??
    activeKeys[0] ??
    'A';
  const performanceKey = tracks[performanceDeck]?.key ?? '08A';
  const performanceBpm = bpmFor(performanceDeck);
  const loadedTitles = new Set(
    activeKeys.map((k) => tracks[k]?.title).filter((t): t is string => Boolean(t)),
  );
  const aiSuggestion = suggestCompatibleTrack(
    { bpm: performanceBpm, key: performanceKey },
    library,
    new Set(library.filter((t) => loadedTitles.has(t.title)).map((t) => t.id)),
  );
  const aiAdvice = aiSuggestion
    ? `Consiglio AI: ${aiSuggestion.track.title} (${aiSuggestion.track.bpm.toFixed(0)} BPM · ${aiSuggestion.track.key}) · match ${Math.round(aiSuggestion.score * 100)}%`
    : `AI Live: analisi armonica su ${performanceKey} · ${performanceBpm.toFixed(1)} BPM`;

  // Deck comando attivo per il MASTER VIDEO OUT (crossfader video: -1 = A, +1 = B).
  const videoCommandDeck: DeckKey = videoCrossfader < 0 ? 'A' : 'B';

  const deckProps = (deckKey: DeckKey) => ({
    deckKey,
    accent: DECK_ACCENTS[deckKey],
    engine,
    state: deckStates[deckKey],
    track: tracks[deckKey],
    bpm: bpmFor(deckKey),
    onStateChange: handleDeckChange,
    onSync: handleSync,
    onPhraseSync: handlePhraseSync,
    onLoadFile: (file: File) => {
      void handleLoadFromFile(deckKey, file);
    },
    recording,
    recordSeconds,
    onToggleRecord: handleToggleRecord,
  });
  const waveformKeys: DeckKey[] = is4Deck ? ['A', 'B'] : activeKeys;
  const waveformStrip = (
    <div data-guide="waveforms" className="flex flex-col gap-[clamp(2px,0.4vh,4px)] shrink-0">
      {waveformKeys.map((deckKey) => (
        <WaveformRow
          key={deckKey}
          deckKey={deckKey}
          accent={DECK_ACCENTS[deckKey]}
          engine={engine}
          track={tracks[deckKey]}
          bpm={bpmFor(deckKey)}
          isPlaying={deckStates[deckKey].isPlaying}
          loading={loadingDecks[deckKey]}
          onOpenBpmPoi={(deckKey: DeckKey) => setBpmEditorDeck(deckKey)}
          loopIn={deckStates[deckKey].loopIn}
          loopOut={deckStates[deckKey].loopOut}
          isLooping={deckStates[deckKey].isLooping}
          onStateChange={handleDeckChange}
          className={
            is4Deck
              ? 'h-[clamp(30px,4.8vh,44px)]'
              : 'h-[clamp(54px,8.2vh,82px)]'
          }
        />
      ))}
    </div>
  );

  // Jog-wheel a piena dimensione: niente calcolo responsive che li restringe.
  const jogSizeLarge = JOG_SIZE_2_DECK;
  const jogSizeCompact = JOG_SIZE_4_DECK;

  // 4 DECK: dimensione piatto unica e sincronizzata (A===B===C===D) al pixel.
  const platterSizesRef = useRef<Partial<Record<DeckKey, number>>>({});
  const [uniformDiscSize, setUniformDiscSize] = useState(0);
  const recalcUniformDiscSize = useCallback(() => {
    const sizes = (['A', 'B', 'C', 'D'] as DeckKey[])
      .map((k) => platterSizesRef.current[k])
      .filter((v): v is number => typeof v === 'number' && v > 0);
    if (sizes.length === 0) return;
    const next = Math.min(...sizes);
    setUniformDiscSize((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
  }, []);
  const handlePlatterSize = useCallback(
    (deckKey: DeckKey, size: number) => {
      platterSizesRef.current[deckKey] = size;
      recalcUniformDiscSize();
    },
    [recalcUniformDiscSize],
  );
  useEffect(() => {
    if (!is4Deck) {
      platterSizesRef.current = {};
      setUniformDiscSize(0);
      return;
    }
    const recalc = () => recalcUniformDiscSize();
    const schedule = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(recalc);
      });
    };
    schedule();
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('resize', schedule);
    };
  }, [is4Deck, recalcUniformDiscSize]);

  const mixer = (
    <ProMixer
      engine={engine}
      deckKeys={activeKeys}
      states={deckStates}
      crossfader={crossfader}
      masterVolume={masterVolume}
      onChannelChange={handleDeckChange}
      onCrossfaderChange={handleCrossfaderChange}
      onMasterVolumeChange={handleMasterVolumeChange}
      video={video}
      videoCrossfader={videoCrossfader}
      onVideoCrossfaderChange={setVideoCrossfader}
      videoTransition={videoTransition}
      onVideoTransitionChange={setVideoTransition}
      onOpenVideoOut={() => setVideoOutOpen(true)}
      onAutoMix={handleAutoMix}
      slim={isFullConsole}
      className={cn(isFullConsole ? 'h-full w-full min-w-0' : 'min-h-[300px]')}
    />
  );

  const bottom = (
    <div
      className={cn(
        'shrink-0 flex',
        isFullConsole
          ? 'h-[clamp(104px,20vh,184px)] flex-row gap-[clamp(3px,0.5vw,6px)]'
          : 'flex-col gap-[clamp(4px,1vw,8px)]',
      )}
    >
      <TrackBrowser
        tracks={library}
        targetDeck={targetDeck}
        onTargetDeckChange={setTargetDeck}
        onAddFiles={(files) => {
          void handleAddFiles(files);
        }}
        onLoadTrack={(deckKey, track) => {
          void loadTrack(deckKey, track);
        }}
        onAutoMix={handleAutoMix}
        className={cn('flex-1 min-w-0', isFullConsole ? 'min-h-0' : 'min-h-[220px]')}
      />
      <SamplerPanel
        className={
          isFullConsole
            ? 'w-[clamp(220px,24vw,365px)] shrink-0'
            : 'min-h-[150px]'
        }
      />
    </div>
  );

  const overlays = (
    <>
      {/* Editor BPM / POI */}
      <BpmPoiEditor
        open={bpmEditorDeck !== null}
        deckKey={bpmEditorDeck ?? 'A'}
        bpm={bpmEditorDeck ? bpmFor(bpmEditorDeck) : bpmFor('A')}
        onClose={() => setBpmEditorDeck(null)}
        onSave={handleBpmPoiSave}
      />

      {/* Browser a tutto schermo */}
      <FullBrowser
        open={browserOpen}
        onClose={() => {
          setBrowserOpen(false);
          setBrowserPreset(null);
        }}
        initialTab={browserPreset?.tab}
        initialPlaylist={browserPreset?.playlist}
        tracks={library}
        deckKeys={activeKeys}
        targetDeck={targetDeck}
        onTargetDeckChange={setTargetDeck}
        onLoadTrack={(deckKey, track) => {
          void loadTrack(deckKey, track);
        }}
        favorites={favorites}
        onToggleFavorite={handleToggleFavorite}
        onAddFiles={(files) => {
          void handleAddFiles(files);
        }}
      />

      {/* EQ 10-BAND in modale */}
      <Modal open={eqOpen} onClose={() => setEqOpen(false)} title="🎚️ EQ 10-BAND">
        <EQ10Panel
          deckKeys={activeKeys}
          activeDeck={eqDeck}
          onActiveDeckChange={setEqDeck}
          states={deckStates}
          onEQChange={handleEQChange}
        />
      </Modal>

      {/* VOCAL & EPIC SOUND DESIGN in modale */}
      <Modal open={vocalOpen} onClose={() => setVocalOpen(false)} title="🌌 VOCAL & EPIC SOUND DESIGN" className="max-w-2xl">
        <VocalPanel musicalKey={performanceKey} bpm={performanceBpm} />
      </Modal>

      {/* Pop-out schermo esterno video */}
      <VideoOutWindow
        open={videoOutOpen}
        onClose={() => setVideoOutOpen(false)}
        title={tracks.A?.title ?? tracks.B?.title ?? null}
        transition={videoTransition}
      />
    </>
  );

  if (resolved === 'touch' && video) {
    return (
      <>
        <div className="touch-console h-full w-full overflow-y-auto overflow-x-hidden touch-manipulation">
          <div className="min-h-full flex flex-col gap-3 p-2 pb-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['A', 'B'] as DeckKey[]).map((deckKey) => (
                <div key={deckKey} data-deck={deckKey} className="deck-slot p-2 min-w-0 h-[clamp(240px,52vh,420px)]">
                  <VideoPreview
                    deckKey={deckKey}
                    accent={DECK_ACCENTS[deckKey]}
                    title={tracks[deckKey]?.title ?? null}
                    bpm={bpmFor(deckKey)}
                    onCuePad={(index) => handleVideoCuePad(deckKey, index)}
                    className="h-full"
                  />
                </div>
              ))}
            </div>
            <div data-console-part="mixer" className="deck-slot p-2 min-w-0">
              <VideoCommandPanel
                deckKey={videoCommandDeck}
                isPlaying={deckStates[videoCommandDeck].isPlaying}
                isCue={deckStates[videoCommandDeck].isCue}
                vocalMuted={Boolean(deckStates[videoCommandDeck].stems.vocal)}
                micLevel={micLevel}
                vocalDelay={vocalDelay}
                vocalReverb={vocalReverb}
                harmonizer={harmonizer}
                onCommand={handleVideoCommand}
                onKeyShift={handleKeyShift}
                onSpeedChange={handleSpeedAdjust}
                onVocalMute={handleVocalMute}
                onMicChange={handleMicChange}
                onVocalDelayChange={handleVocalDelayChange}
                onVocalReverbChange={handleVocalReverbChange}
                onHarmonizerChange={handleHarmonizerChange}
                onOpenVideoOut={handleOpenVideoOut}
                onAutoMix={handleAutoMix}
              />
            </div>
            <div className="min-w-0 overflow-x-auto rounded-xl">
              <PianoSynthBar className="shrink-0 min-w-[720px]" />
            </div>
          </div>
        </div>
        {overlays}
      </>
    );
  }

  if (resolved === 'touch') {
    const showStarter =
      mode === 'starter' ||
      (deviceClass === 'smartphone' && mode !== 'four-deck' && mode !== 'automix');
    const showClassic = mode === 'classic' || mode === 'sequencer' || mode === 'studio-desktop';

    if (showStarter) {
      return (
        <>
          <StarterView
            engine={engine}
            deckKeys={activeKeys}
            states={deckStates}
            tracks={tracks}
            bpmFor={bpmFor}
            onDeckChange={handleDeckChange}
            onSync={handleSync}
            crossfader={crossfader}
            onCrossfaderChange={handleCrossfaderChange}
          />
          {overlays}
        </>
      );
    }

    if (showClassic) {
      return (
        <>
          <ClassicProView
            engine={engine}
            deckKeys={activeKeys}
            states={deckStates}
            tracks={tracks}
            bpmFor={bpmFor}
            onDeckChange={handleDeckChange}
            onSync={handleSync}
            crossfader={crossfader}
            onCrossfaderChange={handleCrossfaderChange}
            masterVolume={masterVolume}
            onMasterVolumeChange={handleMasterVolumeChange}
          />
          {overlays}
        </>
      );
    }

    return (
      <>
        <TouchConsole
          engine={engine}
          deckKeys={activeKeys}
          states={deckStates}
          tracks={tracks}
          loadingDecks={loadingDecks}
          bpmFor={bpmFor}
          library={library}
          targetDeck={targetDeck}
          onTargetDeckChange={setTargetDeck}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          onDeckChange={handleDeckChange}
          onSync={handleSync}
          onPhraseSync={handlePhraseSync}
          onLoadTrack={(deckKey, track) => {
            void loadTrack(deckKey, track);
          }}
          onAddFiles={(files) => {
            void handleAddFiles(files);
          }}
          onLoadFile={(deckKey, file) => {
            void handleLoadFromFile(deckKey, file);
          }}
          onEQChange={handleEQChange}
          crossfader={crossfader}
          onCrossfaderChange={handleCrossfaderChange}
          masterVolume={masterVolume}
          onMasterVolumeChange={handleMasterVolumeChange}
          aiDjEnabled={aiDjEnabled}
          onAiDjToggle={handleAiDjToggle}
          vibe={vibe}
          onVibeChange={setVibe}
          transitionMode={transitionMode}
          onTransitionModeChange={setTransitionMode}
          transitionBeats={transitionBeats}
          onTransitionBeatsChange={setTransitionBeats}
          transitionProgress={transitionProgress}
          onMixNow={handleAutoMix}
          onTakeOver={handleTakeOver}
        />
        {overlays}
      </>
    );
  }

  if (!isFullConsole) {
    return (
      <>
        <div className="portrait-console h-full flex flex-col overflow-y-auto overscroll-contain">
          {waveformStrip}
          <div className="flex flex-col gap-[clamp(4px,1vw,8px)]">
            {activeKeys.map((deckKey) =>
              deckKey === 'C' || deckKey === 'D' ? (
                <MiniDeck key={deckKey} {...deckProps(deckKey)} className="h-[clamp(52px,8vh,64px)] shrink-0" />
              ) : (
                <ProDeck
                  key={deckKey}
                  {...deckProps(deckKey)}
                  video={video}
                  onOpenBpmPoi={(deckKey: DeckKey) => setBpmEditorDeck(deckKey)}
                  className="min-h-[360px]"
                />
              ),
            )}
            {mixer}
          </div>
          {bottom}
          <AiCopilotBar
            libraryCount={library.length}
            favoritesCount={favorites.length}
            advice={aiAdvice}
            onLibrary={handleOpenLibrary}
            onFavorites={handleOpenFavorites}
            onFolder={() => folderInputRef.current?.click()}
            onSuggest={handleSuggestTrack}
            className="shrink-0 mt-2"
          />
        </div>
        {overlays}
      </>
    );
  }

  return (
    <>
      <AutoFitStage enabled>
        <div className="console-fit">
          {/* BANDA 1 — Pianoforte & synth: 62px, tastiera reale centrata. */}
          <div data-guide="piano" className="shrink-0">
            <PianoSynthBar className="shrink-0" />
          </div>

          {/* BANDA 2 - Due waveform parallele ad alta risoluzione con marcatori. Nascoste nella vista VIDEO per guadagnare spazio. */}
          {!video && waveformStrip}

          {/* BANDA 3 — Consolle centrale: Deck A | mixer slim | Deck B. */}
          <div className="flex-1 min-h-0 flex gap-[clamp(3px,0.5vw,6px)] overflow-hidden">
            {is4Deck ? (
              <div
                className="flex-1 min-w-0 min-h-0 grid grid-cols-[minmax(0,1fr)_clamp(300px,20vw,350px)_minmax(0,1fr)] gap-[clamp(3px,0.5vw,6px)]"
                style={{ gridTemplateRows: 'minmax(0, 1fr) minmax(0, 1fr)' }}
              >
                <ProDeck
                  {...deckProps('A')}
                  video={video}
                  jogSize={jogSizeCompact}
                  consoleMode
                  hotCueColumns={4}
                  sidePads
                  uniformJogSize={uniformDiscSize}
                  onPlatterSize={handlePlatterSize}
                  onOpenBpmPoi={(key) => setBpmEditorDeck(key)}
                  className="min-w-0 min-h-0 h-full overflow-hidden"
                />
                <div className="row-span-2 min-h-0">{mixer}</div>
                <ProDeck
                  {...deckProps('B')}
                  video={video}
                  jogSize={jogSizeCompact}
                  consoleMode
                  hotCueColumns={4}
                  sidePads
                  uniformJogSize={uniformDiscSize}
                  onPlatterSize={handlePlatterSize}
                  onOpenBpmPoi={(key) => setBpmEditorDeck(key)}
                  className="min-w-0 min-h-0 h-full overflow-hidden"
                />
                <ProDeck
                  {...deckProps('C')}
                  video={video}
                  jogSize={jogSizeCompact}
                  consoleMode
                  hotCueColumns={4}
                  sidePads
                  uniformJogSize={uniformDiscSize}
                  onPlatterSize={handlePlatterSize}
                  onOpenBpmPoi={(key) => setBpmEditorDeck(key)}
                  className="min-w-0 min-h-0 h-full overflow-hidden"
                />
                <ProDeck
                  {...deckProps('D')}
                  video={video}
                  jogSize={jogSizeCompact}
                  consoleMode
                  hotCueColumns={4}
                  sidePads
                  uniformJogSize={uniformDiscSize}
                  onPlatterSize={handlePlatterSize}
                  onOpenBpmPoi={(key) => setBpmEditorDeck(key)}
                  className="min-w-0 min-h-0 h-full overflow-hidden"
                />
              </div>
            ) : video ? (
              <div className="flex-1 min-w-0 min-h-0 flex gap-[clamp(3px,0.5vw,6px)]" data-guide="video">
                <VideoDeckScreen
                  deckKey="A"
                  accent={DECK_ACCENTS.A}
                  title={tracks.A?.title ?? null}
                  artist={null}
                  bpm={bpmOverrides.A ?? ((tracks.A?.bpm ?? 128) * (1 + deckStates.A.pitch / 100))}
                  isPlaying={deckStates.A.isPlaying}
                  position={videoPositions.A}
                  duration={tracks.A?.duration ?? engine.getDuration('A')}
                  mediaSrc={null}
                  onOpenExternal={handleOpenVideoOut}
                  className="flex-1 min-h-[240px]"
                />
                <div className="shrink-0 w-[clamp(300px,20vw,350px)] min-h-0">{mixer}</div>
                <VideoDeckScreen
                  deckKey="B"
                  accent={DECK_ACCENTS.B}
                  title={tracks.B?.title ?? null}
                  artist={null}
                  bpm={bpmOverrides.B ?? ((tracks.B?.bpm ?? 128) * (1 + deckStates.B.pitch / 100))}
                  isPlaying={deckStates.B.isPlaying}
                  position={videoPositions.B}
                  duration={tracks.B?.duration ?? engine.getDuration('B')}
                  mediaSrc={null}
                  onOpenExternal={handleOpenVideoOut}
                  className="flex-1 min-h-[240px]"
                />
              </div>
            ) : (
              <div className="flex-1 min-w-0 min-h-0 flex gap-[clamp(3px,0.5vw,6px)]">
                <ProDeck
                  {...deckProps('A')}
                  video={video}
                  jogSize={jogSizeLarge}
                  consoleMode
                  onOpenBpmPoi={(deckKey) => setBpmEditorDeck(deckKey)}
                  className="flex-1 min-w-0 min-h-0"
                />
                <div className="shrink-0 w-[clamp(300px,20vw,350px)] min-h-0">{mixer}</div>
                <ProDeck
                  {...deckProps('B')}
                  video={video}
                  jogSize={jogSizeLarge}
                  consoleMode
                  onOpenBpmPoi={(deckKey) => setBpmEditorDeck(deckKey)}
                  className="flex-1 min-w-0 min-h-0"
                />
              </div>
            )}
          </div>

          {/* Controlli video compatti solo nella vista VIDEO (2 Deck). */}
          {video && !is4Deck ? (
            <div className="shrink-0">
              <VideoCommandPanel
                deckKey={videoCommandDeck}
                isPlaying={deckStates[videoCommandDeck].isPlaying}
                isCue={deckStates[videoCommandDeck].isCue}
                vocalMuted={Boolean(deckStates[videoCommandDeck].stems.vocal)}
                micLevel={micLevel}
                vocalDelay={vocalDelay}
                vocalReverb={vocalReverb}
                harmonizer={harmonizer}
                onCommand={handleVideoCommand}
                onKeyShift={handleKeyShift}
                onSpeedChange={handleSpeedAdjust}
                onVocalMute={handleVocalMute}
                onMicChange={handleMicChange}
                onVocalDelayChange={handleVocalDelayChange}
                onVocalReverbChange={handleVocalReverbChange}
                onHarmonizerChange={handleHarmonizerChange}
                onOpenVideoOut={handleOpenVideoOut}
                onAutoMix={handleAutoMix}
                onCuePad={handleVideoCuePad}
              />
            </div>
          ) : null}

          {/* BANDA 4 - Dock inferiore a schede grandi. */}
          <div data-guide="dock" className="shrink-0 h-[clamp(168px,22vh,232px)]">
            <ConsoleDock
              activeTab={dockTab}
              onTabChange={setDockTab}
              engine={engine}
              deckKeys={activeKeys}
              activeDeck={eqDeck}
              onActiveDeckChange={setEqDeck}
              states={deckStates}
              onEQChange={handleEQChange}
              onDeckChange={handleDeckChange}
              library={library}
              targetDeck={targetDeck}
              onTargetDeckChange={setTargetDeck}
              onAddFiles={(files) => {
                void handleAddFiles(files);
              }}
              onLoadTrack={(deckKey, track) => {
                void loadTrack(deckKey, track);
              }}
              favorites={favorites}
              onToggleFavorite={handleToggleFavorite}
              musicalKey={performanceKey}
              bpm={performanceBpm}
              ai={{
                enabled: aiDjEnabled,
                onToggle: handleAiDjToggle,
                vibe,
                onVibeChange: setVibe,
                transitionMode,
                onTransitionModeChange: setTransitionMode,
                transitionBeats,
                onTransitionBeatsChange: setTransitionBeats,
                progress: transitionProgress,
                onMixNow: handleAutoMix,
                onTakeOver: handleTakeOver,
                advice: aiAdvice,
              }}
              className="h-full w-full"
            />
          </div>

          {/* AI CO-PILOT: barra compatta in flusso, mai absolute/fixed, sempre in fondo. */}
          <AiCopilotBar
            libraryCount={library.length}
            favoritesCount={favorites.length}
            advice={aiAdvice}
            onLibrary={handleOpenLibrary}
            onFavorites={handleOpenFavorites}
            onFolder={() => folderInputRef.current?.click()}
            onSuggest={handleSuggestTrack}
            className="relative w-full shrink-0 h-7"
          />
        </div>
        <input
          ref={folderInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.ogg,.flac,.aac,.m4a"
          multiple
          {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []).filter(
              (file) => file.type.startsWith('audio/') || /\.(mp3|wav|ogg|flac|aac|m4a)$/i.test(file.name),
            );
            if (files.length > 0) void handleAddFiles(files);
            e.target.value = '';
          }}
        />
      </AutoFitStage>
      {overlays}
    </>
  );
}
