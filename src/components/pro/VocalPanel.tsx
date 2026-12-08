import { useEffect, useRef, useState } from 'react';
import {
  Cpu,
  Download,
  Mic2,
  Radio,
  Repeat,
  RotateCcw,
  Sparkles,
  Square,
  Upload,
  Volume2,
  Waves,
} from 'lucide-react';
import { useDJEngine } from '@/context/DJEngineContext';
import { useInterfaceMode } from '@/context/InterfaceModeContext';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { AcapellaPlayer } from '@/engine/AcapellaPlayer';
import { EpicSynth, resolveMusicalKey, type EpicId } from '@/engine/EpicSynth';
import {
  HybridVocalEngine,
  NEURAL_VOICES,
  canUseNeuralEngine,
  type NeuralLoadStatus,
  type NeuralVoiceId,
  type VocalEngineMode,
} from '@/engine/HybridVocal';
import type { ChoirStyle } from '@/engine/ChoirSynth';
import {
  getVocalSettings,
  subscribeVocalSettings,
  updateVocalSettings,
} from '@/engine/vocalSettingsStore';
import {
  VOCAL_FILES,
  VOCAL_PADS,
  createDefaultVocalSources,
  defaultSourceForPad,
  parseBpmFromFileName,
  type VocalFileOption,
  type VocalPadSource,
} from '@/engine/vocalPads';
import { deleteVocalPad, listVocalPads, saveVocalPad } from '@/utils/vocalPadsDb';
import { cn } from '@/utils/cn';

const STYLE_OPTIONS: Array<{ id: ChoirStyle; label: string }> = [
  { id: 'trance-anthem', label: 'Trance Anthem' },
  { id: 'progressive-gate', label: 'Progressive Gate' },
  { id: 'celestial-choir', label: 'Celestial Choir' },
  { id: 'house-chop', label: 'House Chop' },
];

const EPIC_GROUPS: Array<{
  title: string;
  accent: string;
  items: Array<{ id: EpicId; index: number; label: string; hint: string; color: string }>;
}> = [
  {
    title: 'ORCHESTRALE & CINEMA',
    accent: '#f59e0b',
    items: [
      { id: 'zimmer-braaam', index: 1, label: 'Zimmer Brass Braaam', hint: 'ottoni profondi monumentali', color: '#f59e0b' },
      { id: 'taiko-sub', index: 2, label: 'Epic Taiko & Sub Impact', hint: 'stadio + sub-bass', color: '#ef4444' },
      { id: 'string-swell', index: 3, label: 'Dramatic String Swell', hint: 'archi in crescendo', color: '#a78bfa' },
      { id: 'pipe-organ', index: 4, label: 'Cathedral Pipe Organ', hint: 'organo maestoso Interstellar', color: '#38bdf8' },
    ],
  },
  {
    title: 'COSMICO & IPNOTICO',
    accent: '#818cf8',
    items: [
      { id: 'space-pad', index: 5, label: 'Interstellar Space Pad', hint: 'pad cosmico infinito • HOLD', color: '#818cf8' },
      { id: 'singing-bowl', index: 6, label: 'Tibetan Singing Bowl', hint: 'campana armonica ipnotica', color: '#34d399' },
      { id: 'stereo-sweep', index: 7, label: 'Cosmic Stereo Sweep', hint: 'onda spaziale panoramica', color: '#22d3ee' },
      { id: 'crystal-harp', index: 8, label: 'Crystal Harp Arpeggio', hint: 'cascata celestiale sulla scala', color: '#e879f9' },
    ],
  },
  {
    title: 'FESTIVAL & TRANSIZIONI WOW',
    accent: '#f43f5e',
    items: [
      { id: 'grand-finale', index: 9, label: 'Choir + Brass Grand Finale', hint: 'coriste + ottoni epici', color: '#fbbf24' },
      { id: 'tension-riser', index: 10, label: '8-Bar Tension Riser', hint: 'salita sincronizzata al BPM', color: '#fb7185' },
      { id: 'zero-gravity', index: 11, label: 'Zero-Gravity Drop', hint: 'impatto gravitazionale', color: '#f97316' },
      { id: 'echo-tail', index: 12, label: 'Cosmic Echo Tail', hint: 'scia spaziale infinita', color: '#c084fc' },
    ],
  },
];

type PanelTab = 'vocal' | 'epic';
type DeckAB = 'A' | 'B';

interface VocalPanelProps {
  touch?: boolean;
  className?: string;
  musicalKey?: string;
  bpm?: number;
  vocalIsolation?: Partial<Record<DeckAB, boolean>>;
  onVocalIsolationChange?: (deck: DeckAB, enabled: boolean) => void;
  /** Blocca la scheda attiva (usato dai pannelli laterali modulari). */
  tabOverride?: PanelTab;
}

function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

