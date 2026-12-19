import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Bot, ChevronLeft, Disc3, Hand, Loader2, Mic, MicOff, Pause, Play, Repeat, Settings, Sparkles, Upload, Users, Wand2, X, Zap, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { useDJEngine } from '@/context/DJEngineContext';
import { useInterfaceMode } from '@/context/InterfaceModeContext';
import { useMasterVolume } from '@/context/MasterVolumeContext';
import { useProject } from '@/context/ProjectContext';
import { useGlobalDeck } from '@/context/GlobalDeckContext';
import { useLanguage } from '@/context/LanguageContext';
import { usePerformanceMode } from '@/context/PerformanceModeContext';
import { cn } from '@/utils/cn';
import type { DeckKey, DeckTrack, LibraryTrack, ProDeckState, TransitionMode, AIDjVibe, VideoTransition } from '@/types';
import { NEUTRAL_EQ10 } from '@/utils/eq';
import { createLibraryTrack, suggestCompatibleTrack } from '@/utils/library';
import { setDeckTitles } from '@/utils/deckTitleStore';
import { registerQuickLoad } from '@/utils/quickLoadBus';
import { WavRecorder, downloadBlob } from '@/engine/WavRecorder';

// Import stili console completi per MobileConsoleView
import '@/ui/styles/console.css';
import '@/ui/styles/deck.css';
import '@/ui/styles/responsive-engine.css';
import '@/ui/styles/mobile-console.css';

const NEUTRAL_EQ = { low: 12, mid: 12, high: 12 };
const FALLBACK_BPM = 128;
import { openKaraokeWindow, openDetachedModule, detachedModuleTitle, isElectronDesktop } from '@/utils/detachedWindows';
import { postKaraoke, subscribeKaraoke, type KaraokeDeckSnapshot } from '@/utils/karaokeBus';
import { getLiveVocalFx } from '@/engine/LiveVocalFx';
import { replaceVocalSettings, getVocalSettings } from '@/engine/vocalSettingsStore';
import type { NCProjectFile } from '@/utils/projectFile';
import { toggleAppFullscreen } from '@/utils/fullscreen';
import PianoSynthBar from '@/components/pro/PianoSynthBar';
import VocalDirectPanel from '@/components/pro/VocalDirectPanel';
import TouchDeck from '@/components/touch/TouchDeck';
import ConsoleDock, { type DockTab } from '@/components/pro/ConsoleDock';
import PianoStudioView from '@/ui/views/PianoStudioView';
import KaraokeProView from '@/ui/views/KaraokeProView';
import TrackBrowser from '@/components/pro/TrackBrowser';
import SamplerPanel from '@/components/pro/SamplerPanel';
import QuickLoadSheet from '@/components/pro/QuickLoadSheet';
import { FullBrowser } from '@/components/pro/BrowserContent';
import Modal from '@/components/common/Modal';
import EQ10Panel from '@/components/pro/EQ10Panel';
import VocalPanel from '@/components/pro/VocalPanel';
import ClubTranceFxPanel from '@/components/pro/ClubTranceFxPanel';
import StudioSequencerPanel from '@/components/pro/StudioSequencerPanel';
import MechanicalFader from '@/components/common/MechanicalFader';

/** ---------------------------------------------------------------------------
 *  MobileConsoleView — Vista dedicata Smartphone/Tablet (zero scroll, zero tagli)
 *  Attivata automaticamente quando:
 *    - Capacitor.isNativePlatform() === true
 *    - window.innerWidth < 1024
 *    - Dispositivo touch mobile (pointer: coarse, hover: none)
 *  --------------------------------------------------------------------------- */

const INITIAL_DECK_STATES: Record<DeckKey, ProDeckState> = {
  A: { isPlaying: false, isCue: false, pitch: 0, volume: 85, gain: 50, eq: { ...NEUTRAL_EQ }, eq10: [...NEUTRAL_EQ10], filter: 0, fx: [0, 0, 0], cueOffset: 0, loopIn: null, loopOut: null, isLooping: false, loopBeats: 4, hotCues: Array.from({ length: 8 }, () => null), padMode: 'cue', jogMode: 'vinyl', monitor: false, stems: { vocal: true, instr: true, bass: true, kick: true, hihat: true }, preTrig: false, jogAngle: 0 },
  B: { isPlaying: false, isCue: false, pitch: 0, volume: 85, gain: 50, eq: { ...NEUTRAL_EQ }, eq10: [...NEUTRAL_EQ10], filter: 0, fx: [0, 0, 0], cueOffset: 0, loopIn: null, loopOut: null, isLooping: false, loopBeats: 4, hotCues: Array.from({ length: 8 }, () => null), padMode: 'cue', jogMode: 'vinyl', monitor: false, stems: { vocal: true, instr: true, bass: true, kick: true, hihat: true }, preTrig: false, jogAngle: 0 },
  C: { isPlaying: false, isCue: false, pitch: 0, volume: 85, gain: 50, eq: { ...NEUTRAL_EQ }, eq10: [...NEUTRAL_EQ10], filter: 0, fx: [0, 0, 0], cueOffset: 0, loopIn: null, loopOut: null, isLooping: false, loopBeats: 4, hotCues: Array.from({ length: 8 }, () => null), padMode: 'cue', jogMode: 'vinyl', monitor: false, stems: { vocal: true, instr: true, bass: true, kick: true, hihat: true }, preTrig: false, jogAngle: 0 },
  D: { isPlaying: false, isCue: false, pitch: 0, volume: 85, gain: 50, eq: { ...NEUTRAL_EQ }, eq10: [...NEUTRAL_EQ10], filter: 0, fx: [0, 0, 0], cueOffset: 0, loopIn: null, loopOut: null, isLooping: false, loopBeats: 4, hotCues: Array.from({ length: 8 }, () => null), padMode: 'cue', jogMode: 'vinyl', monitor: false, stems: { vocal: true, instr: true, bass: true, kick: true, hihat: true }, preTrig: false, jogAngle: 0 },
};

const INITIAL_TRACKS: Record<DeckKey, LibraryTrack | null> = { A: null, B: null, C: null, D: null };
const INITIAL_LOADING: Record<DeckKey, boolean> = { A: false, B: false, C: false, D: false };

/** Vibe AI DJ per il pannello AUTOMIX mobile (stessi id di AIDJPanel). */
const AUTOMIX_VIBES: Array<{ id: AIDjVibe; label: string; color: string }> = [
  { id: 'party', label: 'Party', color: '#f59e0b' },
  { id: 'chill', label: 'Chill', color: '#38bdf8' },
  { id: 'trance', label: 'Trance Euphoria', color: '#bc13fe' },
  { id: 'club', label: 'Club Peak', color: '#00f3ff' },
];

/** Modalità di transizione per il pannello AUTOMIX mobile. */
const AUTOMIX_MODES: Array<{ id: TransitionMode; label: string }> = [
  { id: 'bass-swap', label: 'Bass Swap' },
  { id: 'filter', label: 'Filter' },
  { id: 'echo', label: 'Echo' },
];

type MobileView = 'decks' | 'mixer' | 'automix' | 'keyboard' | 'karaoke';

/** ---------------------------------------------------------------------------
 *  MobileCrossfader — crossfader dedicated con etichette separate A | CROSSFADER | B
 *  (il TouchCrossfader condiviso usa classi Tailwind non compilate nel bundle:
 *  qui etichette e barra sono stilizzate con CSS dedicado mcv-xcross-*).
 *  --------------------------------------------------------------------------- */
