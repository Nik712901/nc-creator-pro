import { useCallback, useEffect, useRef, useState } from 'react';
import { useDJEngine } from '@/context/DJEngineContext';
import { usePerformanceMode } from '@/context/PerformanceModeContext';
import { useGlobalDeck } from '@/context/GlobalDeckContext';
import { useMasterVolume } from '@/context/MasterVolumeContext';
import { useProject } from '@/context/ProjectContext';
import { useInterfaceMode } from '@/context/InterfaceModeContext';
import { useBreakpoint } from '@/hooks/useMediaQuery';
import { cn } from '@/utils/cn';
import type { DeckKey, DeckTrack, LibraryTrack, ProDeckState, TransitionMode, VideoTransition } from '@/types';
import { createLibraryTrack, suggestCompatibleTrack } from '@/utils/library';
import { NEUTRAL_EQ10 } from '@/utils/eq';
import { setDeckTitles } from '@/utils/deckTitleStore';
import { registerQuickLoad } from '@/utils/quickLoadBus';
import {
  isElectronDesktop,
  openKaraokeWindow,
  type DetachedModuleId,
} from '@/utils/detachedWindows';
import { postKaraoke, subscribeKaraoke, type KaraokeDeckSnapshot } from '@/utils/karaokeBus';
import { WavRecorder, downloadBlob } from '@/engine/WavRecorder';
import { getLiveVocalFx } from '@/engine/LiveVocalFx';
import PhotorealJogWheel from '@/components/hardware/PhotorealJogWheel';
import HardwareMixer from '@/components/hardware/HardwareMixer';
import DualWaveformBar from '@/components/hardware/DualWaveformBar';
import TransportButtons from '@/components/hardware/TransportButtons';
import TrackBrowser from '@/components/pro/TrackBrowser';
import SamplerPanel from '@/components/pro/SamplerPanel';
import BpmPoiEditor from '@/components/pro/BpmPoiEditor';
import EQ10Panel from '@/components/pro/EQ10Panel';
import VocalPanel from '@/components/pro/VocalPanel';
import PianoSynthBar from '@/components/pro/PianoSynthBar';
import ConsoleDock, { type DockTab } from '@/components/pro/ConsoleDock';
import QuickLoadSheet from '@/components/pro/QuickLoadSheet';
import { FullBrowser } from '@/components/pro/BrowserContent';
import Modal from '@/components/common/Modal';
import ConsoleStage, {
  type ConsoleDock as ConsoleDockSpec,
  type ConsoleSide,
} from '@/components/layout/ConsoleStage';
import MixerPlaylistDisplay from '@/components/hardware/MixerPlaylistDisplay';
import VideoOutWindow from '@/components/pro/VideoOutWindow';

const FALLBACK_BPM = 128;
const NEUTRAL_EQ = { low: 12, mid: 12, high: 12 };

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
    jogMode: 'vinyl' as const,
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
  A: null, B: null, C: null, D: null,
};

const INITIAL_LOADING: Record<DeckKey, boolean> = { A: false, B: false, C: false, D: false };

const DEFAULT_ACCENTS: Record<DeckKey, string> = {
  A: '#00f3ff',
  B: '#bc13fe',
  C: '#10b981',
  D: '#f59e0b',
};

interface StudioDesktopViewProps {
  video?: boolean;
  automix?: boolean;
}

