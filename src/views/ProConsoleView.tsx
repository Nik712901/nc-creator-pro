import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ProDeck from '@/components/pro/ProDeck';
import ProMixer, { DECK_ACCENTS } from '@/components/pro/ProMixer';
import WaveformRow from '@/components/pro/WaveformRow';
import TrackBrowser from '@/components/pro/TrackBrowser';
import SamplerPanel from '@/components/pro/SamplerPanel';
import VideoOutWindow from '@/components/pro/VideoOutWindow';
import VideoCommandPanel, { type VideoCommandAction } from '@/components/pro/VideoCommandPanel';
import VideoPreview from '@/components/pro/VideoPreview';
import VideoDeckScreen from '@/components/pro/VideoDeckScreen';
import BpmPoiEditor from '@/components/pro/BpmPoiEditor';
import EQ10Panel from '@/components/pro/EQ10Panel';
import PianoSynthBar from '@/components/pro/PianoSynthBar';
import AiCopilotBar from '@/components/pro/AiCopilotBar';
import ConsoleDock, { type DockTab } from '@/components/pro/ConsoleDock';
import { FullBrowser } from '@/components/pro/BrowserContent';
import VocalPanel from '@/components/pro/VocalPanel';
import VocalDirectPanel from '@/components/pro/VocalDirectPanel';
import FxXYPad from '@/components/touch/FxXYPad';
import StudioSequencerPanel from '@/components/pro/StudioSequencerPanel';
import ClubTranceFxPanel from '@/components/pro/ClubTranceFxPanel';
import QuickLoadSheet from '@/components/pro/QuickLoadSheet';
import TouchConsole from '@/components/touch/TouchConsole';
import StarterView from '@/components/touch/StarterView';
import ClassicProView from '@/components/touch/ClassicProView';
import Modal from '@/components/common/Modal';
import DockStage, { type DockSide } from '@/components/layout/DockStage';
import CoreConsole from '@/components/layout/CoreConsole';
import { useDJEngine } from '@/context/DJEngineContext';
import { useProject } from '@/context/ProjectContext';
import { useInterfaceMode } from '@/context/InterfaceModeContext';
import { usePerformanceMode } from '@/context/PerformanceModeContext';
import { useGlobalDeck } from '@/context/GlobalDeckContext';
import { setDeckTitles } from '@/utils/deckTitleStore';
import { registerQuickLoad } from '@/utils/quickLoadBus';
import { useMasterVolume } from '@/context/MasterVolumeContext';
import { useBreakpoint } from '@/hooks/useMediaQuery';
import { createLibraryTrack, suggestCompatibleTrack } from '@/utils/library';
import { NEUTRAL_EQ10 } from '@/utils/eq';
import { getVocalSettings, replaceVocalSettings } from '@/engine/vocalSettingsStore';
import type { NCProjectFile } from '@/utils/projectFile';
import { WavRecorder, downloadBlob } from '@/engine/WavRecorder';
import { getLiveVocalFx } from '@/engine/LiveVocalFx';
import {
  detachedModuleTitle,
  isElectronDesktop,
  openDetachedModule,
  openKaraokeWindow,
  type DetachedModuleId,
} from '@/utils/detachedWindows';
import { postKaraoke, subscribeKaraoke, type KaraokeDeckSnapshot } from '@/utils/karaokeBus';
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

const FALLBACK_BPM = 128;
const NEUTRAL_EQ = { low: 12, mid: 12, high: 12 };
/** Rappresenta il rapporto di scala per schermi piccoli < 1024×600.
 *  scale = Math.min(window.innerWidth / 1080, window.innerHeight / 640)
 *  Applica transform + dimensioni logiche al contenitore radice in modo che la consolle
 *  appaia sempre proporzionata al 100% dello schermo senza tagli né sovrapposizioni.
 */
function useSmallScreenScale(): number {
  if (typeof window === 'undefined') return 1;
  const width = window.innerWidth;
  const height = window.innerHeight;
  if (width < 1024 || height < 600) {
    return Math.min(width / 1080, height / 640);
  }
  return 1;
}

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
    jogAngle: 0,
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
  video?: boolean;
  automix?: boolean;
}