function MobileCrossfader({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<number | null>(null);
  const percent = ((value + 1) / 2) * 100;

  const apply = useCallback((clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(Math.max((clientX - rect.left) / Math.max(rect.width, 1), 0), 1);
    onChange(Math.round((ratio * 2 - 1) * 100) / 100);
  }, [onChange]);

  const release = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== event.pointerId) return;
    pointerRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  return (
    <div className="mcv-xcross">
      <div className="mcv-xcross__labels" aria-hidden="true">
        <span className="mcv-xcross__side mcv-xcross__side--a">A</span>
        <span className="mcv-xcross__title">CROSSFADER</span>
        <span className="mcv-xcross__side mcv-xcross__side--b">B</span>
      </div>
      <div
        ref={trackRef}
        className="mcv-xcross__track"
        role="slider"
        aria-label="Crossfader"
        aria-valuemin={-1}
        aria-valuemax={1}
        aria-valuenow={value}
        tabIndex={0}
        onPointerDown={(event) => {
          if (pointerRef.current !== null) return;
          pointerRef.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          apply(event.clientX);
        }}
        onPointerMove={(event) => {
          if (pointerRef.current !== event.pointerId) return;
          apply(event.clientX);
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <div className="mcv-xcross__rail" />
        <div className="mcv-xcross__center" />
        <div className="mcv-xcross__cap" style={{ left: `calc(${percent}% - 25px)` }}>
          <span className="mcv-xcross__grip" />
        </div>
      </div>
    </div>
  );
}

interface MobileConsoleViewProps {
  video?: boolean;
  automix?: boolean;
}

export default function MobileConsoleView({ video = false, automix = false }: MobileConsoleViewProps) {
  const { t } = useLanguage();
  const engine = useDJEngine();
  const project = useProject();
  const { resolved, deviceClass, isTouch } = useInterfaceMode();
  const { mode: performanceMode } = usePerformanceMode();
  const { volume: masterVolume, setVolume: setMasterVolume } = useMasterVolume();
  const { activeDecks: activeKeys, is3dView } = useGlobalDeck();

  const [deckStates, setDeckStates] = useState<Record<DeckKey, ProDeckState>>(INITIAL_DECK_STATES);
  const [tracks, setTracks] = useState<Record<DeckKey, LibraryTrack | null>>(INITIAL_TRACKS as Record<DeckKey, LibraryTrack | null>);
  const [loadingDecks, setLoadingDecks] = useState<Record<DeckKey, boolean>>(INITIAL_LOADING);
  const [library, setLibrary] = useState<LibraryTrack[]>([]);
  const [targetDeck, setTargetDeck] = useState<DeckKey>('A');
  const [crossfader, setCrossfader] = useState(0);
  const [bpmOverrides, setBpmOverrides] = useState<Partial<Record<DeckKey, number>>>({});
  const [favorites, setFavorites] = useState<string[]>([]);
  const [dockTab, setDockTab] = useState<DockTab>(automix ? 'ai' : 'library');
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [aiDjEnabled, setAiDjEnabled] = useState(false);
  const [vibe, setVibe] = useState<AIDjVibe>('party');
  const [transitionMode, setTransitionMode] = useState<TransitionMode>('bass-swap');
  const [transitionBeats, setTransitionBeats] = useState<8 | 16>(8);
  const [transitionProgress, setTransitionProgress] = useState(0);
  const [videoTransition, setVideoTransition] = useState<VideoTransition>('dissolve');

  // Mobile-specific state
  const [currentView, setCurrentView] = useState<MobileView>('decks');
  const [quickLoadDeck, setQuickLoadDeck] = useState<DeckKey | null>(null);
  const [browserPreset, setBrowserPreset] = useState<{ tab?: 'recenti' | 'brani' | 'artisti' | 'album' | 'cartelle' | 'playlist'; playlist?: string } | null>(null);
  const [browserOpen, setBrowserOpen] = useState(false);
  const [eqOpen, setEqOpen] = useState(false);
  const [vocalOpen, setVocalOpen] = useState(false);
  const [eqDeck, setEqDeck] = useState<DeckKey>('A');
  const [micLevel, setMicLevel] = useState(60);
  const [vocalDelay, setVocalDelay] = useState(25);
  const [vocalReverb, setVocalReverb] = useState(30);
  const [harmonizer, setHarmonizer] = useState(false);
  const [voiceAutoTune, setVoiceAutoTune] = useState(true);
  const [voiceChanger, setVoiceChanger] = useState<'natural' | 'female' | 'male' | 'robot' | 'chipmunk' | 'demon' | 'arena' | 'megaphone'>('natural');
  const [voiceFx, setVoiceFx] = useState({ compressor: true, oneTouch: true, level: 72 });
  const [micLive, setMicLive] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [micMeter, setMicMeter] = useState(0);
  const [micNote, setMicNote] = useState<{ detected: string | null; target: string | null; cents: number }>({
    detected: null, target: null, cents: 0,
  });
  const [crossfaderFx, setCrossfaderFx] = useState<'off' | 'filter' | 'echo' | 'riser' | 'brake'>('off');
  const [karaokeFiles, setKaraokeFiles] = useState<Record<DeckKey, File | null>>({ A: null, B: null, C: null, D: null });

  // bpmFor function - defined early for karaokeLiveRef
  const bpmFor = (deckKey: DeckKey) => bpmOverrides[deckKey] ?? (tracks[deckKey]?.bpm ?? FALLBACK_BPM) * (1 + deckStates[deckKey].pitch / 100);

  const deckStatesRef = useRef(deckStates);
  const tracksRef = useRef(tracks);
  const crossfaderRef = useRef(crossfader);
  const autoMixTimerRef = useRef<number | null>(null);
  const handleAutoMixRef = useRef<() => void>(() => {});
  const transitionIdRef = useRef(0);
  const recorderRef = useRef<WavRecorder | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const liveVocalRef = useRef<ReturnType<typeof getLiveVocalFx> | null>(null);

  deckStatesRef.current = deckStates;
  tracksRef.current = tracks;
  crossfaderRef.current = crossfader;

  // Sync deck titles for TopBar
  useEffect(() => {
    setDeckTitles({
      A: tracks.A?.title ?? null,
      B: tracks.B?.title ?? null,
      C: tracks.C?.title ?? null,
      D: tracks.D?.title ?? null,
    });
  }, [tracks]);

  // Register quick load
  useEffect(() => registerQuickLoad({ openLibrary: (deck) => setQuickLoadDeck(deck) }), []);

  // AutoMix dock tab
  useEffect(() => { if (automix) setDockTab('ai'); }, [automix]);

  // Pause C/D in 2-deck mode
  useEffect(() => {
    if (activeKeys.length === 2) {
      (['C', 'D'] as DeckKey[]).forEach((deckKey) => engine.pause(deckKey));
    }
  }, [engine, activeKeys.length]);

  // Cleanup on unmount
  useEffect(() => () => {
    activeKeys.forEach((deckKey) => engine.pause(deckKey));
    recorderRef.current?.cancel();
    window.clearTimeout(autoMixTimerRef.current ?? undefined);
  }, [engine, activeKeys]);

  // Engine initialization
  useEffect(() => {
    activeKeys.forEach((deckKey) => {
      engine.setVolume(deckKey, 85);
      engine.setChannelGain(deckKey, 50);
      engine.setEQ(deckKey, NEUTRAL_EQ);
      engine.setEQ10(deckKey, NEUTRAL_EQ10);
      engine.setFilter(deckKey, 0);
    });
  }, [engine, activeKeys]);

  // Live vocal DSP
  useEffect(() => {
    const live = getLiveVocalFx(engine);
    liveVocalRef.current = live;
    live.setPreset(voiceChanger);
  }, [engine, voiceChanger]);

  useEffect(() => liveVocalRef.current?.setAutoTune(voiceAutoTune), [voiceAutoTune]);
  useEffect(() => {
    const perfDeck = activeKeys.find((d) => deckStates[d].isPlaying && tracks[d]) ??
      activeKeys.find((d) => tracks[d]) ?? activeKeys[0] ?? 'A';
    const perfKey = tracks[perfDeck]?.key ?? '08A';
    liveVocalRef.current?.setScale(perfKey);
  }, [activeKeys, deckStates, tracks]);
  useEffect(() => liveVocalRef.current?.setInputLevel(voiceFx.level), [voiceFx.level]);
  useEffect(() => liveVocalRef.current?.setDelay(vocalDelay), [vocalDelay]);
  useEffect(() => liveVocalRef.current?.setReverb(vocalReverb), [vocalReverb]);

  // Mic meter
  useEffect(() => {
    if (!micLive) { setMicMeter(0); setMicNote({ detected: null, target: null, cents: 0 }); return; }
    const timer = window.setInterval(() => {
      const live = liveVocalRef.current;
      if (!live) return;
      const snap = live.getSnapshot();
      setMicMeter(snap.level);
      setMicNote({ detected: snap.detectedNote, target: snap.targetNote, cents: snap.cents });
    }, 90);
    return () => window.clearInterval(timer);
  }, [micLive]);

  // Recording timer
  useEffect(() => {
    if (!recording) return;
    const interval = window.setInterval(() => setRecordSeconds((v) => v + 0.1), 100);
    return () => window.clearInterval(interval);
  }, [recording]);

  // Karaoke broadcast
  const karaokeLiveRef = useRef({ engine, bpmFor: bpmFor, harmonizer, micLevel, vocalDelay, vocalReverb, videoCommandDeck: 'A' as 'A' | 'B' });
  karaokeLiveRef.current = { engine, bpmFor, harmonizer, micLevel, vocalDelay, vocalReverb, videoCommandDeck: crossfader < 0 ? 'A' : 'B' };

  useEffect(() => {
    const publish = () => {
      const live = karaokeLiveRef.current;
      const decks: KaraokeDeckSnapshot[] = (['A', 'B'] as const).map((deck) => {
        const state = deckStatesRef.current[deck];
        const track = tracksRef.current[deck];
        return {
          deck, title: track?.title ?? null, bpm: live.bpmFor(deck), isPlaying: state.isPlaying,
          isCue: state.isCue, position: live.engine.getPosition(deck),
          duration: live.engine.getDuration(deck) || track?.duration || 0,
          vocalMuted: Boolean(state.stems.vocal), harmonizer: live.harmonizer,
          micLevel: live.micLevel, vocalDelay: live.vocalDelay, vocalReverb: live.vocalReverb,
        };
      });
      postKaraoke({ type: 'state', decks, activeDeck: live.videoCommandDeck, masterTitle: tracksRef.current.A?.title ?? tracksRef.current.B?.title ?? null });
    };
    publish();
    const id = window.setInterval(publish, 300);
    return () => window.clearInterval(id);
  }, []);

  // Karaoke media sync
  useEffect(() => {
    (['A', 'B'] as const).forEach((deck) => {
      const file = karaokeFiles[deck];
      // Karaoke media publishing handled by ProConsoleView
    });
  }, [karaokeFiles]);

  // Karaoke commands subscription
  useEffect(() => subscribeKaraoke((message) => {
    if (message.type === 'command') { void handleVideoCommand(message.deck, message.action as any); return; }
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
  }), []);

  // ------------------------------------------------------------
  // Handler functions
  // ------------------------------------------------------------
  const handleDeckChange = useCallback((deckKey: DeckKey, patch: Partial<ProDeckState>) => {
    setDeckStates((prev) => ({ ...prev, [deckKey]: { ...prev[deckKey], ...patch } }));
    if (patch.volume !== undefined) engine.setVolume(deckKey, patch.volume);
    if (patch.gain !== undefined) engine.setChannelGain(deckKey, patch.gain);
    if (patch.eq) engine.setEQ(deckKey, patch.eq);
    if (patch.eq10) engine.setEQ10(deckKey, patch.eq10);
    if (patch.monitor !== undefined) engine.setMonitor(deckKey, patch.monitor);
    if (patch.filter !== undefined) engine.setFilter(deckKey, patch.filter);
    if (patch.fx) { engine.setFX(deckKey, 0, patch.fx[0]); engine.setFX(deckKey, 1, patch.fx[1]); engine.setFX(deckKey, 2, patch.fx[2]); }
    if (patch.pitch !== undefined) engine.setRate(deckKey, 1 + patch.pitch / 100);
  }, [engine]);

  const handleSync = useCallback((deckKey: DeckKey) => {
    const current = deckStatesRef.current;
    const currentTracks = tracksRef.current;
    const reference = activeKeys.find((key) => key !== deckKey && current[key].isPlaying) ??
      activeKeys.find((key) => key !== deckKey && currentTracks[key] !== null);
    if (!reference) return;
    const referenceBpm = (currentTracks[reference]?.bpm ?? FALLBACK_BPM) * (1 + current[reference].pitch / 100);
    const ownBpm = currentTracks[deckKey]?.bpm ?? FALLBACK_BPM;
    const pitch = Math.max(-16, Math.min(16, (referenceBpm / ownBpm - 1) * 100));
    handleDeckChange(deckKey, { pitch: Math.round(pitch * 10) / 10 });
  }, [activeKeys, handleDeckChange]);

  const handlePhraseSync = useCallback((deckKey: DeckKey) => {
    handleSync(deckKey);
    const current = deckStatesRef.current;
    const currentTracks = tracksRef.current;
    const reference = activeKeys.find((key) => key !== deckKey && current[key].isPlaying) ??
      activeKeys.find((key) => key !== deckKey && currentTracks[key] !== null);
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
  }, [activeKeys, engine, handleSync]);

  const handleKeyShift = useCallback((deckKey: DeckKey, semitones: number) => {
    handleDeckChange(deckKey, { pitch: Math.max(-48, Math.min(48, (deckStatesRef.current[deckKey]?.pitch ?? 0) + semitones * 100)) });
  }, [handleDeckChange]);

  const handleSpeedAdjust = useCallback((deckKey: DeckKey, direction: 'up' | 'down') => {
    const rate = direction === 'up'
      ? Math.min(4, (1 + (deckStatesRef.current[deckKey]?.pitch ?? 0) / 100) * 1.05)
      : Math.max(0.25, (1 + (deckStatesRef.current[deckKey]?.pitch ?? 0) / 100) / 1.05);
    handleDeckChange(deckKey, { pitch: Math.round((rate * 100 - 100) * 10) / 10 });
  }, [handleDeckChange]);

  const handleMicChange = useCallback((_deckKey: DeckKey, value: number) => setMicLevel(value), []);

  const handleVocalDelayChange = useCallback((deckKey: DeckKey, value: number) => { setVocalDelay(value); engine.setEchoStrength(deckKey, value); }, [engine]);
  const handleVocalReverbChange = useCallback((deckKey: DeckKey, value: number) => { setVocalReverb(value); engine.setReverb(deckKey, value, 50, false); }, [engine]);
  const handleHarmonizerChange = useCallback((_deckKey: DeckKey, value: boolean) => setHarmonizer(value), []);
  const handleVocalMute = useCallback((deckKey: DeckKey) => {
    const current = deckStatesRef.current[deckKey];
    handleDeckChange(deckKey, { stems: { ...current.stems, vocal: !current.stems.vocal } });
  }, [handleDeckChange]);

  const handleCueControl = useCallback(async (deckKey: DeckKey) => {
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
      if (current.isPlaying) { engine.seek(deckKey, cuePoint); await engine.unlock(); }
    }
  }, [engine, handleDeckChange]);

  const handleVideoCommand = useCallback(async (deckKey: DeckKey, action: any) => {
    if (action === 'autoMix') { handleAutoMixRef.current(); return; }
    const current = deckStatesRef.current[deckKey];
    if (action === 'play') {
      if (current.isPlaying) { engine.pause(deckKey); handleDeckChange(deckKey, { isPlaying: false }); }
      else if (engine.getDuration(deckKey) > 0) { const started = await engine.play(deckKey); if (started) handleDeckChange(deckKey, { isPlaying: true }); }
    } else if (action === 'pause') { engine.pause(deckKey); handleDeckChange(deckKey, { isPlaying: false }); }
    else if (action === 'stop') { engine.stop(deckKey); handleDeckChange(deckKey, { isPlaying: false, isCue: false }); }
    else if (action === 'cue') { await handleCueControl(deckKey); }
    else if (action === 'sync') { handleSync(deckKey); }
    else if (action.startsWith('back')) {
      const beats = Number(action.replace('back', ''));
      const beatSeconds = 60 / Math.max(1, engine.getBpm(deckKey) || 128);
      const target = Math.max(0, engine.getPosition(deckKey) - beats * beatSeconds);
      engine.seek(deckKey, target);
      if (!deckStatesRef.current[deckKey].isPlaying && engine.getDuration(deckKey) > 0) {
        const started = await engine.play(deckKey); if (started) handleDeckChange(deckKey, { isPlaying: true, isCue: false });
      }
    } else if (action.startsWith('fwd')) {
      const beats = Number(action.replace('fwd', ''));
      const beatSeconds = 60 / Math.max(1, engine.getBpm(deckKey) || 128);
      const duration = engine.getDuration(deckKey);
      const target = Math.min(Math.max(0, duration || engine.getPosition(deckKey)), engine.getPosition(deckKey) + beats * beatSeconds);
      engine.seek(deckKey, target);
      if (!deckStatesRef.current[deckKey].isPlaying && engine.getDuration(deckKey) > 0) {
        const started = await engine.play(deckKey); if (started) handleDeckChange(deckKey, { isPlaying: true, isCue: false });
      }
    }
  }, [engine, handleCueControl, handleDeckChange, handleSync]);

  const handleVideoCuePad = useCallback((deckKey: DeckKey, index: number) => {
    const track = tracksRef.current[deckKey];
    const bpm = bpmOverrides[deckKey] ?? (track?.bpm ?? FALLBACK_BPM) * (1 + deckStatesRef.current[deckKey].pitch / 100);
    const beatSeconds = 60 / Math.max(1, bpm);
    const cuePoint = Math.max(0, engine.getPosition(deckKey) + index * beatSeconds);
    engine.setCuePoint(deckKey, cuePoint);
    handleDeckChange(deckKey, { isCue: true, cueOffset: cuePoint });
    if (!deckStatesRef.current[deckKey].isPlaying && engine.getDuration(deckKey) > 0) {
      void engine.play(deckKey).then((started) => { if (started) handleDeckChange(deckKey, { isPlaying: true }); });
    }
  }, [engine, handleDeckChange, bpmOverrides]);

  const handleCrossfaderChange = useCallback((value: number) => {
    setCrossfader(value);
    engine.setCrossfader(value);
  }, [engine]);

  const handleMasterVolumeChange = useCallback((value: number) => setMasterVolume(value), [setMasterVolume]);

  const handleBpmPoiSave = useCallback((deckKey: DeckKey, bpm: number, pois: any[]) => {
    const next = { ...bpmOverrides }; next[deckKey] = bpm; setBpmOverrides(next);
    const baseBpm = tracks[deckKey]?.bpm ?? FALLBACK_BPM;
    const pitch = Math.round(((bpm / baseBpm) - 1) * 1000) / 10;
    handleDeckChange(deckKey, { pitch });
  }, [handleDeckChange, tracks, bpmOverrides]);

  const handleEQChange = useCallback((deckKey: DeckKey, gains: number[]) => handleDeckChange(deckKey, { eq10: [...gains] }), [handleDeckChange]);
  const handleToggleFavorite = useCallback((id: string) => setFavorites((prev) => prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]), []);

  const handleAutoMix = useCallback(() => {
    const leftDeck: DeckKey = 'A'; const rightDeck: DeckKey = 'B';
    const leftState = deckStatesRef.current[leftDeck]; const rightState = deckStatesRef.current[rightDeck];
    const leftBase = tracksRef.current[leftDeck]?.bpm ?? FALLBACK_BPM;
    const rightBase = tracksRef.current[rightDeck]?.bpm ?? FALLBACK_BPM;
    const leftBpm = leftBase * (1 + leftState.pitch / 100); const rightBpm = rightBase * (1 + rightState.pitch / 100);
    const targetBpm = Math.max(40, Math.min(240, (leftBpm + rightBpm) / 2));
    handleDeckChange(leftDeck, { pitch: Math.round(((targetBpm / leftBase) - 1) * 1000) / 10 });
    handleDeckChange(rightDeck, { pitch: Math.round(((targetBpm / rightBase) - 1) * 1000) / 10 });
    const outgoing: DeckKey = crossfaderRef.current >= 0 ? rightDeck : leftDeck;
    const incoming: DeckKey = outgoing === leftDeck ? rightDeck : leftDeck;
    if (transitionMode === 'filter') { engine.setFilter(outgoing, 62); engine.setFilter(incoming, 0); }
    else if (transitionMode === 'echo') { engine.setEchoStrength(outgoing, 60); engine.setReverb(outgoing, 38, 55, false); }
    else { engine.setEQ(outgoing, { ...deckStatesRef.current[outgoing].eq, low: 0 }); engine.setEQ(incoming, { ...deckStatesRef.current[incoming].eq, low: 16 }); }
    const startValue = crossfaderRef.current; const endValue = startValue < 0 ? 1 : -1;
    const seconds = Math.max(1, (transitionBeats * 60) / Math.max(targetBpm, 1));
    const durationMs = seconds * 1000; const startAt = performance.now(); const transitionId = ++transitionIdRef.current;
    setTransitionProgress(0);
    const finish = () => {
      if (transitionIdRef.current !== transitionId) return;
      engine.setFilter(leftDeck, 0); engine.setFilter(rightDeck, 0);
      engine.setEchoStrength(leftDeck, 0); engine.setEchoStrength(rightDeck, 0);
      engine.setEQ(leftDeck, deckStatesRef.current[leftDeck].eq); engine.setEQ(rightDeck, deckStatesRef.current[rightDeck].eq);
      window.setTimeout(() => { if (transitionIdRef.current === transitionId) setTransitionProgress(0); }, 700);
    };
    const step = () => {
      if (transitionIdRef.current !== transitionId) return;
      const t = (performance.now() - startAt) / durationMs;
      const eased = t >= 1 ? 1 : t <= 0 ? 0 : t * t * (3 - 2 * t);
      const value = startValue + (endValue - startValue) * eased;
      handleCrossfaderChange(Math.round(value * 100) / 100);
      setTransitionProgress(Math.min(1, Math.max(0, eased)));
      if (t < 1) autoMixTimerRef.current = window.setTimeout(step, 60); else finish();
    };
    window.clearTimeout(autoMixTimerRef.current ?? undefined);
    autoMixTimerRef.current = window.setTimeout(step, 60);
  }, [engine, handleCrossfaderChange, handleDeckChange, transitionMode, transitionBeats]);
  handleAutoMixRef.current = handleAutoMix;

  const loadTrack = useCallback(async (deckKey: DeckKey, track: LibraryTrack) => {
    setLoadingDecks((prev) => ({ ...prev, [deckKey]: true }));
    try {
      const isVideo = track.file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(track.file.name);
      setKaraokeFiles((prev) => ({ ...prev, [deckKey]: isVideo ? track.file : null }));
      await engine.loadFile(deckKey, track.file);
      const state = deckStatesRef.current[deckKey];
      engine.setVolume(deckKey, state.volume); engine.setChannelGain(deckKey, state.gain);
      engine.setEQ(deckKey, state.eq); engine.setFilter(deckKey, state.filter);
      engine.setFX(deckKey, 0, state.fx[0]); engine.setFX(deckKey, 1, state.fx[1]); engine.setFX(deckKey, 2, state.fx[2]);
      engine.setRate(deckKey, 1); engine.setLoop(deckKey, null, null, false);
      setTracks((prev) => ({ ...prev, [deckKey]: track }));
      setDeckStates((prev) => ({ ...prev, [deckKey]: { ...prev[deckKey], isPlaying: false, isCue: false, pitch: 0, cueOffset: 0, loopIn: null, loopOut: null, isLooping: false, loopBeats: 4, hotCues: Array.from({ length: 8 }, () => null), eq10: [...NEUTRAL_EQ10], monitor: false } }));
      setTargetDeck(deckKey);
    } catch (error) { console.error(`Impossibile decodificare "${track.title}"`, error); }
    finally { setLoadingDecks((prev) => ({ ...prev, [deckKey]: false })); }
  }, [engine]);

  const handleAddFiles = useCallback(async (files: File[]) => {
    const parsed = await Promise.all(files.map((file) => createLibraryTrack(file)));
    setLibrary((prev) => { const existing = new Set(prev.map((t) => t.id)); return [...prev, ...parsed.filter((t) => !existing.has(t.id))]; });
  }, []);

  const handleOpenLibrary = useCallback(() => { setBrowserPreset({ tab: 'brani' }); setBrowserOpen(true); }, []);

  const handleOpenAiDock = useCallback(() => { setDockBottomOpen(true); setDockTab('ai'); }, []);
  const [dockBottomOpen, setDockBottomOpen] = useState(false);
  const [dockLeftOpen, setDockLeftOpen] = useState(false);
  const [dockRightOpen, setDockRightOpen] = useState(false);

  const handleOpenFavorites = useCallback(() => { setBrowserPreset({ tab: 'playlist', playlist: 'Preferiti' }); setBrowserOpen(true); }, []);

  const handleSuggestTrack = useCallback(() => {
    const sourceDeck = activeKeys.find((k) => deckStatesRef.current[k].isPlaying && tracksRef.current[k]) ??
      activeKeys.find((k) => tracksRef.current[k]) ?? activeKeys[0] ?? 'A';
    const sourceTrack = tracksRef.current[sourceDeck];
    const sourceBpm = sourceTrack ? sourceTrack.bpm * (1 + deckStatesRef.current[sourceDeck].pitch / 100) : FALLBACK_BPM;
    const sourceKey = sourceTrack?.key ?? '08A';
    const loadedTitles = new Set(activeKeys.map((k) => tracksRef.current[k]?.title).filter((t): t is string => Boolean(t)));
    const suggestion = suggestCompatibleTrack({ bpm: sourceBpm, key: sourceKey }, library, new Set(library.filter((t) => loadedTitles.has(t.title)).map((t) => t.id)));
    if (!suggestion) return;
    const freeDeck = activeKeys.find((k) => !tracksRef.current[k]) ?? activeKeys.find((k) => !deckStatesRef.current[k].isPlaying && k !== sourceDeck) ?? activeKeys.find((k) => k !== sourceDeck) ?? sourceDeck;
    void loadTrack(freeDeck, suggestion.track);
  }, [activeKeys, library, loadTrack]);

  const handleLoadFromFile = useCallback(async (deckKey: DeckKey, file: File) => {
    const track = await createLibraryTrack(file);
    setLibrary((prev) => prev.some((item) => item.id === track.id) ? prev : [...prev, track]);
    await loadTrack(deckKey, track);
  }, [loadTrack]);

  const handleToggleRecord = useCallback(() => {
    if (!recording) { if (!recorderRef.current) recorderRef.current = new WavRecorder(engine); recorderRef.current.start(); setRecordSeconds(0); setRecording(true); return; }
    const blob = recorderRef.current?.stop() ?? null; setRecording(false);
    if (blob) downloadBlob(blob, `NC-CREATOR-PRO-MIX-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.wav`);
  }, [engine, recording]);

  const handleTakeOver = useCallback(() => { transitionIdRef.current += 1; window.clearTimeout(autoMixTimerRef.current ?? undefined); setAiDjEnabled(false); setTransitionProgress(0); }, []);
  const handleAiDjToggle = useCallback(() => setAiDjEnabled((current) => { if (current) { transitionIdRef.current += 1; window.clearTimeout(autoMixTimerRef.current ?? undefined); setTransitionProgress(0); } return !current; }), []);

  const applyDeckStateToEngine = useCallback((deckKey: DeckKey, state: ProDeckState) => {
    engine.setVolume(deckKey, state.volume); engine.setChannelGain(deckKey, state.gain);
    engine.setEQ(deckKey, state.eq); engine.setEQ10(deckKey, state.eq10);
    engine.setFilter(deckKey, state.filter); engine.setMonitor(deckKey, state.monitor);
    engine.setFX(deckKey, 0, state.fx[0]); engine.setFX(deckKey, 1, state.fx[1]); engine.setFX(deckKey, 2, state.fx[2]);
    engine.setRate(deckKey, 1 + state.pitch / 100);
  }, [engine]);

  const buildProject = useCallback((): NCProjectFile => ({
    format: 'ncpro', version: 1, savedAt: new Date().toISOString(), layout: '2', tracks, deckStates, bpmOverrides, crossfader, masterVolume, favorites, videoTransition: 'dissolve', vocal: getVocalSettings(),
  }), [tracks, deckStates, bpmOverrides, crossfader, masterVolume, favorites]);

  const applyProject = useCallback((incoming: NCProjectFile) => {
    if (incoming.deckStates) { const next = { ...deckStatesRef.current }; (Object.keys(incoming.deckStates) as DeckKey[]).forEach((deckKey) => { const saved = incoming.deckStates?.[deckKey]; if (!saved) return; next[deckKey] = { ...deckStatesRef.current[deckKey], ...saved }; applyDeckStateToEngine(deckKey, next[deckKey]); }); deckStatesRef.current = next; setDeckStates(next); }
    if (incoming.tracks) { const nextTracks = { ...tracksRef.current }; (Object.keys(incoming.tracks) as DeckKey[]).forEach((deckKey) => { const saved = incoming.tracks?.[deckKey]; if (saved) { 
      // Convert DeckTrack to LibraryTrack by finding in library or creating minimal
      const libTrack = library.find(t => t.title === saved.title);
      nextTracks[deckKey] = libTrack ?? { ...saved, id: `restored-${deckKey}-${Date.now()}`, file: new File([''], saved.title), artist: '', album: '', genre: '', year: 0, artwork: null } as LibraryTrack;
    }}); tracksRef.current = nextTracks; setTracks(nextTracks); }
    if (incoming.bpmOverrides) setBpmOverrides({ ...incoming.bpmOverrides });
    if (typeof incoming.crossfader === 'number') { setCrossfader(incoming.crossfader); engine.setCrossfader(incoming.crossfader); }
    if (typeof incoming.masterVolume === 'number') { setMasterVolume(incoming.masterVolume); engine.setMasterVolume(incoming.masterVolume); }
    if (incoming.favorites) setFavorites([...incoming.favorites]);
    if (incoming.videoTransition) setVideoTransition(incoming.videoTransition);
    replaceVocalSettings(incoming.vocal);
  }, [applyDeckStateToEngine, engine, library]);

  useEffect(() => project.register({ getProject: buildProject, applyProject }), [project, buildProject, applyProject]);

  const performanceDeck = activeKeys.find((deckKey) => deckStates[deckKey].isPlaying && tracks[deckKey] !== null) ?? activeKeys.find((deckKey) => tracks[deckKey] !== null) ?? activeKeys[0] ?? 'A';
  const performanceKey = tracks[performanceDeck]?.key ?? '08A';
  const performanceBpm = bpmFor(performanceDeck);

  const loadedTitles = new Set(activeKeys.map((k) => tracks[k]?.title).filter((t): t is string => Boolean(t)));
  const aiSuggestion = suggestCompatibleTrack({ bpm: performanceBpm, key: performanceKey }, library, new Set(library.filter((t) => loadedTitles.has(t.title)).map((t) => t.id)));
  const aiAdvice = aiSuggestion ? `Consiglio AI: ${aiSuggestion.track.title} (${aiSuggestion.track.bpm.toFixed(0)} BPM · ${aiSuggestion.track.key}) · match ${Math.round(aiSuggestion.score * 100)}%` : `AI Live: analisi armonica su ${performanceKey} · ${performanceBpm.toFixed(1)} BPM`;

  // ------------------------------------------------------------
  // View rendering
  // ------------------------------------------------------------
  const deckProps = (deckKey: DeckKey) => ({
    deckKey, accent: deckKey === 'A' ? '#00f3ff' : deckKey === 'B' ? '#bc13fe' : deckKey === 'C' ? '#10b981' : '#f59e0b',
    engine, state: deckStates[deckKey], track: tracks[deckKey], bpm: bpmFor(deckKey),
    onStateChange: handleDeckChange, onSync: handleSync, onPhraseSync: handlePhraseSync,
    onLoadFile: (file: File) => void handleLoadFromFile(deckKey, file), recording, recordSeconds, onToggleRecord: handleToggleRecord,
  });

  // DECKS View (Default) — Griglia 2 colonne rigida, giradischi 3D, tasti circolari luminosi
  const renderDecksView = () => (
    <div className="mcv-view mcv-decks-view" data-view="decks">
      <div className="mcv-decks-grid">
        {activeKeys.slice(0, 2).map((deckKey) => (
          <div key={deckKey} className={`mcv-deck-column mcv-deck-${deckKey.toLowerCase()}`}>
            <div className="mcv-deck-head">
              <p className="mcv-deck-title">{tracks[deckKey]?.title ?? t('deck.noTrackFull')}</p>
              <p className="mcv-deck-status">
                {loadingDecks[deckKey] ? t('deck.loading') : deckStates[deckKey].isPlaying ? t('deck.playing') : t('deck.ready')}
              </p>
            </div>
            <div className="mcv-platter-wrap">
              {deckStates[deckKey].jogMode === 'vinyl' ? (
                <div className="mcv-turntable" data-deck={deckKey}>
                  <div className="tt-housing" />
                  <div className="tt-plinth" />
                  <div className="tt-platter">
                    <div className="tt-rim" />
                    <div className="tt-strobe" />
                    <div className="tt-rotor" style={{ transform: `rotate(${deckStates[deckKey].jogAngle || 0}deg)` }}>
                      <div className="tt-vinyl">
                        <div className="tt-grooves" />
                        <div className="tt-light-band" />
                      </div>
                    </div>
                    <div className="tt-sheen" />
                    <div className="tt-notch" />
                    <div className="tt-label">
                      <div className="mcv-deck-signature">DJ-NCAY PRO</div>
                      <div className="tt-bpm">
                        <span className="tt-bpm__value">{Math.round(bpmFor(deckKey))}</span>
                        <span className="tt-bpm__unit">BPM</span>
                      </div>
                    </div>
                    <div className="tt-center-hit" />
                    {deckStates[deckKey].isLooping && (
                      <div className="tt-loop-badge">{deckStates[deckKey].loopBeats} BEATS</div>
                    )}
                    {!tracks[deckKey] && <div className="tt-idle">NO TRACK</div>}
                  </div>
                  <svg className="tt-arm" viewBox="0 0 200 200" preserveAspectRatio="none">
                    <g className={`tt-arm-group ${deckStates[deckKey].isPlaying ? 'is-lit' : ''}`} style={{ transform: `rotate(${deckStates[deckKey].jogAngle || 0}deg)` }}>
                      <path d="M100 100 L40 40" stroke="#1a1d24" strokeWidth={12} strokeLinecap="round" fill="none" filter="drop-shadow(0 4px 5px rgba(0,0,0,0.55))" />
                      <circle cx="40" cy="40" r="18" fill="#0d0f13" stroke="#2a2f38" strokeWidth={1.5} />
                      <circle cx="40" cy="40" r="6" className="tt-stylus-led" />
                      <circle cx="40" cy="40" r="9" className="tt-stylus-glow" />
                    </g>
                  </svg>
                </div>
              ) : (
                <div className="mcv-cdj cdj-jog" data-deck={deckKey}>
                  <div className="cdj-housing" />
                  <div className="cdj-chassis" />
                  <div className="cdj-led-ring">
                    <div className="cdj-led-ring__rotor" style={{ transform: `rotate(${deckStates[deckKey].jogAngle || 0}deg)` }} />
                  </div>
                  <div className="cdj-platter" style={{ transform: `rotate(${deckStates[deckKey].jogAngle || 0}deg)` }}>
                    <div className="cdj-brushed">
                      <div className="cdj-brushed__grain" />
                    </div>
                    <div className="cdj-notch" />
                    <div className="cdj-touch-ring" />
                  </div>
                  <div className="cdj-display">
                    <svg className="cdj-wave" viewBox="0 0 100 100" preserveAspectRatio="none">
                      <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 6" opacity="0.3" />
                    </svg>
                    <div className="cdj-screen">
                      {tracks[deckKey] ? (
                        <img className="cdj-cover cover-art" src={URL.createObjectURL(tracks[deckKey].file as unknown as Blob)} alt={tracks[deckKey].title} />
                      ) : (
                        <div className="cdj-cover" style={{ background: 'var(--input-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '38%', aspectRatio: '1', borderRadius: '14%' }}>
                          <span style={{ fontFamily: 'Orbitron', fontSize: '10px', fontWeight: 800, color: 'var(--muted)' }}>NO TRACK</span>
                        </div>
                      )}
                      <div className="cdj-screen__bpm">
                        <strong>{Math.round(bpmFor(deckKey))}</strong>
                        <span>BPM</span>
                      </div>
                      <div className="cdj-screen__time">
                        <span className="cdj-screen__elapsed">{formatTime(engine.getPosition(deckKey))}</span>
                        <span className="cdj-screen__remain">/ {formatTime(engine.getDuration(deckKey) || 0)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="cdj-center-hit" />
                  {deckStates[deckKey].isLooping && (
                    <div className="cdj-loop-badge">{deckStates[deckKey].loopBeats} BEATS</div>
                  )}
                  {!tracks[deckKey] && <div className="cdj-idle">NO TRACK</div>}
                </div>
              )}
            </div>
            <div className="mcv-transport-row">
              <button type="button" className={`mcv-transport-btn mcv-transport-btn--play ${deckStates[deckKey].isPlaying ? 'is-playing' : ''}`} onClick={() => handleVideoCommand(deckKey, deckStates[deckKey].isPlaying ? 'pause' : 'play')} aria-label={deckStates[deckKey].isPlaying ? t('deck.pause') : t('deck.play')}>
                {deckStates[deckKey].isPlaying ? <Pause size={15} /> : <Play size={15} />}
                <span className="mcv-transport-btn__label">{deckStates[deckKey].isPlaying ? 'PAUSA' : 'PLAY'}</span>
              </button>
              <button type="button" className="mcv-transport-btn mcv-transport-btn--sync" onClick={() => handleSync(deckKey)} aria-label={t('deck.sync')}>
                <Repeat size={13} />
                <span className="mcv-transport-btn__label">SYNC</span>
              </button>
              <button type="button" className="mcv-transport-btn mcv-transport-btn--cue" onClick={() => handleCueControl(deckKey)} aria-label={deckStates[deckKey].isCue ? t('deck.cueClear') : t('deck.cueSet')}>
                <RotateCcw size={13} />
                <span className="mcv-transport-btn__label">CUE</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // MIXER View — Canali verticali + Crossfader orizzontale + CFX pills
  const renderMixerView = () => (
    <div className="mcv-view mcv-mixer-view" data-view="mixer">
      <div className="mcv-mixer-header">
        <span className="mcv-mixer-title">🎚️ MIXER</span>
        <span className="mcv-mixer-ch-count">2 CH</span>
      </div>
      <div className="mcv-cfx-pills" role="radiogroup" aria-label={t('mixer.crossfaderFx')}>
        {(['off', 'filter', 'echo', 'riser', 'brake'] as const).map((mode) => {
          const active = crossfaderFx === mode;
          const label = mode === 'off' ? 'OFF' : mode.toUpperCase();
          return (
            <button key={mode} type="button" role="radio" aria-checked={active} onClick={() => setCrossfaderFx(mode)}
              className={`mcv-cfx-pill ${active ? 'is-active' : ''}`} aria-label={`Crossfader FX ${label}`}>{label}</button>
          );
        })}
      </div>
      <div className="mcv-crossfader-wrap">
        <MobileCrossfader value={crossfader} onChange={handleCrossfaderChange} />
      </div>
      <div className="mcv-channels">
        {activeKeys.slice(0, 2).map((deckKey) => (
          <div key={deckKey} className={`mcv-channel-strip mcv-deck-${deckKey.toLowerCase()}`}>
            <span className="mcv-channel-badge">{deckKey}</span>
            <div className="mcv-channel-fader">
              <MechanicalFader value={deckStates[deckKey].volume} min={0} max={100} onChange={(v) => handleDeckChange(deckKey, { volume: v })} className="h-16" />
            </div>
            <span className="mcv-channel-value">{Math.round(deckStates[deckKey].volume)}</span>
          </div>
        ))}
        <div className="mcv-master-strip">
          <span className="mcv-master-label">{t('header.master')}</span>
          <div className="mcv-master-fader">
            <MechanicalFader value={masterVolume} min={0} max={100} onChange={handleMasterVolumeChange} className="h-16" />
          </div>
          <span className="mcv-master-value">{Math.round(masterVolume)}</span>
        </div>
      </div>
    </div>
  );

  // AUTOMIX View — pannello mobile dedicato: scuro, pulito, pulsanti distanziati
  const renderAutomixView = () => {
    const percent = Math.min(100, Math.max(0, transitionProgress * 100));
    return (
      <div className="mcv-view mcv-automix-view" data-view="automix">
        <div className="mcv-automix-scroll">
          <div className="mcv-automix-head">
            <span className="mcv-automix-title">🤖 AUTOMIX</span>
            <span className="mcv-automix-sub">{t('automix.ai')}</span>
          </div>

          <div className="mcv-automix-row">
            <button type="button" className={`mcv-automix-power ${aiDjEnabled ? 'is-on' : ''}`} onClick={handleAiDjToggle} aria-pressed={aiDjEnabled}>
              <Bot size={14} /> AI DJ {aiDjEnabled ? 'ON' : 'OFF'}
            </button>
            <button type="button" className="mcv-automix-takeover" onClick={handleTakeOver}>
              <Hand size={13} /> TAKE OVER
            </button>
          </div>

          <div className="mcv-automix-group">
            <span className="mcv-automix-group-label">VIBE</span>
            <div className="mcv-automix-pills">
              {AUTOMIX_VIBES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`mcv-automix-pill ${vibe === item.id ? 'is-active' : ''}`}
                  style={vibe === item.id ? { background: item.color, boxShadow: `0 0 12px ${item.color}88` } : undefined}
                  onClick={() => setVibe(item.id)}
                  aria-pressed={vibe === item.id}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mcv-automix-group">
            <span className="mcv-automix-group-label">TRANSIZIONE</span>
            <div className="mcv-automix-pills">
              {AUTOMIX_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  className={`mcv-automix-pill mcv-automix-pill--mode ${transitionMode === mode.id ? 'is-active' : ''}`}
                  onClick={() => setTransitionMode(mode.id)}
                  aria-pressed={transitionMode === mode.id}
                >
                  {mode.label}
                </button>
              ))}
              {([8, 16] as const).map((beats) => (
                <button
                  key={beats}
                  type="button"
                  className={`mcv-automix-pill mcv-automix-pill--beats ${transitionBeats === beats ? 'is-active' : ''}`}
                  onClick={() => setTransitionBeats(beats)}
                  aria-pressed={transitionBeats === beats}
                >
                  {beats} BEAT
                </button>
              ))}
            </div>
          </div>

          <div className="mcv-automix-progress">
            <span className="mcv-automix-progress__decks">A → B</span>
            <div className="mcv-automix-progress__bar">
              <div className="mcv-automix-progress__fill" style={{ width: `${percent}%` }} />
              <span className="mcv-automix-progress__text">
                {percent > 0 && percent < 100 ? `MIX ${Math.round(percent)}%` : aiDjEnabled ? 'AI READY' : 'MANUAL'}
              </span>
            </div>
          </div>

          <div className="mcv-automix-advice" title={aiAdvice}>
            <Sparkles size={12} />
            <span>{aiAdvice}</span>
          </div>

          <button type="button" className="mcv-automix-mixnow" onClick={handleAutoMix}>
            <Wand2 size={15} /> MIX ADESSO
          </button>
        </div>
      </div>
    );
  };

  // KEYBOARD View — vera PianoStudioView a schermo intero (fixed inset-0),
  // con pulsante "Torna alla Consolle DJ" già funzionante via onBack.
  const renderKeyboardView = () => (
    <div className="mcv-fullscreen-overlay" data-view="keyboard-overlay">
      <PianoStudioView embedded onBack={() => setCurrentView('decks')} />
    </div>
  );

  // KARAOKE View — vera KaraokeProView a schermo intero (fixed inset-0),
  // con pulsante "Torna alla Consolle DJ" già funzionante via onBack.
  const renderKaraokeView = () => (
    <div className="mcv-fullscreen-overlay" data-view="karaoke-overlay">
      <KaraokeProView embedded onBack={() => setCurrentView('decks')} />
    </div>
  );

  // Helper for time formatting
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // ------------------------------------------------------------
  // Main Render
  // ------------------------------------------------------------
  const centralContent = (() => {
    switch (currentView) {
      case 'decks': return renderDecksView();
      case 'mixer': return renderMixerView();
      case 'automix': return renderAutomixView();
      case 'keyboard': return renderKeyboardView();
      case 'karaoke': return renderKaraokeView();
    }
  })();

  const viewTabs: Array<{ id: MobileView; label: string; icon: React.ReactNode }> = [
    { id: 'decks', label: 'DECKS', icon: <Disc3 size={14} /> },
    { id: 'mixer', label: 'MIXER', icon: <Zap size={14} /> },
    { id: 'automix', label: 'AUTOMIX', icon: <Repeat size={14} /> },
    { id: 'keyboard', label: 'TASTIERA', icon: <Mic size={14} /> },
    { id: 'karaoke', label: 'KARAOKE', icon: <Users size={14} /> },
  ];

  const jogMode = deckStates[activeKeys[0]]?.jogMode ?? 'vinyl';

  return (
    <div className="mobile-console-view" data-mobile-console-view>
      {/* FIXED TOPBAR - h-11 (44px) flex items-center justify-between */}
      <header className="mcv-topbar">
        {/* Left: CARICA A */}
        <div className="mcv-topbar__left">
          <button type="button" className="mcv-load-btn" onClick={() => { setTargetDeck('A'); setQuickLoadDeck('A'); }} aria-label={t('deck.loadTrackAria') + ' A'}>
            <Upload size={13} /> A
          </button>
        </div>

        {/* Center: Logo NC PRO + VINILE/CDJ + View Selector */}
        <div className="mcv-topbar__center">
          <span className="mcv-logo">NC PRO</span>
          <div className="mcv-jog-toggle" role="group" aria-label={t('hardware.jogMode')}>
            {(['vinyl', 'cdj'] as const).map((mode) => (
              <button key={mode} type="button" className={`mcv-jog-toggle__btn ${jogMode === mode ? 'is-active' : ''}`} onClick={() => activeKeys.forEach((dk) => handleDeckChange(dk, { jogMode: mode }))} aria-pressed={jogMode === mode}>
                {mode === 'vinyl' ? 'VINILE' : 'CDJ'}
              </button>
            ))}
          </div>
          <div className="mcv-view-tabs" role="tablist" aria-label={t('hardware.view')}>
            {viewTabs.map((tab) => (
              <button key={tab.id} type="button" role="tab" aria-selected={currentView === tab.id}
                onClick={() => setCurrentView(tab.id)}
                className={`mcv-view-tab ${currentView === tab.id ? 'is-active' : ''}`}>
                {tab.icon} <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Right: CARICA B */}
        <div className="mcv-topbar__right">
          <button type="button" className="mcv-load-btn" onClick={() => { setTargetDeck('B'); setQuickLoadDeck('B'); }} aria-label={t('deck.loadTrackAria') + ' B'}>
            B <Upload size={13} />
          </button>
        </div>
      </header>

      {/* CENTRAL AREA - flex-1 min-h-0 overflow-hidden */}
      <main className="mcv-main">
        {centralContent}

        {/* Side panels for vocals/controls */}
        {vocalOpen && (
          <>
            <div className="mcv-vocal-overlay" onClick={() => setVocalOpen(false)} aria-hidden />
            <aside className="mcv-vocal-panel">
              <div className="mcv-vocal-panel__header">
                <span className="mcv-vocal-panel__title">🎤 VOCALI</span>
                <button type="button" className="mcv-vocal-panel__close" onClick={() => setVocalOpen(false)}>
                  <ChevronLeft size={12} /> NASCONDI
                </button>
              </div>
              <div className="flex-1 min-h-0"><VocalDirectPanel musicalKey={performanceKey} bpm={performanceBpm} /></div>
            </aside>
          </>
        )}

        {/* Quick Load Sheet */}
        <QuickLoadSheet open={quickLoadDeck !== null} deckKey={quickLoadDeck ?? 'A'} tracks={library} loading={loadingDecks[quickLoadDeck ?? 'A']} onClose={() => setQuickLoadDeck(null)} onDeckChange={setTargetDeck} onLoad={(deck, track) => { void loadTrack(deck, track); setQuickLoadDeck(null); }} onAddFiles={handleAddFiles} onLoadFile={(deck, file) => { setQuickLoadDeck(null); void handleLoadFromFile(deck, file); }} />
      </main>

      {/* FIXED FOOTER - h-12 (52px) flex items-center justify-center */}
      <footer className="mcv-footer">
        <div className="mcv-footer__xfader">
          <MobileCrossfader value={crossfader} onChange={handleCrossfaderChange} />
        </div>
        <div className="mcv-footer__automix" onClick={() => setCurrentView(currentView === 'automix' ? 'decks' : 'automix')} aria-label={currentView === 'automix' ? t('touch.backToDecks') : t('automix.ai')}>
          <Zap size={18} />
        </div>
      </footer>

      {/* Bottom Dock (Library/AI) */}
      {dockBottomOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm" onClick={() => setDockBottomOpen(false)} aria-hidden />
          <aside className="fixed bottom-0 left-0 right-0 z-50 h-[60vh] max-h-[60vh] border-t border-white/15 bg-[#0a0f1d] shadow-2xl flex flex-col">
            <ConsoleDock activeTab={dockTab} onTabChange={setDockTab} engine={engine} deckKeys={activeKeys} activeDeck={targetDeck} onActiveDeckChange={setTargetDeck} states={deckStates} onEQChange={handleEQChange} onDeckChange={handleDeckChange} library={library} targetDeck={targetDeck} onTargetDeckChange={setTargetDeck} onAddFiles={handleAddFiles} onLoadTrack={loadTrack} favorites={favorites} onToggleFavorite={handleToggleFavorite} musicalKey={performanceKey} bpm={performanceBpm} ai={{ enabled: aiDjEnabled, onToggle: handleAiDjToggle, vibe, onVibeChange: setVibe, transitionMode, onTransitionModeChange: setTransitionMode, transitionBeats, onTransitionBeatsChange: setTransitionBeats, progress: transitionProgress, onMixNow: handleAutoMix, onTakeOver: handleTakeOver, advice: aiAdvice }} className="flex-1 min-h-0" />
          </aside>
        </>
      )}

      {/* Modals */}
      <Modal open={eqOpen} onClose={() => setEqOpen(false)} title="🎸 EQ 10-BAND">
        <EQ10Panel deckKeys={activeKeys} activeDeck={eqDeck} onActiveDeckChange={setEqDeck} states={deckStates} onEQChange={handleEQChange} />
      </Modal>
      <Modal open={vocalOpen} onClose={() => setVocalOpen(false)} title="🌌 VOCAL & EPIC SOUND DESIGN" className="max-w-2xl">
        <VocalPanel musicalKey={performanceKey} bpm={performanceBpm} />
      </Modal>
      <Modal open={browserOpen} onClose={() => { setBrowserOpen(false); setBrowserPreset(null); }} title="📁 LIBRERIA BRANI" className="max-w-4xl max-h-[90vh]">
        <FullBrowser open onClose={() => { setBrowserOpen(false); setBrowserPreset(null); }} initialTab={browserPreset?.tab} initialPlaylist={browserPreset?.playlist} tracks={library} deckKeys={activeKeys} targetDeck={targetDeck} onTargetDeckChange={setTargetDeck} onLoadTrack={loadTrack} favorites={favorites} onToggleFavorite={handleToggleFavorite} onAddFiles={handleAddFiles} />
      </Modal>
    </div>
  );
}