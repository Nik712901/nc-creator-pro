import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useDJEngine } from '@/context/DJEngineContext';
import { WavRecorder, downloadBlob } from '@/engine/WavRecorder';
import { SamplerEngine, type SamplerId } from '@/engine/Sampler';
import { ClubFxEngine, type ClubFxId } from '@/engine/ClubFx';
import { ConsoleContext, type ConsoleContextValue } from './ConsoleContext';
import { applyCrossfaderFx } from '@/ui/audio/fx';
import { applyEngineEq } from '@/ui/audio/stems';
import { useWebMidi } from '@/ui/hooks/useWebMidi';
import {
  BASE_BPM,
  DEFAULT_SIGNATURE_NAME,
  LOOP_BEATS_OPTIONS,
  PITCH_RANGE,
  SIGNATURE_COLORS,
  THEME_OPTIONS,
  createDeckState,
  type AutomixItem,
  type AutomixState,
  type CenterTab,
  type ConsoleDeckState,
  type ConsoleMode,
  type CrossfaderFxId,
  type DeckSide,
  type DeckStyle,
  type DeckToolTab,
  type MixTransition,
  MIX_TRANSITIONS,
  type ModalId,
  type SignatureColorId,
  type StarterFxTab,
  type StemId,
  type StemState,
  type ThemeId,
  type ToastMessage,
  type XyEffectId,
} from '@/ui/types';

const SIDE_KEYS: DeckSide[] = ['A', 'B'];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function readStoredTheme(): ThemeId {
  try {
    const value = localStorage.getItem('nc-ui-theme');
    return THEME_OPTIONS.some((option) => option.id === value) ? (value as ThemeId) : 'dark';
  } catch {
    return 'dark';
  }
}

function readStoredMode(): ConsoleMode {
  try {
    const value = localStorage.getItem('nc-ui-mode');
    return value === 'starter' || value === 'classic' || value === 'studio' || value === 'automix'
      ? value
      : 'classic';
  } catch {
    return 'classic';
  }
}

function readStoredSignatureName(): string {
  try {
    const value = localStorage.getItem('nc-dj-signature');
    const trimmed = value?.trim();
    if (!trimmed || trimmed.toUpperCase() === 'NC CREATOR PRO') return DEFAULT_SIGNATURE_NAME;
    return trimmed;
  } catch {
    return DEFAULT_SIGNATURE_NAME;
  }
}

function readStoredSignatureColor(): SignatureColorId {
  try {
    const value = localStorage.getItem('nc-signature-color');
    return SIGNATURE_COLORS.some((option) => option.id === value) ? (value as SignatureColorId) : 'gold24k';
  } catch {
    return 'gold24k';
  }
}

function readStoredDeckStyle(): DeckStyle {
  try {
    const value = localStorage.getItem('nc-deck-style');
    return value === 'cdj' ? 'cdj' : 'vinyl';
  } catch {
    return 'vinyl';
  }
}

function probeDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    let settled = false;
    const finish = (value: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(value) && value > 0 ? value : 0);
    };
    const timer = window.setTimeout(() => finish(0), 4500);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(0);
    audio.src = url;
  });
}

function createAutomixState(): AutomixState {
  return {
    queue: [],
    transition: 'smooth',
    beats: 8,
    mixPoint: 80,
    auto: false,
    activeDeck: 'A',
    transitioning: false,
    progress: 0,
  };
}

