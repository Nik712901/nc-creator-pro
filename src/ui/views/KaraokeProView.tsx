import { useCallback, useEffect, useMemo, useRef, useState, type SyntheticEvent } from 'react';
import {
  ArrowLeft,
  AudioWaveform,
  Film,
  ListMusic,
  Maximize,
  Minimize,
  Mic,
  MicOff,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  CdgRenderer,
  parseLyricsFile,
  parseMidi,
  type LyricLine,
  type MidiSong,
  type ParsedLyrics,
} from '@/ui/audio/karaokeFormats';
import { closeDetachedModuleWindow, isDetachedModuleWindow } from '@/utils/detachedWindows';
import { toggleAppFullscreen } from '@/utils/fullscreen';
import karaokePitchWorkletSource from '../../../public/karaoke-pitch-worklet.js?raw';

type SongKind = 'video' | 'audio' | 'midi' | 'lyrics' | 'cdg';

interface SongEntry {
  id: string;
  base: string;
  title: string;
  singer: string;
  kind: SongKind;
  ext: string;
  mainFile?: File;
  cdgFile?: File;
  lyricFile?: File;
  midiFile?: File;
  midi?: MidiSong;
  parsedLyrics?: ParsedLyrics;
  keyStored: number;
  durationHint: number;
}

interface MicState {
  active: boolean;
  gain: number;
  echo: number;
  reverb: number;
  error?: string | null;
}

interface MicNodes {
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  gain: GainNode;
  echoWet: GainNode;
  reverbWet: GainNode;
  delay: DelayNode;
  feedback: GainNode;
  analyser: AnalyserNode;
}

interface KaraokeAudioGraph {
  inputBus: GainNode;
  offGain: GainNode;
  removeGain: GainNode;
  isolateGain: GainNode;
  directGain: GainNode;
  wetGain: GainNode;
  pitchNode: AudioWorkletNode | null;
  sources: MediaElementAudioSourceNode[];
}

const MEDIA_EXTS = new Set([
  'mp4', 'mkv', 'avi', 'webm', 'mov', 'ogv', 'm4v',
  'mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac', 'wma',
]);
const VIDEO_EXTS = new Set(['mp4', 'mkv', 'avi', 'webm', 'mov', 'ogv', 'm4v']);
// Formati che Chromium/Electron non decodifica in modo affidabile: passano dal
// server locale ffmpeg (MP4 H.264/AAC o MP3) per evitare schermo nero e durata 0:00.
const TRANSCODE_VIDEO_EXTS = new Set([
  'mkv', 'avi', 'mov', 'wmv', 'flv', 'mpg', 'mpeg', 'ts', 'm2ts', 'mts',
  'vob', '3gp', '3g2', 'divx', 'f4v', 'rm', 'rmvb', 'asf', 'ogm',
]);
const TRANSCODE_AUDIO_EXTS = new Set(['wma', 'mka', 'ape', 'wv', 'aiff', 'aif', 'amr', 'au', 'ac3', 'dts']);
const MIDI_EXTS = new Set(['mid', 'midi', 'kar']);
const LYRIC_EXTS = new Set(['lrc', 'srt', 'txt']);
const KEY_STORE = 'nc-karaoke-pro-keys';
const CHANNEL_NAME = 'nc-creator-pro-karaoke-pro';
// Risolve il percorso base relativo a document.baseURI / window.location.href
// Funziona sia su HTTP/HTTPS che su file:// (Electron) e Android APK
const getCrowdFxBase = (): string => {
  if (typeof document !== 'undefined' && document.baseURI) {
    return new URL('./sounds/crowd/', document.baseURI).href;
  }
  if (typeof window !== 'undefined' && window.location?.href) {
    return new URL('./sounds/crowd/', window.location.href).href;
  }
  // Fallback per SSR o ambienti senza document/window
  return './sounds/crowd/';
};
const CROWD_FX_EXT = '.wav'; // Campioni WAV reali ad alta qualità
const CROWD_FX = [
  { id: 'applause', label: 'Applausi', icon: '👏' },
  { id: 'ovation', label: 'Ovazione', icon: '🙌' },
  { id: 'drumroll', label: 'Rullo', icon: '🥁' },
  { id: 'fanfare', label: 'Fanfara', icon: '🎺' },
  { id: 'airhorn', label: 'Air Horn', icon: '📣' },
  { id: 'whistle', label: 'Fischio', icon: '😗' },
  { id: 'laughter', label: 'Risata', icon: '😂' },
  { id: 'sadtrombone', label: 'Steccata', icon: '😢' },
] as const;

function extOf(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}
function baseOf(name: string): string {
  const idx = name.lastIndexOf('.');
  return (idx >= 0 ? name.slice(0, idx) : name).toLowerCase();
}
function cleanTitle(name: string): string {
  const base = name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
  return base.replace(/\b\w/g, (c) => c.toUpperCase()) || 'Brano senza titolo';
}
function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
function midiFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
function loadKeyStore(): Record<string, number> {
  try {
    const raw = localStorage.getItem(KEY_STORE);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}
function makeImpulse(ctx: AudioContext, seconds = 1.8): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
  }
  return buf;
}
function makeNoise(ctx: AudioContext, seconds = 4): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

function needsNativeTranscode(entry: SongEntry): boolean {
  if (entry.kind === 'video') return TRANSCODE_VIDEO_EXTS.has(entry.ext);
  if (entry.kind === 'audio') return TRANSCODE_AUDIO_EXTS.has(entry.ext);
  return false;
}

async function resolveSongMediaUrl(entry: SongEntry): Promise<{ url: string; isObjectUrl: boolean }> {
  if (!entry.mainFile) return { url: '', isObjectUrl: false };
  const objectUrl = URL.createObjectURL(entry.mainFile);
  const bridge = typeof window !== 'undefined' ? window.ncDesktop ?? window.electronAPI : undefined;
  if (
    bridge?.getPathForFile &&
    bridge?.getMediaStreamUrl &&
    needsNativeTranscode(entry)
  ) {
    try {
      const filePath = bridge.getPathForFile(entry.mainFile);
      if (filePath) {
        const streamUrl = await bridge.getMediaStreamUrl(filePath, entry.kind === 'video' ? 'video' : 'audio');
        if (streamUrl) {
          URL.revokeObjectURL(objectUrl);
          return { url: streamUrl, isObjectUrl: false };
        }
      }
    } catch {
      // fallback sul blob locale
    }
  }
  return { url: objectUrl, isObjectUrl: true };
}

interface KaraokeProViewProps {
  embedded?: boolean;
  onBack?: () => void;
}