export default function VocalPanel({
  touch = false,
  className,
  musicalKey = '08A',
  bpm = 128,
  vocalIsolation,
  onVocalIsolationChange,
  tabOverride,
}: VocalPanelProps) {
  const engine = useDJEngine();
  const { isTouch } = useInterfaceMode();
  const wideDesktop = useMediaQuery('(min-width: 1024px)');
  const isTouchMode = touch || isTouch;
  const desktopNeural = canUseNeuralEngine(isTouchMode) && wideDesktop;

  const [tab, setTab] = useState<PanelTab>('vocal');
  const [lyricText, setLyricText] = useState(() => getVocalSettings().lyricText);
  const [singStyle, setSingStyle] = useState<ChoirStyle>(() => getVocalSettings().style);
  const [vocalLoopOn, setVocalLoopOn] = useState(() => getVocalSettings().loop);
  const [singing, setSinging] = useState(false);
  const [pitch, setPitch] = useState(() => getVocalSettings().pitch);
  const [epicActive, setEpicActive] = useState<EpicId | null>(null);
  const [holdOn, setHoldOn] = useState(false);
  const [epicVolume, setEpicVolume] = useState(80);
  const [cosmicReverb, setCosmicReverb] = useState(45);

  const [acapellaLoop, setAcapellaLoop] = useState(true);
  const [vocalEcho, setVocalEcho] = useState(() => getVocalSettings().echo);
  const [vocalReverb, setVocalReverb] = useState(() => getVocalSettings().reverb);
  const [activeVocalPad, setActiveVocalPad] = useState<number | null>(null);
  const [padSources, setPadSources] = useState<Record<number, VocalPadSource>>(createDefaultVocalSources);
  const [padNotice, setPadNotice] = useState<string | null>(null);
  const [localIsolation, setLocalIsolation] = useState<Partial<Record<DeckAB, boolean>>>(() => ({
    A: engine.isVocalIsolation('A'),
    B: engine.isVocalIsolation('B'),
  }));

  const [neuralEnabled, setNeuralEnabled] = useState(desktopNeural);
  const [neuralStatus, setNeuralStatus] = useState<NeuralLoadStatus>('idle');
  const [neuralProgress, setNeuralProgress] = useState(0);
  const [neuralFile, setNeuralFile] = useState<string | null>(null);
  const [neuralError, setNeuralError] = useState<string | null>(null);
  const [voice, setVoice] = useState<NeuralVoiceId>(() => getVocalSettings().voice);

  const hybridRef = useRef<HybridVocalEngine | null>(null);
  if (!hybridRef.current) hybridRef.current = new HybridVocalEngine(engine);
  const hybrid = hybridRef.current;

  const acapellaRef = useRef<AcapellaPlayer | null>(null);
  if (!acapellaRef.current) {
    acapellaRef.current = new AcapellaPlayer(engine, createDefaultVocalSources(), {
      onPadEnded: (index) => setActiveVocalPad((current) => (current === index ? null : current)),
    });
  }
  const acapella = acapellaRef.current;

  const epicRef = useRef<EpicSynth | null>(null);
  const epicTimeoutRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetRef = useRef<number | null>(null);
  const padObjectUrlsRef = useRef<Record<number, string>>({});
  const padSourcesRef = useRef(padSources);
  padSourcesRef.current = padSources;
  const keyInfo = resolveMusicalKey(musicalKey);
  const activeTab: PanelTab = tabOverride ?? tab;

  const getEpic = (): EpicSynth => {
    if (!epicRef.current) {
      const synth = new EpicSynth(engine);
      synth.setVolume(epicVolume / 100);
      synth.setReverb(cosmicReverb / 100);
      epicRef.current = synth;
    }
    return epicRef.current;
  };

  useEffect(() => {
    epicRef.current?.setVolume(epicVolume / 100);
  }, [epicVolume]);

  useEffect(() => {
    epicRef.current?.setReverb(cosmicReverb / 100);
  }, [cosmicReverb]);

  useEffect(() => {
    if (!holdOn) return;
    epicRef.current?.retuneHold(musicalKey);
  }, [holdOn, musicalKey]);

  useEffect(() => {
    hybrid.setBpm(bpm);
    acapella.setBpm(bpm);
  }, [bpm, hybrid, acapella]);

  useEffect(() => {
    acapella.setLoop(acapellaLoop);
  }, [acapellaLoop, acapella]);

  useEffect(() => {
    acapella.setSources(padSources);
  }, [padSources, acapella]);

  useEffect(() => {
    const semis = pitch;
    hybrid.setPitch(semis);
    acapella.setPitch(semis);
  }, [pitch, hybrid, acapella]);

  useEffect(() => {
    hybrid.setEcho(vocalEcho / 100);
    acapella.setEcho(vocalEcho / 100);
  }, [vocalEcho, hybrid, acapella]);

  useEffect(() => {
    hybrid.setReverb(vocalReverb / 100);
    acapella.setReverb(vocalReverb / 100);
  }, [vocalReverb, hybrid, acapella]);

  // Sincronizza le impostazioni con lo store di progetto (.ncpro.json).
  useEffect(() => {
    updateVocalSettings({
      lyricText,
      style: singStyle,
      pitch,
      echo: vocalEcho,
      reverb: vocalReverb,
      loop: vocalLoopOn,
      voice,
    });
  }, [lyricText, singStyle, pitch, vocalEcho, vocalReverb, vocalLoopOn, voice]);

  useEffect(
    () =>
      subscribeVocalSettings((settings) => {
        setLyricText(settings.lyricText);
        setSingStyle(settings.style);
        setPitch(settings.pitch);
        setVocalEcho(settings.echo);
        setVocalReverb(settings.reverb);
        setVocalLoopOn(settings.loop);
        setVoice(settings.voice);
      }),
    [],
  );

  // Ripristina i vocali caricati in IndexedDB al riavvio dell'app.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const stored = await listVocalPads();
        if (cancelled || stored.length === 0) return;
        setPadSources((prev) => {
          const next = { ...prev };
          stored.forEach((item) => {
            const current = next[item.index];
            if (!current) return;
            const previousUrl = padObjectUrlsRef.current[item.index];
            if (previousUrl) URL.revokeObjectURL(previousUrl);
            const objectUrl = URL.createObjectURL(item.blob);
            padObjectUrlsRef.current[item.index] = objectUrl;
            next[item.index] = {
              url: objectUrl,
              sampleBpm: item.sampleBpm,
              title: item.name.replace(/\.[^.]+$/, ''),
              custom: true,
            };
          });
          return next;
        });
      } catch {
        // IndexedDB non disponibile (private mode / ambiente limitato).
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(padObjectUrlsRef.current).forEach((url) => URL.revokeObjectURL(url));
      padObjectUrlsRef.current = {};
      hybrid.dispose();
      acapella.dispose();
      epicRef.current?.dispose();
      if (epicTimeoutRef.current !== null) window.clearTimeout(epicTimeoutRef.current);
    };
  }, [hybrid, acapella]);

  const isolationState = vocalIsolation ?? localIsolation;

  const toggleVocalIsolation = (deck: DeckAB) => {
    const next = !isolationState[deck];
    engine.setVocalIsolation(deck, next);
    setLocalIsolation((prev) => ({ ...prev, [deck]: next }));
    onVocalIsolationChange?.(deck, next);
  };

  const handleNeuralProgress = (info: { status: string; progress?: number; file?: string }) => {
    if (typeof info.progress === 'number') setNeuralProgress(info.progress);
    if (info.file) setNeuralFile(info.file);
    if (info.status === 'ready') setNeuralStatus('ready');
    if (info.status === 'progress' || info.status === 'initiate' || info.status === 'download') {
      setNeuralStatus('loading');
    }
  };

  const enableNeural = async (): Promise<boolean> => {
    if (hybrid.isNeuralReady()) {
      setNeuralEnabled(true);
      setNeuralStatus('ready');
      return true;
    }
    setNeuralError(null);
    setNeuralStatus('loading');
    setNeuralProgress(0);
    try {
      await hybrid.loadNeural(handleNeuralProgress);
      setNeuralStatus('ready');
      setNeuralEnabled(true);
      return true;
    } catch (error) {
      setNeuralEnabled(false);
      setNeuralStatus('error');
      setNeuralError(error instanceof Error ? error.message : String(error));
      return false;
    }
  };

  const toggleNeuralEngine = () => {
    void engine.unlock();
    if (neuralEnabled && hybrid.isNeuralReady()) {
      hybrid.stopCurrent();
      setNeuralEnabled(false);
      setNeuralStatus('idle');
      return;
    }
    void enableNeural();
  };

  const startSinging = async (loopOverride?: boolean) => {
    void engine.unlock();
    const useLoop = loopOverride ?? vocalLoopOn;
    const text = lyricText.trim() || 'Euphoria';
    const mode: VocalEngineMode = neuralEnabled ? 'neural' : 'native';
    setSinging(true);
    try {
      await hybrid.speak({
        text,
        mode,
        voice,
        style: singStyle,
        key: musicalKey,
        bpm,
        loop: useLoop,
        onProgress: handleNeuralProgress,
        onEnded: () => setSinging(false),
      });
      if (mode === 'neural') {
        setNeuralStatus('ready');
        if (!useLoop) {
          setSinging(false);
          // onEnded del buffer audio gestisce la UI reale; questo è un fallback.
          window.setTimeout(() => setSinging(false), 8000);
        }
      }
    } catch (error) {
      if (mode === 'neural') {
        setNeuralError(error instanceof Error ? error.message : String(error));
        setNeuralStatus('error');
        setNeuralEnabled(false);
        // Fallback istantaneo: la voce nativa leggera resta sempre disponibile.
        await hybrid.speak({
          text,
          mode: 'native',
          voice,
          style: singStyle,
          key: musicalKey,
          bpm,
          loop: useLoop,
          onEnded: () => setSinging(false),
        });
      }
    }
  };

  const handleSingOnBeat = () => {
    void startSinging();
  };

  const toggleVocalLoop = () => {
    void engine.unlock();
    if (vocalLoopOn) {
      hybrid.stopCurrent();
      setVocalLoopOn(false);
      setSinging(false);
      return;
    }
    setVocalLoopOn(true);
    void startSinging(true);
  };

  const toggleVocalPad = async (index: number) => {
    void engine.unlock();
    setPadNotice(null);
    const started = await acapella.playPad(index);
    setActiveVocalPad(started ? index : null);
  };

  /** STOP VOCAL immediato: ferma voce neurale/nativa, pad coriste e loop. */
  const stopAllVocals = () => {
    void engine.unlock();
    hybrid.stopCurrent();
    acapella.stopAll();
    setActiveVocalPad(null);
    setSinging(false);
    setVocalLoopOn(false);
    if (epicTimeoutRef.current !== null) {
      window.clearTimeout(epicTimeoutRef.current);
      epicTimeoutRef.current = null;
    }
    setEpicActive(null);
    if (holdOn) {
      try {
        epicRef.current?.toggleHold(musicalKey);
      } catch {
        // hold già fermo
      }
      setHoldOn(false);
    }
    setPadNotice('⏹ STOP VOCAL: tutte le voci fermate');
  };

  const requestUpload = (index: number) => {
    uploadTargetRef.current = index;
    fileInputRef.current?.click();
  };

  const handleVocalFile = async (file: File) => {
    const index = uploadTargetRef.current;
    uploadTargetRef.current = null;
    if (index === null) return;
    const valid = /\.(mp3|wav)$/i.test(file.name) || file.type === 'audio/mpeg' || file.type === 'audio/wav';
    if (!valid) {
      setPadNotice('Formato non supportato: carica un file .MP3 o .WAV');
      return;
    }
    const sampleBpm = parseBpmFromFileName(file.name, bpm);
    const previousUrl = padObjectUrlsRef.current[index];
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    const objectUrl = URL.createObjectURL(file);
    padObjectUrlsRef.current[index] = objectUrl;
    const nextSource: VocalPadSource = {
      url: objectUrl,
      sampleBpm,
      title: file.name.replace(/\.[^.]+$/, ''),
      custom: true,
    };
    setPadSources((prev) => ({ ...prev, [index]: nextSource }));
    try {
      await saveVocalPad({
        index,
        name: file.name,
        sampleBpm,
        mimeType: file.type || 'audio/mpeg',
        blob: file,
        updatedAt: Date.now(),
      });
      setPadNotice(`Pad ${index + 1}: "${file.name}" salvato in IndexedDB • ${sampleBpm} BPM`);
    } catch {
      setPadNotice(`Pad ${index + 1}: file attivo, ma IndexedDB non è disponibile`);
    }
  };

  const resetVocalPad = async (index: number) => {
    const definition = VOCAL_PADS[index];
    if (!definition) return;
    const previousUrl = padObjectUrlsRef.current[index];
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
      delete padObjectUrlsRef.current[index];
    }
    setPadSources((prev) => ({
      ...prev,
      [index]: defaultSourceForPad(definition),
    }));
    try {
      await deleteVocalPad(index);
    } catch {
      // IndexedDB non disponibile: il pad resta comunque ripristinato.
    }
    setPadNotice(`Pad ${index + 1}: loop di fabbrica ripristinato`);
  };

  /** Sceglie al volo un file vocale tra tutti quelli registrati in public/vocals/. */
  const handlePadFileSelect = (index: number, fileName: string) => {
    const file: VocalFileOption | undefined = VOCAL_FILES.find((option) => option.name === fileName);
    if (!file) return;
    setPadSources((prev) => ({
      ...prev,
      [index]: {
        url: file.url,
        sampleBpm: file.sampleBpm,
        title: file.label,
        custom: false,
        sourceFile: file.name,
      },
    }));
  };

  const triggerEpic = (id: EpicId) => {
    void engine.unlock();
    const synth = getEpic();
    if (id === 'space-pad') {
      const on = synth.toggleHold(musicalKey);
      setHoldOn(on);
      setEpicActive(on ? id : null);
      return;
    }
    const duration = synth.trigger(id, { key: musicalKey, bpm });
    setEpicActive(id);
    if (epicTimeoutRef.current !== null) window.clearTimeout(epicTimeoutRef.current);
    epicTimeoutRef.current = window.setTimeout(() => setEpicActive(null), Math.max(400, duration * 1000));
  };

  const echoMs = Math.round((60 / Math.max(1, bpm)) * 0.75 * 1000);
  const activeVoice = NEURAL_VOICES.find((option) => option.id === voice) ?? NEURAL_VOICES[0];
  const neuralBusy = neuralStatus === 'loading';
  const neuralReady = neuralStatus === 'ready' || hybrid.isNeuralReady();

  return (
    <div className={cn('flex flex-col gap-2 min-h-0', className)}>
      <div className="flex items-center gap-2 min-w-0">
        <span className={cn('font-black uppercase tracking-widest text-white/65 truncate', touch ? 'text-xs font-extrabold' : 'text-xs font-extrabold')}>
          🌌 VOCAL &amp; EPIC SOUND DESIGN
        </span>
        <span className="shrink-0 whitespace-nowrap text-xs font-extrabold font-mono text-cyan-300/80">
          KEY {keyInfo.label} • {Math.round(bpm)} BPM
        </span>
      </div>

      {/* Barra canto fissa: sempre accessibile anche nella scheda Epic */}
      <div className="sticky top-0 z-20 -mx-1 px-1 py-1.5 bg-black/85 backdrop-blur-md border-y border-white/10 shadow-[0_8px_24px_rgba(0,0,0,0.55)]">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <input
              type="text"
              value={lyricText}
              onChange={(event) => setLyricText(event.target.value)}
              placeholder="Scrivi il testo da cantare… (es. Euphoria, Dreaming)"
              className="flex-1 min-w-0 h-9 rounded-lg border border-fuchsia-400/35 bg-black/60 px-2 text-xs font-extrabold text-white/90 placeholder:text-white/30 outline-none focus:border-fuchsia-400/70"
              aria-label="Testo da cantare"
            />
            <button
              type="button"
              onClick={handleSingOnBeat}
              className={cn(
                'shrink-0 whitespace-nowrap min-h-9 px-2.5 rounded-lg border text-xs font-black uppercase tracking-wider active:scale-95 transition-all inline-flex items-center gap-1',
                singing
                  ? 'border-emerald-300 bg-emerald-500/25 text-white shadow-[0_0_16px_rgba(16,185,129,0.4)]'
                  : 'border-amber-400/50 bg-amber-500/15 text-amber-200',
              )}
            >
              <Sparkles size={12} />
              {singing ? 'SPEAK ON BEAT' : 'SING ON BEAT'}
            </button>
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <select
              value={singStyle}
              onChange={(event) => setSingStyle(event.target.value as ChoirStyle)}
              className="flex-1 min-w-0 h-8 rounded-lg border border-white/15 bg-black/60 px-2 text-xs font-extrabold uppercase tracking-wider text-white/75 outline-none focus:border-cyan-400/55"
              aria-label="Stile voce nativa"
            >
              {STYLE_OPTIONS.map((style) => (
                <option key={style.id} value={style.id}>
                  {style.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={toggleVocalLoop}
              className={cn(
                'shrink-0 whitespace-nowrap min-h-8 px-2 rounded-lg border text-xs font-black uppercase tracking-wider active:scale-95 transition-all inline-flex items-center gap-1',
                vocalLoopOn
                  ? 'border-emerald-300 bg-emerald-500/30 text-white shadow-[0_0_16px_rgba(16,185,129,0.45)]'
                  : 'border-emerald-400/45 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20',
              )}
            >
              <Repeat size={12} />
              {vocalLoopOn ? 'STOP LOOP' : 'LOOP VOCAL'}
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 min-w-0 text-xs font-extrabold font-mono">
            <span className={vocalLoopOn || singing ? 'text-emerald-300/90' : 'text-white/35'}>
              {vocalLoopOn ? 'LOOP VOCAL ATTIVO A TEMPO' : singing ? 'VOCE IN CANTO' : 'PRONTO • CANTA A TEMPO'}
            </span>
            <span className="shrink-0 text-white/30">ECO 3/16 • SPACE REVERB</span>
          </div>
          <button
            type="button"
            onClick={stopAllVocals}
            className="w-full min-h-8 rounded-lg border-2 border-rose-300/70 bg-rose-600/85 text-white text-xs font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 shadow-[0_0_16px_rgba(244,63,94,0.45)] active:scale-[0.98] transition-all"
            aria-label="Ferma immediatamente tutte le voci e i loop"
          >
            <Square size={12} fill="currentColor" />
            ⏹ STOP VOCAL
          </button>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="shrink-0 text-xs font-black uppercase tracking-widest text-fuchsia-200/80">
              ESTRAI VOCE
            </span>
            {(['A', 'B'] as DeckAB[]).map((deck) => {
              const active = Boolean(isolationState[deck]);
              return (
                <button
                  key={deck}
                  type="button"
                  onClick={() => toggleVocalIsolation(deck)}
                  className={cn(
                    'flex-1 min-h-7 rounded-md border text-xs font-black uppercase tracking-wider transition-all active:scale-95 inline-flex items-center justify-center gap-1',
                    active
                      ? 'border-cyan-300 bg-cyan-400/25 text-white shadow-[0_0_12px_rgba(34,211,238,0.4)]'
                      : 'border-white/15 bg-black/50 text-white/55 hover:text-white/85',
                  )}
                  aria-pressed={active}
                >
                  <Radio size={12} />
                  DECK {deck} {active ? 'ISOLATO' : 'STEM VOCAL'}
                </button>
              );
            })}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.wav,audio/mpeg,audio/wav,audio/x-wav"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleVocalFile(file);
              event.target.value = '';
            }}
            aria-label="Carica vocale MP3 o WAV"
          />
        </div>
      </div>

      {!tabOverride && (
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setTab('vocal')}
            className={cn(
              'min-h-9 rounded-xl border-2 px-2 font-black uppercase tracking-wider transition-all active:scale-95 touch-manipulation',
              touch ? 'text-xs font-extrabold' : 'text-xs font-extrabold',
              tab === 'vocal'
                ? 'border-fuchsia-400/70 bg-fuchsia-500/25 text-white shadow-[0_0_18px_rgba(232,121,249,0.35)]'
                : 'border-white/12 bg-black/45 text-white/55 hover:text-white/80',
            )}
          >
            🎤 CORISTE &amp; ACAPELLA
          </button>
          <button
            type="button"
            onClick={() => setTab('epic')}
            className={cn(
              'min-h-9 rounded-xl border-2 px-2 font-black uppercase tracking-wider transition-all active:scale-95 touch-manipulation',
              touch ? 'text-xs font-extrabold' : 'text-xs font-extrabold',
              tab === 'epic'
                ? 'border-amber-400/70 bg-amber-500/25 text-white shadow-[0_0_18px_rgba(251,191,36,0.35)]'
                : 'border-white/12 bg-black/45 text-white/55 hover:text-white/80',
            )}
          >
            🏛️ EPIC &amp; CINEMATIC
          </button>
        </div>
      )}

      {activeTab === 'vocal' ? (
        <>
          {/* MOTORE NEURALE IBRIDO */}
          <div className="rounded-xl border border-fuchsia-400/25 bg-gradient-to-br from-fuchsia-500/10 via-black/50 to-cyan-500/10 p-2 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <Cpu size={12} className={cn('shrink-0', neuralEnabled ? 'text-fuchsia-300' : 'text-white/40')} />
              <span className="text-xs font-black uppercase tracking-widest text-white/70 truncate">
                MOTORE NEURALE kokoro-js
              </span>
              <span
                className={cn(
                  'shrink-0 rounded px-1 py-0.5 text-xs font-mono uppercase',
                  neuralEnabled
                    ? 'bg-fuchsia-500/25 text-fuchsia-100 border border-fuchsia-300/40'
                    : 'bg-white/8 text-white/45 border border-white/15',
                )}
              >
                {neuralBusy ? 'LOADING' : neuralEnabled && neuralReady ? 'ON' : neuralEnabled ? 'AUTO' : 'NATIVE'}
              </span>
              <span className="ml-auto shrink-0 text-xs font-extrabold font-mono text-white/35">
                {desktopNeural ? 'DESKTOP' : 'MOBILE/TABLET'}
              </span>
            </div>
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={toggleNeuralEngine}
                disabled={neuralBusy}
                className={cn(
                  'shrink-0 min-h-7 px-2 rounded-md border text-xs font-black uppercase tracking-wider transition-all active:scale-95 inline-flex items-center gap-1 disabled:opacity-60',
                  neuralEnabled
                    ? 'border-emerald-300/60 bg-emerald-500/20 text-emerald-100'
                    : 'border-fuchsia-300/50 bg-fuchsia-500/15 text-fuchsia-100 hover:bg-fuchsia-500/25',
                )}
              >
                {neuralBusy ? <Download size={12} className="animate-pulse" /> : <Cpu size={12} />}
                {neuralBusy
                  ? 'DOWNLOAD…'
                  : neuralEnabled && neuralReady
                    ? 'NEURALE ATTIVO'
                    : 'ATTIVA MOTORE NEURALE'}
              </button>
              <div className="flex-1 min-w-0 flex flex-wrap items-center gap-1">
                {NEURAL_VOICES.map((option) => {
                  const selected = voice === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setVoice(option.id)}
                      className={cn(
                        'flex-1 min-w-[44px] min-h-7 rounded-md border px-1 text-xs font-black uppercase tracking-wider truncate transition-all active:scale-95',
                        selected
                          ? 'text-black border-transparent'
                          : 'text-white/60 border-white/12 bg-black/40 hover:text-white/90',
                      )}
                      style={
                        selected
                          ? { background: option.color, boxShadow: `0 0 12px ${option.color}88` }
                          : undefined
                      }
                      title={`${option.label} • ${option.character}`}
                    >
                      {option.id}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 min-w-0 text-xs font-extrabold font-mono">
              <span className={cn('truncate', neuralStatus === 'error' ? 'text-rose-300' : 'text-white/40')}>
                {neuralStatus === 'error'
                  ? `ERRORE: ${neuralError ?? 'caricamento fallito'}`
                  : neuralBusy
                    ? `DOWNLOAD MODELLO ${formatPercent(neuralProgress)}${neuralFile ? ` • ${neuralFile}` : ''}`
                    : neuralReady && neuralEnabled
                      ? `PRONTO • ${activeVoice.label} (${activeVoice.language}) • ${activeVoice.character}`
                      : 'MODELLO NON IN RAM • VOCE NATIVA LEGGERA'}
              </span>
              <span className="shrink-0 text-white/30">{echoMs}ms 3/16</span>
            </div>
            {neuralBusy && (
              <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-fuchsia-400 to-cyan-300 transition-all"
                  style={{ width: `${Math.max(3, Math.min(100, neuralProgress))}%` }}
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 min-w-0 mt-1">
            <span className={cn('font-black uppercase tracking-widest text-pink-300 truncate', touch ? 'text-xs font-extrabold' : 'text-xs font-extrabold')}>
              8 PAD CORISTE • ACAPELLA TIME-STRETCH
            </span>
            <span className="shrink-0 whitespace-nowrap text-xs font-extrabold font-mono text-white/35">
              {Math.round(bpm)} BPM SYNC
            </span>
          </div>

          <div className={cn('grid gap-2', touch ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4' : 'grid-cols-2')}>
            {VOCAL_PADS.map((pad) => {
              const source = padSources[pad.index];
              const isActive = activeVocalPad === pad.index;
              const color = pad.color;
              return (
                <div
                  key={pad.id}
                  className="relative rounded-xl border-2 overflow-hidden min-w-0"
                  style={{
                    borderColor: isActive ? color : `${color}66`,
                    background: isActive
                      ? `linear-gradient(160deg, ${color}, ${color}cc)`
                      : `linear-gradient(160deg, ${color}22, rgba(0,0,0,0.68))`,
                    boxShadow: isActive ? `0 0 24px ${color}aa` : 'inset 0 1px 0 rgba(255,255,255,0.08)',
                  }}
                >
                  <button
                    type="button"
                    onPointerDown={() => void toggleVocalPad(pad.index)}
                    className={cn(
                      'w-full flex items-center gap-2 text-left font-black uppercase tracking-wider transition-all active:scale-[0.98] touch-manipulation pr-14',
                      touch ? 'min-h-16 text-xs font-extrabold px-2' : 'min-h-14 text-xs font-extrabold px-2',
                      isActive ? 'text-black' : 'text-white/80',
                    )}
                    aria-label={`Riproduci ${pad.label}`}
                  >
                    <span
                      className={cn(
                        'shrink-0 grid place-items-center rounded-md font-mono text-xs font-extrabold',
                        isActive ? 'bg-black/25 text-black' : 'bg-white/10 text-white/65',
                      )}
                      style={{ width: 20, height: 20 }}
                    >
                      {pad.index + 1}
                    </span>
                    <Mic2 size={touch ? 15 : 12} className="shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{source?.custom ? source.title : pad.label}</span>
                      <span className={cn('block truncate font-mono normal-case tracking-normal', isActive ? 'text-black/60' : 'text-white/40')}>
                        {source?.custom ? `CARICATO • ${source.sampleBpm} BPM` : pad.hint}
                      </span>
                      <span className={cn('block truncate font-mono normal-case tracking-normal', isActive ? 'text-black/55' : 'text-white/30')}>
                        {pad.hint} • SRC {source?.sampleBpm ?? pad.sampleBpm}
                      </span>
                    </span>
                  </button>
                  <div className="px-2 pb-1.5">
                    <select
                      value={source?.sourceFile ?? ''}
                      onChange={(event) => handlePadFileSelect(pad.index, event.target.value)}
                      className="w-full min-h-6 rounded-md border border-white/15 bg-black/60 px-1 text-xs font-extrabold uppercase tracking-wider text-white/70 outline-none focus:border-fuchsia-400/60"
                      aria-label={`Scegli il vocale del pad ${pad.index + 1}`}
                    >
                      <option value="">SCEGLI VOCALE…</option>
                      {VOCAL_FILES.map((file) => (
                        <option key={file.name} value={file.name}>
                          {file.name} • {file.sampleBpm} BPM
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="absolute top-1 right-1 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        requestUpload(pad.index);
                      }}
                      className={cn(
                        'min-h-6 px-1 rounded border text-xs font-black uppercase tracking-wider inline-flex items-center gap-0.5 active:scale-95',
                        isActive
                          ? 'border-black/25 bg-black/20 text-black'
                          : 'border-white/20 bg-black/45 text-white/60 hover:text-white',
                      )}
                      title="Carica vocale .MP3/.WAV su questo pad"
                    >
                      <Upload size={12} />
                      CARICA
                    </button>
                    {source && (source.custom || source.sourceFile) && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          void resetVocalPad(pad.index);
                        }}
                        className={cn(
                          'min-h-6 px-1 rounded border text-xs font-black uppercase tracking-wider inline-flex items-center gap-0.5 active:scale-95',
                          isActive
                            ? 'border-black/25 bg-black/20 text-black'
                            : 'border-white/20 bg-black/45 text-white/60 hover:text-white',
                        )}
                        title="Ripristina il loop di fabbrica"
                      >
                        <RotateCcw size={12} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {padNotice && (
            <p className="text-xs font-extrabold font-mono text-cyan-200/75 leading-tight">{padNotice}</p>
          )}

          <div className="rounded-xl border border-white/10 bg-black/40 p-2 flex flex-col gap-2 mt-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-black uppercase tracking-widest text-white/55 shrink-0 w-[72px]">PITCH</span>
              <input
                type="range"
                min={-6}
                max={6}
                step={1}
                value={pitch}
                onChange={(event) => setPitch(Number(event.target.value))}
                className="flex-1 min-w-0 accent-fuchsia-400"
                aria-label="Pitch acapella e voce"
              />
              <span className="font-mono text-xs font-extrabold text-white/60 shrink-0 w-9 text-right">
                {pitch > 0 ? '+' : ''}
                {pitch} st
              </span>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-black uppercase tracking-widest text-white/55 shrink-0 w-[72px]">ECHO 3/16</span>
              <input
                type="range"
                min={0}
                max={100}
                value={vocalEcho}
                onChange={(event) => setVocalEcho(Number(event.target.value))}
                className="flex-1 min-w-0 accent-purple-400"
                aria-label="Echo stereo 3/16"
              />
              <span className="font-mono text-xs font-extrabold text-white/60 shrink-0 w-9 text-right">{vocalEcho}%</span>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-black uppercase tracking-widest text-white/55 shrink-0 w-[72px]">SPACE REV</span>
              <input
                type="range"
                min={0}
                max={100}
                value={vocalReverb}
                onChange={(event) => setVocalReverb(Number(event.target.value))}
                className="flex-1 min-w-0 accent-cyan-400"
                aria-label="Space reverb"
              />
              <span className="font-mono text-xs font-extrabold text-white/60 shrink-0 w-9 text-right">{vocalReverb}%</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => setAcapellaLoop((value) => !value)}
                className={cn(
                  'shrink-0 min-h-7 px-2 rounded-md border text-xs font-black uppercase tracking-wider inline-flex items-center gap-1 active:scale-95',
                  acapellaLoop
                    ? 'border-emerald-300 bg-emerald-500/25 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
                    : 'border-white/15 bg-black/50 text-white/55',
                )}
                aria-pressed={acapellaLoop}
              >
                <Repeat size={12} />
                LOOP A TEMPO {acapellaLoop ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => {
                  acapella.stopAll();
                  setActiveVocalPad(null);
                }}
                className="shrink-0 min-h-7 px-2 rounded-md border border-white/15 bg-black/50 text-xs font-black uppercase tracking-wider text-white/55 inline-flex items-center gap-1 active:scale-95"
              >
                <Square size={12} />
                STOP PAD
              </button>
              <span className="ml-auto min-w-0 truncate text-xs font-extrabold font-mono text-white/35 text-right">
                TIME-STRETCH {Math.round(bpm)}/{Math.round(padSources[0]?.sampleBpm ?? 128)} •{' '}
                {acapella.isPitchLocked() ? 'PITCH LOCK' : 'VINYL PITCH'}
              </span>
            </div>
            <p className="text-xs font-extrabold font-mono text-white/35 leading-tight">
              Acapella reali/time-stretch: {Math.round(bpm)} BPM / BPM nativo del sample, preservesPitch attivo. Carica
              .MP3/.WAV su ogni pad: il file resta in IndexedDB anche al riavvio.
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 min-w-0 mt-1">
            <span className={cn('font-black uppercase tracking-widest text-amber-300 truncate', touch ? 'text-xs font-extrabold' : 'text-xs font-extrabold')}>
              🏛️ EPIC &amp; CINEMATIC REPERTOIRE
            </span>
            <span className="shrink-0 whitespace-nowrap text-xs font-extrabold font-mono text-white/40">12 GENERATORI</span>
          </div>

          {EPIC_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-1.5 mt-1">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles size={12} style={{ color: group.accent }} className="shrink-0" />
                <span className="text-xs font-black uppercase tracking-widest truncate" style={{ color: group.accent }}>
                  {group.title}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {group.items.map((item) => {
                  const isActive = epicActive === item.id || (item.id === 'space-pad' && holdOn);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onPointerDown={() => triggerEpic(item.id)}
                      className={cn(
                        'rounded-xl border-2 flex items-center gap-2 font-black uppercase tracking-wider transition-all active:scale-95 touch-manipulation text-left',
                        touch ? 'min-h-14 text-xs font-extrabold px-2' : 'min-h-12 text-xs font-extrabold px-2',
                        isActive ? 'text-black' : 'text-white/80',
                      )}
                      style={{
                        borderColor: isActive ? item.color : `${item.color}66`,
                        background: isActive
                          ? `linear-gradient(160deg, ${item.color}, ${item.color}cc)`
                          : `linear-gradient(160deg, ${item.color}22, rgba(0,0,0,0.68))`,
                        boxShadow: isActive ? `0 0 24px ${item.color}aa` : 'inset 0 1px 0 rgba(255,255,255,0.08)',
                      }}
                    >
                      <span
                        className={cn(
                          'shrink-0 grid place-items-center rounded-md font-mono text-xs font-extrabold',
                          isActive ? 'bg-black/25 text-black' : 'bg-white/10 text-white/65',
                        )}
                        style={{ width: 20, height: 20 }}
                      >
                        {item.index}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{item.label}</span>
                        <span className={cn('block truncate font-mono normal-case tracking-normal', isActive ? 'text-black/60' : 'text-white/40')}>
                          {item.hint}
                        </span>
                      </span>
                      {item.id === 'space-pad' && (
                        <span
                          className={cn(
                            'shrink-0 rounded px-1 py-0.5 text-xs font-extrabold font-mono',
                            holdOn ? 'bg-black/25 text-black' : 'bg-indigo-400/20 text-indigo-200',
                          )}
                        >
                          {holdOn ? 'ON' : 'HOLD'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="rounded-xl border border-white/10 bg-black/40 p-2 flex flex-col gap-2 mt-1">
            <div className="flex items-center gap-2 min-w-0">
              <Volume2 size={12} className="shrink-0 text-amber-300" />
              <span className="text-xs font-black uppercase tracking-widest text-amber-200 shrink-0">EPIC VOLUME</span>
              <input
                type="range"
                min={0}
                max={100}
                value={epicVolume}
                onChange={(event) => setEpicVolume(Number(event.target.value))}
                className="flex-1 min-w-0 accent-amber-400"
                aria-label="Epic volume"
              />
              <span className="font-mono text-xs font-extrabold text-white/60 shrink-0 w-9 text-right">{epicVolume}%</span>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <Waves size={12} className="shrink-0 text-cyan-300" />
              <span className="text-xs font-black uppercase tracking-widest text-cyan-200 shrink-0">COSMIC REVERB</span>
              <input
                type="range"
                min={0}
                max={100}
                value={cosmicReverb}
                onChange={(event) => setCosmicReverb(Number(event.target.value))}
                className="flex-1 min-w-0 accent-cyan-400"
                aria-label="Cosmic reverb"
              />
              <span className="font-mono text-xs font-extrabold text-white/60 shrink-0 w-9 text-right">{cosmicReverb}%</span>
            </div>
            <p className="text-xs font-extrabold font-mono text-white/35">
              Bus separato: le coriste cantate e gli elementi epici possono suonare contemporaneamente. La barra canto
              resta attiva anche qui.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