export default function StudioDesktopView({ video = false, automix = false }: StudioDesktopViewProps) {
  const engine = useDJEngine();
  const project = useProject();
  const { isFullConsole } = useBreakpoint();
  useInterfaceMode();
  const { mode: _mode, setMode } = usePerformanceMode();
  const { volume: masterVolume, setVolume: setMasterVolume } = useMasterVolume();
  const { activeDecks: activeKeys, is3dView } = useGlobalDeck();

  const [deckStates, setDeckStates] = useState<Record<DeckKey, ProDeckState>>(INITIAL_DECK_STATES);
  const [tracks, setTracks] = useState<Record<DeckKey, DeckTrack | null>>(INITIAL_TRACKS);
  const [videoUrls, setVideoUrls] = useState<Record<DeckKey, string | null>>({ A: null, B: null, C: null, D: null });
  const [_loadingDecks, setLoadingDecks] = useState<Record<DeckKey, boolean>>(INITIAL_LOADING);
  const [library, setLibrary] = useState<LibraryTrack[]>([]);
  const [targetDeck, setTargetDeck] = useState<DeckKey>('A');
  const [crossfader, setCrossfader] = useState(0);
  const [videoCrossfader, setVideoCrossfader] = useState(0);
  const [videoTransition, setVideoTransition] = useState<VideoTransition>('dissolve');
  const [bpmEditorDeck, setBpmEditorDeck] = useState<DeckKey | null>(null);
  const [videoOutOpen, setVideoOutOpen] = useState(false);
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
  const [dockTab, setDockTab] = useState<DockTab>(automix ? 'ai' : 'library');
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [aiDjEnabled, setAiDjEnabled] = useState(false);
  const [vibe, setVibe] = useState<'party' | 'chill' | 'trance' | 'club'>('party');
  const [transitionMode, setTransitionMode] = useState<TransitionMode>('bass-swap');
  const [transitionBeats, setTransitionBeats] = useState<8 | 16>(8);
  const [transitionProgress, setTransitionProgress] = useState(0);

  const [dockLeftOpen, setDockLeftOpen] = useState(false);
  const [dockRightOpen, setDockRightOpen] = useState(false);
  const [dockTopOpen, setDockTopOpen] = useState(false);
  const [dockBottomOpen, setDockBottomOpen] = useState(false);
  const [_dockTopMode, setDockTopMode] = useState<'wave' | 'piano' | 'library'>('wave');

  const deckStatesRef = useRef(deckStates);
  const tracksRef = useRef(tracks);
  const recorderRef = useRef<WavRecorder | null>(null);
  const autoMixTimerRef = useRef<number | null>(null);
  const handleAutoMixRef = useRef<() => void>(() => {});
  const transitionIdRef = useRef(0);
  const liveVocalRef = useRef<ReturnType<typeof getLiveVocalFx> | null>(null);
  const [_micLive, _setMicLive] = useState(false);
  const [_micBusy, _setMicBusy] = useState(false);
  const [_micError, _setMicError] = useState<string | null>(null);

  useEffect(() => { deckStatesRef.current = deckStates; }, [deckStates]);
  useEffect(() => { tracksRef.current = tracks; }, [tracks]);

  useEffect(() => {
    activeKeys.forEach((deckKey) => {
      engine.setVolume(deckKey, 85);
      engine.setChannelGain(deckKey, 50);
      engine.setEQ(deckKey, NEUTRAL_EQ);
      engine.setEQ10(deckKey, NEUTRAL_EQ10);
      engine.setFilter(deckKey, 0);
    });
  }, [engine, activeKeys]);

  useEffect(() => {
    setDeckTitles({
      A: tracks.A?.title ?? null,
      B: tracks.B?.title ?? null,
      C: tracks.C?.title ?? null,
      D: tracks.D?.title ?? null,
    });
  }, [tracks]);

  useEffect(() => registerQuickLoad({ openLibrary: (deck) => setQuickLoadDeck(deck) }), []);

  useEffect(() => { if (automix) setDockTab('ai'); }, [automix]);

  // In 2-deck mode, keep C/D paused. In 4-deck mode, all decks are active.
  useEffect(() => {
    if (activeKeys.length === 2) {
      (['C', 'D'] as DeckKey[]).forEach((deckKey) => engine.pause(deckKey));
    }
  }, [engine, activeKeys.length]);

  useEffect(() => () => {
    activeKeys.forEach((deckKey) => engine.pause(deckKey));
    recorderRef.current?.cancel();
    window.clearTimeout(autoMixTimerRef.current ?? undefined);
  }, [engine, activeKeys]);

  const handleDeckChange = useCallback((deckKey: DeckKey, patch: Partial<ProDeckState>) => {
    setDeckStates((prev) => ({ ...prev, [deckKey]: { ...prev[deckKey], ...patch } }));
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
  }, [engine]);

  const handleSync = useCallback((deckKey: DeckKey) => {
    const current = deckStatesRef.current;
    const currentTracks = tracksRef.current;
    const reference = activeKeys.find((k) => k !== deckKey && current[k].isPlaying) ??
      activeKeys.find((k) => k !== deckKey && currentTracks[k] !== null);
    if (!reference) return;
    const referenceBpm = (currentTracks[reference]?.bpm ?? FALLBACK_BPM) * (1 + current[reference].pitch / 100);
    const ownBpm = currentTracks[deckKey]?.bpm ?? FALLBACK_BPM;
    const pitch = Math.max(-16, Math.min(16, (referenceBpm / ownBpm - 1) * 100));
    handleDeckChange(deckKey, { pitch: Math.round(pitch * 10) / 10 });
  }, [activeKeys, handleDeckChange]);

  const _handlePhraseSync = useCallback((deckKey: DeckKey) => {
    handleSync(deckKey);
    const current = deckStatesRef.current;
    const currentTracks = tracksRef.current;
    const reference = activeKeys.find((k) => k !== deckKey && current[k].isPlaying) ??
      activeKeys.find((k) => k !== deckKey && currentTracks[k] !== null);
    if (!reference) return;
    const refTrack = currentTracks[reference];
    const refBaseBpm = refTrack?.bpm ?? FALLBACK_BPM;
    const refBpm = refBaseBpm * (1 + current[reference].pitch / 100);
    const ownBpm = refBpm;
    const refPos = engine.getPosition(reference);
    const ownPos = engine.getPosition(deckKey);
    const refBeatSec = 60 / Math.max(1, refBpm);
    const ownBeatSec = 60 / Math.max(1, ownBpm);
    const phraseBeats = 32;
    const refPhase = ((refPos / refBeatSec) % phraseBeats + phraseBeats) % phraseBeats;
    const ownPhase = ((ownPos / ownBeatSec) % phraseBeats + phraseBeats) % phraseBeats;
    let deltaBeats = refPhase - ownPhase;
    if (deltaBeats > phraseBeats / 2) deltaBeats -= phraseBeats;
    if (deltaBeats < -phraseBeats / 2) deltaBeats += phraseBeats;
    const target = ownPos + deltaBeats * ownBeatSec;
    if (Number.isFinite(target)) engine.seek(deckKey, Math.max(0, target));
  }, [engine, handleSync]);

  const handleCrossfaderChange = useCallback((value: number) => {
    setCrossfader(value);
    engine.setCrossfader(value);
  }, [engine]);

  const handleMasterVolumeChange = useCallback((value: number) => {
    setMasterVolume(value);
  }, [setMasterVolume]);

  const handleBpmPoiSave = useCallback((deckKey: DeckKey, bpm: number, _pois: any[]) => {
    const next = { ...bpmOverrides };
    next[deckKey] = bpm;
    setBpmOverrides(next);
    const baseBpm = tracks[deckKey]?.bpm ?? FALLBACK_BPM;
    const pitch = Math.round(((bpm / baseBpm) - 1) * 1000) / 10;
    handleDeckChange(deckKey, { pitch });
  }, [handleDeckChange, tracks, bpmOverrides]);

  const handleEQChange = useCallback((deckKey: DeckKey, gains: number[]) => {
    handleDeckChange(deckKey, { eq10: [...gains] });
  }, [handleDeckChange]);

  const handleToggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]));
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

    const outgoing: DeckKey = crossfader >= 0 ? rightDeck : leftDeck;
    const incoming: DeckKey = outgoing === leftDeck ? rightDeck : leftDeck;

    if (transitionMode === 'filter') {
      engine.setFilter(outgoing, 62); engine.setFilter(incoming, 0);
    } else if (transitionMode === 'echo') {
      engine.setEchoStrength(outgoing, 60); engine.setReverb(outgoing, 38, 55, false);
    } else {
      engine.setEQ(outgoing, { ...deckStatesRef.current[outgoing].eq, low: 0 });
      engine.setEQ(incoming, { ...deckStatesRef.current[incoming].eq, low: 16 });
    }

    const startValue = crossfader;
    const endValue = startValue < 0 ? 1 : -1;
    const seconds = Math.max(1, (transitionBeats * 60) / Math.max(targetBpm, 1));
    const durationMs = seconds * 1000;
    const startAt = performance.now();
    const transitionId = ++transitionIdRef.current;
    setTransitionProgress(0);

    const finish = () => {
      if (transitionIdRef.current !== transitionId) return;
      engine.setFilter(leftDeck, 0); engine.setFilter(rightDeck, 0);
      engine.setEchoStrength(leftDeck, 0); engine.setEchoStrength(rightDeck, 0);
      engine.setEQ(leftDeck, deckStatesRef.current[leftDeck].eq);
      engine.setEQ(rightDeck, deckStatesRef.current[rightDeck].eq);
      setTimeout(() => { if (transitionIdRef.current === transitionId) setTransitionProgress(0); }, 700);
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
  }, [engine, handleCrossfaderChange, handleDeckChange, transitionMode, transitionBeats]);
  handleAutoMixRef.current = handleAutoMix;

  // Load track logic - use inline async IIFE to avoid TypeScript parser issues
  const loadTrack = useCallback((deckKey: DeckKey, track: LibraryTrack) => {
    setLoadingDecks((prev) => ({ ...prev, [deckKey]: true }));
    (async () => {
      try {
        const isVideo = track.file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(track.file.name);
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

        const newTrack = { title: track.title, duration: engine.getDuration(deckKey), bpm: track.bpm, key: track.key };
        const newVideoUrl = isVideo ? URL.createObjectURL(track.file) : null;
        const newDeckState = { isPlaying: false, isCue: false, pitch: 0, cueOffset: 0, loopIn: null, loopOut: null, isLooping: false, loopBeats: 4, hotCues: [null, null, null, null, null, null, null, null], eq10: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], monitor: false };

        setTracks((prev) => ({ ...prev, [deckKey]: newTrack }));
        setVideoUrls((prev) => {
          const old = prev[deckKey];
          if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
          return { ...prev, [deckKey]: newVideoUrl } as Record<DeckKey, string | null>;
        });
        setDeckStates((prev) => ({ ...prev, [deckKey]: newDeckState }));
        setTargetDeck(deckKey);
      } catch (error) {
        console.error(`Impossibile decodificare "${track.title}"`, error);
      } finally {
        setLoadingDecks((prev) => ({ ...prev, [deckKey]: false }));
      }
    })();
  }, [engine]);

  const handleAddFiles = useCallback(async (files: File[]) => {
    const parsed = await Promise.all(files.map((file) => createLibraryTrack(file)));
    setLibrary((prev) => {
      const existing = new Set(prev.map((t) => t.id));
      return [...prev, ...parsed.filter((t) => !existing.has(t.id))];
    });
  }, []);

  const _handleOpenLibrary = useCallback(() => {
    setBrowserPreset({ tab: 'brani' });
    setBrowserOpen(true);
  }, []);

  const handleOpenAiDock = useCallback(() => {
    setDockBottomOpen(true);
    setDockTab('ai');
  }, []);

  const _handleOpenFavorites = useCallback(() => {
    setBrowserPreset({ tab: 'playlist', playlist: 'Preferiti' });
    setBrowserOpen(true);
  }, []);

  const _handleSuggestTrack = useCallback(() => {
    const sourceDeck = activeKeys.find((k) => deckStatesRef.current[k].isPlaying && tracksRef.current[k]) ??
      activeKeys.find((k) => tracksRef.current[k]) ?? 'A';
    const sourceTrack = tracksRef.current[sourceDeck];
    const sourceBpm = sourceTrack ? sourceTrack.bpm * (1 + deckStatesRef.current[sourceDeck].pitch / 100) : FALLBACK_BPM;
    const sourceKey = sourceTrack?.key ?? '08A';
    const loadedTitles = new Set(activeKeys.map((k) => tracksRef.current[k]?.title).filter((t): t is string => Boolean(t)));
    const suggestion = suggestCompatibleTrack({ bpm: sourceBpm, key: sourceKey }, library, new Set(library.filter((t) => loadedTitles.has(t.title)).map((t) => t.id)));
    if (!suggestion) return;
    const freeDeck = activeKeys.find((k) => !tracksRef.current[k]) ?? activeKeys.find((k) => !deckStatesRef.current[k].isPlaying && k !== sourceDeck) ?? sourceDeck;
    loadTrack(freeDeck, suggestion.track);
  }, [activeKeys, library, loadTrack]);

  const _handleLoadFromFile = useCallback(async (deckKey: DeckKey, file: File) => {
    const track = await createLibraryTrack(file);
    setLibrary((prev) => (prev.some((item) => item.id === track.id) ? prev : [...prev, track]));
    await loadTrack(deckKey, track);
  }, [loadTrack]);

  useEffect(() => {
    if (!recording) return;
    const interval = window.setInterval(() => setRecordSeconds((v) => v + 0.1), 100);
    return () => window.clearInterval(interval);
  }, [recording]);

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
    if (blob) downloadBlob(blob, `NC-CREATOR-PRO-MIX-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.wav`);
  }, [engine, recording]);

  const handleTakeOver = useCallback(() => {
    transitionIdRef.current += 1;
    window.clearTimeout(autoMixTimerRef.current ?? undefined);
    setAiDjEnabled(false);
    setTransitionProgress(0);
  }, []);

  const handleAiDjToggle = useCallback(() => {
    setAiDjEnabled((current) => {
      if (current) { transitionIdRef.current += 1; window.clearTimeout(autoMixTimerRef.current ?? undefined); setTransitionProgress(0); }
      return !current;
    });
  }, []);

  const applyDeckStateToEngine = useCallback((deckKey: DeckKey, state: ProDeckState) => {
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
  }, [engine]);

  const buildProject = useCallback(() => ({
    format: 'ncpro' as const, version: 1, savedAt: new Date().toISOString(), layout: '2' as const,
    tracks, deckStates, bpmOverrides, crossfader, masterVolume, favorites, videoTransition,
  }), [tracks, deckStates, bpmOverrides, crossfader, masterVolume, favorites, videoTransition]);

  const applyProject = useCallback((incoming: any) => {
    if (incoming.deckStates) {
      const next = { ...deckStatesRef.current };
      (Object.keys(incoming.deckStates) as DeckKey[]).forEach((deckKey) => {
        const saved = incoming.deckStates[deckKey];
        if (!saved) return;
        next[deckKey] = { ...deckStatesRef.current[deckKey], ...saved };
        applyDeckStateToEngine(deckKey, next[deckKey]);
      });
      deckStatesRef.current = next; setDeckStates(next);
    }
    if (incoming.tracks) {
      const nextTracks = { ...tracksRef.current };
      (Object.keys(incoming.tracks) as DeckKey[]).forEach((deckKey) => {
        const saved = incoming.tracks[deckKey]; if (saved !== undefined) nextTracks[deckKey] = saved;
      });
      tracksRef.current = nextTracks; setTracks(nextTracks);
    }
    if (incoming.bpmOverrides) setBpmOverrides({ ...incoming.bpmOverrides });
    if (typeof incoming.crossfader === 'number') { setCrossfader(incoming.crossfader); engine.setCrossfader(incoming.crossfader); }
    if (typeof incoming.masterVolume === 'number') { setMasterVolume(incoming.masterVolume); engine.setMasterVolume(incoming.masterVolume); }
    if (incoming.favorites) setFavorites([...incoming.favorites]);
    if (incoming.videoTransition) setVideoTransition(incoming.videoTransition);
  }, [applyDeckStateToEngine, engine, setMasterVolume]);

  // Karaoke command handlers - declared early to avoid temporal dead zone
  const handleVideoCommand = useCallback(async (deckKey: DeckKey, action: any) => {
    if (action === 'autoMix') { handleAutoMixRef.current(); return; }
    const current = deckStatesRef.current[deckKey];
    if (action === 'play') { if (current.isPlaying) { engine.pause(deckKey); handleDeckChange(deckKey, { isPlaying: false }); } else if (engine.getDuration(deckKey) > 0) { const started = await engine.play(deckKey); if (started) handleDeckChange(deckKey, { isPlaying: true }); } }
    else if (action === 'pause') { engine.pause(deckKey); handleDeckChange(deckKey, { isPlaying: false }); }
    else if (action === 'stop') { engine.stop(deckKey); handleDeckChange(deckKey, { isPlaying: false, isCue: false }); }
    else if (action === 'cue') { await handleCueControl(deckKey); }
    else if (action === 'sync') { handleSync(deckKey); }
  }, [engine, handleDeckChange, handleSync]);

  const handleCueControl = useCallback(async (deckKey: DeckKey) => {
    const current = deckStatesRef.current[deckKey];
    if (!current.isCue) { const cuePoint = engine.getPosition(deckKey); engine.setCuePoint(deckKey, cuePoint); handleDeckChange(deckKey, { isCue: true, cueOffset: cuePoint }); if (!current.isPlaying && engine.getDuration(deckKey) > 0) { engine.seek(deckKey, cuePoint); const started = await engine.play(deckKey); if (started) handleDeckChange(deckKey, { isPlaying: true }); } }
    else { handleDeckChange(deckKey, { isCue: false }); if (current.isPlaying) { engine.seek(deckKey, engine.getCuePoint(deckKey)); await engine.unlock(); } }
  }, [engine, handleDeckChange]);

  const handleKeyShift = useCallback((deckKey: DeckKey, semitones: number) => { handleDeckChange(deckKey, { pitch: Math.max(-48, Math.min(48, (deckStatesRef.current[deckKey]?.pitch ?? 0) + semitones * 100)) }); }, [handleDeckChange]);
  const handleSpeedAdjust = useCallback((deckKey: DeckKey, direction: 'up' | 'down') => { const rate = direction === 'up' ? Math.min(4, (1 + (deckStatesRef.current[deckKey]?.pitch ?? 0) / 100) * 1.05) : Math.max(0.25, (1 + (deckStatesRef.current[deckKey]?.pitch ?? 0) / 100) / 1.05); handleDeckChange(deckKey, { pitch: Math.round((rate * 100 - 100) * 10) / 10 }); }, [handleDeckChange]);
  const handleVocalMute = useCallback((deckKey: DeckKey) => { const current = deckStatesRef.current[deckKey]; handleDeckChange(deckKey, { stems: { ...current.stems, vocal: !current.stems.vocal } }); }, [handleDeckChange]);
  const handleHarmonizerChange = useCallback((_deckKey: DeckKey, value: boolean) => { setHarmonizer(value); }, []);
  const handleVideoCuePad = useCallback((deckKey: DeckKey, index: number) => { const track = tracksRef.current[deckKey]; const bpm = bpmOverrides[deckKey] ?? (track?.bpm ?? FALLBACK_BPM) * (1 + deckStatesRef.current[deckKey].pitch / 100); const beatSeconds = 60 / Math.max(1, bpm); const cuePoint = Math.max(0, engine.getPosition(deckKey) + index * beatSeconds); engine.setCuePoint(deckKey, cuePoint); handleDeckChange(deckKey, { isCue: true, cueOffset: cuePoint }); if (!deckStatesRef.current[deckKey].isPlaying && engine.getDuration(deckKey) > 0) { void engine.play(deckKey).then((started) => { if (started) handleDeckChange(deckKey, { isPlaying: true }); }); } }, [engine, handleDeckChange, bpmOverrides]);
  const handleMicChange = useCallback((_deckKey: DeckKey, value: number) => { setMicLevel(value); }, []);
  const handleVocalDelayChange = useCallback((deckKey: DeckKey, value: number) => { setVocalDelay(value); engine.setEchoStrength(deckKey, value); }, [engine]);
  const handleVocalReverbChange = useCallback((deckKey: DeckKey, value: number) => { setVocalReverb(value); engine.setReverb(deckKey, value, 50, false); }, [engine]);

  useEffect(() => project.register({ getProject: buildProject, applyProject }), [project, buildProject, applyProject]);

  const bpmFor = (deckKey: DeckKey) => bpmOverrides[deckKey] ?? (tracks[deckKey]?.bpm ?? FALLBACK_BPM) * (1 + deckStates[deckKey].pitch / 100);

  const performanceDeck = activeKeys.find((k) => deckStates[k].isPlaying && tracks[k]) ?? activeKeys.find((k) => tracks[k]) ?? 'A';
  const performanceKey = tracks[performanceDeck]?.key ?? '08A';
  const performanceBpm = bpmFor(performanceDeck);

  useEffect(() => { const live = getLiveVocalFx(engine); liveVocalRef.current = live; live.setPreset('natural'); }, [engine]);
  useEffect(() => { liveVocalRef.current?.setAutoTune(true); }, []);
  useEffect(() => { liveVocalRef.current?.setScale(performanceKey); }, [performanceKey]);
  useEffect(() => { liveVocalRef.current?.setInputLevel(72); }, []);
  useEffect(() => { liveVocalRef.current?.setDelay(vocalDelay); }, [vocalDelay]);
  useEffect(() => { liveVocalRef.current?.setReverb(vocalReverb); }, [vocalReverb]);

  const karaokeLiveRef = useRef({ engine, bpmFor, harmonizer, micLevel, vocalDelay, vocalReverb, videoCommandDeck: 'A' as 'A' | 'B' });
  karaokeLiveRef.current = { engine, bpmFor, harmonizer, micLevel, vocalDelay, vocalReverb, videoCommandDeck: videoCrossfader < 0 ? 'A' : 'B' };

  useEffect(() => {
    const publish = () => {
      const live = karaokeLiveRef.current;
      const decks: KaraokeDeckSnapshot[] = (['A', 'B'] as const).map((deck) => {
        const state = deckStatesRef.current[deck];
        const track = tracksRef.current[deck];
        return { deck, title: track?.title ?? null, bpm: live.bpmFor(deck), isPlaying: state.isPlaying, isCue: state.isCue, position: live.engine.getPosition(deck), duration: live.engine.getDuration(deck) || track?.duration || 0, vocalMuted: !state.stems.vocal, harmonizer: live.harmonizer, micLevel: live.micLevel, vocalDelay: live.vocalDelay, vocalReverb: live.vocalReverb };
      });
      postKaraoke({ type: 'state', decks, activeDeck: live.videoCommandDeck, masterTitle: tracksRef.current.A?.title ?? tracksRef.current.B?.title ?? null });
    };
    publish(); const id = window.setInterval(publish, 300); return () => window.clearInterval(id);
  }, []);

  useEffect(() => subscribeKaraoke((msg) => {
    if (msg.type === 'command') { handleVideoCommand(msg.deck, msg.action); return; }
    if (msg.type !== 'control') return;
    const p = msg.payload;
    if (p.control === 'key') handleKeyShift(msg.deck, p.semitones);
    else if (p.control === 'speed') handleSpeedAdjust(msg.deck, p.direction);
    else if (p.control === 'vocalMute') handleVocalMute(msg.deck);
    else if (p.control === 'harmonizer') handleHarmonizerChange(msg.deck, p.value);
    else if (p.control === 'cuePad') handleVideoCuePad(msg.deck, p.index);
    else if (p.control === 'mic') handleMicChange(msg.deck, p.value);
    else if (p.control === 'delay') handleVocalDelayChange(msg.deck, p.value);
    else if (p.control === 'reverb') handleVocalReverbChange(msg.deck, p.value);
  }), [handleVideoCommand, handleKeyShift, handleSpeedAdjust, handleVocalMute, handleHarmonizerChange, handleVideoCuePad, handleMicChange, handleVocalDelayChange, handleVocalReverbChange]);

  const openModule = useCallback((id: DetachedModuleId) => {
    if (id === 'video') { openKaraokeWindow(); return; }
    if (isElectronDesktop()) {
      if (id === 'piano') { setDockTopMode('piano'); setDockTopOpen(true); return; }
      if (id === 'vocals') { setDockLeftOpen(true); return; }
      if (id === 'fx') { setDockRightOpen(true); return; }
      setDockBottomOpen(true); setDockTab('library');
      return;
    }
  }, []);

  const jogSizeLarge = Math.round(typeof window !== 'undefined' ? Math.min(window.innerHeight * 0.38, 290) : 290);

  const mixer = (
    <HardwareMixer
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
      onVideoTransitionChange={(t: string) => setVideoTransition(t as any)}
      onOpenVideoOut={() => setVideoOutOpen(true)}
      onAutoMix={handleOpenAiDock}
      isRecording={recording}
      recordTime={recordSeconds}
      onRecordToggle={handleToggleRecord}
      onCrossfaderCurveChange={setTransitionMode as any}
      faderHeight={isFullConsole ? 122 : 104}
      showPitchSliders
      showMasterVu
      compact
    />
  );

  const playlistDisplay = (
    <MixerPlaylistDisplay
      tracks={library}
      loadedTitles={{ A: tracks.A?.title ?? null, B: tracks.B?.title ?? null, C: tracks.C?.title ?? null, D: tracks.D?.title ?? null }}
      onLoadTrack={loadTrack}
      onAddFiles={handleAddFiles}
      activeDecks={activeKeys}
      targetDeck={targetDeck}
      onTargetDeckChange={setTargetDeck}
      listHeight={isFullConsole ? 96 : 76}
      className="shrink-0"
    />
  );

  const waveformBar = (
    <DualWaveformBar
      engine={engine}
      deckKeys={activeKeys}
      tracks={tracks}
      states={deckStates}
      bpmFor={bpmFor}
      onStateChange={handleDeckChange}
      _waveformHeight={isFullConsole ? 70 : 55}
      showLoopBar
      className="h-[160px]"
    />
  );

  const bottom = (
    <div className={cn('flex gap-4', 'h-[180px]')}>
      <TrackBrowser
        tracks={library}
        targetDeck={targetDeck}
        onTargetDeckChange={setTargetDeck}
        onAddFiles={handleAddFiles}
        onLoadTrack={loadTrack}
        onAutoMix={handleAutoMix}
        className="flex-1 min-w-0"
      />
      <SamplerPanel className="w-[clamp(240px,26vw,380px)] shrink-0" />
    </div>
  );

  const consoleOpen: Record<ConsoleSide, boolean> = {
    left: dockLeftOpen,
    right: dockRightOpen,
    top: dockTopOpen,
    bottom: dockBottomOpen,
  };

  const closeSide = (side: ConsoleSide) => {
    if (side === 'left') setDockLeftOpen(false);
    else if (side === 'right') setDockRightOpen(false);
    else if (side === 'top') setDockTopOpen(false);
    else setDockBottomOpen(false);
  };

  const toggleSide = (side: ConsoleSide) => {
    if (side === 'left') setDockLeftOpen((value) => !value);
    else if (side === 'right') setDockRightOpen((value) => !value);
    else if (side === 'top') setDockTopOpen((value) => !value);
    else setDockBottomOpen((value) => !value);
  };

  const consoleDocks: Record<ConsoleSide, ConsoleDockSpec> = {
    top: {
      title: 'Tastiera Elettronica Professionale',
      onDetach: () => openModule('piano'),
      content: (
        <div className="h-full w-full">
          <PianoSynthBar className="w-full" />
        </div>
      ),
    },
    left: {
      title: 'Regia Sinistra — Mic / Auto-Tune / Voice Changer',
      onDetach: () => openModule('vocals'),
      content: (
        <div className="space-y-3">
          <div className="rounded-xl border border-white/10 bg-black/30 p-3">
            <h3 className="mb-2 text-[10px] font-black uppercase tracking-widest text-white/50">🎤 Microfono Live</h3>
            <div className="grid gap-2">
              <label className="flex items-center gap-2 text-xs font-bold text-white/70">
                <input type="checkbox" checked={_micLive} onChange={() => {}} className="h-4 w-4 accent-cyan-400" />
                Attivo
              </label>
              <div className="flex items-center gap-2">
                <span className="w-16 shrink-0 text-[10px] font-bold text-white/50">GAIN</span>
                <input type="range" min={0} max={100} value={micLevel} onChange={(e) => setMicLevel(Number(e.target.value))} className="min-w-0 flex-1 accent-cyan-400" />
                <span className="w-8 shrink-0 text-right font-mono text-[10px] text-cyan-300">{micLevel}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-16 shrink-0 text-[10px] font-bold text-white/50">MONITOR</span>
                <input type="range" min={0} max={100} defaultValue={50} className="min-w-0 flex-1 accent-fuchsia-400" />
                <span className="w-8 shrink-0 text-right font-mono text-[10px] text-fuchsia-300">50</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/30 p-3">
            <h3 className="mb-2 text-[10px] font-black uppercase tracking-widest text-white/50">🎙️ Auto-Tune Live</h3>
            <div className="grid gap-2">
              <label className="flex items-center gap-2 text-xs font-bold text-white/70">
                <input type="checkbox" defaultChecked className="h-4 w-4 accent-emerald-400" /> Attivo
              </label>
              <div className="flex items-center gap-2">
                <span className="w-16 shrink-0 text-[10px] font-bold text-white/50">SPEED</span>
                <input type="range" min={0} max={100} defaultValue={30} className="min-w-0 flex-1 accent-emerald-400" />
                <span className="w-8 shrink-0 text-right font-mono text-[10px] text-emerald-300">30</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-16 shrink-0 text-[10px] font-bold text-white/50">AMOUNT</span>
                <input type="range" min={0} max={100} defaultValue={80} className="min-w-0 flex-1 accent-emerald-400" />
                <span className="w-8 shrink-0 text-right font-mono text-[10px] text-emerald-300">80</span>
              </div>
              <select className="w-full rounded border border-white/10 bg-black/50 px-2 py-1 text-[11px] font-bold text-white">
                <option>Scala: Cromatica</option>
                <option>Scala: Maggiore</option>
                <option>Scala: Minore</option>
                <option>Scala: {performanceKey}</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/30 p-3">
            <h3 className="mb-2 text-[10px] font-black uppercase tracking-widest text-white/50">🗣️ Voice Changer</h3>
            <div className="grid grid-cols-2 gap-1.5">
              {['Natural', 'Female', 'Male', 'Robot', 'Chipmunk', 'Demon', 'Arena', 'Megaphone'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="rounded-lg border px-1.5 py-1.5 text-[9px] font-black uppercase tracking-wider transition-all active:scale-95"
                  style={{
                    background: preset === 'Natural' ? '#10b98133' : 'transparent',
                    borderColor: preset === 'Natural' ? '#10b981' : '#3a3a4a',
                    color: preset === 'Natural' ? '#10b981' : 'white',
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/30 p-3">
            <h3 className="mb-2 text-[10px] font-black uppercase tracking-widest text-white/50">🎹 Vocal Pads / Sequencer</h3>
            <div className="grid grid-cols-4 gap-1.5">
              {Array.from({ length: 16 }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  className="aspect-square rounded-lg border border-white/10 bg-white/5 text-[8px] font-bold uppercase transition-all hover:border-cyan-400/50 hover:bg-cyan-400/10 active:scale-95"
                >
                  PAD {i + 1}
                </button>
              ))}
            </div>
          </div>
        </div>
      ),
    },
    right: {
      title: 'Regia Destra — Stems / FX Pad / EQ 10',
      onDetach: () => openModule('fx'),
      content: (
        <div className="space-y-3">
          <div className="rounded-xl border border-white/10 bg-black/30 p-3">
            <h3 className="mb-2 text-[10px] font-black uppercase tracking-widest text-white/50">🎚️ Stems Isolation (Deck A)</h3>
            <div className="space-y-1.5">
              {(['vocal', 'drums', 'bass', 'other'] as const).map((stem) => {
                const colors = { vocal: '#00f3ff', drums: '#f59e0b', bass: '#10b981', other: '#bc13fe' };
                return (
                  <div key={stem} className="flex items-center gap-1.5">
                    <span className="w-12 shrink-0 text-[9px] font-black uppercase text-white/60">{stem}</span>
                    <input type="range" min={0} max={100} defaultValue={100} className="min-w-0 flex-1" style={{ accentColor: colors[stem] }} />
                    <span className="w-7 shrink-0 text-right font-mono text-[9px] text-white/60">100</span>
                    <button type="button" className="h-7 w-7 shrink-0 rounded border border-white/10 bg-white/5 text-[9px] font-bold text-white/60 hover:text-white">S</button>
                    <button type="button" className="h-7 w-7 shrink-0 rounded border border-white/10 bg-white/5 text-[9px] font-bold text-white/60 hover:text-white">M</button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/30 p-3">
            <h3 className="mb-2 text-[10px] font-black uppercase tracking-widest text-white/50">🎛️ FX Pad X/Y</h3>
            <div className="relative aspect-square max-h-56 overflow-hidden rounded-lg border border-white/10 bg-black/50">
              <div className="absolute inset-0 flex items-center justify-center text-[10px] font-black uppercase tracking-widest text-white/20">FX Pad Area</div>
              <div className="pointer-events-none absolute inset-0 grid grid-cols-4 grid-rows-4 gap-1 p-2">
                {['Filter', 'Reverb', 'Echo', 'Delay', 'Flanger', 'Phaser', 'Distortion', 'AutoWah', 'Crush', 'Gate', 'Pan', 'Width', 'Pitch', 'Formant', 'Vocoder', 'Freeze'].map((fx) => (
                  <div key={fx} className="rounded border border-white/10 bg-white/5 text-[7px] font-bold uppercase text-white/40" />
                ))}
              </div>
            </div>
            <div className="mt-2 flex gap-1.5">
              <select className="min-w-0 flex-1 rounded border border-white/10 bg-black/50 px-1.5 py-1 text-[10px] font-bold text-white">
                <option>FX X: Filter</option>
                <option>FX X: Reverb</option>
                <option>FX X: Echo</option>
              </select>
              <select className="min-w-0 flex-1 rounded border border-white/10 bg-black/50 px-1.5 py-1 text-[10px] font-bold text-white">
                <option>FX Y: Reverb</option>
                <option>FX Y: Delay</option>
                <option>FX Y: Flanger</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/30 p-3">
            <h3 className="mb-2 text-[10px] font-black uppercase tracking-widest text-white/50">🎚️ EQ 10 Bande (Deck A)</h3>
            <EQ10Panel
              deckKeys={['A']}
              activeDeck="A"
              onActiveDeckChange={() => {}}
              states={deckStates}
              onEQChange={handleEQChange}
              touch
              className="max-h-80"
            />
          </div>
        </div>
      ),
    },
    bottom: {
      title: 'Libreria / AI Auto-Mix / Sampler',
      onDetach: () => openModule('library'),
      content: (
        <ConsoleDock
          activeTab={dockTab}
          onTabChange={setDockTab}
          engine={engine}
          deckKeys={activeKeys}
          activeDeck={targetDeck}
          onActiveDeckChange={setTargetDeck}
          states={deckStates}
          onEQChange={handleEQChange}
          onDeckChange={handleDeckChange}
          library={library}
          targetDeck={targetDeck}
          onTargetDeckChange={setTargetDeck}
          onAddFiles={handleAddFiles}
          onLoadTrack={loadTrack}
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
            advice: `AI: ${performanceKey} • ${performanceBpm.toFixed(1)} BPM`,
          }}
          className="h-full"
        />
      ),
    },
  };

  return (
    <div className="studio-desktop-view relative flex h-full w-full flex-col overflow-hidden bg-[#050508]">
      <div className={cn('console-3d', is3dView && 'is-3d')} data-testid="studio-desktop-3d-scene" data-3d={is3dView || undefined}>
        <div className="console-3d-floor" aria-hidden />
        <div className="console-3d-rig">
          <div className="console-3d-slab">
            <ConsoleStage
              docks={consoleDocks}
              open={consoleOpen}
              onToggle={toggleSide}
              onClose={closeSide}
              labels={{
                left: 'Regia Sinistra',
                right: 'Regia Destra',
                top: 'Tastiera',
                bottom: 'Libreria / AI',
              }}
              className="flex-1"
            >
              <div className="console-fit" data-testid="studio-hardware-console">
          <div className="shrink-0">{waveformBar}</div>

          {/* Display orizzontale rialzato stile XDJ-RX3, sopra mixer e piatti */}
          <div className="shrink-0" data-testid="studio-playlist-slot">
            {playlistDisplay}
          </div>

          <div className="flex min-h-0 flex-1 items-stretch gap-3" data-testid="studio-core-row">
            <div className="flex min-w-0 flex-1 flex-col" data-deck="A">
              <div className="flex flex-1 items-center justify-center">
                <PhotorealJogWheel
                  size={jogSizeLarge}
                  accent={DEFAULT_ACCENTS.A}
                  mode={deckStates.A.jogMode}
                  deckStatus={deckStates.A.isPlaying ? 'playing' : deckStates.A.isCue ? 'paused' : 'stopped'}
                  isPlaying={deckStates.A.isPlaying}
                  position={engine.getPosition('A')}
                  duration={engine.getDuration('A') || tracks.A?.duration || 0}
                  coverUrl={videoUrls.A}
                  bpm={bpmFor('A')}
                  onJogStart={() => engine.beginScratch('A')}
                  onJogMove={(delta, mode) => {
                    if (mode === 'vinyl') {
                      const beat = 60 / Math.max(1, bpmFor('A'));
                      engine.scratchTo('A', engine.getPosition('A') + delta * beat * 0.55, delta > 0 ? 1 : -1);
                    } else {
                      engine.setPitchBend('A', Math.max(-0.24, Math.min(0.24, delta * 1.3)));
                    }
                  }}
                  onJogEnd={(mode) => {
                    if (mode === 'vinyl') engine.endScratch('A', true);
                    else engine.setPitchBend('A', 0);
                  }}
                  onCenterClick={() => {
                    if (deckStates.A.isPlaying) {
                      engine.pause('A');
                      handleDeckChange('A', { isPlaying: false });
                    } else if (engine.getDuration('A') > 0) {
                      void engine.play('A').then((s) => {
                        if (s) handleDeckChange('A', { isPlaying: true });
                      });
                    }
                  }}
                  onCenterDoubleClick={() => {
                    engine.pause('A');
                    engine.seek('A', 0);
                    handleDeckChange('A', { isPlaying: false, isCue: false });
                  }}
                />
              </div>

              <TransportButtons
                deckKey="A"
                accent={DEFAULT_ACCENTS.A}
                isPlaying={deckStates.A.isPlaying}
                isCue={deckStates.A.isCue}
                onBack={() => {
                  const beat = 60 / Math.max(1, bpmFor('A'));
                  engine.seek('A', Math.max(0, engine.getPosition('A') - 4 * beat));
                }}
                onPlayPause={() => {
                  if (deckStates.A.isPlaying) {
                    engine.pause('A');
                    handleDeckChange('A', { isPlaying: false });
                  } else if (engine.getDuration('A') > 0) {
                    void engine.play('A').then((s) => {
                      if (s) handleDeckChange('A', { isPlaying: true, isCue: false });
                    });
                  }
                }}
                onForward={() => {
                  const beat = 60 / Math.max(1, bpmFor('A'));
                  const dur = engine.getDuration('A');
                  engine.seek('A', Math.min(dur || engine.getPosition('A'), engine.getPosition('A') + 4 * beat));
                }}
                onCues={() => handleDeckChange('A', { padMode: 'cue' })}
                onReset={() => handleDeckChange('A', { pitch: 0 })}
                onSync={() => handleSync('A')}
                compact={!isFullConsole}
              />
            </div>

            {/* Centro: comandi del mixer sotto il display playlist */}
            <div
              className="flex min-h-0 shrink-0 flex-col"
              style={{ width: isFullConsole ? 460 : 420 }}
              data-testid="studio-center-column"
            >
              <div className="min-h-0">{mixer}</div>
            </div>

            <div className="flex min-w-0 flex-1 flex-col" data-deck="B">
              <div className="flex flex-1 items-center justify-center">
                <PhotorealJogWheel
                  size={jogSizeLarge}
                  accent={DEFAULT_ACCENTS.B}
                  mode={deckStates.B.jogMode}
                  deckStatus={deckStates.B.isPlaying ? 'playing' : deckStates.B.isCue ? 'paused' : 'stopped'}
                  isPlaying={deckStates.B.isPlaying}
                  position={engine.getPosition('B')}
                  duration={engine.getDuration('B') || tracks.B?.duration || 0}
                  coverUrl={videoUrls.B}
                  bpm={bpmFor('B')}
                  onJogStart={() => engine.beginScratch('B')}
                  onJogMove={(delta, mode) => {
                    if (mode === 'vinyl') {
                      const beat = 60 / Math.max(1, bpmFor('B'));
                      engine.scratchTo('B', engine.getPosition('B') + delta * beat * 0.55, delta > 0 ? 1 : -1);
                    } else {
                      engine.setPitchBend('B', Math.max(-0.24, Math.min(0.24, delta * 1.3)));
                    }
                  }}
                  onJogEnd={(mode) => {
                    if (mode === 'vinyl') engine.endScratch('B', true);
                    else engine.setPitchBend('B', 0);
                  }}
                  onCenterClick={() => {
                    if (deckStates.B.isPlaying) {
                      engine.pause('B');
                      handleDeckChange('B', { isPlaying: false });
                    } else if (engine.getDuration('B') > 0) {
                      void engine.play('B').then((s) => {
                        if (s) handleDeckChange('B', { isPlaying: true });
                      });
                    }
                  }}
                  onCenterDoubleClick={() => {
                    engine.pause('B');
                    engine.seek('B', 0);
                    handleDeckChange('B', { isPlaying: false, isCue: false });
                  }}
                />
              </div>

              <TransportButtons
                deckKey="B"
                accent={DEFAULT_ACCENTS.B}
                isPlaying={deckStates.B.isPlaying}
                isCue={deckStates.B.isCue}
                onBack={() => {
                  const beat = 60 / Math.max(1, bpmFor('B'));
                  engine.seek('B', Math.max(0, engine.getPosition('B') - 4 * beat));
                }}
                onPlayPause={() => {
                  if (deckStates.B.isPlaying) {
                    engine.pause('B');
                    handleDeckChange('B', { isPlaying: false });
                  } else if (engine.getDuration('B') > 0) {
                    void engine.play('B').then((s) => {
                      if (s) handleDeckChange('B', { isPlaying: true, isCue: false });
                    });
                  }
                }}
                onForward={() => {
                  const beat = 60 / Math.max(1, bpmFor('B'));
                  const dur = engine.getDuration('B');
                  engine.seek('B', Math.min(dur || engine.getPosition('B'), engine.getPosition('B') + 4 * beat));
                }}
                onCues={() => handleDeckChange('B', { padMode: 'cue' })}
                onReset={() => handleDeckChange('B', { pitch: 0 })}
                onSync={() => handleSync('B')}
                compact={!isFullConsole}
              />
            </div>
          </div>

          <div className="shrink-0">{bottom}</div>
        </div>
      </ConsoleStage>
      </div>
      </div>
      </div>

      <BpmPoiEditor
        open={bpmEditorDeck !== null}
        deckKey={bpmEditorDeck ?? 'A'}
        bpm={bpmEditorDeck ? bpmFor(bpmEditorDeck) : bpmFor('A')}
        onClose={() => setBpmEditorDeck(null)}
        onSave={handleBpmPoiSave}
      />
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
        onLoadTrack={loadTrack}
        favorites={favorites}
        onToggleFavorite={handleToggleFavorite}
        onAddFiles={handleAddFiles}
      />
      <Modal open={eqOpen} onClose={() => setEqOpen(false)} title="🎠 EQ 10-BAND">
        <EQ10Panel deckKeys={activeKeys} activeDeck={eqDeck} onActiveDeckChange={setEqDeck} states={deckStates} onEQChange={handleEQChange} />
      </Modal>
      <Modal open={vocalOpen} onClose={() => setVocalOpen(false)} title="🌍 Vocal & Epic Sound Design" className="max-w-2xl">
        <VocalPanel musicalKey={performanceKey} bpm={performanceBpm} />
      </Modal>
      <QuickLoadSheet
        open={quickLoadDeck !== null}
        deckKey={quickLoadDeck ?? 'A'}
        tracks={library}
        loading={_loadingDecks[quickLoadDeck ?? 'A']}
        onClose={() => setQuickLoadDeck(null)}
        onDeckChange={setTargetDeck}
        onLoad={(deck, track) => {
          void loadTrack(deck, track);
          setQuickLoadDeck(null);
        }}
        onAddFiles={handleAddFiles}
        onLoadFile={(deck, file) => {
          setQuickLoadDeck(null);
          void _handleLoadFromFile(deck, file);
        }}
      />
      <VideoOutWindow
        open={videoOutOpen}
        onClose={() => setVideoOutOpen(false)}
        title={tracks.A?.title ?? tracks.B?.title ?? null}
        transition={videoTransition}
      />
    </div>
  );
}