export function ConsoleProvider({ children }: { children: ReactNode }) {
  const engine = useDJEngine();

  // ---------- Shell state ----------
  const [theme, setThemeState] = useState<ThemeId>(readStoredTheme);
  const [mode, setModeState] = useState<ConsoleMode>(readStoredMode);
  const [djSignature, setDjSignatureState] = useState<string>(readStoredSignatureName);
  const [signatureColor, setSignatureColorState] = useState<SignatureColorId>(readStoredSignatureColor);
  const [deckStyle, setDeckStyleState] = useState<DeckStyle>(readStoredDeckStyle);
  const [starterFxOpen, setStarterFxOpenState] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState<ModalId>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(0);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = (toastIdRef.current += 1);
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 3200);
  }, []);

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next);
    try {
      localStorage.setItem('nc-ui-theme', next);
    } catch {
      /* storage non disponibile */
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const setDjSignature = useCallback((name: string) => {
    const next = name.replace(/\s+/g, ' ').trimStart().slice(0, 32);
    setDjSignatureState(next);
    try {
      localStorage.setItem('nc-dj-signature', next);
    } catch {
      /* storage non disponibile */
    }
  }, []);

  const setSignatureColor = useCallback((color: SignatureColorId) => {
    setSignatureColorState(color);
    try {
      localStorage.setItem('nc-signature-color', color);
    } catch {
      /* storage non disponibile */
    }
  }, []);

  const setDeckStyle = useCallback(
    (style: DeckStyle) => {
      setDeckStyleState(style);
      try {
        localStorage.setItem('nc-deck-style', style);
      } catch {
        /* storage non disponibile */
      }
      pushToast(style === 'cdj' ? 'Deck: stile CDJ Club Pro' : 'Deck: stile Vinile Classico', 'info');
    },
    [pushToast],
  );

  const toggleDeckStyle = useCallback(() => {
    setDeckStyleState((prev) => {
      const next: DeckStyle = prev === 'vinyl' ? 'cdj' : 'vinyl';
      try {
        localStorage.setItem('nc-deck-style', next);
      } catch {
        /* storage non disponibile */
      }
      pushToast(next === 'cdj' ? 'Deck: stile CDJ Club Pro' : 'Deck: stile Vinile Classico', 'info');
      return next;
    });
  }, [pushToast]);

  const setMode = useCallback(
    (next: ConsoleMode) => {
      setModeState(next);
      setMenuOpen(false);
      if (next !== 'starter') setStarterFxOpenState(false);
      try {
        localStorage.setItem('nc-ui-mode', next);
      } catch {
        /* storage non disponibile */
      }
      pushToast(`Modalità ${next === 'classic' ? 'Classic Pro' : next === 'studio' ? 'Studio Regia' : next === 'starter' ? 'Starter' : 'AutoMix'}`, 'info');
    },
    [pushToast],
  );

  const toggleMenu = useCallback(() => setMenuOpen((open) => !open), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const openModal = useCallback((next: Exclude<ModalId, null>) => {
    setMenuOpen(false);
    setModal(next);
  }, []);
  const closeModal = useCallback(() => setModal(null), []);

  // ---------- Decks state ----------
  const [decks, setDecksState] = useState<Record<DeckSide, ConsoleDeckState>>(() => ({
    A: createDeckState(),
    B: createDeckState(),
  }));
  const decksRef = useRef(decks);

  const applyDecks = useCallback(
    (updater: (prev: Record<DeckSide, ConsoleDeckState>) => Record<DeckSide, ConsoleDeckState>) => {
      const next = updater(decksRef.current);
      decksRef.current = next;
      setDecksState(next);
    },
    [],
  );

  const updateDeck = useCallback(
    (side: DeckSide, updater: (deck: ConsoleDeckState) => ConsoleDeckState) => {
      applyDecks((prev) => ({ ...prev, [side]: updater(prev[side]) }));
    },
    [applyDecks],
  );

  const [loadingDecks, setLoadingDecks] = useState<Record<DeckSide, boolean>>({ A: false, B: false });
  const loadingDeck: DeckSide | null = loadingDecks.A ? 'A' : loadingDecks.B ? 'B' : null;
  const [monitor, setMonitor] = useState<Record<DeckSide, boolean>>({ A: false, B: false });

  // ---------- Crossfader / mixer ----------
  const [crossfader, setCrossfaderValue] = useState(0);
  const crossfaderRef = useRef(0);
  const [crossfaderFx, setCrossfaderFxState] = useState<CrossfaderFxId>('off');
  const crossfaderFxRef = useRef<CrossfaderFxId>('off');
  const [centerTab, setCenterTab] = useState<CenterTab>('mixer');
  const [mixerEqMode, setMixerEqMode] = useState(false);
  const [masterVolume, setMasterVolumeState] = useState(85);

  const setCrossfader = useCallback(
    (value: number) => {
      const raw = clamp(value, -1, 1);
      const next = Math.abs(raw) < 0.035 ? 0 : raw;
      crossfaderRef.current = next;
      setCrossfaderValue(next);
      engine.setCrossfader(next);
      const fx = crossfaderFxRef.current;
      if (fx !== 'off') applyCrossfaderFx(engine, next, fx);
    },
    [engine],
  );

  const setCrossfaderFx = useCallback(
    (fx: CrossfaderFxId) => {
      crossfaderFxRef.current = fx;
      setCrossfaderFxState(fx);
      if (fx === 'off') {
        SIDE_KEYS.forEach((side) => {
          engine.setFilter(side, decksRef.current[side].filter);
          engine.setEchoStrength(side, 0);
          engine.setFX(side, 2, 0);
        });
      } else {
        applyCrossfaderFx(engine, crossfaderRef.current, fx);
      }
    },
    [engine],
  );

  const setMasterVolume = useCallback(
    (value: number) => {
      const next = clamp(value, 0, 100);
      setMasterVolumeState(next);
      engine.setMasterVolume(next);
    },
    [engine],
  );

  // ---------- Deck actions ----------
  const loadTrackInternal = useCallback(
    async (side: DeckSide, file: File): Promise<boolean> => {
      // Stato di caricamento indipendente per lato: caricare B non tocca A.
      setLoadingDecks((prev) => ({ ...prev, [side]: true }));
      try {
        await engine.unlock();
        const meta = await engine.loadFile(side, file);
        const prev = decksRef.current[side];
        const base = createDeckState();
        const nextDeck: ConsoleDeckState = {
          ...base,
          volume: prev.volume,
          tool: prev.tool,
          loopBeats: prev.loopBeats,
          track: { title: meta.title, duration: meta.duration },
        };
        engine.setCuePoint(side, 0);
        engine.setVolume(side, nextDeck.volume);
        engine.setChannelGain(side, 50);
        engine.setEQ(side, { low: 12, mid: 12, high: 12 });
        engine.setFilter(side, 0);
        engine.setRate(side, 1);
        engine.setEchoStrength(side, 0);
        engine.setFX(side, 2, 0);
        engine.setLoop(side, null, null, false);
        engine.setVocalIsolation(side, false);
        updateDeck(side, () => nextDeck);
        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        pushToast(`Impossibile caricare "${file.name}": ${message}`, 'danger');
        return false;
      } finally {
        setLoadingDecks((prev) => ({ ...prev, [side]: false }));
      }
    },
    [engine, pushToast, updateDeck],
  );

  const loadTrack = useCallback(
    async (side: DeckSide, file: File) => {
      const ok = await loadTrackInternal(side, file);
      if (ok) {
        const title = decksRef.current[side].track?.title ?? file.name;
        pushToast(`Deck ${side}: ${title}`, 'success');
      }
    },
    [loadTrackInternal, pushToast],
  );

  const togglePlay = useCallback(
    async (side: DeckSide) => {
      const state = decksRef.current[side];
      if (!state.track) {
        pushToast(`Deck ${side} vuoto: carica una traccia`, 'warn');
        return;
      }
      if (engine.isDeckPlaying(side)) {
        engine.pause(side);
        updateDeck(side, (deck) => ({ ...deck, isPlaying: false }));
        return;
      }
      await engine.unlock();
      const started = await engine.play(side);
      updateDeck(side, (deck) => ({ ...deck, isPlaying: started }));
    },
    [engine, pushToast, updateDeck],
  );

  const setCue = useCallback(
    (side: DeckSide) => {
      if (!decksRef.current[side].track) {
        pushToast(`Deck ${side} vuoto`, 'warn');
        return;
      }
      const pos = engine.getPosition(side);
      engine.setCuePoint(side, pos);
      updateDeck(side, (deck) => ({ ...deck, cueSet: true, cuePoint: pos }));
      pushToast(`Cue impostato su Deck ${side}`, 'info');
    },
    [engine, pushToast, updateDeck],
  );

  const jumpCue = useCallback(
    (side: DeckSide) => {
      const state = decksRef.current[side];
      if (!state.track) return;
      const target = state.cueSet ? state.cuePoint : 0;
      engine.seek(side, target);
      if (!engine.isDeckPlaying(side)) {
        void engine.play(side).then((started) => {
          updateDeck(side, (deck) => ({ ...deck, isPlaying: started }));
        });
      }
    },
    [engine, updateDeck],
  );

  const syncDeck = useCallback(
    (side: DeckSide) => {
      const other: DeckSide = side === 'A' ? 'B' : 'A';
      const ourState = decksRef.current[side];
      if (!ourState.track) {
        pushToast(`Deck ${side} vuoto`, 'warn');
        return;
      }
      const targetBpm = decksRef.current[other].track ? decksRef.current[other].bpm : BASE_BPM;
      const desiredRate = clamp(targetBpm / BASE_BPM, 1 - PITCH_RANGE / 100, 1 + PITCH_RANGE / 100);
      const pitch = Math.round((desiredRate - 1) * 1000) / 10;
      engine.setRate(side, 1 + pitch / 100);
      updateDeck(side, (deck) => ({ ...deck, pitch, bpm: Math.round(BASE_BPM * (1 + pitch / 100)) }));
      pushToast(`Deck ${side} sincronizzato a ${Math.round(targetBpm)} BPM`, 'success');
    },
    [engine, pushToast, updateDeck],
  );

  const setPitch = useCallback(
    (side: DeckSide, value: number) => {
      const next = clamp(Math.round(value * 10) / 10, -PITCH_RANGE, PITCH_RANGE);
      const rate = 1 + next / 100;
      engine.setRate(side, rate);
      updateDeck(side, (deck) => ({ ...deck, pitch: next, bpm: Math.round(BASE_BPM * rate) }));
    },
    [engine, updateDeck],
  );

  const setVolume = useCallback(
    (side: DeckSide, value: number) => {
      const next = clamp(Math.round(value), 0, 100);
      engine.setVolume(side, next);
      updateDeck(side, (deck) => ({ ...deck, volume: next }));
    },
    [engine, updateDeck],
  );

  const setEqBand = useCallback(
    (side: DeckSide, band: 'low' | 'mid' | 'high', value: number) => {
      const next = clamp(Math.round(value * 10) / 10, 0, 24);
      updateDeck(side, (deck) => {
        const nextDeck: ConsoleDeckState = {
          ...deck,
          eq: { ...deck.eq, [band]: next },
        };
        applyEngineEq(engine, side, nextDeck);
        return nextDeck;
      });
    },
    [engine, updateDeck],
  );

  const setFilter = useCallback(
    (side: DeckSide, value: number) => {
      const next = clamp(Math.round(value), 0, 100);
      engine.setFilter(side, next);
      updateDeck(side, (deck) => ({ ...deck, filter: next }));
    },
    [engine, updateDeck],
  );

  const applyLoopPoints = useCallback(
    (side: DeckSide, beats: number, active: boolean) => {
      if (!active) {
        engine.setLoop(side, null, null, false);
        return;
      }
      const state = decksRef.current[side];
      const duration = engine.getDuration(side);
      const bpm = state.bpm > 0 ? state.bpm : BASE_BPM;
      const length = (beats * 60) / bpm;
      const position = engine.getPosition(side);
      let inPoint = Math.max(0, Math.min(position, Math.max(0, duration - length)));
      let outPoint = Math.min(duration, inPoint + length);
      if (outPoint - inPoint < 0.1) {
        inPoint = 0;
        outPoint = Math.min(duration, length);
      }
      engine.setLoop(side, inPoint, outPoint, true);
    },
    [engine],
  );

  const adjustLoop = useCallback(
    (side: DeckSide, direction: -1 | 1) => {
      const state = decksRef.current[side];
      const index = LOOP_BEATS_OPTIONS.indexOf(state.loopBeats);
      const nextIndex = clamp((index < 0 ? 3 : index) + direction, 0, LOOP_BEATS_OPTIONS.length - 1);
      const beats = LOOP_BEATS_OPTIONS[nextIndex];
      if (state.loopBeats === beats) return;
      updateDeck(side, (deck) => ({ ...deck, loopBeats: beats }));
      if (state.loopActive) applyLoopPoints(side, beats, true);
    },
    [applyLoopPoints, updateDeck],
  );

  const toggleLoop = useCallback(
    (side: DeckSide) => {
      const state = decksRef.current[side];
      if (!state.track) {
        pushToast(`Deck ${side} vuoto`, 'warn');
        return;
      }
      const nextActive = !state.loopActive;
      applyLoopPoints(side, state.loopBeats, nextActive);
      updateDeck(side, (deck) => ({ ...deck, loopActive: nextActive }));
    },
    [applyLoopPoints, pushToast, updateDeck],
  );

  const toggleHotCue = useCallback(
    (side: DeckSide, index: number) => {
      const state = decksRef.current[side];
      if (!state.track) {
        pushToast(`Deck ${side} vuoto`, 'warn');
        return;
      }
      const existing = state.hotCues[index];
      if (existing === null || existing === undefined) {
        const pos = Math.max(0, engine.getPosition(side));
        updateDeck(side, (deck) => {
          const hotCues = [...deck.hotCues];
          hotCues[index] = pos;
          return { ...deck, hotCues };
        });
      } else {
        engine.seek(side, existing);
      }
    },
    [engine, pushToast, updateDeck],
  );

  const clearHotCue = useCallback(
    (side: DeckSide, index: number) => {
      updateDeck(side, (deck) => {
        const hotCues = [...deck.hotCues];
        hotCues[index] = null;
        return { ...deck, hotCues };
      });
    },
    [updateDeck],
  );

  const setDeckTool = useCallback(
    (side: DeckSide, tool: DeckToolTab) => {
      updateDeck(side, (deck) => ({ ...deck, tool }));
    },
    [updateDeck],
  );

  const setStem = useCallback(
    (side: DeckSide, stem: StemId, patch: Partial<StemState>) => {
      updateDeck(side, (deck) => {
        const nextStems: ConsoleDeckState['stems'] = {
          ...deck.stems,
          [stem]: { ...deck.stems[stem], ...patch },
        };
        const nextDeck: ConsoleDeckState = { ...deck, stems: nextStems };
        applyEngineEq(engine, side, nextDeck);
        return nextDeck;
      });
    },
    [engine, updateDeck],
  );

  const scratchResumeRef = useRef<Record<DeckSide, boolean>>({ A: false, B: false });

  const beginScratch = useCallback(
    (side: DeckSide) => {
      if (!decksRef.current[side].track) return;
      void engine.unlock();
      const wasPlaying = engine.isDeckPlaying(side);
      scratchResumeRef.current[side] = wasPlaying;
      engine.beginScratch(side);
      if (wasPlaying) updateDeck(side, (deck) => ({ ...deck, isPlaying: false }));
    },
    [engine, updateDeck],
  );

  const scratchMove = useCallback(
    (side: DeckSide, deltaBeats: number, direction: number) => {
      if (!decksRef.current[side].track) return;
      const target = engine.getPosition(side) + deltaBeats;
      engine.scratchTo(side, target, direction);
    },
    [engine],
  );

  const endScratch = useCallback(
    (side: DeckSide) => {
      const resume = scratchResumeRef.current[side];
      scratchResumeRef.current[side] = false;
      engine.endScratch(side, true);
      if (resume) updateDeck(side, (deck) => ({ ...deck, isPlaying: true }));
    },
    [engine, updateDeck],
  );

  const toggleMonitor = useCallback(
    (side: DeckSide) => {
      setMonitor((prev) => {
        const next = { ...prev, [side]: !prev[side] };
        engine.setMonitor(side, next[side]);
        return next;
      });
    },
    [engine],
  );

  // Sync playing flags (fine traccia / stop esterni)
  useEffect(() => {
    const timer = window.setInterval(() => {
      SIDE_KEYS.forEach((side) => {
        const enginePlaying = engine.isDeckPlaying(side);
        if (decksRef.current[side].isPlaying !== enginePlaying) {
          updateDeck(side, (deck) => ({ ...deck, isPlaying: enginePlaying }));
        }
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, [engine, updateDeck]);

  // ---------- Recording ----------
  const recorderRef = useRef<WavRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [recElapsedMs, setRecElapsedMs] = useState(0);
  const recStartRef = useRef(0);

  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => {
      setRecElapsedMs(performance.now() - recStartRef.current);
    }, 200);
    return () => window.clearInterval(id);
  }, [recording]);

  const toggleRecording = useCallback(async () => {
    if (!recorderRef.current) recorderRef.current = new WavRecorder(engine);
    const recorder = recorderRef.current;
    if (!recorder.isRecording) {
      await engine.unlock();
      recorder.start();
      recStartRef.current = performance.now();
      setRecElapsedMs(0);
      setRecording(true);
      pushToast('Registrazione mix avviata', 'info');
      return;
    }
    const blob = recorder.stop();
    setRecording(false);
    setRecElapsedMs(0);
    if (blob) {
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      downloadBlob(blob, `NC-PRO-Mix-${stamp}.wav`);
      pushToast('Mix registrato: WAV salvato nei download', 'success');
    } else {
      pushToast('Nessun audio catturato durante la registrazione', 'warn');
    }
  }, [engine, pushToast]);

  // ---------- Starter ----------
  const [starterFxTab, setStarterFxTab] = useState<StarterFxTab>('xy');
  const [starterXyEffect, setStarterXyEffect] = useState<XyEffectId>('macro-up');
  const [stemRouting, setStemRouting] = useState<Record<StemId, boolean>>({
    drums: true,
    harmonic: true,
    vocals: true,
  });

  const setStarterFxOpen = useCallback((open: boolean) => setStarterFxOpenState(open), []);
  const toggleStemRouting = useCallback((stem: StemId) => {
    setStemRouting((prev) => ({ ...prev, [stem]: !prev[stem] }));
  }, []);

  // ---------- Automix ----------
  const [automix, setAutomixState] = useState<AutomixState>(createAutomixState);
  const automixRef = useRef(automix);
  const updateAutomix = useCallback((updater: (prev: AutomixState) => AutomixState) => {
    const next = updater(automixRef.current);
    automixRef.current = next;
    setAutomixState(next);
  }, []);

  const automixIdRef = useRef(0);

  const addAutomixFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter(
        (file) =>
          file.type.startsWith('audio/') ||
          /\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/i.test(file.name),
      );
      if (list.length === 0) {
        pushToast('Nessun file audio valido selezionato', 'warn');
        return;
      }
      const items: AutomixItem[] = [];
      for (const file of list) {
        const duration = await probeDuration(file);
        automixIdRef.current += 1;
        const rawTitle = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
        items.push({
          id: `mx-${Date.now()}-${automixIdRef.current}`,
          file,
          title: rawTitle ? rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1) : file.name,
          duration,
          bpm: BASE_BPM,
          status: 'queued',
        });
      }
      updateAutomix((prev) => ({ ...prev, queue: [...prev.queue, ...items] }));
      pushToast(`${items.length} ${items.length === 1 ? 'brano aggiunto' : 'brani aggiunti'} alla coda AutoMix`, 'success');
    },
    [pushToast, updateAutomix],
  );

  const removeAutomixItem = useCallback(
    (id: string) => {
      updateAutomix((prev) => ({ ...prev, queue: prev.queue.filter((item) => item.id !== id) }));
    },
    [updateAutomix],
  );

  const moveAutomixItem = useCallback(
    (id: string, direction: -1 | 1) => {
      updateAutomix((prev) => {
        const index = prev.queue.findIndex((item) => item.id === id);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= prev.queue.length) return prev;
        const queue = [...prev.queue];
        [queue[index], queue[target]] = [queue[target], queue[index]];
        return { ...prev, queue };
      });
    },
    [updateAutomix],
  );

  const clearAutomix = useCallback(() => {
    updateAutomix((prev) => ({
      ...prev,
      queue: prev.queue.filter((item) => item.status === 'on-air'),
      auto: false,
      transitioning: false,
      progress: 0,
    }));
  }, [updateAutomix]);

  const loadAutomixItem = useCallback(
    async (id: string, side: DeckSide) => {
      const item = automixRef.current.queue.find((entry) => entry.id === id);
      if (!item) return;
      const ok = await loadTrackInternal(side, item.file);
      if (ok) pushToast(`"${item.title}" caricato sul Deck ${side}`, 'success');
    },
    [loadTrackInternal, pushToast],
  );

  const setAutomixTransition = useCallback(
    (transition: MixTransition) => updateAutomix((prev) => ({ ...prev, transition })),
    [updateAutomix],
  );
  const setAutomixBeats = useCallback(
    (beats: number) => updateAutomix((prev) => ({ ...prev, beats })),
    [updateAutomix],
  );
  const setAutomixMixPoint = useCallback(
    (mixPoint: number) => updateAutomix((prev) => ({ ...prev, mixPoint })),
    [updateAutomix],
  );
  const setAutomixAuto = useCallback(
    (auto: boolean) => {
      updateAutomix((prev) => ({ ...prev, auto }));
    },
    [updateAutomix],
  );

  const transitionRafRef = useRef<number | null>(null);
  const transitionLockRef = useRef(false);

  const cancelAutomixTransition = useCallback(() => {
    if (transitionRafRef.current !== null) {
      cancelAnimationFrame(transitionRafRef.current);
      transitionRafRef.current = null;
    }
    transitionLockRef.current = false;
  }, []);

  useEffect(() => () => cancelAutomixTransition(), [cancelAutomixTransition]);

  const mixNow = useCallback(async () => {
    if (transitionLockRef.current) return;
    const am = automixRef.current;

    // AutoMix: coda automatica. Se il deck attivo è vuoto avvia il primo brano.
    const firstQueued = am.queue.find((item) => item.status === 'queued');
    const queueMode = Boolean(firstQueued);
    let sourceSide: DeckSide = am.activeDeck;
    let targetSide: DeckSide = sourceSide === 'A' ? 'B' : 'A';
    let nextItem: AutomixItem | undefined;
    const currentOnAir = am.queue.find((item) => item.status === 'on-air');

    if (queueMode && firstQueued) {
      if (!decksRef.current[sourceSide].track) {
        const ok = await loadTrackInternal(sourceSide, firstQueued.file);
        if (!ok) return;
        await engine.unlock();
        const started = await engine.play(sourceSide);
        updateDeck(sourceSide, (deck) => ({ ...deck, isPlaying: started }));
        updateAutomix((prev) => ({
          ...prev,
          queue: prev.queue.map((item) => (item.id === firstQueued.id ? { ...item, status: 'on-air' } : item)),
        }));
        pushToast(`In onda: ${firstQueued.title}`, 'success');
        return;
      }
      nextItem = firstQueued;
    } else {
      // Classic / Studio: Mix adesso tra i due deck caricati.
      const playingA = engine.isDeckPlaying('A');
      const playingB = engine.isDeckPlaying('B');
      if (playingA && !playingB) {
        sourceSide = 'A';
      } else if (playingB && !playingA) {
        sourceSide = 'B';
      } else if (playingA && playingB) {
        sourceSide = crossfaderRef.current <= 0 ? 'A' : 'B';
      } else {
        sourceSide = crossfaderRef.current <= 0 ? 'A' : 'B';
      }
      targetSide = sourceSide === 'A' ? 'B' : 'A';
      if (!decksRef.current[targetSide].track) {
        const fallback: DeckSide = targetSide === 'A' ? 'B' : 'A';
        if (decksRef.current[fallback].track) {
          targetSide = fallback;
          sourceSide = fallback === 'A' ? 'B' : 'A';
        } else {
          pushToast(`Carica un brano sul Deck ${targetSide} o aggiungi brani alla coda AutoMix`, 'warn');
          return;
        }
      }
    }

    transitionLockRef.current = true;
    updateAutomix((prev) => ({ ...prev, transitioning: true, progress: 0 }));

    let targetTitle = '';
    if (queueMode && nextItem) {
      const loaded = await loadTrackInternal(targetSide, nextItem.file);
      if (!loaded) {
        transitionLockRef.current = false;
        updateAutomix((prev) => ({ ...prev, transitioning: false, progress: 0 }));
        return;
      }
      targetTitle = nextItem.title;
    } else {
      targetTitle = decksRef.current[targetSide].track?.title ?? `Deck ${targetSide}`;
      if (!engine.isDeckPlaying(targetSide)) engine.seek(targetSide, 0);
    }

    await engine.unlock();
    const sourceDeckState = decksRef.current[sourceSide];
    const bpm = sourceDeckState.bpm > 0 ? sourceDeckState.bpm : BASE_BPM;
    const baseDuration = (am.beats * 60) / Math.max(60, bpm);
    const transition = am.transition;
    const durationSec = Math.max(0.8, Math.min(12, baseDuration));
    const from = sourceSide === 'A' ? -1 : 1;
    const to = -from;
    const sourceEq = { ...sourceDeckState.eq };
    const targetEq = { ...decksRef.current[targetSide].eq };

    // Porta il crossfader sul deck sorgente e avvia il deck di arrivo.
    engine.setCrossfader(from);
    crossfaderRef.current = from;
    setCrossfaderValue(from);
    engine.setFilter(sourceSide, sourceDeckState.filter);
    engine.setEchoStrength(sourceSide, 0);
    engine.setFX(sourceSide, 2, 0);
    engine.setFilter(targetSide, decksRef.current[targetSide].filter);
    engine.setEchoStrength(targetSide, 0);
    if (transition === 'eq') {
      engine.setEQ(sourceSide, { ...sourceEq, low: sourceEq.low * 0.25 });
      engine.setEQ(targetSide, { ...targetEq, low: 0 });
    }
    const isNeural = transition === 'neural' || transition === 'neural-echo' || transition === 'neural-cut-vocal' || transition === 'neural-cut-drum';
    if (isNeural) {
      engine.setVocalIsolation(sourceSide, transition === 'neural' || transition === 'neural-echo');
      engine.setVocalIsolation(targetSide, false);
    }

    const started = await engine.play(targetSide);
    updateDeck(targetSide, (deck) => ({ ...deck, isPlaying: started }));
    pushToast(`Mix in corso (${MIX_TRANSITIONS.find((entry) => entry.id === transition)?.label ?? transition}): ${targetTitle}`, 'info');

    const startedAt = performance.now();
    let lastProgressAt = 0;

    const finish = () => {
      transitionRafRef.current = null;
      transitionLockRef.current = false;
      engine.pause(sourceSide);
      engine.seek(sourceSide, 0);
      engine.setEchoStrength(sourceSide, 0);
      engine.setEchoStrength(targetSide, 0);
      engine.setFX(sourceSide, 2, 0);
      engine.setFilter(sourceSide, decksRef.current[sourceSide].filter);
      engine.setFilter(targetSide, decksRef.current[targetSide].filter);
      engine.setVocalIsolation(sourceSide, false);
      engine.setVocalIsolation(targetSide, false);
      applyEngineEq(engine, sourceSide, decksRef.current[sourceSide]);
      applyEngineEq(engine, targetSide, decksRef.current[targetSide]);
      updateDeck(sourceSide, (deck) => ({ ...deck, isPlaying: false }));
      updateDeck(targetSide, (deck) => ({ ...deck, isPlaying: engine.isDeckPlaying(targetSide) }));
      updateAutomix((prev) => ({
        ...prev,
        transitioning: false,
        progress: 0,
        activeDeck: targetSide,
        queue: queueMode
          ? prev.queue.map((item) =>
              item.id === currentOnAir?.id
                ? { ...item, status: 'played' }
                : item.id === nextItem?.id
                  ? { ...item, status: 'on-air' }
                  : item,
            )
          : prev.queue,
      }));
      pushToast(`Ora in onda: ${targetTitle}`, 'success');
    };

    const step = () => {
      const elapsed = performance.now() - startedAt;
      const t = Math.min(1, elapsed / (durationSec * 1000));
      const eased = t * t * (3 - 2 * t);
      const value = from + (to - from) * eased;
      engine.setCrossfader(value);
      crossfaderRef.current = value;
      setCrossfaderValue(value);

      if (transition === 'filter') {
        engine.setFilter(sourceSide, Math.round(eased * 90));
        engine.setFilter(targetSide, Math.round((1 - eased) * 65));
      } else if (transition === 'echo') {
        engine.setEchoStrength(sourceSide, Math.round(eased * 85));
      } else if (transition === 'dissolve') {
        engine.setEchoStrength(sourceSide, Math.round(eased * 45));
        engine.setFilter(targetSide, Math.round((1 - eased) * 40));
      } else if (transition === 'eq') {
        engine.setEQ(sourceSide, { ...sourceEq, low: Math.max(0, sourceEq.low * (1 - eased)) });
        engine.setEQ(targetSide, { ...targetEq, low: targetEq.low * eased });
        engine.setFilter(sourceSide, Math.round(sourceDeckState.filter + eased * 18));
      } else if (transition === 'tremolo') {
        // Tremolo: pulsazione ritmica che alterna filtro ed eco sul deck sorgente.
        const pulse = 0.5 + 0.5 * Math.sin(elapsed / 55);
        engine.setFilter(sourceSide, Math.round(sourceDeckState.filter + pulse * 75 * eased));
        engine.setEchoStrength(sourceSide, Math.round(eased * 55));
        engine.setFilter(targetSide, Math.round(decksRef.current[targetSide].filter + (1 - pulse) * 35 * (1 - eased)));
      } else if (transition === 'neural') {
        // Neural Mix Fade: la voce del deck sorgente si dissolve mentre entra il target.
        engine.setVocalIsolation(targetSide, eased > 0.5);
        engine.setFilter(sourceSide, Math.round(sourceDeckState.filter + eased * 22));
      } else if (transition === 'neural-echo') {
        // Neural Mix Echo Out: eco prolungato con isolamento voce sul sorgente.
        engine.setVocalIsolation(sourceSide, true);
        engine.setEchoStrength(sourceSide, Math.round(eased * 90));
        engine.setFilter(targetSide, Math.round((1 - eased) * 25));
      } else if (transition === 'neural-cut-vocal') {
        // Neural Mix Cut Vocal: taglia progressivamente le bande medio/alte (voce) del sorgente.
        engine.setVocalIsolation(sourceSide, true);
        engine.setEQ(sourceSide, {
          low: sourceEq.low,
          mid: Math.max(0, sourceEq.mid * (1 - eased)),
          high: Math.max(0, sourceEq.high * (1 - eased)),
        });
        engine.setFilter(sourceSide, Math.round(sourceDeckState.filter + eased * 15));
      } else if (transition === 'neural-cut-drum') {
        // Neural Mix Cut Drum: taglia progressivamente la banda bassa (batteria) del sorgente.
        engine.setEQ(sourceSide, {
          low: Math.max(0, sourceEq.low * (1 - eased)),
          mid: sourceEq.mid,
          high: sourceEq.high,
        });
        engine.setFilter(sourceSide, Math.round(sourceDeckState.filter + eased * 20));
        engine.setVocalIsolation(targetSide, eased > 0.65);
      }

      if (elapsed - lastProgressAt >= 90 || t >= 1) {
        lastProgressAt = elapsed;
        updateAutomix((prev) => (prev.transitioning ? { ...prev, progress: t } : prev));
      }

      if (t < 1) {
        transitionRafRef.current = requestAnimationFrame(step);
      } else {
        finish();
      }
    };

    if (typeof requestAnimationFrame === 'function') {
      transitionRafRef.current = requestAnimationFrame(step);
    } else {
      finish();
    }
  }, [engine, loadTrackInternal, pushToast, updateAutomix, updateDeck]);

  const mixNowRef = useRef(mixNow);
  mixNowRef.current = mixNow;

  // AutoMix automatico: avvia / anticipa la transizione in base ai battiti scelti.
  useEffect(() => {
    if (mode !== 'automix' || !automix.auto) return;
    const timer = window.setInterval(() => {
      const am = automixRef.current;
      if (am.transitioning) return;
      const activeSide = am.activeDeck;
      const state = decksRef.current[activeSide];
      const queued = am.queue.some((item) => item.status === 'queued');
      if (!queued) return;
      if (!state.track) {
        void mixNowRef.current();
        return;
      }
      if (!engine.isDeckPlaying(activeSide)) {
        const pos = engine.getPosition(activeSide);
        const dur = engine.getDuration(activeSide);
        if (pos <= 0.6 || dur - pos <= 0.4) void mixNowRef.current();
        return;
      }
      const position = engine.getPosition(activeSide);
      const duration = engine.getDuration(activeSide);
      const remaining = duration - position;
      const transitionSec = (am.beats * 60) / Math.max(60, state.bpm || BASE_BPM);
      const reachedMixPoint = duration > 1 && (position / duration) * 100 >= am.mixPoint;
      if (remaining <= Math.max(0.35, transitionSec) || reachedMixPoint) {
        void mixNowRef.current();
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [mode, automix.auto, engine]);

  // ---------- Audio extra ----------
  const samplerRef = useRef<SamplerEngine | null>(null);
  const clubFxRef = useRef<ClubFxEngine | null>(null);

  const playSampler = useCallback(
    (id: SamplerId) => {
      void engine.unlock();
      if (!samplerRef.current) samplerRef.current = new SamplerEngine(engine);
      samplerRef.current.play(id);
    },
    [engine],
  );

  const playClubFx = useCallback(
    (id: ClubFxId) => {
      void engine.unlock();
      if (!clubFxRef.current) clubFxRef.current = new ClubFxEngine(engine);
      clubFxRef.current.play(id);
    },
    [engine],
  );

  // ---------- MIDI mapping ----------
  const handleMidiMessage = useCallback(
    (bytes: Uint8Array) => {
      if (bytes.length < 2) return;
      const status = bytes[0] & 0xf0;
      const d1 = bytes[1] ?? 0;
      const d2 = bytes[2] ?? 0;

      if (status === 0x90 && d2 > 0) {
        switch (d1) {
          case 36:
            void togglePlay('A');
            break;
          case 37:
            jumpCue('A');
            break;
          case 38:
            syncDeck('A');
            break;
          case 39:
            toggleLoop('A');
            break;
          case 40:
            void togglePlay('B');
            break;
          case 41:
            jumpCue('B');
            break;
          case 42:
            syncDeck('B');
            break;
          case 43:
            toggleLoop('B');
            break;
          default:
            if (d1 >= 48 && d1 <= 55) toggleHotCue('A', d1 - 48);
            else if (d1 >= 56 && d1 <= 63) toggleHotCue('B', d1 - 56);
        }
        return;
      }

      if (status === 0xb0) {
        switch (d1) {
          case 16:
            setCrossfader((d2 / 127) * 2 - 1);
            break;
          case 0:
            setVolume('A', Math.round((d2 / 127) * 100));
            break;
          case 1:
            setVolume('B', Math.round((d2 / 127) * 100));
            break;
          case 7:
            setMasterVolume(Math.round((d2 / 127) * 100));
            break;
          case 8:
            setPitch('A', ((d2 / 127) * 2 - 1) * PITCH_RANGE);
            break;
          case 9:
            setPitch('B', ((d2 / 127) * 2 - 1) * PITCH_RANGE);
            break;
          default:
            break;
        }
      }
    },
    [
      jumpCue,
      setCrossfader,
      setMasterVolume,
      setPitch,
      setVolume,
      syncDeck,
      toggleHotCue,
      toggleLoop,
      togglePlay,
    ],
  );

  const midi = useWebMidi(handleMidiMessage);

  const value = useMemo<ConsoleContextValue>(
    () => ({
      engine,
      theme,
      setTheme,
      mode,
      setMode,
      menuOpen,
      toggleMenu,
      closeMenu,
      modal,
      openModal,
      closeModal,
      toasts,
      pushToast,
      djSignature,
      setDjSignature,
      signatureColor,
      setSignatureColor,
      deckStyle,
      setDeckStyle,
      toggleDeckStyle,
      decks,
      loadingDeck,
      loadingDecks,
      loadTrack,
      togglePlay,
      setCue,
      jumpCue,
      syncDeck,
      setPitch,
      setVolume,
      setEqBand,
      setFilter,
      adjustLoop,
      toggleLoop,
      toggleHotCue,
      clearHotCue,
      setDeckTool,
      setStem,
      beginScratch,
      scratchMove,
      endScratch,
      monitor,
      toggleMonitor,
      crossfader,
      setCrossfader,
      crossfaderFx,
      setCrossfaderFx,
      centerTab,
      setCenterTab,
      mixerEqMode,
      setMixerEqMode,
      masterVolume,
      setMasterVolume,
      recording,
      recElapsedMs,
      toggleRecording,
      starterFxOpen,
      setStarterFxOpen,
      starterFxTab,
      setStarterFxTab,
      starterXyEffect,
      setStarterXyEffect,
      stemRouting,
      toggleStemRouting,
      automix,
      addAutomixFiles,
      removeAutomixItem,
      moveAutomixItem,
      clearAutomix,
      loadAutomixItem,
      setAutomixTransition,
      setAutomixBeats,
      setAutomixMixPoint,
      setAutomixAuto,
      mixNow,
      playSampler,
      playClubFx,
      midi,
    }),
    [
      engine,
      theme,
      setTheme,
      mode,
      setMode,
      menuOpen,
      toggleMenu,
      closeMenu,
      modal,
      openModal,
      closeModal,
      toasts,
      pushToast,
      djSignature,
      setDjSignature,
      signatureColor,
      setSignatureColor,
      deckStyle,
      setDeckStyle,
      toggleDeckStyle,
      decks,
      loadingDeck,
      loadingDecks,
      loadTrack,
      togglePlay,
      setCue,
      jumpCue,
      syncDeck,
      setPitch,
      setVolume,
      setEqBand,
      setFilter,
      adjustLoop,
      toggleLoop,
      toggleHotCue,
      clearHotCue,
      setDeckTool,
      setStem,
      beginScratch,
      scratchMove,
      endScratch,
      monitor,
      toggleMonitor,
      crossfader,
      setCrossfader,
      crossfaderFx,
      setCrossfaderFx,
      centerTab,
      mixerEqMode,
      masterVolume,
      setMasterVolume,
      recording,
      recElapsedMs,
      toggleRecording,
      starterFxOpen,
      starterFxTab,
      starterXyEffect,
      stemRouting,
      toggleStemRouting,
      automix,
      addAutomixFiles,
      removeAutomixItem,
      moveAutomixItem,
      clearAutomix,
      loadAutomixItem,
      setAutomixTransition,
      setAutomixBeats,
      setAutomixMixPoint,
      setAutomixAuto,
      mixNow,
      playSampler,
      playClubFx,
      midi,
    ],
  );

  return <ConsoleContext.Provider value={value}>{children}</ConsoleContext.Provider>;
}