export default function KaraokeProView({ embedded = false, onBack }: KaraokeProViewProps) {
  const [songs, setSongs] = useState<SongEntry[]>([]);
  const songsRef = useRef<SongEntry[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const mediaUrlRef = useRef<string | null>(null);
  const mediaObjectUrlRef = useRef(false);
  const releaseCurrentMediaUrl = () => {
    if (mediaUrlRef.current && mediaObjectUrlRef.current) {
      URL.revokeObjectURL(mediaUrlRef.current);
    }
    mediaUrlRef.current = null;
    mediaObjectUrlRef.current = false;
  };
  const [mediaKind, setMediaKind] = useState<'video' | 'audio' | 'none'>('none');
  const mediaKindRef = useRef<'video' | 'audio' | 'none'>('none');
  mediaKindRef.current = mediaKind;
  const [hasCdg, setHasCdg] = useState(false);
  const [activeLyrics, setActiveLyrics] = useState<LyricLine[]>([]);
  const [midiSong, setMidiSong] = useState<MidiSong | null>(null);
  const activeMidiRef = useRef<MidiSong | null>(null);
  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);
  const [position, setPosition] = useState(0);
  const positionRef = useRef(0);
  const [duration, setDuration] = useState(0);
  const durationRef = useRef(0);
  const [keyShift, setKeyShift] = useState(0);
  const keyRef = useRef(0);
  const [speed, setSpeed] = useState(0);
  const [vocalMode, setVocalMode] = useState<'off' | 'remove' | 'isolate'>('off');
  const vocalModeRef = useRef<'off' | 'remove' | 'isolate'>(vocalMode);
  vocalModeRef.current = vocalMode;
  const [singer, setSinger] = useState('');
  const [mics, setMics] = useState<MicState[]>([
    { active: false, gain: 80, echo: 25, reverb: 22, error: null },
    { active: false, gain: 75, echo: 20, reverb: 18, error: null },
  ]);
  const micsRef = useRef(mics);
  micsRef.current = mics;
  const [analyzerOn, setAnalyzerOn] = useState(false);
  const [pitchInfo, setPitchInfo] = useState<{ note: string; cents: number; score: number } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [narrow, setNarrow] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false));
  const [isShort, setIsShort] = useState(() => (typeof window !== 'undefined' ? window.innerHeight < 420 : false));
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [hitPad, setHitPad] = useState<string | null>(null);
  const [crowdPlaying, setCrowdPlaying] = useState<string | null>(null);
  const [crowdVolume, setCrowdVolume] = useState(85);
  const [crowdError, setCrowdError] = useState<string | null>(null);
  const crowdVolumeRef = useRef(crowdVolume);
  crowdVolumeRef.current = crowdVolume;
  const crowdAudioRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const cdgCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // Audio graph refs
  const ctxRef = useRef<AudioContext | null>(null);
  const audioInitRef = useRef<Promise<AudioContext> | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const graphRef = useRef<KaraokeAudioGraph | null>(null);
  const pitchNodeRef = useRef<AudioWorkletNode | null>(null);
  const micNodesRef = useRef<Array<MicNodes | null>>([null, null]);
  const noiseRef = useRef<AudioBuffer | null>(null);
  const impulseRef = useRef<AudioBuffer | null>(null);

  // Playback / CDG refs
  const cdgRendererRef = useRef<CdgRenderer | null>(null);
  const cdgLoadTokenRef = useRef(0);
  const loadTokenRef = useRef(0);
  const autoPlayRef = useRef(false);
  const keyStoreRef = useRef<Record<string, number>>(loadKeyStore());
  const midiTransportRef = useRef<{
    ctxStart: number | null;
    offset: number;
    nextIndex: number;
    nodes: AudioScheduledSourceNode[];
  }>({ ctxStart: null, offset: 0, nextIndex: 0, nodes: [] });
  const scoreRef = useRef({ good: 0, total: 0 });
  const syncingBusRef = useRef(false);
  const busRef = useRef<BroadcastChannel | null>(null);
  const activeLyricsRef = useRef<LyricLine[]>([]);

  useEffect(() => {
    songsRef.current = songs;
  }, [songs]);

  useEffect(() => {
    const onResize = () => {
      setNarrow(window.innerWidth < 768);
      setIsShort(window.innerHeight < 420);
    };
    window.addEventListener('resize', onResize);
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  // Precarica gli 8 campioni audio reali dei Pad Effetti Pubblico (funzionano anche offline)
  useEffect(() => {
    const map = crowdAudioRef.current;
    const base = getCrowdFxBase();
    CROWD_FX.forEach((pad) => {
      if (!map.has(pad.id)) {
        const audio = new Audio(`${base}${pad.id}${CROWD_FX_EXT}`);
        audio.preload = 'auto';
        map.set(pad.id, audio);
      }
    });
    return () => {
      map.forEach((audio) => {
        try {
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
        } catch {
          // ignorato
        }
      });
      map.clear();
    };
  }, []);

  // Volume regolabile dei Pad Effetti Pubblico
  useEffect(() => {
    crowdAudioRef.current.forEach((audio) => {
      audio.volume = clamp(crowdVolume / 100, 0, 1);
    });
  }, [crowdVolume]);

  const updateSongs = useCallback((next: SongEntry[]) => {
    songsRef.current = next;
    setSongs(next);
  }, []);

  /* ---------------------------------------------------------------------- */
  /*                         Audio graph e worklet                          */
  /* ---------------------------------------------------------------------- */

  const ensureAudio = useCallback(async (): Promise<AudioContext> => {
    if (ctxRef.current) {
      if (ctxRef.current.state === 'suspended') await ctxRef.current.resume().catch(() => undefined);
      return ctxRef.current;
    }
    if (audioInitRef.current) return audioInitRef.current;

    const initPromise = (async () => {
      const Ctor: typeof AudioContext =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = 0.9;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      master.connect(analyser);
      analyser.connect(ctx.destination);

      // Ingresso comune per <video> e <audio>
      const inputBus = ctx.createGain();
      inputBus.gain.value = 1;

      // --- Vocal Remover Pro: rete Mid/Side reale con ChannelSplitter ---
      const modeOut = ctx.createGain();
      modeOut.gain.value = 1;

      // OFF: passa-stereo originale
      const offGain = ctx.createGain();
      inputBus.connect(offGain);
      offGain.connect(modeOut);

      const splitter = ctx.createChannelSplitter(2);
      inputBus.connect(splitter);

      // CENTER-CANCEL (sottrattivo): Side = (L - R) / 2 con fase destra invertita
      const remL = ctx.createGain();
      remL.gain.value = 0.5;
      const remR = ctx.createGain();
      remR.gain.value = -0.5;
      splitter.connect(remL, 0);
      splitter.connect(remR, 1);
      const sideSum = ctx.createGain();
      sideSum.channelCount = 1;
      sideSum.channelCountMode = 'explicit';
      sideSum.channelInterpretation = 'speakers';
      remL.connect(sideSum);
      remR.connect(sideSum);
      const sideFilter = ctx.createBiquadFilter();
      sideFilter.type = 'peaking';
      sideFilter.frequency.value = 1800;
      sideFilter.Q.value = 1.1;
      sideFilter.gain.value = -4;
      const removeGain = ctx.createGain();
      removeGain.gain.value = 0;
      sideSum.connect(sideFilter);
      sideFilter.connect(removeGain);
      removeGain.connect(modeOut);

      // ISOLATION: Mid = (L + R) / 2 filtrato con EQ vocale dedicato
      const midL = ctx.createGain();
      midL.gain.value = 0.5;
      const midR = ctx.createGain();
      midR.gain.value = 0.5;
      splitter.connect(midL, 0);
      splitter.connect(midR, 1);
      const midSum = ctx.createGain();
      midSum.channelCount = 1;
      midSum.channelCountMode = 'explicit';
      midSum.channelInterpretation = 'speakers';
      midL.connect(midSum);
      midR.connect(midSum);
      const vocalHighpass = ctx.createBiquadFilter();
      vocalHighpass.type = 'highpass';
      vocalHighpass.frequency.value = 150;
      vocalHighpass.Q.value = 0.7;
      const vocalPeak = ctx.createBiquadFilter();
      vocalPeak.type = 'peaking';
      vocalPeak.frequency.value = 2300;
      vocalPeak.Q.value = 1.1;
      vocalPeak.gain.value = 8;
      const vocalLowpass = ctx.createBiquadFilter();
      vocalLowpass.type = 'lowpass';
      vocalLowpass.frequency.value = 5200;
      vocalLowpass.Q.value = 0.7;
      const isolateGain = ctx.createGain();
      isolateGain.gain.value = 0;
      midSum.connect(vocalHighpass);
      vocalHighpass.connect(vocalPeak);
      vocalPeak.connect(vocalLowpass);
      vocalLowpass.connect(isolateGain);
      isolateGain.connect(modeOut);

      // --- Pitch shifter: bypass pulito a 0 semitoni, worklet a +/-6 ---
      const directGain = ctx.createGain();
      const wetGain = ctx.createGain();
      modeOut.connect(directGain);
      directGain.connect(master);
      let pitchNode: AudioWorkletNode | null = null;
      try {
        let workletUrl: string | null = null;
        try {
          const blob = new Blob([karaokePitchWorkletSource], { type: 'application/javascript' });
          workletUrl = URL.createObjectURL(blob);
          await ctx.audioWorklet.addModule(workletUrl);
        } catch {
          await ctx.audioWorklet.addModule(new URL('karaoke-pitch-worklet.js', window.location.href).toString());
        } finally {
          if (workletUrl) URL.revokeObjectURL(workletUrl);
        }
        pitchNode = new AudioWorkletNode(ctx, 'karaoke-pitch', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [2],
        });
        pitchNode.port.postMessage({ semitones: keyRef.current, mode: 'stereo' });
        modeOut.connect(pitchNode);
        pitchNode.connect(wetGain);
        wetGain.connect(master);
      } catch {
        pitchNode = null;
      }

      const initialMode = vocalModeRef.current;
      const initialPitch = keyRef.current !== 0 && Boolean(pitchNode);
      offGain.gain.value = initialMode === 'off' ? 1 : 0;
      removeGain.gain.value = initialMode === 'remove' ? 0.95 : 0;
      isolateGain.gain.value = initialMode === 'isolate' ? 1.15 : 0;
      directGain.gain.value = initialPitch ? 0 : 1;
      wetGain.gain.value = initialPitch ? 1 : 0;

      // Sorgenti media: <video> e <audio> collegate una sola volta
      const sources: MediaElementAudioSourceNode[] = [];
      const attachMedia = (element: HTMLMediaElement | null) => {
        if (!element) return;
        try {
          const source = ctx.createMediaElementSource(element);
          source.connect(inputBus);
          sources.push(source);
        } catch {
          // elemento gia' collegato o non disponibile
        }
      };
      attachMedia(videoRef.current);
      attachMedia(audioRef.current);

      ctxRef.current = ctx;
      masterRef.current = master;
      analyserRef.current = analyser;
      pitchNodeRef.current = pitchNode;
      graphRef.current = {
        inputBus,
        offGain,
        removeGain,
        isolateGain,
        directGain,
        wetGain,
        pitchNode,
        sources,
      };
      noiseRef.current = makeNoise(ctx);
      impulseRef.current = makeImpulse(ctx);
      if (ctx.state === 'suspended') await ctx.resume().catch(() => undefined);
      return ctx;
    })();

    audioInitRef.current = initPromise.catch((error) => {
      audioInitRef.current = null;
      throw error;
    });
    return audioInitRef.current;
  }, []);

  // Aggiorna il pitch shifter (audio/video live) e il bypass a 0 semitoni
  useEffect(() => {
    pitchNodeRef.current?.port.postMessage({ semitones: keyShift, mode: 'stereo' });
    const graph = graphRef.current;
    const ctx = ctxRef.current;
    if (!graph || !ctx) return;
    const now = ctx.currentTime;
    const usePitch = keyShift !== 0 && Boolean(graph.pitchNode);
    try {
      graph.directGain.gain.cancelScheduledValues(now);
      graph.directGain.gain.setTargetAtTime(usePitch ? 0 : 1, now, 0.015);
      graph.wetGain.gain.cancelScheduledValues(now);
      graph.wetGain.gain.setTargetAtTime(usePitch ? 1 : 0, now, 0.015);
    } catch {
      graph.directGain.gain.value = usePitch ? 0 : 1;
      graph.wetGain.gain.value = usePitch ? 1 : 0;
    }
  }, [keyShift]);

  // Aggiorna Vocal Remover Pro in tempo reale (OFF / CENTER-CANCEL / ISOLATION)
  useEffect(() => {
    const graph = graphRef.current;
    const ctx = ctxRef.current;
    if (!graph || !ctx) return;
    const now = ctx.currentTime;
    const setGain = (param: AudioParam, value: number) => {
      try {
        param.cancelScheduledValues(now);
        param.setTargetAtTime(value, now, 0.025);
      } catch {
        param.value = value;
      }
    };
    setGain(graph.offGain.gain, vocalMode === 'off' ? 1 : 0);
    setGain(graph.removeGain.gain, vocalMode === 'remove' ? 0.95 : 0);
    setGain(graph.isolateGain.gain, vocalMode === 'isolate' ? 1.15 : 0);
  }, [vocalMode]);

  // Velocita' di riproduzione reale (mantiene il pitch) su video e audio
  useEffect(() => {
    const rate = clamp(1 + speed / 100, 0.5, 1.5);
    [videoRef.current, audioRef.current].forEach((media) => {
      if (!media) return;
      media.playbackRate = rate;
      media.defaultPlaybackRate = rate;
      const anyMedia = media as HTMLMediaElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean };
      anyMedia.preservesPitch = true;
      anyMedia.webkitPreservesPitch = true;
    });
  }, [speed, mediaUrl, mediaKind]);

  /* ---------------------------------------------------------------------- */
  /*                          Microfoni doppi + FX                          */
  /* ---------------------------------------------------------------------- */

  const stopMic = useCallback((index: number) => {
    const nodes = micNodesRef.current[index];
    if (nodes) {
      nodes.stream.getTracks().forEach((track) => track.stop());
      try {
        nodes.source.disconnect();
        nodes.gain.disconnect();
        nodes.delay.disconnect();
        nodes.feedback.disconnect();
        nodes.echoWet.disconnect();
        nodes.reverbWet.disconnect();
      } catch {
        // ignorato
      }
      micNodesRef.current[index] = null;
    }
    setMics((prev) => prev.map((mic, i) => (i === index ? { ...mic, active: false, error: null } : mic)));
  }, []);

  const startMic = useCallback(
    async (index: number) => {
      if (micNodesRef.current[index]) {
        stopMic(index);
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setMics((prev) => prev.map((mic, i) => (i === index ? { ...mic, error: 'Microfono non supportato' } : mic)));
        return;
      }
      try {
        const ctx = await ensureAudio();
        const master = masterRef.current!;
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        });
        const source = ctx.createMediaStreamSource(stream);
        const state = micsRef.current[index];
        const gain = ctx.createGain();
        gain.gain.value = state.gain / 100;
        source.connect(gain);
        gain.connect(master);
        // Eco
        const delay = ctx.createDelay(1);
        delay.delayTime.value = 0.26;
        const feedback = ctx.createGain();
        feedback.gain.value = 0.34;
        const echoWet = ctx.createGain();
        echoWet.gain.value = state.echo / 100;
        gain.connect(delay);
        delay.connect(feedback);
        feedback.connect(delay);
        delay.connect(echoWet);
        echoWet.connect(master);
        // Riverbero
        const convolver = ctx.createConvolver();
        convolver.buffer = impulseRef.current ?? makeImpulse(ctx);
        const reverbWet = ctx.createGain();
        reverbWet.gain.value = state.reverb / 100;
        gain.connect(convolver);
        convolver.connect(reverbWet);
        reverbWet.connect(master);
        // Analyser intonazione
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        gain.connect(analyser);
        micNodesRef.current[index] = {
          stream,
          source,
          gain,
          delay,
          feedback,
          echoWet,
          reverbWet,
          analyser,
        };
        setMics((prev) => prev.map((mic, i) => (i === index ? { ...mic, active: true, error: null } : mic)));
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Permesso negato';
        setMics((prev) => prev.map((mic, i) => (i === index ? { ...mic, error: message } : mic)));
      }
    },
    [ensureAudio, stopMic],
  );

  // Aggiorna i parametri dei microfoni attivi
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const now = ctx.currentTime;
    mics.forEach((mic, index) => {
      const nodes = micNodesRef.current[index];
      if (!nodes) return;
      nodes.gain.gain.setTargetAtTime(mic.gain / 100, now, 0.03);
      nodes.echoWet.gain.setTargetAtTime(mic.echo / 100, now, 0.03);
      nodes.reverbWet.gain.setTargetAtTime(mic.reverb / 100, now, 0.03);
    });
  }, [mics]);

  /* ---------------------------------------------------------------------- */
  /*                               Crowd FX                                 */
  /* ---------------------------------------------------------------------- */

  const stopCrowdFx = useCallback(() => {
    crowdAudioRef.current.forEach((audio) => {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // ignorato
      }
    });
    setCrowdPlaying(null);
  }, []);

  const triggerCrowdFx = useCallback((id: string) => {
    let audio = crowdAudioRef.current.get(id);
    if (!audio) {
      const base = getCrowdFxBase();
      audio = new Audio(`${base}${id}${CROWD_FX_EXT}`);
      audio.preload = 'auto';
      crowdAudioRef.current.set(id, audio);
    }
    // Un solo effetto pubblico alla volta: ferma gli altri e riparte da zero.
    crowdAudioRef.current.forEach((other, key) => {
      if (key !== id) {
        try {
          other.pause();
          other.currentTime = 0;
        } catch {
          // ignorato
        }
      }
    });
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // ignorato
    }
    audio.volume = clamp(crowdVolumeRef.current / 100, 0, 1);
    audio.onended = () => setCrowdPlaying((cur) => (cur === id ? null : cur));
    audio.onerror = () => {
      setCrowdPlaying((cur) => (cur === id ? null : cur));
      setCrowdError(`Impossibile riprodurre ${id}.mp3`);
    };
    setCrowdError(null);
    setHitPad(id);
    setCrowdPlaying(id);
    window.setTimeout(() => setHitPad((current) => (current === id ? null : current)), 260);
    void audio.play().catch((error) => {
      setCrowdPlaying((cur) => (cur === id ? null : cur));
      setCrowdError(error instanceof Error ? error.message : 'Riproduzione audio bloccata');
    });
  }, []);

  /* ---------------------------------------------------------------------- */
  /*                           Caricamento brani                            */
  /* ---------------------------------------------------------------------- */

  const addFiles = useCallback(
    async (files: File[]) => {
      const groups = new Map<
        string,
        { mainFile?: File; cdgFile?: File; lyricFile?: File; midiFile?: File; anyName: string }
      >();
      files.forEach((file) => {
        const ext = extOf(file.name);
        const base = baseOf(file.name);
        const group = groups.get(base) ?? { anyName: file.name };
        if (MEDIA_EXTS.has(ext)) group.mainFile = file;
        else if (ext === 'cdg') group.cdgFile = file;
        else if (LYRIC_EXTS.has(ext)) group.lyricFile = file;
        else if (MIDI_EXTS.has(ext)) group.midiFile = file;
        else if (ext === 'cdg') group.cdgFile = file;
        groups.set(base, group);
      });

      const newEntries: SongEntry[] = [];
      let index = 0;
      for (const [base, group] of groups.entries()) {
        index += 1;
        const primary = group.midiFile ?? group.mainFile ?? group.lyricFile ?? group.cdgFile;
        if (!primary) continue;
        let kind: SongKind = 'audio';
        let ext = extOf(primary.name);
        if (group.midiFile) {
          kind = 'midi';
          ext = extOf(group.midiFile.name);
        } else if (group.mainFile) {
          ext = extOf(group.mainFile.name);
          kind = VIDEO_EXTS.has(ext) ? 'video' : group.cdgFile ? 'cdg' : 'audio';
        } else if (group.lyricFile) {
          kind = 'lyrics';
          ext = extOf(group.lyricFile.name);
        } else if (group.cdgFile) {
          kind = 'cdg';
          ext = 'cdg';
        }
        const title = cleanTitle(group.midiFile?.name ?? group.mainFile?.name ?? group.lyricFile?.name ?? group.cdgFile?.name ?? group.anyName);
        const entry: SongEntry = {
          id: `song-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
          base,
          title,
          singer: '',
          kind,
          ext,
          mainFile: group.mainFile,
          cdgFile: group.cdgFile,
          lyricFile: group.lyricFile,
          midiFile: group.midiFile,
          keyStored: keyStoreRef.current[title] ?? 0,
          durationHint: 0,
        };
        try {
          if (entry.midiFile) {
            const buffer = await entry.midiFile.arrayBuffer();
            entry.midi = parseMidi(new Uint8Array(buffer));
            entry.durationHint = entry.midi.duration;
            if (!entry.title && entry.midi.title) entry.title = entry.midi.title;
          }
          if (entry.lyricFile && entry.kind !== 'lyrics') {
            const text = await entry.lyricFile.text();
            entry.parsedLyrics = parseLyricsFile(entry.lyricFile.name, text);
          } else if (entry.lyricFile && entry.kind === 'lyrics') {
            const text = await entry.lyricFile.text();
            entry.parsedLyrics = parseLyricsFile(entry.lyricFile.name, text);
            entry.durationHint = Math.max(20, (entry.parsedLyrics.lines.length ?? 0) * 4);
          }
        } catch (error) {
          setStatusMsg(error instanceof Error ? error.message : 'Impossibile leggere il file');
        }
        newEntries.push(entry);
      }
      if (newEntries.length === 0) return;
      const merged = [...songsRef.current, ...newEntries];
      updateSongs(merged);
      setStatusMsg(null);
      if (!activeIdRef.current) {
        await selectSong(newEntries[0].id, true);
      }
    },
    // selectSong viene definita sotto tramite ref per evitare dipendenze circolari
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [updateSongs],
  );

  /* ---------------------------------------------------------------------- */
  /*                        MIDI playback & transport                        */
  /* ---------------------------------------------------------------------- */

  const stopMidiNodes = useCallback(() => {
    const transport = midiTransportRef.current;
    transport.nodes.forEach((node) => {
      try {
        node.stop();
      } catch {
        // già fermato
      }
      try {
        node.disconnect();
      } catch {
        // ignorato
      }
    });
    transport.nodes = [];
  }, []);

  const stopMidiTransport = useCallback(() => {
    stopMidiNodes();
    midiTransportRef.current.ctxStart = null;
  }, [stopMidiNodes]);

  const findMidiIndex = (song: MidiSong, sec: number): number => {
    for (let i = 0; i < song.notes.length; i += 1) {
      if (song.notes[i].start + song.notes[i].dur >= sec - 0.001) return i;
    }
    return song.notes.length;
  };

  const scheduleMidiWindow = useCallback(() => {
    const ctx = ctxRef.current;
    const master = masterRef.current;
    const song = activeMidiRef.current;
    const transport = midiTransportRef.current;
    if (!ctx || !master || !song || transport.ctxStart === null || !playingRef.current) return;
    const now = ctx.currentTime;
    const horizon = now + 1.2;
    while (transport.nextIndex < song.notes.length) {
      const note = song.notes[transport.nextIndex];
      if (note.start >= audioCtxOffset(transport, song.duration) + 1.25) break;
      // Calcola il tempo audio assoluto della nota
      const whenAbs = transport.ctxStart + note.start;
      if (whenAbs > horizon) break;
      transport.nextIndex += 1;
      if (note.channel === 9) continue;
      const startAt = Math.max(now + 0.005, whenAbs);
      const endAt = transport.ctxStart + note.start + note.dur;
      if (endAt <= startAt + 0.02) continue;
      const osc = ctx.createOscillator();
      osc.type = note.channel === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.value = midiFreq(note.midi + keyRef.current);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = note.channel === 0 ? 4200 : 2600;
      const gain = ctx.createGain();
      const peak = Math.max(0.01, (note.velocity / 127) * 0.16);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.02);
      gain.gain.setValueAtTime(peak, Math.max(startAt + 0.021, endAt - 0.05));
      gain.gain.exponentialRampToValueAtTime(0.0001, endAt);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start(startAt);
      osc.stop(endAt + 0.04);
      transport.nodes.push(osc);
      if (transport.nodes.length > 400) {
        // Mantieni solo i nodi ancora attivi
        transport.nodes = transport.nodes.filter((node) => {
          try {
            return (node as OscillatorNode).frequency !== undefined;
          } catch {
            return false;
          }
        });
        if (transport.nodes.length > 1200) transport.nodes.splice(0, 400);
      }
    }
  }, []);

  const audioCtxOffset = (transport: { ctxStart: number | null; offset: number }, _duration: number) => {
    void _duration;
    if (transport.ctxStart === null) return transport.offset;
    const ctx = ctxRef.current;
    return ctx ? ctx.currentTime - transport.ctxStart : transport.offset;
  };

  const playMidi = useCallback(
    async (song: MidiSong, fromSec = 0) => {
      const ctx = await ensureAudio();
      stopMidiNodes();
      const transport = midiTransportRef.current;
      transport.offset = fromSec;
      transport.ctxStart = ctx.currentTime - fromSec;
      transport.nextIndex = findMidiIndex(song, fromSec);
      positionRef.current = fromSec;
      durationRef.current = song.duration;
      setDuration(song.duration);
      playingRef.current = true;
      setPlaying(true);
    },
    [ensureAudio, stopMidiNodes],
  );

  /* ---------------------------------------------------------------------- */
  /*                          Selezione / playback                          */
  /* ---------------------------------------------------------------------- */

  const selectSong = useCallback(
    async (id: string, autoPlay = true) => {
      const entry = songsRef.current.find((item) => item.id === id);
      if (!entry) return;
      const token = ++loadTokenRef.current;
      activeIdRef.current = id;
      setActiveId(id);
      setStatusMsg(null);
      setPitchInfo(null);
      scoreRef.current = { good: 0, total: 0 };
      stopMidiTransport();
      stopMidiNodes();
      playingRef.current = false;
      setPlaying(false);
      setPosition(0);
      positionRef.current = 0;
      const video = videoRef.current;
      if (video) {
        try {
          video.pause();
        } catch {
          // ignorato
        }
        video.currentTime = 0;
      }
      releaseCurrentMediaUrl();
      setMediaUrl(null);
      setHasCdg(false);
      cdgRendererRef.current = null;
      setActiveLyrics([]);
      setMidiSong(null);
      activeMidiRef.current = null;
      setMediaKind('none');
      setDuration(entry.durationHint || 0);
      durationRef.current = entry.durationHint || 0;

      const storedKey = keyStoreRef.current[entry.title] ?? entry.keyStored ?? 0;
      keyRef.current = storedKey;
      setKeyShift(storedKey);
      setSinger(entry.singer);

      const lyrics = entry.midi?.lyrics?.length ? entry.midi.lyrics : entry.parsedLyrics?.lines ?? [];
      setActiveLyrics(lyrics);

      if (entry.midi) {
        activeMidiRef.current = entry.midi;
        setMidiSong(entry.midi);
        setMediaKind('none');
        setDuration(entry.midi.duration);
        durationRef.current = entry.midi.duration;
        if (autoPlay) await playMidi(entry.midi, 0);
        return;
      }

      if (entry.mainFile) {
        const kind = entry.kind === 'video' ? 'video' : 'audio';
        let resolved: { url: string; isObjectUrl: boolean };
        try {
          resolved = await resolveSongMediaUrl(entry);
        } catch (error) {
          if (token !== loadTokenRef.current) return;
          setStatusMsg(error instanceof Error ? error.message : 'Impossibile caricare il file multimediale.');
          return;
        }
        if (token !== loadTokenRef.current) {
          if (resolved.isObjectUrl) URL.revokeObjectURL(resolved.url);
          return;
        }
        mediaUrlRef.current = resolved.url;
        mediaObjectUrlRef.current = resolved.isObjectUrl;
        setMediaKind(kind);
        setMediaUrl(resolved.url);
        autoPlayRef.current = autoPlay;
        // CDG
        if (entry.cdgFile) {
          const cdgToken = ++cdgLoadTokenRef.current;
          entry.cdgFile
            .arrayBuffer()
            .then((buffer) => {
              if (token !== loadTokenRef.current || cdgToken !== cdgLoadTokenRef.current) return;
              cdgRendererRef.current = new CdgRenderer(new Uint8Array(buffer));
              setHasCdg(true);
            })
            .catch(() => setHasCdg(false));
        }
        return;
      }

      // Brano solo testuale (LRC/SRT/TXT) senza traccia audio
      if (entry.parsedLyrics) {
        setMediaKind('none');
        setDuration(Math.max(20, entry.parsedLyrics.lines.length * 4));
        durationRef.current = Math.max(20, entry.parsedLyrics.lines.length * 4);
        if (autoPlay) {
          const ctx = await ensureAudio();
          const transport = midiTransportRef.current;
          stopMidiNodes();
          transport.ctxStart = ctx.currentTime;
          transport.offset = 0;
          playingRef.current = true;
          setPlaying(true);
        }
      }
    },
    [ensureAudio, playMidi, stopMidiNodes, stopMidiTransport],
  );
  const selectSongRef = useRef(selectSong);
  selectSongRef.current = selectSong;

  // Effect: avvia il media quando l'URL è pronto
  useEffect(() => {
    if (!mediaUrl) return;
    const video = videoRef.current;
    if (!video) return;
    const start = async () => {
      if (!autoPlayRef.current) return;
      autoPlayRef.current = false;
      try {
        await ensureAudio();
        await video.play();
      } catch {
        // autoplay bloccato: l'utente preme Play
      }
    };
    void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaUrl]);

  const togglePlay = useCallback(async () => {
    const entry = songsRef.current.find((item) => item.id === activeIdRef.current);
    if (!entry) return;
    setStatusMsg(null);
    if (activeMidiRef.current) {
      const song = activeMidiRef.current;
      if (playingRef.current) {
        const transport = midiTransportRef.current;
        const pos = transport.ctxStart !== null && ctxRef.current ? ctxRef.current.currentTime - transport.ctxStart : positionRef.current;
        const clamped = clamp(pos, 0, song.duration);
        stopMidiNodes();
        transport.ctxStart = null;
        transport.offset = clamped;
        positionRef.current = clamped;
        setPosition(clamped);
        playingRef.current = false;
        setPlaying(false);
      } else {
        const from = positionRef.current >= song.duration - 0.05 ? 0 : positionRef.current;
        await playMidi(song, from);
      }
      return;
    }
    const video = videoRef.current;
    if (!video || !mediaUrlRef.current) {
      // brano solo testo
      const ctx = await ensureAudio();
      const transport = midiTransportRef.current;
      if (playingRef.current) {
        const pos = transport.ctxStart !== null ? ctx.currentTime - transport.ctxStart : positionRef.current;
        transport.offset = pos;
        transport.ctxStart = null;
        positionRef.current = pos;
        setPosition(pos);
        playingRef.current = false;
        setPlaying(false);
      } else {
        const from = positionRef.current >= durationRef.current - 0.05 ? 0 : positionRef.current;
        transport.ctxStart = ctx.currentTime - from;
        transport.offset = from;
        positionRef.current = from;
        playingRef.current = true;
        setPlaying(true);
      }
      return;
    }
    try {
      await ensureAudio();
      if (video.paused) {
        await video.play();
      } else {
        video.pause();
      }
    } catch (error) {
      setStatusMsg(error instanceof Error ? error.message : 'Riproduzione non disponibile per questo formato.');
    }
  }, [ensureAudio, playMidi, stopMidiNodes]);

  const seekTo = useCallback(
    (sec: number) => {
      const clamped = clamp(sec, 0, Math.max(0.1, durationRef.current));
      positionRef.current = clamped;
      setPosition(clamped);
      const song = activeMidiRef.current;
      if (song) {
        const transport = midiTransportRef.current;
        if (playingRef.current && ctxRef.current) {
          stopMidiNodes();
          const ctx = ctxRef.current;
          transport.ctxStart = ctx.currentTime - clamped;
          transport.offset = clamped;
          transport.nextIndex = findMidiIndex(song, clamped);
        } else {
          transport.offset = clamped;
          transport.nextIndex = findMidiIndex(song, clamped);
        }
        return;
      }
      const video = videoRef.current;
      if (video && mediaUrlRef.current) {
        try {
          video.currentTime = clamped;
        } catch {
          // ignorato
        }
        return;
      }
      const transport = midiTransportRef.current;
      if (ctxRef.current) {
        transport.ctxStart = playingRef.current ? ctxRef.current.currentTime - clamped : null;
        transport.offset = clamped;
      }
    },
    [stopMidiNodes],
  );

  const playNext = useCallback(
    (delta: 1 | -1) => {
      const list = songsRef.current;
      if (list.length === 0) return;
      const index = list.findIndex((item) => item.id === activeIdRef.current);
      const next = list[(index + delta + list.length) % list.length];
      void selectSongRef.current(next.id, true);
    },
    [],
  );

  const removeSong = useCallback(
    (id: string) => {
      const next = songsRef.current.filter((item) => item.id !== id);
      updateSongs(next);
      if (activeIdRef.current === id) {
        stopMidiTransport();
        stopMidiNodes();
        playingRef.current = false;
        setPlaying(false);
        activeIdRef.current = null;
        setActiveId(null);
        setMediaUrl(null);
        releaseCurrentMediaUrl();
        setActiveLyrics([]);
        activeMidiRef.current = null;
        setMidiSong(null);
        setMediaKind('none');
        setDuration(0);
        durationRef.current = 0;
        positionRef.current = 0;
        setPosition(0);
        if (next.length > 0) void selectSongRef.current(next[0].id, false);
      }
    },
    [stopMidiNodes, stopMidiTransport, updateSongs],
  );

  /* ---------------------------------------------------------------------- */
  /*                           Key / Speed / Singer                         */
  /* ---------------------------------------------------------------------- */

  const changeKey = useCallback((next: number) => {
    const value = clamp(Math.round(next), -6, 6);
    keyRef.current = value;
    setKeyShift(value);
    const entry = songsRef.current.find((item) => item.id === activeIdRef.current);
    if (entry) {
      keyStoreRef.current[entry.title] = value;
      try {
        localStorage.setItem(KEY_STORE, JSON.stringify(keyStoreRef.current));
      } catch {
        // storage non disponibile
      }
      updateSongs(songsRef.current.map((item) => (item.id === entry.id ? { ...item, keyStored: value } : item)));
    }
    // MIDI: riprogramma le note trasposte dal punto corrente
    const song = activeMidiRef.current;
    if (song && playingRef.current && ctxRef.current) {
      const ctx = ctxRef.current;
      const transport = midiTransportRef.current;
      const pos = transport.ctxStart !== null ? ctx.currentTime - transport.ctxStart : positionRef.current;
      stopMidiNodes();
      transport.ctxStart = ctx.currentTime - pos;
      transport.offset = pos;
      transport.nextIndex = findMidiIndex(song, pos);
    }
  }, [stopMidiNodes, updateSongs]);

  const updateSinger = useCallback(
    (value: string) => {
      setSinger(value);
      const id = activeIdRef.current;
      if (id) {
        updateSongs(songsRef.current.map((item) => (item.id === id ? { ...item, singer: value } : item)));
      }
    },
    [updateSongs],
  );

  /* ---------------------------------------------------------------------- */
  /*                              Fullscreen                                */
  /* ---------------------------------------------------------------------- */

  const toggleFullscreen = useCallback(async () => {
    const next = await toggleAppFullscreen(rootRef.current);
    setIsFullscreen(next);
  }, []);

  /* ---------------------------------------------------------------------- */
  /*                               Bus sync                                 */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(CHANNEL_NAME);
    busRef.current = channel;
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; action?: string; value?: number } | null;
      if (!data) return;
      if (data.type === 'command') {
        if (data.action === 'play' || data.action === 'pause') {
          const shouldPlay = (data.action === 'play') !== playingRef.current;
          if (shouldPlay) void togglePlay();
        } else if (data.action === 'next') playNext(1);
        else if (data.action === 'prev') playNext(-1);
        else if (data.action === 'key' && typeof data.value === 'number') changeKey(data.value);
      }
    };
    return () => {
      channel.close();
      busRef.current = null;
    };
  }, [changeKey, playNext, togglePlay]);

  /* ---------------------------------------------------------------------- */
  /*                      Loop principale (sync + visual)                   */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    let raf = 0;
    let lastTick = 0;
    let lastBus = 0;
    let lastPitch = 0;
    let phase = 0;
    const freqData = new Uint8Array(128);
    const timeData = new Uint8Array(512);
    const pitchBuf = new Float32Array(2048);

    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      phase += 0.016;
      const ctx = ctxRef.current;
      const master = masterRef.current;
      const video = videoRef.current;
      const song = activeMidiRef.current;
      const isMidi = Boolean(song);
      let nowPos = positionRef.current;

      // --- posizione MIDI / testo
      if (isMidi && ctx && playingRef.current) {
        const transport = midiTransportRef.current;
        if (transport.ctxStart !== null) {
          nowPos = ctx.currentTime - transport.ctxStart;
          if (nowPos >= song!.duration) {
            nowPos = song!.duration;
            stopMidiNodes();
            transport.ctxStart = null;
            transport.offset = nowPos;
            playingRef.current = false;
            setPlaying(false);
          } else {
            scheduleMidiWindow();
          }
          positionRef.current = nowPos;
        }
      } else if (!isMidi && !mediaUrlRef.current && ctx && playingRef.current) {
        const transport = midiTransportRef.current;
        if (transport.ctxStart !== null) {
          nowPos = ctx.currentTime - transport.ctxStart;
          if (nowPos >= durationRef.current) {
            nowPos = durationRef.current;
            transport.ctxStart = null;
            transport.offset = nowPos;
            playingRef.current = false;
            setPlaying(false);
          }
          positionRef.current = nowPos;
        }
      } else if (!isMidi && video && mediaUrlRef.current) {
        nowPos = video.currentTime || 0;
        positionRef.current = nowPos;
        if (!video.paused !== playingRef.current) {
          playingRef.current = !video.paused;
          setPlaying(!video.paused);
        }
      }

      // --- CDG render
      const cdg = cdgRendererRef.current;
      const cdgCanvas = cdgCanvasRef.current;
      if (cdg && cdgCanvas) {
        const c2d = cdgCanvas.getContext('2d');
        if (c2d) cdg.renderTo(nowPos, c2d, cdgCanvas);
      }

      // --- Aggiorna UI a ~10 Hz
      if (time - lastTick > 100) {
        lastTick = time;
        setPosition(nowPos);
        // Sincronizza stato verso la consolle
        if (busRef.current && time - lastBus > 300) {
          lastBus = time;
          const entry = songsRef.current.find((item) => item.id === activeIdRef.current);
          let currentLine: LyricLine | undefined;
          for (let i = activeLyricsRef.current.length - 1; i >= 0; i -= 1) {
            if (activeLyricsRef.current[i].time <= nowPos + 0.1) {
              currentLine = activeLyricsRef.current[i];
              break;
            }
          }
          try {
            busRef.current.postMessage({
              type: 'state',
              title: entry?.title ?? null,
              singer: entry?.singer ?? '',
              key: keyRef.current,
              playing: playingRef.current,
              position: nowPos,
              duration: durationRef.current,
              lyric: currentLine?.text ?? '',
              ext: entry?.ext ?? '',
            });
          } catch {
            // canale chiuso
          }
        }
      }

      // --- Analizzatore intonazione / punteggio
      if (analyzerOn && time - lastPitch > 110) {
        lastPitch = time;
        const analyser = micNodesRef.current[0]?.analyser ?? micNodesRef.current[1]?.analyser;
        if (analyser) {
          analyser.getFloatTimeDomainData(pitchBuf);
          let rms = 0;
          for (let i = 0; i < pitchBuf.length; i += 1) rms += pitchBuf[i] * pitchBuf[i];
          rms = Math.sqrt(rms / pitchBuf.length);
          if (rms > 0.016) {
            let bestLag = -1;
            let bestCorr = 0;
            for (let lag = 48; lag < 880; lag += 1) {
              let corr = 0;
              for (let i = 0; i < 1024; i += 4) corr += pitchBuf[i] * pitchBuf[i + lag];
              if (corr > bestCorr) {
                bestCorr = corr;
                bestLag = lag;
              }
            }
            if (bestLag > 0) {
              const sr = ctx?.sampleRate ?? 44100;
              const freq = sr / bestLag;
              if (freq > 60 && freq < 1300) {
                const midiFloat = 69 + 12 * Math.log2(freq / 440);
                const nearest = Math.round(midiFloat);
                const cents = Math.round((midiFloat - nearest) * 100);
                const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
                const stats = scoreRef.current;
                stats.total += 1;
                if (Math.abs(cents) <= 35) stats.good += 1;
                const score = stats.total > 0 ? Math.round((stats.good / stats.total) * 100) : 0;
                setPitchInfo({ note: `${names[((nearest % 12) + 12) % 12]}${Math.floor(nearest / 12) - 1}`, cents, score });
              }
            }
          } else {
            const stats = scoreRef.current;
            const score = stats.total > 0 ? Math.round((stats.good / stats.total) * 100) : 0;
            setPitchInfo((prev) => (prev ? { ...prev, score } : { note: '—', cents: 0, score }));
          }
        }
      }

      // --- Visualizzatore 4K reattivo
      const canvas = bgCanvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const targetW = Math.min(3840, Math.max(640, Math.round(rect.width * dpr)));
        const targetH = Math.min(2160, Math.max(360, Math.round((targetW * rect.height) / Math.max(1, rect.width))));
        if (canvas.width !== targetW && rect.width > 0) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const c = canvas.getContext('2d');
        if (c && canvas.width > 0 && canvas.height > 0) {
          const W = canvas.width;
          const H = canvas.height;
          const style = getComputedStyle(document.documentElement);
          const accent = style.getPropertyValue('--accent').trim() || '#d9ff00';
          const accent2 = style.getPropertyValue('--accent-2').trim() || '#00ff66';
          let bass = 0;
          if (analyserRef.current) {
            analyserRef.current.getByteFrequencyData(freqData);
            analyserRef.current.getByteTimeDomainData(timeData);
            for (let i = 0; i < 24; i += 1) bass += freqData[i];
            bass = bass / (24 * 255);
          } else {
            bass = 0.25 + 0.2 * Math.sin(phase * 2);
          }
          c.globalAlpha = 1;
          c.fillStyle = '#050805';
          c.fillRect(0, 0, W, H);
          c.globalCompositeOperation = 'lighter';
          // Onde di colore
          const drawBlob = (cx: number, cy: number, radius: number, color: string, alpha: number) => {
            const grad = c.createRadialGradient(cx, cy, 0, cx, cy, radius);
            grad.addColorStop(0, color);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            c.globalAlpha = alpha;
            c.fillStyle = grad;
            c.beginPath();
            c.arc(cx, cy, radius, 0, Math.PI * 2);
            c.fill();
          };
          drawBlob(W * (0.25 + 0.1 * Math.sin(phase * 0.6)), H * (0.4 + 0.1 * Math.cos(phase * 0.5)), W * (0.34 + bass * 0.3), accent, 0.28);
          drawBlob(W * (0.78 + 0.08 * Math.cos(phase * 0.45)), H * (0.62 + 0.08 * Math.sin(phase * 0.7)), W * (0.3 + bass * 0.25), accent2, 0.25);
          c.globalAlpha = 1;
          // Barre spettrali specchiate
          const bars = 64;
          const barW = W / bars;
          const baseY = H * 0.82;
          for (let i = 0; i < bars; i += 1) {
            const srcIndex = Math.floor((i < bars / 2 ? i : bars - 1 - i) * 2) % freqData.length;
            const value = analyserRef.current ? freqData[srcIndex] / 255 : 0.15 + 0.12 * Math.sin(phase * 3 + i * 0.4);
            const h = Math.max(2, value * H * 0.32);
            c.globalAlpha = 0.32 + value * 0.5;
            c.fillStyle = i % 2 === 0 ? accent : accent2;
            c.fillRect(i * barW + barW * 0.16, baseY - h, barW * 0.68, h);
            c.fillRect(i * barW + barW * 0.16, baseY + 2, barW * 0.68, h * 0.22);
          }
          if (analyserRef.current) {
            // Traccia waveform
            c.globalAlpha = 0.75;
            c.strokeStyle = accent;
            c.lineWidth = Math.max(1.5, H * 0.0025);
            c.beginPath();
            for (let i = 0; i < timeData.length; i += 2) {
              const x = (i / timeData.length) * W;
              const y = H * 0.5 + ((timeData[i] - 128) / 128) * H * 0.22;
              if (i === 0) c.moveTo(x, y);
              else c.lineTo(x, y);
            }
            c.stroke();
          }
          c.globalAlpha = 1;
          c.globalCompositeOperation = 'source-over';
        }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [analyzerOn, scheduleMidiWindow, stopMidiNodes]);

  // Ref delle lyrics correnti per il loop del bus
  activeLyricsRef.current = activeLyrics;

  /* ---------------------------------------------------------------------- */
  /*                        Cleanup generale allo smontaggio                */
  /* ---------------------------------------------------------------------- */

  useEffect(
    () => () => {
      stopMidiNodes();
      [0, 1].forEach((index) => {
        const nodes = micNodesRef.current[index];
        if (nodes) {
          nodes.stream.getTracks().forEach((track) => track.stop());
          try {
            nodes.source.disconnect();
            nodes.gain.disconnect();
          } catch {
            // ignorato
          }
          micNodesRef.current[index] = null;
        }
      });
      releaseCurrentMediaUrl();
      if (ctxRef.current) void ctxRef.current.close().catch(() => undefined);
      ctxRef.current = null;
    },
    [stopMidiNodes],
  );

  /* ---------------------------------------------------------------------- */
  /*                              Derivati UI                               */
  /* ---------------------------------------------------------------------- */

  const activeEntry = songs.find((item) => item.id === activeId) ?? null;
  const activeIndex = useMemo(() => {
    let found = -1;
    for (let i = 0; i < activeLyrics.length; i += 1) {
      if (activeLyrics[i].time <= position + 0.12) found = i;
      else break;
    }
    return found;
  }, [activeLyrics, position]);

  const currentLine = activeIndex >= 0 ? activeLyrics[activeIndex] : null;
  const prevLine = activeIndex > 0 ? activeLyrics[activeIndex - 1] : null;
  const nextLine = activeLyrics[activeIndex + 1] ?? (activeIndex < 0 ? activeLyrics[0] : null);
  // Avanzamento della riga corrente per l'evidenziazione sillaba/parola in tempo reale
  const activeLineText = currentLine?.text ?? nextLine?.text ?? '♪';
  const activeLineTokens = useMemo(() => activeLineText.split(/\s+/).filter(Boolean), [activeLineText]);
  const activeLineProgress = useMemo(() => {
    if (!currentLine) return 0;
    const start = currentLine.time;
    const end = nextLine && nextLine.time > start ? nextLine.time : start + 4;
    return clamp((position - start) / Math.max(0.4, end - start), 0, 1);
  }, [currentLine, nextLine, position]);
  const lyricOffset = activeEntry?.parsedLyrics?.offsetSec ?? 0;
  void lyricOffset;
  void narrow;
  const canUseDeck = Boolean(activeEntry);
  const isMidiActive = Boolean(midiSong);
  const goBack = () => {
    try {
      stopMidiNodes();
    } catch { /* noop */ }
    if (typeof window !== 'undefined') {
      playingRef.current = false;
      try {
        videoRef.current?.pause();
      } catch { /* noop */ }
      releaseCurrentMediaUrl();
      window.history.replaceState({}, '', window.location.pathname);
      window.dispatchEvent(new Event('nc-history-change'));
    }
    if (onBack) {
      onBack();
      return;
    }
    if (typeof window !== 'undefined' && isDetachedModuleWindow()) {
      closeDetachedModuleWindow();
    }
  };
  const closeModule = goBack;

  return (
    <div ref={rootRef} className={`module-view kpro-view ${embedded ? 'module-view--embedded' : ''}`}>
      <header className="module-topbar">
        <div className="module-topbar__left">
          <div className="module-title">
            <span className="module-title__badge">
              <Mic size={17} />
            </span>
            <div>
              <h1>SUITE KARAOKE PRO</h1>
              <p>Video · Audio · MIDI/KAR · MP3+G CDG · LRC/SRT/TXT · Regia cantanti</p>
            </div>
          </div>
        </div>
        <div className="module-topbar__right">
          <button type="button" className="kpro-fullscreen-btn module-chip--hide-phone" onClick={() => void toggleFullscreen()}>
            {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
            {isFullscreen ? 'RIDUCI' : 'SCHERMO INTERO'}
          </button>
          <button type="button" className="module-chip module-chip--primary" onClick={goBack}>
            <ArrowLeft size={13} /> Torna alla Consolle DJ
          </button>
          <button type="button" className="module-chip module-chip--close" onClick={closeModule}>
            <X size={13} /> Chiudi
          </button>
        </div>
      </header>

      <div className="kpro-body">
        <div className="kpro-main">
          <section className="kpro-stage" aria-label="Palco Karaoke">
            <div className="kpro-visual-wrap">
              <canvas ref={bgCanvasRef} className="kpro-canvas-bg" aria-hidden />
              <video
                ref={videoRef}
                src={mediaUrl ?? undefined}
                className={`kpro-media ${mediaKind === 'video' ? '' : 'is-hidden'}`}
                crossOrigin="anonymous"
                playsInline
                preload="auto"
                onLoadedMetadata={(event) => {
                  const d = event.currentTarget.duration;
                  if (Number.isFinite(d) && d > 0) {
                    durationRef.current = d;
                    setDuration(d);
                  }
                }}
                onCanPlay={() => {
                  const video = videoRef.current;
                  if (video && autoPlayRef.current) {
                    void video.play().catch(() => undefined);
                  }
                }}
                onPlay={() => {
                  playingRef.current = true;
                  setPlaying(true);
                }}
                onPause={() => {
                  playingRef.current = false;
                  setPlaying(false);
                }}
                onEnded={() => {
                  playingRef.current = false;
                  setPlaying(false);
                }}
                onError={() => {
                  if (mediaUrlRef.current) {
                    setStatusMsg('Formato video/audio non supportato dal codec del browser. Prova MP4, WebM, MP3, WAV o OGG.');
                  }
                }}
              />
              <canvas
                ref={cdgCanvasRef}
                className="kpro-cdg-canvas"
                style={{ display: hasCdg ? 'block' : 'none' }}
                aria-label="Grafica CDG"
              />
              {!activeEntry && (
                <div className="kpro-empty">
                  <Sparkles size={30} style={{ color: 'var(--accent)' }} />
                  <strong>Carica i tuoi brani per iniziare la serata</strong>
                  <p>
                    Aggiungi video (.mp4 .mkv .avi .webm .mov .ogv .m4v), audio (.mp3 .wav .flac .ogg .m4a .aac
                    .wma), MIDI/KAR, coppie MP3 + .cdg e testi .lrc / .srt / .txt dalla regia cantanti.
                  </p>
                  <button type="button" className="module-chip module-chip--primary" onClick={() => fileInputRef.current?.click()}>
                    <Upload size={14} /> Seleziona file karaoke
                  </button>
                </div>
              )}
              {analyzerOn && (
                <div className="kpro-live-score" title="Analizzatore intonazione e punteggio live">
                  <div className="kpro-score-ring" style={{ ['--score' as string]: pitchInfo?.score ?? 0 }}>
                    <span>{pitchInfo?.score ?? 0}</span>
                  </div>
                  <div className="kpro-score-meta">
                    <strong>{pitchInfo?.note ?? '—'}</strong>
                    <span>
                      {pitchInfo && pitchInfo.note !== '—'
                        ? `${pitchInfo.cents > 0 ? '+' : ''}${pitchInfo.cents}¢ · intonazione`
                        : 'In attesa di voce…'}
                    </span>
                  </div>
                </div>
              )}
              {(currentLine || nextLine || prevLine) && (
                <div className="kpro-lyrics" aria-live="polite">
                  {prevLine && <div className="kpro-lyrics__prev">{prevLine.text}</div>}
                  <div className="kpro-lyrics__now">
                    {activeLineTokens.map((token, index) => {
                      const threshold = (index + 0.5) / Math.max(1, activeLineTokens.length);
                      const sung = Boolean(currentLine) && activeLineProgress >= threshold;
                      return (
                        <span
                          key={`${index}-${token}`}
                          className={`kpro-lyrics__word ${sung ? 'is-sung' : ''}`}
                        >
                          {token}
                          {index < activeLineTokens.length - 1 ? ' ' : ''}
                        </span>
                      );
                    })}
                  </div>
                  {currentLine && nextLine && <div className="kpro-lyrics__next">{nextLine.text}</div>}
                </div>
              )}
              {statusMsg && (
                <div
                  style={{
                    position: 'absolute',
                    top: 10,
                    right: 10,
                    zIndex: 6,
                    maxWidth: 340,
                    padding: '7px 10px',
                    borderRadius: 10,
                    fontSize: 9.5,
                    background: 'rgba(20, 8, 12, 0.86)',
                    border: '1px solid color-mix(in srgb, var(--danger) 55%, transparent)',
                    color: '#ffd7e0',
                  }}
                >
                  {statusMsg}
                </div>
              )}
            </div>
            <div className="kpro-now-strip">
              <div className="kpro-now-strip__info">
                <strong>{activeEntry?.title ?? 'Nessun brano selezionato'}</strong>
                <span>
                  {activeEntry ? `${singer || 'Cantante libero'} · ${activeEntry.ext.toUpperCase()}` : 'Regia cantanti pronta'}
                  {activeEntry?.parsedLyrics?.artist ? ` · ${activeEntry.parsedLyrics.artist}` : ''}
                </span>
              </div>
              <span className="kpro-now-strip__key">
                KEY {keyShift > 0 ? `+${keyShift}` : keyShift} · {speed > 0 ? `+${speed}` : speed}% VEL
              </span>
            </div>
          </section>

          <aside className="kpro-side">
            <div className="kpro-card kpro-card--queue">
              <div className="kpro-card__head">
                <span>
                  <Users size={12} style={{ display: 'inline', marginRight: 4 }} />
                  Regia Cantanti
                </span>
                <small>{songs.length} brani</small>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <input
                  className="kpro-input"
                  placeholder="Nome cantante…"
                  value={singer}
                  onChange={(event) => updateSinger(event.target.value)}
                  aria-label="Nome cantante"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="sr-only"
                  accept=".mp4,.mkv,.avi,.webm,.mov,.ogv,.m4v,.mp3,.wav,.flac,.ogg,.m4a,.aac,.wma,.mid,.midi,.kar,.cdg,.lrc,.srt,.txt,video/*,audio/*"
                  onChange={(event) => {
                    const files = event.target.files ? Array.from(event.target.files) : [];
                    if (files.length > 0) void addFiles(files);
                    event.target.value = '';
                  }}
                  aria-label="Aggiungi file karaoke"
                />
                <button
                  type="button"
                  className="module-chip module-chip--primary"
                  onClick={() => fileInputRef.current?.click()}
                  title="Aggiungi brani, video, CDG, MIDI o testi"
                >
                  <Upload size={13} /> Aggiungi
                </button>
              </div>
              <div className="kpro-queue-list">
                {songs.length === 0 ? (
                  <div style={{ padding: '10px 4px', fontSize: 9, color: 'var(--muted)', lineHeight: 1.45 }}>
                    Nessun brano in scaletta. Aggiungi file: i file con lo stesso nome (es. canzone.mp3 +
                    canzone.cdg + canzone.lrc) vengono abbinati automaticamente.
                  </div>
                ) : (
                  songs.map((entry, index) => (
                    <div
                      key={entry.id}
                      className={`kpro-queue-item ${entry.id === activeId ? 'is-active' : ''}`}
                      onClick={() => void selectSong(entry.id, true)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          void selectSong(entry.id, true);
                        }
                      }}
                    >
                      <span style={{ flex: 'none', display: 'grid', placeItems: 'center', width: 20, height: 20, fontSize: 8, color: 'var(--muted)', fontWeight: 800 }}>
                        {entry.id === activeId ? (playing ? <AudioWaveform size={12} style={{ color: 'var(--accent)' }} /> : index + 1) : index + 1}
                      </span>
                      <div className="kpro-queue-item__info">
                        <strong title={entry.title}>{entry.title}</strong>
                        <span>
                          {entry.singer || singer || 'Cantante libero'} · {entry.ext.toUpperCase()}
                          {entry.midi ? ` · ${entry.midi.bpm} BPM` : ''}
                          {entry.durationHint ? ` · ${fmtTime(entry.durationHint)}` : ''}
                        </span>
                      </div>
                      <span className="kpro-queue-item__key">
                        {entry.keyStored > 0 ? `+${entry.keyStored}` : entry.keyStored}
                      </span>
                      <button
                        type="button"
                        className="kpro-queue-item__x"
                        onClick={(event) => {
                          event.stopPropagation();
                          removeSong(entry.id);
                        }}
                        aria-label={`Rimuovi ${entry.title}`}
                        title="Rimuovi dalla scaletta"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="kpro-card kpro-card--pads">
              <div className="kpro-card__head">
                <span>Pad Effetti Pubblico</span>
                <small>{crowdPlaying ? 'in riproduzione' : '8 campioni reali'}</small>
              </div>
              <div className="kpro-pads">
                {CROWD_FX.map((pad) => (
                  <button
                    key={pad.id}
                    type="button"
                    className={`kpro-pad ${hitPad === pad.id ? 'is-hit' : ''} ${crowdPlaying === pad.id ? 'is-playing' : ''}`}
                    onClick={() => triggerCrowdFx(pad.id)}
                    title={`Effetto pubblico: ${pad.label}`}
                    data-sound={pad.id}
                  >
                    <span>{pad.icon}</span>
                    {pad.label}
                  </button>
                ))}
              </div>
              <div className="kpro-pad-controls">
                <label className="kpro-pad-vol">
                  <span>VOL</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={crowdVolume}
                    onChange={(e) => setCrowdVolume(Number(e.target.value))}
                    aria-label="Volume effetti pubblico"
                  />
                  <strong>{crowdVolume}%</strong>
                </label>
                <button
                  type="button"
                  className="kpro-pad-stop"
                  onClick={stopCrowdFx}
                  disabled={!crowdPlaying}
                  title="Ferma subito l'effetto pubblico"
                >
                  ⏹ STOP FX
                </button>
              </div>
              {crowdError && <div className="kpro-pad-error">{crowdError}</div>}
            </div>
          </aside>
        </div>

        <div className="kpro-bottom">
          <section className="kpro-deck" aria-label="Controlli riproduzione">
            <div className="kpro-transport-row">
              <button
                type="button"
                className="module-chip"
                onClick={() => playNext(-1)}
                disabled={songs.length < 2}
                aria-label="Brano precedente"
                title="Brano precedente"
              >
                <SkipBack size={13} />
              </button>
              <button
                type="button"
                className="kpro-play-btn"
                onClick={() => void togglePlay()}
                disabled={!canUseDeck}
                title="Play / Pausa"
              >
                {playing ? <Pause size={15} /> : <Play size={15} />}
                {playing ? 'PAUSA' : 'PLAY'}
              </button>
              <button
                type="button"
                className="module-chip"
                onClick={() => playNext(1)}
                disabled={songs.length < 2}
                aria-label="Brano successivo"
                title="Brano successivo"
              >
                <SkipForward size={13} />
              </button>
              <span className="kpro-time">
                {fmtTime(position)} / {fmtTime(duration)}
              </span>
              <input
                type="range"
                className="kpro-seek"
                min={0}
                max={Math.max(0.1, duration)}
                step={0.05}
                value={clamp(position, 0, Math.max(0.1, duration))}
                onChange={(event) => seekTo(Number(event.target.value))}
                disabled={!canUseDeck}
                aria-label="Posizione brano"
              />
            </div>

            <div className="kpro-sliders">
              <label className="kpro-slider">
                <span>Pitch Key</span>
                <input
                  type="range"
                  min={-6}
                  max={6}
                  step={1}
                  value={keyShift}
                  onChange={(event) => changeKey(Number(event.target.value))}
                  aria-label="Pitch shifter semitoni"
                />
                <em>{keyShift > 0 ? `+${keyShift}` : keyShift} st</em>
              </label>
              <label className="kpro-slider">
                <span>Velocità</span>
                <input
                  type="range"
                  min={-30}
                  max={30}
                  step={1}
                  value={speed}
                  onChange={(event) => setSpeed(Number(event.target.value))}
                  aria-label="Velocità riproduzione"
                />
                <em>{speed > 0 ? `+${speed}` : speed}%</em>
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
              <span className="kpro-topbar-toggle">
                <Sparkles size={11} /> Vocal Remover Pro
              </span>
              {(['off', 'remove', 'isolate'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`module-chip ${vocalMode === mode ? 'is-active' : ''}`}
                  onClick={() => setVocalMode(mode)}
                  title={
                    mode === 'off'
                      ? 'Disattivato'
                      : mode === 'remove'
                        ? 'Mid/Side center-cancel: elimina la voce centrale'
                        : 'Isolation: isola la voce centrale'
                  }
                >
                  {mode === 'off' ? 'OFF' : mode === 'remove' ? 'CENTER-CANCEL' : 'ISOLATION'}
                </button>
              ))}
              <button
                type="button"
                className="module-chip"
                onClick={() => {
                  const next = !analyzerOn;
                  setAnalyzerOn(next);
                  if (next) {
                    scoreRef.current = { good: 0, total: 0 };
                    setPitchInfo({ note: '—', cents: 0, score: 0 });
                  } else {
                    setPitchInfo(null);
                  }
                }}
                title="Analizzatore intonazione e punteggio live"
              >
                <AudioWaveform size={12} /> {analyzerOn ? 'Punteggio ON' : 'Analizzatore'}
              </button>
              <span className="kpro-topbar-toggle">
                {isMidiActive ? 'MIDI/KAR synth' : activeEntry?.kind === 'cdg' ? 'MP3+G' : activeEntry?.kind === 'video' ? 'Video' : activeEntry ? 'Audio' : 'Player'}
              </span>
            </div>
          </section>

          <section className="kpro-mics" aria-label="Doppia linea microfono">
            <div className="kpro-card__head">
              <span>
                <Mic size={12} style={{ display: 'inline', marginRight: 4 }} />
                Doppia Linea Microfono · Echo / Reverb
              </span>
              <small>2 canali indipendenti</small>
            </div>
            {[0, 1].map((index) => {
              const mic = mics[index];
              return (
                <div key={index} className="kpro-mic-row">
                  <button
                    type="button"
                    className={`kpro-mic-btn ${mic.active ? 'is-on' : ''}`}
                    onClick={() => void startMic(index)}
                    title={`Microfono ${index + 1}`}
                  >
                    {mic.active ? <Mic size={13} /> : <MicOff size={13} />}
                    MIC {index + 1}
                  </button>
                  <label className="kpro-slider" style={{ flex: 1 }}>
                    <span>Gain</span>
                    <input
                      type="range"
                      min={0}
                      max={120}
                      value={mic.gain}
                      onChange={(event) =>
                        setMics((prev) => prev.map((m, i) => (i === index ? { ...m, gain: Number(event.target.value) } : m)))
                      }
                      aria-label={`Gain microfono ${index + 1}`}
                    />
                    <em>{mic.gain}%</em>
                  </label>
                  <label className="kpro-slider" style={{ flex: 1 }}>
                    <span>Echo</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={mic.echo}
                      onChange={(event) =>
                        setMics((prev) => prev.map((m, i) => (i === index ? { ...m, echo: Number(event.target.value) } : m)))
                      }
                      aria-label={`Echo microfono ${index + 1}`}
                    />
                    <em>{mic.echo}%</em>
                  </label>
                  <label className="kpro-slider" style={{ flex: 1 }}>
                    <span>Reverb</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={mic.reverb}
                      onChange={(event) =>
                        setMics((prev) => prev.map((m, i) => (i === index ? { ...m, reverb: Number(event.target.value) } : m)))
                      }
                      aria-label={`Reverb microfono ${index + 1}`}
                    />
                    <em>{mic.reverb}%</em>
                  </label>
                </div>
              );
            })}
            {mics.some((mic) => mic.error) && (
              <div className="kpro-topbar-toggle" style={{ color: 'var(--danger)' }}>
                {mics
                  .map((mic, i) => (mic.error ? `Mic ${i + 1}: ${mic.error}` : ''))
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