export default function ProConsoleView({ video = false, automix = false }: ProConsoleViewProps) {
  const engine = useDJEngine();
  const project = useProject();
  const { isFullConsole } = useBreakpoint();
  const { resolved, deviceClass } = useInterfaceMode();
  const { mode } = usePerformanceMode();
  const { volume: masterVolume, setVolume: setMasterVolume } = useMasterVolume();
  const { activeDecks: activeKeys, is3dView } = useGlobalDeck();

  const [deckStates, setDeckStates] = useState<Record<DeckKey, ProDeckState>>(INITIAL_DECK_STATES);
  const [tracks, setTracks] = useState<Record<DeckKey, DeckTrack | null>>(INITIAL_TRACKS);
  const [videoUrls, setVideoUrls] = useState<Record<DeckKey, string | null>>({ A: null, B: null, C: null, D: null });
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
  const [quickLoadDeck, setQuickLoadDeck] = useState<DeckKey | null>(null);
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

  // --- Desktop Concert Regia (4 dock perimetrali) ---
  // Tutti i lati partono chiusi: la consolle centrale è subito visibile,
  // compatta e centrata. I dock si aprono verso l'esterno.
  const [dockLeftOpen, setDockLeftOpen] = useState(false);
  const [dockRightOpen, setDockRightOpen] = useState(false);
  const [dockBottomOpen, setDockBottomOpen] = useState(false);
  const [dockTopOpen, setDockTopOpen] = useState(false);
  const [dockTopMode, setDockTopMode] = useState<'wave' | 'piano'>('wave');
  const [, setDetachedDocks] = useState<{ left: boolean; right: boolean; bottom: boolean; top: boolean }>({
    left: false,
    right: false,
    bottom: false,
    top: false,
  });
  const [touchModule, setTouchModule] = useState<'piano' | 'vocals' | 'fx' | 'video' | 'library' | null>(null);
  const [voiceAutoTune, setVoiceAutoTune] = useState(true);
  const [voiceChanger, setVoiceChanger] = useState<'natural' | 'female' | 'male' | 'robot' | 'chipmunk' | 'demon' | 'arena' | 'megaphone'>('natural');
  const [voiceFx, setVoiceFx] = useState({ compressor: true, oneTouch: true, level: 72 });
  const liveVocalRef = useRef<ReturnType<typeof getLiveVocalFx> | null>(null);
  const [micLive, setMicLive] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [micMeter, setMicMeter] = useState(0);
  const [micNote, setMicNote] = useState<{ detected: string | null; target: string | null; cents: number }>({
    detected: null,
    target: null,
    cents: 0,
  });
  const recorderRef = useRef<WavRecorder | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const karaokeFilesRef = useRef<Record<DeckKey, File | null>>({ A: null, B: null, C: null, D: null });
  const karaokePublishedRef = useRef<Record<'A' | 'B', File | null>>({ A: null, B: null });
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
    activeKeys.forEach((deckKey) => {
      engine.setVolume(deckKey, 85);
      engine.setChannelGain(deckKey, 50);
      engine.setEQ(deckKey, NEUTRAL_EQ);
      engine.setEQ10(deckKey, NEUTRAL_EQ10);
      engine.setFilter(deckKey, 0);
    });
  }, [engine, activeKeys]);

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

  // La TopBar a 3 elementi (ðŸŽµ | â—‰ NC | ðŸŽµ) apre il caricamento rapido sul deck.
  useEffect(
    () => registerQuickLoad({ openLibrary: (deck) => setQuickLoadDeck(deck) }),
    [],
  );

  // La vista AUTOMIX apre la scheda AI AUTO-MIX della dock.
  useEffect(() => {
    if (automix) setDockTab('ai');
  }, [automix]);

  // In 2-deck mode, keep C/D paused. In 4-deck mode, all decks are active.
  useEffect(() => {
    if (activeKeys.length === 2) {
      (['C', 'D'] as DeckKey[]).forEach((deckKey) => engine.pause(deckKey));
    }
  }, [engine, activeKeys.length]);

  // Cleanup on unmount: pause active decks.
  useEffect(() => {
    return () => {
      activeKeys.forEach((deckKey) => engine.pause(deckKey));
    };
  }, [engine, activeKeys]);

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

  // Il pannello Impostazioni & ConnettivitÃ  puÃ² aprire lo schermo esterno
  // Karaoke/Video senza conoscere lo stato locale di questa vista.
  useEffect(() => {
    const openVideoOut = () => setVideoOutOpen(true);
    window.addEventListener('nc:open-video-out', openVideoOut);
    return () => window.removeEventListener('nc:open-video-out', openVideoOut);
  }, []);

  // ── Menu NC: un solo comportamento per modulo ──────────────────────────
  // Karaoke/Video: SEMPRE e solo nel secondo schermo dedicato (fullscreen).
  // Desktop nativo (Electron): apre il dock integrato della Regia Concerto.
  // Web / iPad / tablet / Android: apre il modulo a tutto schermo interno.
  const openModule = useCallback((id: DetachedModuleId) => {
    if (id === 'video') {
      openKaraokeWindow();
      return;
    }
    if (isElectronDesktop()) {
      if (id === 'piano') {
        setDockTopMode('piano');
        setDockTopOpen(true);
        return;
      }
      if (id === 'vocals') {
        setDetachedDocks((d) => ({ ...d, left: false }));
        setDockLeftOpen(true);
        return;
      }
      if (id === 'fx') {
        setDetachedDocks((d) => ({ ...d, right: false }));
        setDockRightOpen(true);
        return;
      }
      setDetachedDocks((d) => ({ ...d, bottom: false }));
      setDockBottomOpen(true);
      setDockTab('library');
      return;
    }
    setTouchModule(id);
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const id = (event as CustomEvent<{ id?: DetachedModuleId }>).detail?.id;
      if (id) openModule(id);
    };
    window.addEventListener('nc:open-module', handler as EventListener);
    return () => window.removeEventListener('nc:open-module', handler as EventListener);
  }, [openModule]);

  // “↗ STACCA FINESTRA”: nasconde il dock interno e usa la finestra separata.
  const detachDock = useCallback((id: DetachedModuleId) => {
    const opened = openDetachedModule(id);
    if (!opened) return;
    if (id === 'vocals') {
      setDetachedDocks((d) => ({ ...d, left: true }));
      setDockLeftOpen(false);
    } else if (id === 'fx') {
      setDetachedDocks((d) => ({ ...d, right: true }));
      setDockRightOpen(false);
    } else if (id === 'library') {
      setDetachedDocks((d) => ({ ...d, bottom: true }));
      setDockBottomOpen(false);
    }
  }, []);

  useEffect(() => {
    if (!video) return;
    const id = window.setInterval(() => {
      setVideoPositions({
        A: engine.getPosition('A'),
        B: engine.getPosition('B'),
        C: 0,
        D: 0,
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [video, engine]);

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
        // Salta all'indietro di N beat (â® âˆ’4X, âª âˆ’2X, â—€ INDIETRO).
        const beats = Number(action.replace('back', ''));
        const beatSeconds = 60 / Math.max(1, engine.getBpm(deckKey) || 128);
        const target = Math.max(0, engine.getPosition(deckKey) - beats * beatSeconds);
        engine.seek(deckKey, target);
        if (!deckStatesRef.current[deckKey].isPlaying && engine.getDuration(deckKey) > 0) {
          const started = await engine.play(deckKey);
          if (started) handleDeckChange(deckKey, { isPlaying: true, isCue: false });
        }
      } else if (action.startsWith('fwd')) {
        // Salta in avanti di N beat (â–¶ AVANTI, â© +2X, â­ +4X).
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

    // Effetto di transizione coerente con la modalitÃ  scelta nell'AI DJ panel.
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
        const isVideo = track.file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(track.file.name);
        karaokeFilesRef.current[deckKey] = isVideo ? track.file : null;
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
        setVideoUrls((prev) => {
          const old = prev[deckKey];
          if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
          return { ...prev, [deckKey]: isVideo ? URL.createObjectURL(track.file) : null };
        });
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

  // AI AUTO-MIX del mixer: apre il pannello nel dock inferiore. Le azioni
  // TAKE OVER / MIX NOW restano dentro l'AIDJPanel originale.
  const handleOpenAiDock = useCallback(() => {
    setDockBottomOpen(true);
    setDockTab('ai');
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
      layout: '2',
      tracks,
      deckStates,
      bpmOverrides,
      crossfader,
      masterVolume,
      favorites,
      videoTransition,
      vocal: getVocalSettings(),
    }),
    [tracks, deckStates, bpmOverrides, crossfader, masterVolume, favorites, videoTransition],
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

  // ── Live vocal DSP: microfono reale -> Auto-Tune + voice changer ──
  useEffect(() => {
    const live = getLiveVocalFx(engine);
    liveVocalRef.current = live;
    live.setPreset(voiceChanger);
  }, [engine, voiceChanger]);

  useEffect(() => {
    liveVocalRef.current?.setAutoTune(voiceAutoTune);
  }, [voiceAutoTune]);

  useEffect(() => {
    liveVocalRef.current?.setScale(performanceKey);
  }, [performanceKey]);

  useEffect(() => {
    liveVocalRef.current?.setInputLevel(voiceFx.level);
  }, [voiceFx.level]);

  useEffect(() => {
    liveVocalRef.current?.setDelay(vocalDelay);
  }, [vocalDelay]);

  useEffect(() => {
    liveVocalRef.current?.setReverb(vocalReverb);
  }, [vocalReverb]);

  useEffect(() => {
    if (!micLive) {
      setMicMeter(0);
      setMicNote({ detected: null, target: null, cents: 0 });
      return;
    }
    const timer = window.setInterval(() => {
      const live = liveVocalRef.current;
      if (!live) return;
      const snap = live.getSnapshot();
      setMicMeter(snap.level);
      setMicNote({ detected: snap.detectedNote, target: snap.targetNote, cents: snap.cents });
    }, 90);
    return () => window.clearInterval(timer);
  }, [micLive]);

  const toggleMicLive = useCallback(async () => {
    const live = liveVocalRef.current ?? getLiveVocalFx(engine);
    liveVocalRef.current = live;
    if (micLive) {
      live.stop();
      setMicLive(false);
      setMicError(null);
      return;
    }
    setMicBusy(true);
    setMicError(null);
    live.setPreset(voiceChanger);
    live.setAutoTune(voiceAutoTune);
    live.setScale(performanceKey);
    live.setInputLevel(voiceFx.level);
    live.setDelay(vocalDelay);
    live.setReverb(vocalReverb);
    const ok = await live.start();
    setMicBusy(false);
    setMicLive(ok);
    if (!ok) setMicError(live.error);
  }, [engine, micLive, voiceChanger, voiceAutoTune, performanceKey, voiceFx.level, vocalDelay, vocalReverb]);

  useEffect(() => {
    return () => {
      liveVocalRef.current?.stop();
    };
  }, []);

  const loadedTitles = new Set(
    activeKeys.map((k) => tracks[k]?.title).filter((t): t is string => Boolean(t)),
  );
  const aiSuggestion = suggestCompatibleTrack(
    { bpm: performanceBpm, key: performanceKey },
    library,
    new Set(library.filter((t) => loadedTitles.has(t.title)).map((t) => t.id)),
  );
  const aiAdvice = aiSuggestion
    ? `Consiglio AI: ${aiSuggestion.track.title} (${aiSuggestion.track.bpm.toFixed(0)} BPM Â· ${aiSuggestion.track.key}) Â· match ${Math.round(aiSuggestion.score * 100)}%`
    : `AI Live: analisi armonica su ${performanceKey} Â· ${performanceBpm.toFixed(1)} BPM`;

  // Deck comando attivo per il MASTER VIDEO OUT (crossfader video: -1 = A, +1 = B).
  const videoCommandDeck: DeckKey = videoCrossfader < 0 ? 'A' : 'B';

  // ── Second Screen Karaoke / Video ──────────────────────────────────────
  // La consolle centrale pubblica stato e media; la finestra Karaoke
  // (BrowserWindow Electron o popup Web) li riceve via BroadcastChannel.
  const karaokeLiveRef = useRef({
    engine,
    bpmFor,
    harmonizer,
    micLevel,
    vocalDelay,
    vocalReverb,
    videoCommandDeck: videoCommandDeck as 'A' | 'B',
  });
  karaokeLiveRef.current = {
    engine,
    bpmFor,
    harmonizer,
    micLevel,
    vocalDelay,
    vocalReverb,
    videoCommandDeck: videoCommandDeck === 'B' ? 'B' : 'A',
  };

  useEffect(() => {
    const publish = () => {
      const live = karaokeLiveRef.current;
      const decks: KaraokeDeckSnapshot[] = (['A', 'B'] as const).map((deck) => {
        const state = deckStatesRef.current[deck];
        const track = tracksRef.current[deck];
        return {
          deck,
          title: track?.title ?? null,
          bpm: live.bpmFor(deck),
          isPlaying: state.isPlaying,
          isCue: state.isCue,
          position: live.engine.getPosition(deck),
          duration: live.engine.getDuration(deck) || track?.duration || 0,
          vocalMuted: Boolean(state.stems.vocal),
          harmonizer: live.harmonizer,
          micLevel: live.micLevel,
          vocalDelay: live.vocalDelay,
          vocalReverb: live.vocalReverb,
        };
      });
      postKaraoke({
        type: 'state',
        decks,
        activeDeck: live.videoCommandDeck,
        masterTitle: tracksRef.current.A?.title ?? tracksRef.current.B?.title ?? null,
      });
    };
    publish();
    const id = window.setInterval(publish, 300);
    return () => window.clearInterval(id);
  }, []);

  // Invia alla finestra Karaoke i file video appena caricati sui deck.
  useEffect(() => {
    (['A', 'B'] as const).forEach((deck) => {
      const file = karaokeFilesRef.current[deck];
      if (file && karaokePublishedRef.current[deck] !== file) {
        karaokePublishedRef.current[deck] = file;
        postKaraoke({ type: 'media', deck, blob: file });
      } else if (!file && karaokePublishedRef.current[deck]) {
        karaokePublishedRef.current[deck] = null;
        postKaraoke({ type: 'media', deck, blob: null });
      }
    });
  }, [videoUrls]);

  // Comandi provenienti dalla finestra Karaoke (second screen).
  useEffect(() => {
    return subscribeKaraoke((message) => {
      if (message.type === 'command') {
        void handleVideoCommand(message.deck, message.action as VideoCommandAction);
        return;
      }
      if (message.type !== 'control') return;
      const payload = message.payload;
      if (payload.control === 'key') handleKeyShift(message.deck, payload.semitones);
      else if (payload.control === 'speed') handleSpeedAdjust(message.deck, payload.direction);
      else if (payload.control === 'vocalMute') handleVocalMute(message.deck);
      else if (payload.control === 'harmonizer') handleHarmonizerChange(message.deck, payload.value);
      else if (payload.control === 'cuePad') handleVideoCuePad(message.deck, payload.index);
      else if (payload.control === 'mic') handleMicChange(message.deck, payload.value);
      else if (payload.control === 'delay') handleVocalDelayChange(message.deck, payload.value);
      else if (payload.control === 'reverb') handleVocalReverbChange(message.deck, payload.value);
    });
  }, [
    handleVideoCommand,
    handleKeyShift,
    handleSpeedAdjust,
    handleVocalMute,
    handleHarmonizerChange,
    handleVideoCuePad,
    handleMicChange,
    handleVocalDelayChange,
    handleVocalReverbChange,
  ]);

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
  const waveformKeys: DeckKey[] = activeKeys;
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
          className="h-[clamp(54px,8.2vh,82px)]"
        />
      ))}
    </div>
  );

  // Jog-wheel proporzionato per la Regia Concerto: riempie i box deck senza
  // diventare "disco volante" su monitor grandi (max 38vh / 290px).
  const jogSizeLarge = Math.round(
    typeof window !== 'undefined' ? Math.min(window.innerHeight * 0.38, 290) : 290,
  );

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
      onAutoMix={handleOpenAiDock}
      slim={isFullConsole}
      className={cn(isFullConsole ? 'h-full w-full min-w-0' : 'min-h-[300px]')}
    />
  );

  const aiDockState = {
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
  };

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
      <Modal open={eqOpen} onClose={() => setEqOpen(false)} title="ðŸŽšï¸ EQ 10-BAND">
        <EQ10Panel
          deckKeys={activeKeys}
          activeDeck={eqDeck}
          onActiveDeckChange={setEqDeck}
          states={deckStates}
          onEQChange={handleEQChange}
        />
      </Modal>

      {/* VOCAL & EPIC SOUND DESIGN in modale */}
      <Modal open={vocalOpen} onClose={() => setVocalOpen(false)} title="ðŸŒŒ VOCAL & EPIC SOUND DESIGN" className="max-w-2xl">
        <VocalPanel musicalKey={performanceKey} bpm={performanceBpm} />
      </Modal>

      {/* Caricamento musica immediato dalla TopBar 3 elementi */}
      <QuickLoadSheet
        open={quickLoadDeck !== null}
        deckKey={quickLoadDeck ?? 'A'}
        tracks={library}
        loading={loadingDecks[quickLoadDeck ?? 'A']}
        onClose={() => setQuickLoadDeck(null)}
        onDeckChange={setTargetDeck}
        onLoad={(deck, track) => {
          void loadTrack(deck, track);
          setQuickLoadDeck(null);
        }}
        onAddFiles={handleAddFiles}
        onLoadFile={(deck, file) => {
          setQuickLoadDeck(null);
          void handleLoadFromFile(deck, file);
        }}
      />

      {/* Pop-out schermo esterno video */}
      <VideoOutWindow
        open={videoOutOpen}
        onClose={() => setVideoOutOpen(false)}
        title={tracks.A?.title ?? tracks.B?.title ?? null}
        transition={videoTransition}
      />

      {/* Moduli NC a tutto schermo interno (Web / iPad / tablet / Android APK).
          Su desktop Electron il menu attiva invece i dock della Regia. */}
      {touchModule && (
        <div
          className="fixed inset-0 z-[300] flex flex-col bg-[#0a0f1d] text-white"
          role="dialog"
          aria-modal="true"
          data-testid="pro-module-modal"
          data-module={touchModule}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-black/50 px-3 py-2">
            <span className="min-w-0 truncate text-sm font-black uppercase tracking-widest sm:text-base">
              {detachedModuleTitle(touchModule)}
            </span>
            <button
              type="button"
              onClick={() => setTouchModule(null)}
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border-2 border-rose-300/60 bg-rose-500/20 px-4 text-xs font-black uppercase tracking-widest text-rose-100 active:scale-95"
              data-testid="pro-module-close"
            >
              ✕ CHIUDI
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-auto overscroll-contain p-2 sm:p-3">
            {touchModule === 'piano' && (
              <div className="min-w-[680px]">
                <PianoSynthBar className="w-full" />
              </div>
            )}

            {touchModule === 'vocals' && (
              <VocalDirectPanel
                musicalKey={performanceKey}
                bpm={performanceBpm}
                className="mx-auto max-w-4xl"
              />
            )}

            {touchModule === 'fx' && (
              <div className="grid gap-2 lg:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-black/30 p-2">
                  <div className="mb-1 text-[10px] font-black uppercase tracking-widest text-white/45">
                    FX XY · Deck {eqDeck}
                  </div>
                  <FxXYPad engine={engine} deckKey={eqDeck} className="h-[240px]" />
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-2">
                  <div className="mb-1 text-[10px] font-black uppercase tracking-widest text-white/45">
                    20 Club &amp; Trance Effects
                  </div>
                  <ClubTranceFxPanel engine={engine} className="h-auto" />
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-2 lg:col-span-2">
                  <div className="mb-1.5 text-[10px] font-black uppercase tracking-widest text-white/45">
                    Stems Isolation (Deck {eqDeck})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(['vocal', 'kick', 'bass', 'instr'] as const).map((stem) => {
                      const active = Boolean(deckStates[eqDeck].stems[stem]);
                      const label =
                        stem === 'vocal'
                          ? 'Voce'
                          : stem === 'kick'
                            ? 'Batteria'
                            : stem === 'bass'
                              ? 'Basso'
                              : 'Strumenti';
                      return (
                        <button
                          key={stem}
                          type="button"
                          onClick={() =>
                            handleDeckChange(eqDeck, {
                              stems: { ...deckStates[eqDeck].stems, [stem]: !active },
                            })
                          }
                          className={cn(
                            'rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap active:scale-95',
                            active
                              ? 'border-emerald-300 bg-emerald-400 text-black'
                              : 'border-white/15 bg-black/30 text-white/75',
                          )}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {touchModule === 'video' && (
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                <VideoDeckScreen deckKey="A" accent={DECK_ACCENTS.A} title={tracks.A?.title ?? null} artist={null} bpm={bpmFor('A')} isPlaying={deckStates.A.isPlaying} position={videoPositions.A} duration={tracks.A?.duration ?? engine.getDuration('A')} mediaSrc={videoUrls.A} onOpenExternal={handleOpenVideoOut} className="min-h-[220px]" />
                <VideoDeckScreen deckKey="B" accent={DECK_ACCENTS.B} title={tracks.B?.title ?? null} artist={null} bpm={bpmFor('B')} isPlaying={deckStates.B.isPlaying} position={videoPositions.B} duration={tracks.B?.duration ?? engine.getDuration('B')} mediaSrc={videoUrls.B} onOpenExternal={handleOpenVideoOut} className="min-h-[220px]" />
                <div className="md:col-span-2">
                  <VideoCommandPanel deckKey={videoCommandDeck} isPlaying={deckStates[videoCommandDeck].isPlaying} isCue={deckStates[videoCommandDeck].isCue} vocalMuted={Boolean(deckStates[videoCommandDeck].stems.vocal)} micLevel={micLevel} vocalDelay={vocalDelay} vocalReverb={vocalReverb} harmonizer={harmonizer} onCommand={handleVideoCommand} onKeyShift={handleKeyShift} onSpeedChange={handleSpeedAdjust} onVocalMute={handleVocalMute} onMicChange={handleMicChange} onVocalDelayChange={handleVocalDelayChange} onVocalReverbChange={handleVocalReverbChange} onHarmonizerChange={handleHarmonizerChange} onOpenVideoOut={handleOpenVideoOut} onAutoMix={handleAutoMix} onCuePad={handleVideoCuePad} />
                </div>
              </div>
            )}

            {touchModule === 'library' && (
              <div className="h-[calc(100dvh-116px)] min-h-[420px]">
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
                  ai={aiDockState}
                  className="h-full w-full"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );

  if (resolved === 'touch' && video) {
    const scale = useSmallScreenScale();
    const logicalWidth = 1080 / scale;
    const logicalHeight = 640 / scale;
    return (
      <>
        <div className="touch-console h-full w-full overflow-y-auto overflow-x-hidden touch-manipulation"
          style={{
            transformOrigin: 'top left',
            transform: `scale(${scale})`,
            width: `${logicalWidth}px`,
            height: `${logicalHeight}px`,
          }}
        >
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
        <button
          type="button"
          onClick={() => openKaraokeWindow()}
          className="fixed bottom-4 right-4 z-[120] flex h-14 items-center gap-2 rounded-full border-2 border-amber-300/70 bg-gradient-to-br from-amber-400 to-rose-500 px-5 text-xs font-black uppercase tracking-widest text-black shadow-[0_10px_40px_rgba(251,191,36,0.5)] active:scale-95"
          data-testid="video-karaoke-live-button"
        >
          📺 KARAOKE LIVE
        </button>
        {overlays}
      </>
    );
  }

  if (resolved === 'touch') {
    const showStarter =
      mode === 'starter' ||
      (deviceClass === 'smartphone' && mode !== 'automix');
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
            videoUrls={videoUrls}
            musicalKey={performanceKey}
            onLoadFile={handleLoadFromFile}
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
            videoUrls={videoUrls}
            musicalKey={performanceKey}
            onLoadFile={handleLoadFromFile}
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
        <div className={cn('console-3d', is3dView && 'is-3d')} data-testid="portrait-3d-scene" data-3d={is3dView || undefined}>
          <div className="console-3d-floor" aria-hidden />
          <div className="console-3d-rig">
            <div className="console-3d-slab">
              <div className="portrait-console h-full flex flex-col overflow-y-auto overscroll-contain">
                {waveformStrip}
                <div className="flex flex-col gap-[clamp(4px,1vw,8px)]">
                  {activeKeys.map((deckKey) => (
                    <ProDeck
                      key={deckKey}
                      {...deckProps(deckKey)}
                      video={video}
                      onOpenBpmPoi={(deckKey: DeckKey) => setBpmEditorDeck(deckKey)}
                      className="min-h-[360px]"
                    />
                  ))}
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
              <div className="console-3d-face console-3d-face-front" aria-hidden />
              <div className="console-3d-face console-3d-face-right" aria-hidden />
              <div className="console-3d-face console-3d-face-left" aria-hidden />
              <div className="console-3d-face console-3d-face-bottom" aria-hidden />
            </div>
          </div>
        </div>
        {overlays}
      </>
    );
  }

  const regiaButton = (label: string, active: boolean, onClick: () => void, accent = '#00f3ff') => (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'h-8 px-2 rounded-md border text-[10px] font-black uppercase tracking-wider transition-all active:scale-95',
        active ? 'text-black border-transparent shadow-[0_0_12px_rgba(0,243,255,0.25)]' : 'text-white/60 border-white/12 bg-black/35 hover:text-white',
      )}
      style={active ? { background: accent } : undefined}
      aria-pressed={active}
    >
      {label}
    </button>
  );

  const leftDock = (
    <div className="h-full min-h-0 flex flex-col gap-2 p-2 pb-4 overflow-y-auto [&>*]:shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-1.5 shrink-0">
            <span className="text-[10px] font-black uppercase tracking-widest text-white/70">🎤 Vocali / Mic / Sequencer</span>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => detachDock('vocals')} className="rounded-lg border border-spatial-cyan/40 bg-spatial-cyan/10 px-2.5 py-1.5 text-[10px] font-bold whitespace-nowrap text-spatial-cyan active:scale-95" title="Apri Vocali in una finestra separata">↗ STACCA FINESTRA</button>
              <button type="button" onClick={() => setDockLeftOpen(false)} className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] font-bold whitespace-nowrap text-white/55 active:scale-95">◀ NASCONDI</button>
            </div>
          </div>
          <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-100">🎙️ Microfono Live</span>
              <button
                type="button"
                onClick={() => void toggleMicLive()}
                disabled={micBusy}
                className={cn(
                  'h-7 px-2.5 rounded border text-[9px] font-black uppercase tracking-wide disabled:opacity-60',
                  micLive ? 'bg-rose-500 text-white border-rose-300' : 'bg-emerald-400 text-black border-emerald-300',
                )}
              >
                {micBusy ? '…' : micLive ? 'STOP' : 'MIC ON'}
              </button>
            </div>
            <div className="mt-2 h-2.5 rounded-full bg-black/40 overflow-hidden border border-white/10">
              <div
                className="h-full rounded-full transition-[width] duration-75"
                style={{
                  width: `${Math.round(micMeter * 100)}%`,
                  background: 'linear-gradient(90deg, #22c55e, #facc15, #ef4444)',
                }}
              />
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-[9px] font-mono text-white/55">
              <span>LIVE {Math.round(micMeter * 100)}%</span>
              <span className="truncate">
                {micNote.detected
                  ? `${micNote.detected}${micNote.cents >= 0 ? '+' : ''}${micNote.cents}¢${micNote.target ? ` → ${micNote.target}` : ''}`
                  : micLive
                    ? 'in ascolto…'
                    : 'mic off'}
              </span>
            </div>
            {micError && <p className="mt-1 text-[9px] font-bold text-rose-300 leading-tight">{micError}</p>}
          </div>
          <div className="rounded-lg border border-fuchsia-400/25 bg-fuchsia-500/10 p-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-fuchsia-100">🎤 Auto-Tune Live</span>
              <button type="button" onClick={() => setVoiceAutoTune((v) => !v)} className={cn('h-7 px-2 rounded border text-[9px] font-black', voiceAutoTune ? 'bg-emerald-400 text-black border-emerald-300' : 'text-white/55 border-white/15 bg-black/30')}>{voiceAutoTune ? 'ON' : 'OFF'}</button>
            </div>
            <p className="mt-1 text-[9px] font-mono text-white/45">Pitch correction su scala <span className="text-white/80">{performanceKey}</span> · {voiceAutoTune ? 'quantizzata' : 'bypass'}.</p>
          </div>
          <div className="rounded-lg border border-cyan-400/20 bg-cyan-500/5 p-2 min-h-0">
            <div className="text-[10px] font-black uppercase tracking-wider text-cyan-100 mb-1">🎭 Live Voice Changer</div>
            <div className="flex flex-wrap gap-1.5">
              {([
                ['natural', 'Natural'],
                ['female', 'Donna / Acuto'],
                ['male', 'Uomo / Profondo'],
                ['robot', 'Robot'],
                ['chipmunk', 'Chipmunk'],
                ['demon', 'Demone'],
                ['arena', 'Eco Arena'],
                ['megaphone', 'Megafono'],
              ] as const).map(([id, label]) => (
                <button key={id} type="button" onClick={() => setVoiceChanger(id)} className={cn('rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap active:scale-95', voiceChanger === id ? 'bg-cyan-300 text-black border-cyan-200' : 'text-white/70 border-white/10 bg-black/30')}>{label}</button>
              ))}
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-black/25 p-2 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-white/70">Voice Compressor</span>
              <button type="button" onClick={() => setVoiceFx((s) => ({ ...s, compressor: !s.compressor }))} className={cn('h-7 px-2 rounded border text-[9px] font-black', voiceFx.compressor ? 'bg-amber-300 text-black border-amber-200' : 'text-white/55 border-white/15')}>{voiceFx.compressor ? 'ON' : 'OFF'}</button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-white/70">1-Touch Vocals</span>
              <button type="button" onClick={() => setVoiceFx((s) => ({ ...s, oneTouch: !s.oneTouch }))} className={cn('h-7 px-2 rounded border text-[9px] font-black', voiceFx.oneTouch ? 'bg-emerald-400 text-black border-emerald-300' : 'text-white/55 border-white/15')}>{voiceFx.oneTouch ? 'ON' : 'OFF'}</button>
            </div>
            <label className="block">
              <div className="flex items-center justify-between text-[9px] font-mono text-white/45"><span>MIC LEVEL</span><span>{voiceFx.level}%</span></div>
              <input type="range" min={0} max={100} value={voiceFx.level} onChange={(e) => setVoiceFx((s) => ({ ...s, level: Number(e.target.value) }))} className="w-full accent-cyan-400" />
            </label>
          </div>
          <div className="flex-1 min-h-[220px] overflow-auto">
            <VocalDirectPanel musicalKey={performanceKey} bpm={performanceBpm} className="h-full" />
          </div>
          <div className="shrink-0">
            <div className="text-[9px] font-black uppercase tracking-widest text-white/45 mb-1">🎛️ Sequencer</div>
            <StudioSequencerPanel engine={engine} compact className="h-[190px]" />
          </div>
    </div>
  );

  const rightDock = (
    <div className="h-full min-h-0 flex flex-col gap-2 p-2 pb-4 overflow-y-auto [&>*]:shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-1.5 shrink-0">
            <span className="text-[10px] font-black uppercase tracking-widest text-white/70">⚡ FX / Stems / EQ 10</span>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => detachDock('fx')} className="rounded-lg border border-spatial-cyan/40 bg-spatial-cyan/10 px-2.5 py-1.5 text-[10px] font-bold whitespace-nowrap text-spatial-cyan active:scale-95" title="Apri Effetti & Stems in una finestra separata">↗ STACCA FINESTRA</button>
              <button type="button" onClick={() => setDockRightOpen(false)} className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] font-bold whitespace-nowrap text-white/55 active:scale-95">NASCONDI ▶</button>
            </div>
          </div>
          <div className="shrink-0 min-h-[160px]">
            <FxXYPad engine={engine} deckKey={targetDeck} className="h-full min-h-[160px]" />
          </div>
          <div className="flex-1 min-h-0 overflow-auto rounded-lg border border-white/10 bg-black/20 p-1">
            <div className="text-[9px] font-black uppercase tracking-widest text-white/45 px-1 py-1">20 Club &amp; Trance Effects</div>
            <ClubTranceFxPanel engine={engine} className="h-auto" />
          </div>
          <div className="shrink-0 rounded-lg border border-white/10 bg-black/25 p-2">
            <div className="text-[9px] font-black uppercase tracking-widest text-white/45 mb-1">Stems Isolation (Deck {eqDeck})</div>
            <div className="flex flex-wrap gap-1.5">
              {(['vocal','kick','bass','instr'] as const).map((stem) => {
                const active = Boolean(deckStates[eqDeck].stems[stem]);
                const label = stem === 'vocal' ? 'Voce' : stem === 'kick' ? 'Batteria' : stem === 'bass' ? 'Basso' : 'Strumenti';
                return (
                  <button key={stem} type="button" onClick={() => handleDeckChange(eqDeck, { stems: { ...deckStates[eqDeck].stems, [stem]: !active } })} className={cn('rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap active:scale-95', active ? 'bg-emerald-400 text-black border-emerald-300' : 'text-white/70 border-white/10 bg-black/30')}>{label}</button>
                );
              })}
            </div>
          </div>
          <div className="shrink-0 rounded-lg border border-white/10 bg-black/25 p-1">
            <div className="text-[9px] font-black uppercase tracking-widest text-white/45 px-1 py-1">EQ 10 Bande (Deck {eqDeck})</div>
            <EQ10Panel
              deckKeys={activeKeys}
              activeDeck={eqDeck}
              onActiveDeckChange={setEqDeck}
              states={deckStates}
              onEQChange={handleEQChange}
              className="max-h-[220px] overflow-auto"
            />
          </div>
    </div>
  );

  const topDock = (
    <div className="h-full min-h-0 flex flex-col gap-1 p-2 overflow-hidden">
        <div className="flex items-center gap-1.5 flex-wrap mb-1 shrink-0">
          <span className="text-[10px] font-black uppercase tracking-widest text-white/45 mr-1">Top Dock</span>
          {regiaButton('2 Waveform', dockTopMode === 'wave', () => setDockTopMode('wave'), '#00f3ff')}
          {regiaButton('Piano / Synth', dockTopMode === 'piano', () => setDockTopMode('piano'), '#bc13fe')}
          <div className="flex items-center gap-1 ml-auto">
            <button type="button" onClick={() => detachDock('piano')} className="rounded-lg border border-spatial-cyan/40 bg-spatial-cyan/10 px-2.5 py-1.5 text-[10px] font-bold whitespace-nowrap text-spatial-cyan active:scale-95" title="Apri il Pianoforte in una finestra separata">↗ STACCA PIANO</button>
            <button type="button" onClick={() => openKaraokeWindow()} className="rounded-lg border border-amber-300/40 bg-amber-400/10 px-2.5 py-1.5 text-[10px] font-bold whitespace-nowrap text-amber-100 active:scale-95" title="Apri il Karaoke nel secondo schermo">📺 KARAOKE</button>
            <button type="button" onClick={() => setDockTopOpen(false)} className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] font-bold whitespace-nowrap text-white/55 active:scale-95" title="Nascondi dock superiore">▲ NASCONDI</button>
          </div>
      </div>
      <div className="flex-1 min-h-0 overflow-auto">
        {dockTopMode === 'wave' && <div className="min-h-0">{waveformStrip}</div>}
        {dockTopMode === 'piano' && <PianoSynthBar className="shrink-0" />}
      </div>
    </div>
  );

  const bottomDock = (
    <div className="h-full min-h-0 flex flex-col gap-1 p-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-1 shrink-0">
        <span className="text-[10px] font-black uppercase tracking-widest text-white/55">📚 Libreria / AutoMix / AI DJ</span>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={handleToggleRecord} className={cn('rounded-lg border px-2.5 py-1.5 text-[10px] font-bold whitespace-nowrap', recording ? 'bg-red-500 text-white border-red-300' : 'text-white/65 border-white/10 bg-black/30')}>{recording ? `REC ${recordSeconds.toFixed(1)}s` : 'REC'}</button>
          <button type="button" onClick={() => detachDock('library')} className="rounded-lg border border-spatial-cyan/40 bg-spatial-cyan/10 px-2.5 py-1.5 text-[10px] font-bold whitespace-nowrap text-spatial-cyan active:scale-95" title="Apri la Libreria in una finestra separata">↗ STACCA FINESTRA</button>
          <button type="button" onClick={() => setDockBottomOpen(false)} className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] font-bold whitespace-nowrap text-white/55 active:scale-95">▼ NASCONDI</button>
        </div>
      </div>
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
        onAddFiles={(files) => { void handleAddFiles(files); }}
        onLoadTrack={(deckKey, track) => { void loadTrack(deckKey, track); }}
        favorites={favorites}
        onToggleFavorite={handleToggleFavorite}
        musicalKey={performanceKey}
        bpm={performanceBpm}
        ai={aiDockState}
        className="flex-1 min-h-0 h-full w-full"
      />
    </div>
  );

  const dockOpen: Record<DockSide, boolean> = {
    left: dockLeftOpen,
    right: dockRightOpen,
    top: dockTopOpen,
    bottom: dockBottomOpen,
  };

  const dockLabels: Record<DockSide, string> = {
    left: 'VOCALI / MIC / SEQ',
    right: 'FX / STEMS / EQ10',
    top: 'WAVE / PIANO',
    bottom: 'LIBRERIA / AI DJ',
  };

  const toggleDock = (side: DockSide) => {
    if (side === 'left') {
      setDetachedDocks((d) => ({ ...d, left: false }));
      setDockLeftOpen((v) => !v);
      return;
    }
    if (side === 'right') {
      setDetachedDocks((d) => ({ ...d, right: false }));
      setDockRightOpen((v) => !v);
      return;
    }
    if (side === 'top') {
      setDockTopOpen((v) => !v);
      return;
    }
    setDetachedDocks((d) => ({ ...d, bottom: false }));
    setDockBottomOpen((v) => !v);
  };

  const stageVariant =
    deviceClass === 'smartphone' ? 'sheet' : deviceClass === 'tablet' ? 'overlay' : 'regia';

  const coreConsole = (
    <div className={cn('console-3d', is3dView && 'is-3d')} data-testid="regia-3d-scene" data-3d={is3dView || undefined}>
      <div className="console-3d-floor" aria-hidden />
      <div className="console-3d-rig">
        <div className="console-3d-slab">
          <CoreConsole
            decks={activeKeys.map((deckKey) => (
              <ProDeck
                key={deckKey}
                {...deckProps(deckKey)}
                video={video}
                jogSize={jogSizeLarge}
                consoleMode
                onOpenBpmPoi={(dk) => setBpmEditorDeck(dk)}
                className="h-full w-full"
              />
            ))}
            mixer={mixer}
            activeDecks={activeKeys}
          />
          <div className="console-3d-face console-3d-face-front" aria-hidden />
          <div className="console-3d-face console-3d-face-right" aria-hidden />
          <div className="console-3d-face console-3d-face-left" aria-hidden />
          <div className="console-3d-face console-3d-face-bottom" aria-hidden />
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="h-full min-h-0 flex flex-col">
        <div className="regia-toolbar shrink-0">
          <span className="text-[10px] font-black uppercase tracking-[0.18em] text-spatial-cyan mr-1">CONCERT REGIA</span>
          {regiaButton('TOP:WAVE', dockTopOpen && dockTopMode === 'wave', () => { setDockTopMode('wave'); setDockTopOpen(true); })}
          {regiaButton('TOP:PIANO', dockTopOpen && dockTopMode === 'piano', () => { setDockTopMode('piano'); setDockTopOpen(true); }, '#bc13fe')}
          {regiaButton('📺 KARAOKE', false, () => openKaraokeWindow(), '#f59e0b')}
          <div className="ml-auto flex items-center gap-1">
            {regiaButton(dockLeftOpen ? 'VOCALI ON' : 'VOCALI OFF', dockLeftOpen, () => toggleDock('left'), '#f472b6')}
            {regiaButton(dockRightOpen ? 'FX ON' : 'FX OFF', dockRightOpen, () => toggleDock('right'), '#38bdf8')}
            {regiaButton(dockBottomOpen ? 'LIB ON' : 'LIB OFF', dockBottomOpen, () => toggleDock('bottom'), '#a3e635')}
          </div>
        </div>

        <div className="flex-1 min-h-0">
          <DockStage
            variant={stageVariant}
            core={coreConsole}
            dockLeft={leftDock}
            dockRight={rightDock}
            dockTop={topDock}
            dockBottom={bottomDock}
            open={dockOpen}
            onToggle={toggleDock}
            labels={dockLabels}
          />
        </div>
      </div>
      <input
        ref={folderInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.flac,.aac,.m4a,video/*,.mp4,.mov,.m4v,.webm,.mkv,.avi"
        multiple
        {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []).filter(
            (file) => file.type.startsWith('audio/') || file.type.startsWith('video/') || /\.(mp3|wav|ogg|flac|aac|m4a|mp4|mov|m4v|webm|mkv|avi)$/i.test(file.name),
          );
          if (files.length > 0) void handleAddFiles(files);
          e.target.value = '';
        }}
      />
      {overlays}
    </>
  );
}




