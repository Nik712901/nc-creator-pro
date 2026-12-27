/**
 * Riproduttore karaoke universale:
 *  - media locali (MP4/MKV/WEBM/MOV/AVI/M4V/MP3/WAV/FLAC/OGG) in <video>/<audio>
 *    con controlli custom, testi sincronizzati in overlay, timeline e fullscreen
 *  - YouTube (iframe embed)
 *  - MIDI/KAR: sintesi Web Audio con note programmate, testi dal file MIDI
 *  - VOCAL REMOVER su MP3/MP4 (mid/side con compensazione bassi via Web Audio)
 *  - KEY -6/+6 semitoni (AudioWorklet pitch shifter, fallback playbackRate)
 *  - MIC live con eco (delay + feedback) + reverb (delay network stereo)
 *  - Personalizzazione testi: M | L | XL e colori NEON ACID / ORO / BIANCO
 *  - SCRIVI / INCOLLA TESTO (LRC/SRT/TXT) applicato al brano corrente
 *  - Palco visuale LED animato + testi giganti ad alto contrasto
 *  - TV / schermo esterno: popup sincronizzato via BroadcastChannel
 */
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from 'react';
import { useKaraoke, type KaraokeItem } from '@/context/KaraokeContext';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { findLyricIndex } from '@/utils/lyrics';
import { getRealSample, type RealSampleId } from '@/utils/realSamples';

export interface KaraokePlayerProps {
  className?: string;
  compact?: boolean;
  /** Nasconde la plancia controlli (usato quando KaraokeView fornisce i propri controlli hardware). */
  hideControls?: boolean;
  /** Nasconde l'overlay testi interno: la vista fornisce la propria anteprima (KaraokeView). */
  hideLyricsOverlay?: boolean;
  /** Nasconde il placeholder "Aggiungi un file..." (KaraokeView mostra la propria anteprima). */
  hidePlaceholder?: boolean;
}

export interface KaraokeStageProps {
  /** Se true il palco pulsa a tempo; se false resta in respiro soffuso. */
  playing?: boolean;
  className?: string;
}

const STAGE_BARS = 36;

/**
 * Palco LED animato per il karaoke: fondale web-canvas con luci mobili,
 * wall LED a barre spettro pulsanti e riflesso sul pavimento. Usato come
 * sfondo dietro audio/MIDI/nessun media e nella pagina TV esterna.
 */
export function KaraokeStage({ playing = false, className = '' }: KaraokeStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dimsRef = useRef({ w: 0, h: 0, dpr: 1 });
  const accentRef = useRef('#22d3ee');
  const energyRef = useRef(playing ? 1 : 0.2);
  const levelsRef = useRef<Float32Array>(new Float32Array(STAGE_BARS));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      dimsRef.current = { w, h, dpr };
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const accent = getComputedStyle(canvas).getPropertyValue('--deck-b').trim();
      if (accent) accentRef.current = accent;
    };
    resize();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resize);
      ro.observe(canvas);
    }
    window.addEventListener('resize', resize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  useAnimationFrame((delta, elapsed) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h, dpr } = dimsRef.current;
    if (w <= 1 || h <= 1) return;

    const t = elapsed / 1000;
    const dt = Math.min(64, Math.max(4, delta));
    const target = playing ? 1 : 0.2;
    energyRef.current += (target - energyRef.current) * Math.min(1, dt / 220);
    const energy = energyRef.current;
    const beat = Math.pow(0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 2.05), 6);
    const accent = accentRef.current;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Fondo palco
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#050710');
    bg.addColorStop(0.42, '#0b0a1e');
    bg.addColorStop(0.74, '#0d0718');
    bg.addColorStop(1, '#020308');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Alone centrale del palco
    const halo = ctx.createRadialGradient(w / 2, h * 0.62, 0, w / 2, h * 0.62, Math.max(w, h) * 0.62);
    halo.addColorStop(0, `rgba(120, 60, 230, ${0.16 + 0.12 * energy})`);
    halo.addColorStop(0.55, `rgba(20, 120, 200, ${0.07 + 0.06 * energy})`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // Luci spot dall'alto (fasci mobili)
    const beams = [
      { x: w * 0.18, hue: 188, dir: 1, speed: 0.7, phase: 0.2, len: h * 1.15 },
      { x: w * 0.5, hue: 285, dir: -1, speed: 0.55, phase: 1.6, len: h * 1.25 },
      { x: w * 0.82, hue: 322, dir: 1, speed: 0.8, phase: 2.9, len: h * 1.15 },
    ];
    ctx.globalCompositeOperation = 'lighter';
    for (const b of beams) {
      const angle = Math.sin(t * b.speed * (0.7 + 0.6 * energy) + b.phase) * 0.42 * b.dir;
      const spread = w * 0.075;
      const len = b.len * (0.82 + 0.18 * energy);
      ctx.save();
      ctx.translate(b.x, -6);
      ctx.rotate(angle);
      const beam = ctx.createLinearGradient(0, 0, 0, len);
      beam.addColorStop(0, `hsla(${b.hue}, 100%, 68%, ${0.22 + 0.2 * energy})`);
      beam.addColorStop(0.55, `hsla(${b.hue}, 100%, 60%, ${0.07 + 0.08 * energy})`);
      beam.addColorStop(1, 'hsla(0, 0%, 100%, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-spread, len);
      ctx.lineTo(spread, len);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(3, w * 0.011), 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${b.hue}, 100%, 75%, ${0.55 + 0.4 * energy})`;
      ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';

    // Wall LED: barre spettro segmentate
    const count = STAGE_BARS;
    const usable = w * 0.84;
    const step = usable / count;
    const barW = Math.max(2, step * 0.62);
    const startX = (w - usable) / 2 + (step - barW) / 2;
    const baseY = h * 0.8;
    const maxBarH = h * 0.46;
    const segH = Math.max(2.5, Math.min(5, h * 0.012));
    const segGap = Math.max(1.2, segH * 0.45);
    const levels = levelsRef.current;

    for (let i = 0; i < count; i += 1) {
      const n = i / (count - 1);
      const center = 1 - Math.abs(n - 0.5) * 2;
      const wave =
        Math.sin(t * 2.4 + i * 0.55) * 0.34 +
        Math.sin(t * 4.3 + i * 1.17 + 1.7) * 0.24 +
        Math.sin(t * 1.35 + i * 0.23 + 0.4) * 0.2;
      const kick = beat * (0.22 + 0.34 * center);
      const raw = (0.3 + 0.26 * center + wave * 0.5 + kick) * energy;
      const targetLevel = Math.max(0.04, Math.min(1, raw));
      levels[i] += (targetLevel - levels[i]) * Math.min(1, dt / 90);
      const barH = levels[i] * maxBarH;
      const blocks = Math.max(1, Math.floor(barH / (segH + segGap)));
      const hue = 186 + n * 128;
      const x = startX + i * step;

      ctx.fillStyle = `hsla(${hue}, 95%, 62%, 0.9)`;
      for (let b = 0; b < blocks; b += 1) {
        const y = baseY - (b + 1) * (segH + segGap) + segGap;
        const heightRatio = (b + 1) / Math.max(1, blocks);
        const lightness = 44 + 34 * heightRatio;
        ctx.globalAlpha = 0.35 + 0.6 * heightRatio;
        ctx.fillStyle = `hsl(${hue}, 96%, ${lightness}%)`;
        ctx.fillRect(x, y, barW, segH);
      }
      // cappello luminoso
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = `hsl(${hue}, 100%, 82%)`;
      ctx.fillRect(x, baseY - barH - 1, barW, Math.max(1.2, segH * 0.35));
      ctx.globalAlpha = 1;
    }

    // Linea pavimento + riflesso
    const floorY = baseY + Math.max(4, h * 0.015);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(w * 0.07, floorY, w * 0.86, 1);
    const floorGlow = ctx.createLinearGradient(0, floorY, 0, h);
    floorGlow.addColorStop(0, `rgba(150, 80, 255, ${0.16 + 0.1 * energy})`);
    floorGlow.addColorStop(0.5, `rgba(30, 120, 220, ${0.06 + 0.05 * energy})`);
    floorGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = floorGlow;
    ctx.fillRect(0, floorY, w, Math.max(0, h - floorY));

    // Riflesso speculare attenuato delle barre
    ctx.save();
    ctx.globalAlpha = 0.14 + 0.06 * energy;
    ctx.translate(0, floorY * 2 + 2);
    ctx.scale(1, -0.55);
    ctx.fillStyle = accent;
    ctx.fillRect(startX, baseY - maxBarH * 0.5, usable, maxBarH * 0.5);
    ctx.restore();

    // Vignettatura per leggibilità testi
    const vignette = ctx.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.25, w / 2, h * 0.5, Math.max(w, h) * 0.78);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.62)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  });

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
}

const MAX_LOOKUP = 12;

/** Colori testo karaoke selezionabili dalla plancia controlli. */
type LyricColorKey = 'acid' | 'gold' | 'white';
const LYRIC_COLORS: Array<{ id: LyricColorKey; label: string; css: string }> = [
  { id: 'acid', label: 'NEON ACID', css: '#ccff00' },
  { id: 'gold', label: 'ORO', css: '#ffd700' },
  { id: 'white', label: 'BIANCO', css: '#ffffff' },
];
function lyricColorCss(key: LyricColorKey): string {
  return LYRIC_COLORS.find((color) => color.id === key)?.css ?? '#ccff00';
}
/** Preset dimensione testi: M | L | XL. */
const LYRIC_SIZES: Array<{ label: string; value: number }> = [
  { label: 'M', value: 1 },
  { label: 'L', value: 1.55 },
  { label: 'XL', value: 2.2 },
];

/** Cache globale: un HTMLMediaElement può avere una sola MediaElementSource. */
const sourceCache = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();

const PITCH_WORKLET_CODE = [
  'class SpatialPitchProcessor extends AudioWorkletProcessor {',
  '  static get parameterDescriptors() {',
  '    return [{ name: "semitones", defaultValue: 0, minValue: -12, maxValue: 12, automationRate: "k-rate" }];',
  '  }',
  '  constructor() {',
  '    super();',
  '    this.G = 2048;',
  '    this.R = 16384;',
  '    this.ringL = new Float32Array(this.R);',
  '    this.ringR = new Float32Array(this.R);',
  '    this.writePos = 0;',
  '    this.grains = [{ age: 0, start: 0 }, { age: this.G / 2, start: 0 }];',
  '  }',
  '  process(inputs, outputs, parameters) {',
  '    const input = inputs[0];',
  '    const output = outputs[0];',
  '    if (!output || output.length === 0) return true;',
  '    const outL = output[0];',
  '    const outR = output[1] || output[0];',
  '    const inL = input && input[0] ? input[0] : null;',
  '    const inR = input && input[1] ? input[1] : inL;',
  '    const semis = parameters.semitones[0];',
  '    const n = outL.length;',
  '    const G = this.G;',
  '    const mask = this.R - 1;',
  '    if (Math.abs(semis) < 0.01) {',
  '      for (let i = 0; i < n; i += 1) {',
  '        const l = inL ? inL[i] : 0;',
  '        const r = inR ? inR[i] : l;',
  '        this.ringL[this.writePos & mask] = l;',
  '        this.ringR[this.writePos & mask] = r;',
  '        outL[i] = l;',
  '        if (outR !== outL) outR[i] = r;',
  '        this.writePos += 1;',
  '      }',
  '      for (const g of this.grains) { g.age = 0; g.start = this.writePos - G - 4; }',
  '      return true;',
  '    }',
  '    const ratio = Math.pow(2, semis / 12);',
  '    for (let i = 0; i < n; i += 1) {',
  '      const l = inL ? inL[i] : 0;',
  '      const r = inR ? inR[i] : l;',
  '      this.ringL[this.writePos & mask] = l;',
  '      this.ringR[this.writePos & mask] = r;',
  '      let sumL = 0;',
  '      let sumR = 0;',
  '      for (const g of this.grains) {',
  '        if (g.age >= G) { g.age -= G; g.start = this.writePos - Math.ceil(G * ratio) - 4; }',
  '        const idx = g.start + g.age * ratio;',
  '        const ii = Math.floor(idx);',
  '        const frac = idx - ii;',
  '        const a = ii & mask;',
  '        const b = (ii + 1) & mask;',
  '        const w = Math.sin((Math.PI * g.age) / G);',
  '        const ww = w * w;',
  '        const sl = this.ringL[a] * (1 - frac) + this.ringL[b] * frac;',
  '        const sr = this.ringR[a] * (1 - frac) + this.ringR[b] * frac;',
  '        sumL += sl * ww;',
  '        sumR += sr * ww;',
  '        g.age += 1;',
  '      }',
  '      outL[i] = sumL;',
  '      if (outR !== outL) outR[i] = sumR;',
  '      this.writePos += 1;',
  '    }',
  '    return true;',
  '  }',
  '}',
  'registerProcessor("spatial-pitch", SpatialPitchProcessor);',
].join('\n');

interface FxGraph {
  ctx: AudioContext;
  source: MediaElementAudioSourceNode;
  bypass: GainNode;
  vocalOut: GainNode;
  fxInput: GainNode;
  outGain: GainNode;
  pitchNode: AudioWorkletNode | null;
  nodes: AudioNode[];
}

interface MicGraph {
  stream: MediaStream;
  nodes: AudioNode[];
}

function fmtTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function formatLabel(item: KaraokeItem | null): string {
  if (!item) return '';
  if (item.mediaKind === 'youtube') return 'YOUTUBE';
  if (item.mediaKind === 'midi') return 'MIDI / KAR';
  const ext = item.fileName?.split('.').pop()?.toUpperCase();
  return ext ? `${ext} · ${item.mediaKind.toUpperCase()}` : item.mediaKind.toUpperCase();
}

export interface KaraokePlayerRef {
  togglePlay: () => Promise<void>;
  /** Avvia esplicitamente la riproduzione (locale, MIDI o YouTube). */
  play: () => Promise<void>;
  /** Mette in pausa senza azzerare la posizione. */
  pause: () => void;
  /** Ferma e riporta all'inizio. */
  stop: () => void;
  /** Sposta la riproduzione al secondo indicato. */
  seekTo: (t: number) => void;
  /** Volume master 0..100 (locale, MIDI e YouTube). */
  setVolume: (v: number) => void;
  toggleVocal: () => void;
  changeKey: (delta: number) => void;
  toggleMicSlot: (slot: number) => Promise<void>;
  toggleDuetto: () => Promise<void>;
  toggleRecording: () => Promise<void>;
  cancelCountIn: () => void;
  setCountInOn: (v: boolean) => void;
  setShowLyrics: (v: boolean) => void;
  setLyricScale: (v: number) => void;
  setLyricColorKey: (v: 'acid' | 'gold' | 'white') => void;
  setVocalRemover: (v: boolean) => void;
  setKeyShift: (v: number) => void;
  setMicEcho: (v: number) => void;
  setMicReverb: (v: number) => void;
  handleTv: () => void;
  toggleFullscreen: () => Promise<void>;
  playCrowd: (kind: 'applause' | 'ovation') => void;
  applyPastedLyrics: () => Promise<void>;
  getLyricColor: () => string;
  /** Stato leggibile dall'esterno. */
  readonly playing: boolean;
  readonly time: number;
  readonly duration: number;
  readonly volume: number;
  readonly vocalRemover: boolean;
  readonly keyShift: number;
  readonly showLyrics: boolean;
  readonly mic1On: boolean;
  readonly mic2On: boolean;
  readonly micEcho: number;
  readonly micReverb: number;
  readonly countInOn: boolean;
  readonly recording: boolean;
  readonly crowdFx: 'applause' | 'ovation' | null;
  readonly lyricSpeed: number;
  readonly lyricScale: number;
  readonly lyricColorKey: 'acid' | 'gold' | 'white';
  readonly pasteOpen: boolean;
  readonly pasteText: string;
  readonly micError: string | null;
  readonly message: string | null;
  readonly fullscreen: boolean;
  readonly mediaError: string | null;
  readonly pitchWorkletOk: boolean;
  readonly lyricsCount: number;
  readonly activeLyric: { text: string; time: number } | null;
  readonly nextLyric: { text: string; time: number } | null;
  readonly prevLyric: { text: string; time: number } | null;
}

const KaraokePlayerInner = (
  {
    className,
    compact = false,
    hideControls = false,
    hideLyricsOverlay = false,
    hidePlaceholder = false,
  }: KaraokePlayerProps,
  ref: React.Ref<KaraokePlayerRef>,
) => {
  const {
    current,
    tvOpen,
    openTV,
    closeTV,
    publishTV,
    attachLyrics,
    attachLyricsText,
    removeLyrics,
    reportDuration,
  } = useKaraoke();

  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(100);
  const [vocalRemover, setVocalRemover] = useState(false);
  const [keyShift, setKeyShift] = useState(0);
  const [showLyrics, setShowLyrics] = useState(true);
  const [mic1On, setMic1On] = useState(false);
  const [mic2On, setMic2On] = useState(false);
  const micOn = mic1On || mic2On;
  const [micEcho, setMicEcho] = useState(42);
  const [micReverb, setMicReverb] = useState(45);
  const [recording, setRecording] = useState(false);
  const [recSecs, setRecSecs] = useState(0);
  const [countInOn, setCountInOn] = useState(false);
  const [countIn, setCountIn] = useState<number | null>(null);
  const [crowdFx, setCrowdFx] = useState<'applause' | 'ovation' | null>(null);
  const [lyricSpeed, setLyricSpeed] = useState(1);
  const [lyricScale, setLyricScale] = useState(1);
  const [lyricColorKey, setLyricColorKey] = useState<LyricColorKey>('acid');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [pitchWorkletOk, setPitchWorkletOk] = useState(false);

  const wrapRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);
  /** Comandi YouTube in attesa di conferma (reinviata tramite handshake listening). */
  const ytPendingRef = useRef<Array<{ func: string; args: unknown[]; at: number }>>([]);
  const ctxRef = useRef<AudioContext | null>(null);
  const graphRef = useRef<FxGraph | null>(null);
  /** Due slot microfono indipendenti (MIC 1 = master, MIC 2 = duetto). */
  const micRefs = useRef<Array<MicGraph | null>>([null, null]);
  /** Destination dedicata alla registrazione karaoke (media + MIDI + mic + pubblico). */
  const recDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<number | null>(null);
  const countInRunningRef = useRef(false);
  const countInCancelRef = useRef(false);
  const countInOnRef = useRef(false);
  countInOnRef.current = countInOn;
  const crowdTimerRef = useRef<number | null>(null);
  const workletPromiseRef = useRef<Promise<boolean> | null>(null);
  const lyricsInputRef = useRef<HTMLInputElement>(null);

  const itemRef = useRef<KaraokeItem | null>(current);
  itemRef.current = current;
  const timeRef = useRef(0);
  const durationRef = useRef(0);
  const playingRef = useRef(false);
  const volumeRef = useRef(100);
  const tvOpenRef = useRef(tvOpen);
  tvOpenRef.current = tvOpen;
  const midiMasterRef = useRef<GainNode | null>(null);
  const keyShiftRef = useRef(0);
  const vocalRef = useRef(false);
  const showLyricsRef = useRef(true);
  showLyricsRef.current = showLyrics;
  const lyricScaleRef = useRef(1);
  lyricScaleRef.current = lyricScale;
  const lyricColorRef = useRef<LyricColorKey>('acid');
  lyricColorRef.current = lyricColorKey;
  const lyricSpeedRef = useRef(1);
  lyricSpeedRef.current = lyricSpeed;
  /** Gain eco/reverb dei due microfoni (aggiornabili a microfono attivo). */
  const micFxRefs = useRef<Array<{ echoWet: GainNode | null; revWet: GainNode | null }>>([
    { echoWet: null, revWet: null },
    { echoWet: null, revWet: null },
  ]);
  const micEchoRef = useRef(42);
  micEchoRef.current = micEcho;
  const micReverbRef = useRef(45);
  micReverbRef.current = micReverb;

  const midiNodesRef = useRef<AudioNode[]>([]);
  const midiOscsRef = useRef<OscillatorNode[]>([]);
  const midiTimingRef = useRef<{ ctxStart: number; offset: number } | null>(null);

  const setMediaEl = useCallback((el: HTMLVideoElement | HTMLAudioElement | null) => {
    mediaRef.current = el;
  }, []);

  /* ------------------------------------------------------------------ */
  /* YouTube IFrame API via postMessage (nessuno script esterno)         */
  /* ------------------------------------------------------------------ */
  const YT_ORIGIN = 'https://www.youtube-nocookie.com';

  const ytPost = useCallback((func: string, args: unknown[] = [], track = false) => {
    if (track) {
      const now = Date.now();
      ytPendingRef.current = ytPendingRef.current
        .filter((cmd) => now - cmd.at < 4000)
        .concat({ func, args, at: now });
    }
    const win = ytIframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify({ event: 'command', func, args }), YT_ORIGIN);
    } catch {
      // iframe non ancora pronto o origine non raggiungibile
    }
  }, []);

  /** Handshake `listening`: YouTube risponde con infoDelivery (tempo, durata, stato). */
  const ytListen = useCallback(() => {
    const win = ytIframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT_ORIGIN);
      const now = Date.now();
      ytPendingRef.current = ytPendingRef.current.filter((cmd) => now - cmd.at < 4000);
      // Reinvia i comandi non ancora confermati (iframe appena caricato / in buffering).
      for (const cmd of ytPendingRef.current) {
        win.postMessage(JSON.stringify({ event: 'command', func: cmd.func, args: cmd.args }), YT_ORIGIN);
      }
    } catch {
      // ignorato
    }
  }, []);

  // URL embed con enablejsapi=1 + origin per il controllo remoto.
  const youtubeSrc = useMemo(() => {
    if (!current || current.mediaKind !== 'youtube') return '';
    try {
      const url = new URL(current.url);
      url.searchParams.set('enablejsapi', '1');
      url.searchParams.set('playsinline', '1');
      if (typeof window !== 'undefined' && window.location.origin && window.location.origin !== 'null') {
        url.searchParams.set('origin', window.location.origin);
      }
      return url.toString();
    } catch {
      return current.url;
    }
  }, [current]);

  /* ------------------------------------------------------------------ */
  /* AudioContext & grafo effetti                                        */
  /* ------------------------------------------------------------------ */

  const getCtx = useCallback((): AudioContext => {
    if (!ctxRef.current) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      ctxRef.current = new Ctor();
      try {
        recDestRef.current = ctxRef.current.createMediaStreamDestination();
      } catch {
        recDestRef.current = null;
      }
    }
    return ctxRef.current;
  }, []);

  /** Collega un nodo sia all'uscita live sia alla traccia di registrazione karaoke. */
  const connectOut = useCallback((node: AudioNode, ctx: AudioContext) => {
    node.connect(ctx.destination);
    const dest = ctxRef.current === ctx ? recDestRef.current : null;
    if (dest) {
      try {
        node.connect(dest);
      } catch {
        // gia collegato
      }
    }
  }, []);

  const ensureWorklet = useCallback(
    (ctx: AudioContext): Promise<boolean> => {
      if (!ctx.audioWorklet) return Promise.resolve(false);
      if (!workletPromiseRef.current) {
        workletPromiseRef.current = (async () => {
          try {
            const blob = new Blob([PITCH_WORKLET_CODE], { type: 'application/javascript' });
            const url = URL.createObjectURL(blob);
            try {
              await ctx.audioWorklet.addModule(url);
            } finally {
              URL.revokeObjectURL(url);
            }
            return true;
          } catch {
            return false;
          }
        })();
      }
      return workletPromiseRef.current;
    },
    [],
  );

  const applyKeyToGraph = useCallback((semitones: number) => {
    const graph = graphRef.current;
    const el = mediaRef.current;
    if (graph?.pitchNode) {
      const param = graph.pitchNode.parameters.get('semitones');
      if (param) param.value = semitones;
      if (el) {
        try {
          el.playbackRate = 1;
        } catch {
          // ignorato
        }
      }
      return;
    }
    if (el) {
      try {
        (el as HTMLMediaElement & { preservesPitch?: boolean }).preservesPitch = false;
        el.playbackRate = Math.pow(2, semitones / 12);
      } catch {
        // ignorato
      }
    }
  }, []);

  const applyVocalToGraph = useCallback((remover: boolean) => {
    const graph = graphRef.current;
    if (!graph) return;
    const now = graph.ctx.currentTime;
    graph.bypass.gain.setTargetAtTime(remover ? 0 : 1, now, 0.02);
    graph.vocalOut.gain.setTargetAtTime(remover ? 1.15 : 0, now, 0.02);
  }, []);

  const teardownGraph = useCallback(() => {
    const graph = graphRef.current;
    if (!graph) return;
    graphRef.current = null;
    try {
      graph.source.disconnect();
    } catch {
      // ignorato
    }
    for (const node of graph.nodes) {
      try {
        node.disconnect();
      } catch {
        // ignorato
      }
    }
    if (graph.pitchNode) {
      try {
        graph.pitchNode.disconnect();
      } catch {
        // ignorato
      }
    }
  }, []);

  const buildGraph = useCallback(
    (el: HTMLMediaElement): FxGraph => {
      const ctx = getCtx();
      let source = sourceCache.get(el);
      if (!source) {
        source = ctx.createMediaElementSource(el);
        sourceCache.set(el, source);
      }

      const bypass = ctx.createGain();
      bypass.gain.value = 1;
      const vocalOut = ctx.createGain();
      vocalOut.gain.value = 0;
      const fxInput = ctx.createGain();
      fxInput.gain.value = 1;
      const outGain = ctx.createGain();
      outGain.gain.value = 0.95;

      // Rete vocal remover mid/side con compensazione dei bassi.
      const splitter = ctx.createChannelSplitter(2);
      const midL = ctx.createGain();
      midL.gain.value = 0.5;
      const midR = ctx.createGain();
      midR.gain.value = 0.5;
      const sideL = ctx.createGain();
      sideL.gain.value = 0.5;
      const sideR = ctx.createGain();
      sideR.gain.value = -0.5;
      const midSum = ctx.createGain();
      const sideSum = ctx.createGain();
      const bassLp = ctx.createBiquadFilter();
      bassLp.type = 'lowpass';
      bassLp.frequency.value = 170;
      bassLp.Q.value = 0.6;
      const bassGain = ctx.createGain();
      bassGain.gain.value = 0.95;

      source.connect(bypass);
      bypass.connect(fxInput);
      source.connect(splitter);
      splitter.connect(midL, 0);
      splitter.connect(midR, 1);
      midL.connect(midSum);
      midR.connect(midSum);
      splitter.connect(sideL, 0);
      splitter.connect(sideR, 1);
      sideL.connect(sideSum);
      sideR.connect(sideSum);
      midSum.connect(bassLp);
      bassLp.connect(bassGain);
      bassGain.connect(vocalOut);
      sideSum.connect(vocalOut);
      vocalOut.connect(fxInput);
      fxInput.connect(outGain);
      connectOut(outGain, ctx);

      const graph: FxGraph = {
        ctx,
        source,
        bypass,
        vocalOut,
        fxInput,
        outGain,
        pitchNode: null,
        nodes: [
          bypass,
          vocalOut,
          fxInput,
          outGain,
          splitter,
          midL,
          midR,
          sideL,
          sideR,
          midSum,
          sideSum,
          bassLp,
          bassGain,
        ],
      };
      graphRef.current = graph;

      // Inserimento asincrono del pitch shifter AudioWorklet.
      void ensureWorklet(ctx).then((ok) => {
        if (!ok) {
          setPitchWorkletOk(false);
          return;
        }
        if (graphRef.current !== graph) return;
        try {
          const node = new AudioWorkletNode(ctx, 'spatial-pitch', {
            numberOfInputs: 1,
            numberOfOutputs: 1,
            outputChannelCount: [2],
          });
          const param = node.parameters.get('semitones');
          if (param) param.value = keyShiftRef.current;
          fxInput.disconnect();
          fxInput.connect(node);
          node.connect(outGain);
          graph.pitchNode = node;
          graph.nodes.push(node);
          setPitchWorkletOk(true);
          applyKeyToGraph(keyShiftRef.current);
        } catch {
          setPitchWorkletOk(false);
        }
      });

      return graph;
    },
    [getCtx, ensureWorklet, applyKeyToGraph, connectOut],
  );

  /* ------------------------------------------------------------------ */
  /* Microfono con echo                                                  */
  /* ------------------------------------------------------------------ */

  const stopMicSlot = useCallback((slot: number) => {
    const mic = micRefs.current[slot];
    if (!mic) return;
    micRefs.current[slot] = null;
    micFxRefs.current[slot] = { echoWet: null, revWet: null };
    for (const node of mic.nodes) {
      try {
        node.disconnect();
      } catch {
        // ignorato
      }
    }
    mic.stream.getTracks().forEach((track) => track.stop());
  }, []);

  const stopMicInternal = useCallback(() => {
    stopMicSlot(0);
    stopMicSlot(1);
  }, [stopMicSlot]);

  // Aggiorna eco/reverb di entrambi i microfoni in tempo reale.
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    for (const fx of micFxRefs.current) {
      if (fx.echoWet) fx.echoWet.gain.setTargetAtTime(micEcho / 100, ctx.currentTime, 0.03);
      if (fx.revWet) fx.revWet.gain.setTargetAtTime(micReverb / 100, ctx.currentTime, 0.03);
    }
  }, [micEcho, micReverb]);

  /** Avvia lo slot microfono richiesto; per MIC 2 preferisce il secondo dispositivo audio. */
  const startMicSlot = useCallback(
    async (slot: number): Promise<boolean> => {
      if (micRefs.current[slot]) return true;
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('getUserMedia non disponibile');
        const ctx = getCtx();
        await ctx.resume();
        let deviceId: string | undefined;
        if (slot === 1) {
          try {
            const devices = (await navigator.mediaDevices.enumerateDevices()).filter(
              (device) => device.kind === 'audioinput',
            );
            if (devices.length > 1) deviceId = devices[1].deviceId || undefined;
          } catch {
            // enumerazione non disponibile: usa il microfono predefinito
          }
        }
        const baseConstraints: MediaTrackConstraints = {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        };
        const openStream = async (id?: string) => {
          try {
            return await navigator.mediaDevices.getUserMedia({
              audio: id ? { ...baseConstraints, deviceId: { exact: id } } : baseConstraints,
            });
          } catch (error) {
            if (!id) throw error;
            // Fallback sul dispositivo predefinito se il secondo mic non è disponibile.
            return await navigator.mediaDevices.getUserMedia({ audio: baseConstraints });
          }
        };
        const stream = await openStream(deviceId);
        const src = ctx.createMediaStreamSource(stream);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 100;
        const input = ctx.createGain();
        input.gain.value = 1;
        src.connect(hp);
        hp.connect(input);
        connectOut(input, ctx);
        // Echo: delay + feedback + filtro (wet regolabile).
        const delay = ctx.createDelay(1);
        delay.delayTime.value = slot === 0 ? 0.27 : 0.22;
        const damp = ctx.createBiquadFilter();
        damp.type = 'lowpass';
        damp.frequency.value = 3200;
        const fb = ctx.createGain();
        fb.gain.value = 0.34;
        const wet = ctx.createGain();
        wet.gain.value = micEchoRef.current / 100;
        input.connect(delay);
        delay.connect(damp);
        damp.connect(fb);
        fb.connect(delay);
        damp.connect(wet);
        connectOut(wet, ctx);
        // Reverb: delay network a 3 tap con damping stereo (wet regolabile).
        const revWet = ctx.createGain();
        revWet.gain.value = micReverbRef.current / 100;
        connectOut(revWet, ctx);
        const revNodes: AudioNode[] = [revWet];
        const taps: Array<[number, number, number, number]> = [
          [0.09, 0.42, 3400, -0.6],
          [0.13, 0.38, 2800, 0.6],
          [0.21, 0.33, 2200, 0],
        ];
        for (const [tapTime, feedback, cutoff, pan] of taps) {
          const tapDelay = ctx.createDelay(0.6);
          tapDelay.delayTime.value = tapTime;
          const tapFb = ctx.createGain();
          tapFb.gain.value = feedback;
          const tapDamp = ctx.createBiquadFilter();
          tapDamp.type = 'lowpass';
          tapDamp.frequency.value = cutoff;
          const panner = ctx.createStereoPanner();
          panner.pan.value = slot === 0 ? pan : -pan;
          input.connect(tapDelay);
          tapDelay.connect(tapDamp);
          tapDamp.connect(tapFb);
          tapFb.connect(tapDelay);
          tapDamp.connect(panner);
          panner.connect(revWet);
          revNodes.push(tapDelay, tapFb, tapDamp, panner);
        }
        micFxRefs.current[slot] = { echoWet: wet, revWet };
        micRefs.current[slot] = { stream, nodes: [src, hp, input, delay, damp, fb, wet, ...revNodes] };
        return true;
      } catch {
        setMicError(
          slot === 0
            ? 'Microfono 1 non disponibile o permesso negato.'
            : 'Microfono 2 non disponibile: controlla il secondo ingresso audio.',
        );
        return false;
      }
    },
    [getCtx, connectOut],
  );

  const toggleMicSlot = useCallback(
    async (slot: number) => {
      if (micRefs.current[slot]) {
        stopMicSlot(slot);
        if (slot === 0) setMic1On(false);
        else setMic2On(false);
        setMicError(null);
        return;
      }
      const ok = await startMicSlot(slot);
      if (slot === 0) setMic1On(ok);
      else setMic2On(ok);
      if (ok) setMicError(null);
    },
    [startMicSlot, stopMicSlot],
  );

  /** DUETTO: attiva/disattiva entrambi i microfoni insieme. */
  const toggleDuetto = useCallback(async () => {
    const both = Boolean(micRefs.current[0] && micRefs.current[1]);
    if (both) {
      stopMicInternal();
      setMic1On(false);
      setMic2On(false);
      setMicError(null);
      return;
    }
    const tasks: Array<Promise<unknown>> = [];
    if (!micRefs.current[0]) tasks.push(startMicSlot(0).then((ok) => setMic1On(ok)));
    if (!micRefs.current[1]) tasks.push(startMicSlot(1).then((ok) => setMic2On(ok)));
    await Promise.all(tasks);
  }, [startMicSlot, stopMicInternal]);

  /* ------------------------------------------------------------------ */
  /* Registrazione esibizione karaoke                                    */
  /* ------------------------------------------------------------------ */

  const toggleRecording = useCallback(async () => {
    const active = recorderRef.current;
    if (active && active.state !== 'inactive') {
      try {
        active.stop();
      } catch {
        // ignorato
      }
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setMessage('Registrazione non supportata in questo ambiente.');
      return;
    }
    try {
      const ctx = getCtx();
      await ctx.resume();
      const dest = recDestRef.current;
      if (!dest) {
        setMessage('Registrazione non disponibile: destinazione audio mancante.');
        return;
      }
      const item = itemRef.current;
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4'].find(
        (type) => {
          try {
            return MediaRecorder.isTypeSupported(type);
          } catch {
            return false;
          }
        },
      );
      const recorder = new MediaRecorder(dest.stream, mimeType ? { mimeType } : undefined);
      recChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) recChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const chunks = recChunksRef.current;
        recChunksRef.current = [];
        recorderRef.current = null;
        setRecording(false);
        if (recTimerRef.current !== null) {
          window.clearInterval(recTimerRef.current);
          recTimerRef.current = null;
        }
        if (chunks.length === 0) {
          setMessage('Registrazione vuota: nessun audio catturato.');
          return;
        }
        const type = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunks, { type });
        const ext = type.includes('mp4') ? 'm4a' : 'webm';
        const safeTitle = (itemRef.current?.title ?? 'karaoke')
          .replace(/[^\p{L}\p{N}]+/gu, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 40) || 'karaoke';
        const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Karaoke-${safeTitle}-${stamp}.${ext}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
        setMessage(`Esibizione registrata: ${link.download}`);
      };
      recorderRef.current = recorder;
      recorder.start(500);
      setRecording(true);
      setRecSecs(0);
      recTimerRef.current = window.setInterval(() => setRecSecs((s) => s + 1), 1000);
      setMessage('● REC KARAOKE: registrazione in corso (media + MIDI + microfoni + pubblico).');
    } catch {
      setMessage('Impossibile avviare la registrazione karaoke.');
    }
  }, [getCtx]);

  /* ------------------------------------------------------------------ */
  /* Pubblico live: campioni reali (applausi / ovazione)                 */
  /* ------------------------------------------------------------------ */

  const playCrowd = useCallback(
    async (kind: 'applause' | 'ovation') => {
      try {
        const ctx = getCtx();
        await ctx.resume();
        const url = await getRealSample(kind === 'ovation' ? 'ovation' : 'applause');
        if (!url) {
          setMessage('Campione audio reale non trovato in public/samples/.');
          return;
        }
        const res = await fetch(url);
        if (!res.ok) throw new Error('Impossibile caricare il campione.');
        const arrayBuffer = await res.arrayBuffer();
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
        const src = ctx.createBufferSource();
        src.buffer = audioBuffer;
        const g = ctx.createGain();
        g.gain.value = kind === 'ovation' ? 0.9 : 0.7;
        src.connect(g);
        g.connect(ctx.destination);
        // Invia anche al bus di registrazione se attivo
        const dest = recDestRef.current;
        if (dest) {
          try { g.connect(dest); } catch {}
        }
        const now = ctx.currentTime;
        const dur = audioBuffer.duration;
        src.start(now);
        src.stop(now + dur + 0.05);
        setCrowdFx(kind);
        if (crowdTimerRef.current !== null) window.clearTimeout(crowdTimerRef.current);
        crowdTimerRef.current = window.setTimeout(() => setCrowdFx(null), dur * 1000);
      } catch {
        setMessage('Pubblico non disponibile: audio non inizializzato.');
      }
    },
    [getCtx],
  );

  /* ------------------------------------------------------------------ */
  /* Conteggio battuta iniziale 3·2·1                                    */
  /* ------------------------------------------------------------------ */

  const cancelCountIn = useCallback(() => {
    countInCancelRef.current = true;
    setCountIn(null);
  }, []);

  const runCountIn = useCallback(async (): Promise<boolean> => {
    const ctx = getCtx();
    await ctx.resume();
    countInCancelRef.current = false;
    countInRunningRef.current = true;
    const stepMs = 600; // 100 BPM
    for (let n = 3; n >= 1; n -= 1) {
      if (countInCancelRef.current) {
        countInRunningRef.current = false;
        setCountIn(null);
        return false;
      }
      setCountIn(n);
      try {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = n === 3 ? 1046 : 784;
        const g = ctx.createGain();
        const now = ctx.currentTime;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.32, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        osc.connect(g);
        connectOut(g, ctx);
        osc.start(now);
        osc.stop(now + 0.2);
      } catch {
        // beep non disponibile: il conteggio visivo continua
      }
      await new Promise<void>((resolve) => window.setTimeout(resolve, stepMs));
    }
    countInRunningRef.current = false;
    setCountIn(null);
    return !countInCancelRef.current;
  }, [getCtx, connectOut]);

  /* ------------------------------------------------------------------ */
  /* MIDI playback                                                       */
  /* ------------------------------------------------------------------ */

  const stopMidiNodes = useCallback(() => {
    for (const osc of midiOscsRef.current) {
      try {
        osc.stop();
      } catch {
        // gia fermo
      }
      try {
        osc.disconnect();
      } catch {
        // ignorato
      }
    }
    midiOscsRef.current = [];
    for (const node of midiNodesRef.current) {
      try {
        node.disconnect();
      } catch {
        // ignorato
      }
    }
    midiNodesRef.current = [];
    midiMasterRef.current = null;
  }, []);

  const scheduleMidiFrom = useCallback(
    (item: KaraokeItem, offset: number) => {
      const midi = item.midi;
      if (!midi) {
        setMessage('MIDI non valido o non ancora analizzato.');
        return;
      }
      const ctx = getCtx();
      void ctx.resume();
      stopMidiNodes();
      const now = ctx.currentTime + 0.08;
      const transpose = keyShiftRef.current;
      const master = ctx.createGain();
      master.gain.value = 0.26 * (volumeRef.current / 100);
      connectOut(master, ctx);
      midiNodesRef.current.push(master);
      midiMasterRef.current = master;

      for (const note of midi.notes) {
        if (note.channel === 9) continue; // batteria MIDI: skip
        const end = note.start + note.duration;
        if (end <= offset) continue;
        const startsBefore = note.start < offset;
        const relStart = startsBefore ? 0 : note.start - offset;
        const durSched = startsBefore ? end - offset : note.duration;
        if (durSched <= 0.02) continue;
        const when = now + relStart;
        const freq = 440 * Math.pow(2, (note.midi + transpose - 69) / 12);
        if (freq < 20 || freq > 12000) continue;
        const osc = ctx.createOscillator();
        osc.type = note.midi < 64 ? 'triangle' : note.channel === 0 ? 'triangle' : 'sawtooth';
        osc.frequency.value = freq;
        const env = ctx.createGain();
        const peak = Math.max(0.02, 0.2 * note.velocity);
        env.gain.setValueAtTime(0.0001, when);
        env.gain.exponentialRampToValueAtTime(peak, when + 0.012);
        env.gain.setTargetAtTime(peak * 0.55, when + 0.012, 0.25);
        env.gain.setTargetAtTime(0.0001, when + durSched, 0.06);
        osc.connect(env);
        env.connect(master);
        osc.start(when);
        osc.stop(when + durSched + 0.35);
        midiOscsRef.current.push(osc);
        midiNodesRef.current.push(env);
      }

      midiTimingRef.current = { ctxStart: now, offset };
      playingRef.current = true;
      setPlaying(true);
    },
    [getCtx, stopMidiNodes, connectOut],
  );

  const currentMidiTime = useCallback((): number => {
    const timing = midiTimingRef.current;
    const ctx = ctxRef.current;
    if (!timing || !ctx) return timeRef.current;
    return timing.offset + (ctx.currentTime - timing.ctxStart);
  }, []);

  const pauseMidi = useCallback(() => {
    const t = currentMidiTime();
    stopMidiNodes();
    midiTimingRef.current = null;
    playingRef.current = false;
    setPlaying(false);
    timeRef.current = Math.max(0, t);
    setTime(timeRef.current);
  }, [currentMidiTime, stopMidiNodes]);

  const finishMidi = useCallback(() => {
    stopMidiNodes();
    midiTimingRef.current = null;
    playingRef.current = false;
    setPlaying(false);
    const dur = durationRef.current;
    timeRef.current = dur;
    setTime(dur);
  }, [stopMidiNodes]);

  /* ------------------------------------------------------------------ */
  /* Lifecycle brano corrente                                            */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    // Reset stato per il nuovo brano.
    stopMidiNodes();
    midiTimingRef.current = null;
    ytPendingRef.current = [];
    playingRef.current = false;
    setPlaying(false);
    timeRef.current = 0;
    setTime(0);
    const initialDuration = current?.duration ?? current?.midi?.duration ?? 0;
    durationRef.current = initialDuration;
    setDuration(initialDuration);
    setMediaError(null);
    setMessage(null);
    keyShiftRef.current = 0;
    setKeyShift(0);
    vocalRef.current = false;
    setVocalRemover(false);
    stopMicInternal();
    setMic1On(false);
    setMic2On(false);
    setMicError(null);
    cancelCountIn();
    setLyricSpeed(1);

    if (!current) return;

    if (current.mediaKind === 'video' || current.mediaKind === 'audio') {
      const el = mediaRef.current;
      if (!el) return;
      try {
        el.volume = volumeRef.current / 100;
        el.muted = tvOpenRef.current || volumeRef.current === 0;
        buildGraph(el);
        applyVocalToGraph(false);
        applyKeyToGraph(0);
      } catch {
        // Es. elemento gia collegato a una MediaElementSource (HMR/dev):
        // evita il crash del player e segnala il problema.
        teardownGraph();
        setMediaError('Motore audio non disponibile per questo brano. Ricarica la vista.');
        return undefined;
      }
      return () => {
        teardownGraph();
      };
    }
    return undefined;
    // Solo al cambio brano.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  // Aggiorna durata quando arriva dal parser MIDI o dal player.
  useEffect(() => {
    if (!current) return;
    const d = current.duration ?? current.midi?.duration ?? 0;
    if (d > 0 && Math.abs(d - durationRef.current) > 0.05) {
      durationRef.current = d;
      setDuration(d);
    }
  }, [current?.duration, current?.midi]);

  // Loop di aggiornamento progresso.
  useEffect(() => {
    if (!current) return;
    const id = window.setInterval(() => {
      const item = itemRef.current;
      if (!item) return;
      if (item.mediaKind === 'midi') {
        if (!midiTimingRef.current) return;
        const t = currentMidiTime();
        const dur = durationRef.current || item.midi?.duration || 0;
        if (dur > 0 && t >= dur) {
          finishMidi();
          return;
        }
        timeRef.current = t;
        setTime(t);
      } else if (item.mediaKind === 'video' || item.mediaKind === 'audio') {
        const el = mediaRef.current;
        if (!el) return;
        const t = el.currentTime || 0;
        if (Math.abs(t - timeRef.current) > 0.02) {
          timeRef.current = t;
          setTime(t);
        }
        const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
        if (dur > 0 && Math.abs(dur - durationRef.current) > 0.05) {
          durationRef.current = dur;
          setDuration(dur);
          reportDuration(item.id, dur);
        }
        if (el.ended && playingRef.current) {
          playingRef.current = false;
          setPlaying(false);
        }
      }
    }, 120);
    return () => window.clearInterval(id);
  }, [current?.id, current?.mediaKind, currentMidiTime, finishMidi, reportDuration]);

  // Muta il media locale quando la TV esterna lo sta riproducendo (o volume 0).
  useEffect(() => {
    const item = itemRef.current;
    if (!item || (item.mediaKind !== 'video' && item.mediaKind !== 'audio')) return;
    const el = mediaRef.current;
    if (el) el.muted = tvOpen || volumeRef.current === 0;
  }, [tvOpen, current?.id]);

  // YouTube: riceve infoDelivery (tempo, durata, stato) via postMessage.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (typeof event.origin !== 'string' || !/youtube(-nocookie)?\.com$/.test(event.origin)) return;
      let msg: { event?: string; info?: unknown } | null = null;
      if (typeof event.data === 'string') {
        try {
          msg = JSON.parse(event.data) as { event?: string; info?: unknown };
        } catch {
          return;
        }
      } else if (event.data && typeof event.data === 'object') {
        msg = event.data as { event?: string; info?: unknown };
      }
      if (!msg) return;
      const item = itemRef.current;
      if (!item || item.mediaKind !== 'youtube') return;
      const info =
        msg.event === 'infoDelivery' && msg.info && typeof msg.info === 'object'
          ? (msg.info as Record<string, unknown>)
          : null;
      if (msg.event === 'onStateChange' && typeof msg.info === 'number') {
        // 1 = playing, 3 = buffering; 0/2/5 = fermo/pausa/cued.
        const isPlaying = msg.info === 1 || msg.info === 3;
        if (isPlaying !== playingRef.current) {
          playingRef.current = isPlaying;
          setPlaying(isPlaying);
        }
        return;
      }
      if (!info) return;
      const currentTime = typeof info.currentTime === 'number' ? info.currentTime : NaN;
      if (Number.isFinite(currentTime) && currentTime >= 0) {
        if (Math.abs(currentTime - timeRef.current) > 0.04) {
          timeRef.current = currentTime;
          setTime(currentTime);
        }
      }
      const ytDuration = typeof info.duration === 'number' ? info.duration : NaN;
      if (Number.isFinite(ytDuration) && ytDuration > 0 && Math.abs(ytDuration - durationRef.current) > 0.1) {
        durationRef.current = ytDuration;
        setDuration(ytDuration);
        reportDuration(item.id, ytDuration);
      }
      if (typeof info.playerState === 'number') {
        // 1 = playing, 3 = buffering; 0/2/5 = fermo/pausa/cued.
        const isPlaying = info.playerState === 1 || info.playerState === 3;
        if (isPlaying !== playingRef.current) {
          playingRef.current = isPlaying;
          setPlaying(isPlaying);
        }
      }
      // Conferma/rimuovi i comandi in attesa ormai applicati dal player.
      if (ytPendingRef.current.length > 0) {
        const now = Date.now();
        ytPendingRef.current = ytPendingRef.current.filter((cmd) => {
          if (now - cmd.at > 4000) return false;
          if (cmd.func === 'seekTo') {
            const target = typeof cmd.args[0] === 'number' ? cmd.args[0] : NaN;
            return !(Number.isFinite(target) && Number.isFinite(currentTime) && Math.abs(currentTime - target) < 1.5);
          }
          if (cmd.func === 'playVideo' && typeof info.playerState === 'number') {
            return !(info.playerState === 1 || info.playerState === 3);
          }
          if (cmd.func === 'pauseVideo' && typeof info.playerState === 'number') {
            return !(info.playerState === 0 || info.playerState === 2 || info.playerState === 5);
          }
          return true;
        });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [reportDuration]);

  // YouTube: polling handshake `listening` per aggiornare timeline e testi.
  useEffect(() => {
    if (current?.mediaKind !== 'youtube') return;
    ytListen();
    const id = window.setInterval(() => ytListen(), 300);
    return () => window.clearInterval(id);
  }, [current?.id, current?.mediaKind, ytListen]);

  // Fullscreen listener.
  useEffect(() => {
    const handler = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // Toast messaggi.
  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(() => setMessage(null), 3800);
    return () => window.clearTimeout(id);
  }, [message]);

  // Pubblica lo stato verso la finestra TV.
  useEffect(() => {
    const tick = () => {
      const item = itemRef.current;
      publishTV({
        title: item?.title ?? '',
        mediaKind: item?.mediaKind ?? null,
        mediaUrl:
          item && (item.mediaKind === 'video' || item.mediaKind === 'audio') ? item.url : undefined,
        youtubeUrl: item?.mediaKind === 'youtube' ? item.url : undefined,
        lyrics: item?.lyrics ?? [],
        time: timeRef.current,
        duration: durationRef.current,
        playing: playingRef.current,
        showLyrics: showLyricsRef.current,
        lyricScale: lyricScaleRef.current,
        lyricSpeed: lyricSpeedRef.current,
        lyricColor: lyricColorCss(lyricColorRef.current),
      });
    };
    tick();
    const id = window.setInterval(tick, 220);
    return () => window.clearInterval(id);
  }, [publishTV, tvOpen, current?.id, current?.lyrics, showLyrics, lyricColorKey]);

  // Cleanup finale.
  useEffect(() => {
    return () => {
      stopMidiNodes();
      stopMicInternal();
      teardownGraph();
      if (recTimerRef.current !== null) {
        window.clearInterval(recTimerRef.current);
        recTimerRef.current = null;
      }
      if (crowdTimerRef.current !== null) {
        window.clearTimeout(crowdTimerRef.current);
        crowdTimerRef.current = null;
      }
      const rec = recorderRef.current;
      recorderRef.current = null;
      if (rec && rec.state !== 'inactive') {
        try {
          rec.stop();
        } catch {
          // ignorato
        }
      }
      recDestRef.current = null;
      if (ctxRef.current) {
        try {
          void ctxRef.current.close();
        } catch {
          // ignorato
        }
        ctxRef.current = null;
      }
    };
  }, [stopMidiNodes, stopMicInternal, teardownGraph]);

  /* ------------------------------------------------------------------ */
  /* Azioni utente                                                       */
  /* ------------------------------------------------------------------ */

  const play = useCallback(async () => {
    const item = itemRef.current;
    if (!item) return;
    if (countInRunningRef.current) return;
    if (item.mediaKind === 'youtube') {
      ytPost('playVideo', [], true);
      playingRef.current = true;
      setPlaying(true);
      return;
    }
    if (item.mediaKind === 'midi') {
      if (playingRef.current) return;
      if (countInOnRef.current) {
        const proceed = await runCountIn();
        if (!proceed) return;
      }
      const dur = durationRef.current || item.midi?.duration || 0;
      let offset = timeRef.current;
      if (offset >= dur - 0.05) offset = 0;
      scheduleMidiFrom(item, offset);
      return;
    }
    const el = mediaRef.current;
    if (!el) return;
    try {
      const ctx = getCtx();
      if (ctx.state === 'suspended') await ctx.resume();
      if (el.ended) {
        try {
          el.currentTime = 0;
        } catch {
          // ignorato
        }
      }
      if (el.paused && countInOnRef.current) {
        const proceed = await runCountIn();
        if (!proceed) return;
      }
      await el.play();
    } catch {
      setMediaError('Riproduzione non riuscita: formato non supportato da questo ambiente.');
    }
  }, [getCtx, runCountIn, scheduleMidiFrom, ytPost]);

  const pause = useCallback(() => {
    const item = itemRef.current;
    if (!item) return;
    if (item.mediaKind === 'youtube') {
      ytPost('pauseVideo', [], true);
      playingRef.current = false;
      setPlaying(false);
      return;
    }
    if (item.mediaKind === 'midi') {
      if (playingRef.current) pauseMidi();
      return;
    }
    const el = mediaRef.current;
    if (el) {
      try {
        el.pause();
      } catch {
        // ignorato
      }
    }
    playingRef.current = false;
    setPlaying(false);
  }, [pauseMidi, ytPost]);

  const stop = useCallback(() => {
    const item = itemRef.current;
    if (!item) return;
    if (countInRunningRef.current) cancelCountIn();
    if (item.mediaKind === 'youtube') {
      ytPost('pauseVideo', [], true);
      ytPost('seekTo', [0, true], true);
      playingRef.current = false;
      setPlaying(false);
      timeRef.current = 0;
      setTime(0);
      return;
    }
    if (item.mediaKind === 'midi') {
      stopMidiNodes();
      midiTimingRef.current = null;
      playingRef.current = false;
      setPlaying(false);
      timeRef.current = 0;
      setTime(0);
      return;
    }
    const el = mediaRef.current;
    if (el) {
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // ignorato
      }
    }
    playingRef.current = false;
    setPlaying(false);
    timeRef.current = 0;
    setTime(0);
  }, [cancelCountIn, stopMidiNodes, ytPost]);

  const togglePlay = useCallback(async () => {
    const item = itemRef.current;
    if (!item) return;
    // Annulla un conteggio iniziale in corso.
    if (countInRunningRef.current) {
      cancelCountIn();
      return;
    }
    if (playingRef.current) pause();
    else await play();
  }, [cancelCountIn, pause, play]);

  const setVolume = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(Number.isFinite(next) ? next : 100)));
      volumeRef.current = clamped;
      setVolumeState(clamped);
      const item = itemRef.current;
      if (item?.mediaKind === 'youtube') {
        ytPost('setVolume', [clamped]);
        return;
      }
      const el = mediaRef.current;
      if (el && (item?.mediaKind === 'video' || item?.mediaKind === 'audio')) {
        try {
          el.volume = clamped / 100;
          el.muted = tvOpenRef.current || clamped === 0;
        } catch {
          // ignorato
        }
      }
      const master = midiMasterRef.current;
      const ctx = ctxRef.current;
      if (master && ctx && item?.mediaKind === 'midi') {
        try {
          master.gain.setTargetAtTime(0.26 * (clamped / 100), ctx.currentTime, 0.02);
        } catch {
          master.gain.value = 0.26 * (clamped / 100);
        }
      }
    },
    [ytPost],
  );

  const seekTo = useCallback(
    (nextTime: number) => {
      const item = itemRef.current;
      if (!item) return;
      const dur = durationRef.current || 0;
      const target = Number.isFinite(nextTime) ? nextTime : 0;
      const clamped = Math.max(0, Math.min(dur > 0 ? dur : Math.max(0, target), target));
      if (item.mediaKind === 'youtube') {
        timeRef.current = clamped;
        setTime(clamped);
        ytPost('seekTo', [clamped, true], true);
        return;
      }
      if (item.mediaKind === 'midi') {
        if (playingRef.current) {
          scheduleMidiFrom(item, clamped);
        } else {
          timeRef.current = clamped;
          setTime(clamped);
        }
        return;
      }
      const el = mediaRef.current;
      if (el) {
        try {
          el.currentTime = clamped;
          timeRef.current = clamped;
          setTime(clamped);
        } catch {
          // ignorato
        }
      }
    },
    [scheduleMidiFrom, ytPost],
  );

  const toggleVocal = useCallback(() => {
    const item = itemRef.current;
    if (!item || (item.mediaKind !== 'video' && item.mediaKind !== 'audio')) {
      setMessage('VOCAL REMOVER disponibile sui brani MP3/MP4 (audio/video locali).');
      return;
    }
    const next = !vocalRef.current;
    vocalRef.current = next;
    setVocalRemover(next);
    applyVocalToGraph(next);
  }, [applyVocalToGraph]);

  const changeKey = useCallback(
    (delta: number) => {
      const item = itemRef.current;
      if (!item || item.mediaKind === 'youtube') {
        setMessage('Cambio tonalità non disponibile per YouTube.');
        return;
      }
      const next = Math.max(-MAX_LOOKUP / 2, Math.min(MAX_LOOKUP / 2, keyShiftRef.current + delta));
      if (next === keyShiftRef.current) return;
      keyShiftRef.current = next;
      setKeyShift(next);
      if (item.mediaKind === 'midi') {
        if (playingRef.current) scheduleMidiFrom(item, currentMidiTime());
      } else {
        applyKeyToGraph(next);
      }
    },
    [applyKeyToGraph, currentMidiTime, scheduleMidiFrom],
  );

  const toggleFullscreen = useCallback(async () => {
    const el = wrapRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.requestFullscreen();
    } catch {
      setMessage('Schermo intero non disponibile.');
    }
  }, []);

  const handleTv = useCallback(() => {
    if (tvOpen) {
      closeTV();
      return;
    }
    const ok = openTV();
    if (!ok) setMessage('Popup TV bloccato: consenti le popup per aprire lo schermo esterno.');
  }, [tvOpen, openTV, closeTV]);

  const handleLyricsFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      // Il chiamante azzera l'input subito dopo: cattura il nome prima dell'await.
      const list = Array.from(files);
      const firstName = list[0]?.name ?? '';
      const count = await attachLyrics(list);
      setMessage(
        count > 0
          ? `Testi allegati (${firstName}).`
          : 'Nessun testo valido (.LRC/.SRT/.TXT).',
      );
    },
    [attachLyrics],
  );

  const applyPastedLyrics = useCallback(async () => {
    if (!current) {
      setMessage('Carica prima un brano karaoke, poi incolla o scrivi il testo.');
      return;
    }
    if (!pasteText.trim()) {
      setMessage('Scrivi o incolla il testo (LRC, SRT o TXT) prima di applicare.');
      return;
    }
    const count = await attachLyricsText(pasteText, 'Testo incollato');
    if (count > 0) {
      setMessage(`Testo applicato: ${count} righe sincronizzate.`);
      setPasteOpen(false);
      setPasteText('');
    } else {
      setMessage('Testo non valido: incolla righe LRC/SRT/TXT o versi separati da a capo.');
    }
  }, [attachLyricsText, current, pasteText]);

  /* ------------------------------------------------------------------ */
  /* Plancia controlli karaoke (sempre visibile sotto lo schermo video)  */
  /* ------------------------------------------------------------------ */

  const hasCurrent = Boolean(current);
  const currentKind = current?.mediaKind ?? null;
  const isLocalMedia = currentKind === 'video' || currentKind === 'audio';
  const supportsKey = hasCurrent && currentKind !== 'youtube';
  const supportsVocal = isLocalMedia;
  const lyricColor = lyricColorCss(lyricColorKey);
  const timelineMax = duration > 0 ? duration : 1;
  const lyricsCount = current?.lyrics.length ?? 0;

  const controlDeck = (
    <div
      className={`relative z-10 flex shrink-0 flex-col border-t border-white/10 bg-ink-900/95 ${
        compact ? 'gap-1 px-2 py-1.5' : 'gap-1.5 px-2.5 py-2'
      }`}
      aria-label="Plancia controlli karaoke"
    >
      {/* Timeline */}
      <div className="flex items-center gap-2">
        <span className="readout w-9 shrink-0 text-right text-[9px] text-white/55">{fmtTime(time)}</span>
        <div className="relative min-w-0 flex-1">
          <input
            type="range"
            min={0}
            max={timelineMax}
            step={0.1}
            value={Math.min(time, timelineMax)}
            disabled={!hasCurrent || (currentKind === 'youtube' && duration <= 0)}
            onChange={(event) => seekTo(Number(event.target.value))}
            className="h-1 w-full cursor-pointer accent-deckb disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Posizione riproduzione"
          />
          <div
            className="pointer-events-none absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full"
            style={{
              width: `${Math.min(100, (time / timelineMax) * 100)}%`,
              background: 'var(--deck-b)',
              opacity: 0.35,
            }}
          />
        </div>
        <span className="readout w-9 shrink-0 text-[9px] text-white/40">{fmtTime(duration)}</span>
      </div>

      {/* Riga 1: trasporto, vocal remover, tonalità, microfono live */}
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        {!compact && (
          <span className="label-micro mr-1 shrink-0 text-[8px] text-deckb">PLANCIA KARAOKE</span>
        )}
        <button
          type="button"
          onClick={() => void togglePlay()}
          disabled={!hasCurrent}
          className="flex h-7 min-w-9 shrink-0 items-center justify-center gap-1 rounded-md px-2 text-[10px] font-extrabold tracking-wider transition hover:brightness-110 disabled:opacity-35"
          style={{
            background: 'var(--deck-b)',
            color: 'var(--on-accent)',
            boxShadow: '0 0 12px -4px var(--deck-b)',
          }}
          title={playing ? 'Pausa' : 'Play'}
        >
          {playing ? (
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="5" height="14" rx="1" /><rect x="14" y="5" width="5" height="14" rx="1" /></svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z" /></svg>
          )}
          {playing ? 'PAUSA' : 'PLAY'}
        </button>

        {/* STOP */}
        <button
          type="button"
          onClick={stop}
          disabled={!hasCurrent}
          className="flex h-7 min-w-9 shrink-0 items-center justify-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 text-[10px] font-extrabold tracking-wider text-white/70 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
          title="Stop e torna all'inizio"
        >
          ■ STOP
        </button>

        {/* VOCAL REMOVER */}
        <button
          type="button"
          onClick={toggleVocal}
          disabled={!supportsVocal}
          aria-pressed={vocalRemover}
          className={`flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[9px] font-extrabold tracking-wider transition disabled:opacity-30 ${
            vocalRemover ? 'on-accent' : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
          }`}
          style={vocalRemover ? { background: 'var(--deck-a)', borderColor: 'var(--deck-a)' } : undefined}
          title="Rimuove la voce centrale (funziona su MP3/MP4)"
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2M4 4l16 16" />
          </svg>
          {vocalRemover ? 'VOCAL REMOVER ON' : 'VOCAL REMOVER'}
        </button>

        {/* Tonalità KEY -6..+6 con reset 0 */}
        <div className="flex h-7 shrink-0 items-center overflow-hidden rounded-md border border-white/10 bg-white/5">
          <button
            type="button"
            onClick={() => changeKey(-1)}
            disabled={!supportsKey || keyShift <= -MAX_LOOKUP / 2}
            className="h-full px-2 text-[12px] font-bold leading-none text-white/75 transition hover:bg-white/10 disabled:opacity-25"
            aria-label="Abbassa tonalità"
            title="KEY -1 semitono"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => changeKey(-keyShift)}
            disabled={!supportsKey || keyShift === 0}
            className={`readout flex h-full min-w-12 items-center justify-center px-1 text-[9px] font-bold transition hover:bg-white/10 disabled:cursor-default ${
              keyShift !== 0 ? 'text-neon-amber' : 'text-white/55'
            }`}
            title="Tonalità: clic per tornare a 0 (range -6 / +6 semitoni)"
            aria-label="Reset tonalità a 0"
          >
            KEY {keyShift > 0 ? '+' : ''}
            {keyShift}
          </button>
          <button
            type="button"
            onClick={() => changeKey(1)}
            disabled={!supportsKey || keyShift >= MAX_LOOKUP / 2}
            className="h-full px-2 text-[12px] font-bold leading-none text-white/75 transition hover:bg-white/10 disabled:opacity-25"
            aria-label="Alza tonalità"
            title="KEY +1 semitono"
          >
            +
          </button>
        </div>

        {/* DOPPIO MICROFONO: MIC 1 + MIC 2 + DUETTO */}
        <div
          className="flex h-7 shrink-0 items-center gap-0.5 rounded-md border border-white/10 bg-black/30 p-0.5"
          role="group"
          aria-label="Doppio microfono karaoke"
        >
          {(
            [
              { slot: 0, label: 'MIC 1', on: mic1On },
              { slot: 1, label: 'MIC 2', on: mic2On },
            ] as const
          ).map((entry) => (
            <button
              key={entry.label}
              type="button"
              onClick={() => void toggleMicSlot(entry.slot)}
              aria-pressed={entry.on}
              className={`flex h-full items-center gap-1 rounded px-1.5 text-[9px] font-extrabold tracking-wider transition ${
                entry.on ? 'fluo-pulse' : ''
              }`}
              style={
                entry.on
                  ? {
                      background: 'rgb(var(--neon-red))',
                      color: '#fff',
                      boxShadow: '0 0 12px -3px rgb(var(--neon-red))',
                    }
                  : {
                      background: 'rgba(255,255,255,0.05)',
                      color: micError ? 'rgb(var(--neon-red))' : 'rgba(255,255,255,0.6)',
                    }
              }
              title={
                micError ??
                (entry.slot === 0
                  ? 'Microfono 1 live con ECO + REVERB'
                  : 'Microfono 2 live (secondo ingresso audio) con ECO + REVERB')
              }
            >
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <rect x="9" y="2" width="6" height="11" rx="3" />
                <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3" />
              </svg>
              {entry.label} {entry.on ? 'ON' : 'OFF'}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void toggleDuetto()}
            aria-pressed={mic1On && mic2On}
            className={`flex h-full items-center gap-1 rounded px-1.5 text-[9px] font-extrabold tracking-wider transition ${
              mic1On && mic2On ? 'fluo-pulse' : ''
            }`}
            style={
              mic1On && mic2On
                ? {
                    background: 'var(--deck-b)',
                    color: 'var(--on-accent)',
                    boxShadow: '0 0 12px -3px var(--deck-b)',
                  }
                : {
                    background: 'color-mix(in srgb, var(--deck-b) 12%, transparent)',
                    color: 'var(--deck-b)',
                    boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--deck-b) 35%, transparent)',
                  }
            }
            title="DUETTO: attiva MIC 1 + MIC 2 contemporaneamente"
          >
            🎤 DUETTO
          </button>
        </div>

        {/* ECO + REVERB microfono: sempre visibili e regolabili */}
        <div className="flex h-7 shrink-0 items-center gap-2 rounded-md border border-white/10 bg-black/30 px-2">
          <label className="flex items-center gap-1 text-[8px] font-bold tracking-wider text-white/55" title="Eco microfono live">
            ECO
            <input
              type="range"
              min={0}
              max={100}
              value={micEcho}
              onChange={(event) => setMicEcho(Number(event.target.value))}
              className="h-1 w-10 cursor-pointer sm:w-12"
              aria-label="Eco microfono"
            />
            <span className="readout w-5 text-[7px] text-white/40">{Math.round(micEcho)}</span>
          </label>
          <label className="flex items-center gap-1 text-[8px] font-bold tracking-wider text-white/55" title="Riverbero microfono live">
            REVERB
            <input
              type="range"
              min={0}
              max={100}
              value={micReverb}
              onChange={(event) => setMicReverb(Number(event.target.value))}
              className="h-1 w-10 cursor-pointer sm:w-12"
              aria-label="Reverb microfono"
            />
            <span className="readout w-5 text-[7px] text-white/40">{Math.round(micReverb)}</span>
          </label>
        </div>
      </div>

      {/* Riga 2: personalizzazione testo, testi, popout TV */}
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        {/* M | L | XL */}
        <div className="flex h-7 shrink-0 items-center gap-0.5 rounded-md border border-white/10 bg-black/30 px-1" role="group" aria-label="Dimensione testo karaoke">
          <span className="label-micro px-1 text-[7px] text-white/35">TESTO</span>
          {LYRIC_SIZES.map((size) => {
            const activeSize = Math.abs(lyricScale - size.value) < 0.05;
            return (
              <button
                key={size.label}
                type="button"
                onClick={() => setLyricScale(size.value)}
                aria-pressed={activeSize}
                className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider transition ${
                  activeSize ? 'on-accent' : 'text-white/55 hover:bg-white/10 hover:text-white'
                }`}
                style={activeSize ? { background: lyricColor } : undefined}
                title={`Testo ${size.label === 'M' ? 'medio' : size.label === 'L' ? 'grande' : 'gigante'}`}
              >
                {size.label}
              </button>
            );
          })}
        </div>

        {/* Colori NEON ACID | ORO | BIANCO */}
        <div className="flex h-7 shrink-0 items-center gap-1 rounded-md border border-white/10 bg-black/30 px-1.5" role="group" aria-label="Colore testo karaoke">
          {LYRIC_COLORS.map((color) => {
            const activeColor = lyricColorKey === color.id;
            return (
              <button
                key={color.id}
                type="button"
                onClick={() => setLyricColorKey(color.id)}
                aria-pressed={activeColor}
                className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[8px] font-extrabold tracking-wider transition ${
                  activeColor ? 'bg-white/10 text-white' : 'text-white/50 hover:bg-white/10 hover:text-white'
                }`}
                style={activeColor ? { boxShadow: `inset 0 0 0 1px ${color.css}, 0 0 10px -4px ${color.css}` } : undefined}
                title={`Colore testo ${color.label}`}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full border border-white/25"
                  style={{ background: color.css, boxShadow: `0 0 6px ${color.css}` }}
                />
                {color.label}
              </button>
            );
          })}
        </div>

        {/* Mostra/nascondi testi */}
        <button
          type="button"
          onClick={() => setShowLyrics(!showLyrics)}
          aria-pressed={showLyrics}
          className={`flex h-7 shrink-0 items-center rounded-md border px-2 text-[9px] font-extrabold tracking-wider transition ${
            showLyrics
              ? 'border-deckb/50 bg-deckb/15 text-deckb'
              : 'border-white/10 bg-white/5 text-white/55 hover:bg-white/10'
          }`}
          title="Mostra/nascondi testi"
        >
          LYRICS {showLyrics ? 'ON' : 'OFF'}
        </button>

        {/* Allega file testi */}
        <button
          type="button"
          onClick={() => lyricsInputRef.current?.click()}
          disabled={!hasCurrent}
          className="flex h-7 shrink-0 items-center rounded-md border border-white/10 bg-white/5 px-2 text-[9px] font-bold tracking-wider text-white/60 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
          title="Allega .LRC / .SRT / .TXT"
        >
          + TESTI
        </button>
        <input
          ref={lyricsInputRef}
          type="file"
          accept=".lrc,.srt,.txt"
          multiple
          className="hidden"
          onChange={(event) => {
            void handleLyricsFiles(event.target.files);
            event.target.value = '';
          }}
        />

        {/* SCRIVI / INCOLLA TESTO */}
        <button
          type="button"
          onClick={() => setPasteOpen((open) => !open)}
          aria-pressed={pasteOpen}
          className={`flex h-7 shrink-0 items-center rounded-md border px-2 text-[9px] font-extrabold tracking-wider transition ${
            pasteOpen
              ? 'border-deckb/60 bg-deckb/15 text-deckb'
              : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
          }`}
          title="Scrivi o incolla testi LRC / SRT / TXT per il brano corrente"
        >
          SCRIVI / INCOLLA TESTO
        </button>

        {lyricsCount > 0 && (
          <button
            type="button"
            onClick={() => current && removeLyrics(current.id)}
            className="flex h-7 shrink-0 items-center rounded-md border border-white/10 bg-white/5 px-2 text-[9px] font-bold tracking-wider text-white/40 transition hover:bg-white/10 hover:text-white"
            title="Rimuovi testi dal brano"
          >
            ✕ TESTI
          </button>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-1">
          {/* POPOUT TV / schermo esterno */}
          <button
            type="button"
            onClick={handleTv}
            aria-pressed={tvOpen}
            className={`flex h-7 items-center gap-1 rounded-md border px-2 text-[9px] font-extrabold tracking-wider transition ${
              tvOpen
                ? 'border-neon-cyan/60 bg-neon-cyan/15 text-neon-cyan'
                : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
            }`}
            title={tvOpen ? 'Chiudi schermo TV esterno' : 'POPOUT TV: apri schermo esterno sincronizzato'}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <rect x="2" y="4" width="20" height="13" rx="2" />
              <path d="M8 21h8M12 17v4" />
            </svg>
            {tvOpen ? 'TV ON' : 'POPOUT TV'}
          </button>

          {/* Fullscreen */}
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="flex h-7 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5 px-2 text-white/60 transition hover:bg-white/10 hover:text-white"
            title={fullscreen ? 'Esci da schermo intero' : 'Schermo intero'}
            aria-label="Schermo intero"
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              {fullscreen ? (
                <path d="M9 3H5a2 2 0 0 0-2 2v4M15 3h4a2 2 0 0 1 2 2v4M9 21H5a2 2 0 0 1-2-2v-4M15 21h4a2 2 0 0 0 2-2v-4" />
              ) : (
                <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* SCRIVI / INCOLLA TESTO: editor sempre disponibile */}
      {pasteOpen && (
        <div className="flex flex-col gap-1.5 rounded-md border border-deckb/30 bg-black/40 p-2">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="label-micro text-deckb">SCRIVI / INCOLLA TESTO KARAOKE</span>
            <span className="text-[8px] text-white/35">
              {hasCurrent
                ? `Brano: ${current?.title ?? ''} · ${lyricsCount} righe attuali`
                : 'Carica prima un brano per applicare il testo'}
            </span>
          </div>
          <textarea
            value={pasteText}
            onChange={(event) => setPasteText(event.target.value)}
            rows={compact ? 3 : 4}
            placeholder={'Incolla qui LRC / SRT / TXT oppure scrivi i versi (una riga per battuta)…\nEsempio LRC: [00:12.50]Prima riga del testo'}
            aria-label="Testo karaoke da incollare o scrivere"
            className="nc-scroll w-full resize-y rounded-md border border-white/10 bg-black/50 p-2 text-[11px] leading-snug text-white placeholder:text-white/25 focus:border-deckb/60 focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void applyPastedLyrics()}
              disabled={!hasCurrent || pasteText.trim().length === 0}
              className="on-accent rounded-md px-2.5 py-1 text-[9px] font-extrabold tracking-wider transition hover:brightness-110 disabled:opacity-35"
              style={{ background: 'var(--deck-b)' }}
            >
              APPLICA TESTO
            </button>
            <button
              type="button"
              onClick={() => {
                setPasteOpen(false);
                setPasteText('');
              }}
              className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[9px] font-bold tracking-wider text-white/60 transition hover:bg-white/10 hover:text-white"
            >
              CHIUDI
            </button>
            <span className="text-[8px] text-white/30">
              Supporta .LRC · .SRT · .TXT · testi sincronizzati o testo semplice
            </span>
          </div>
        </div>
      )}

      {/* Riga 3: esibizione live — REC, count-in, pubblico, velocità testo */}
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        {/* REC KARAOKE */}
        <button
          type="button"
          onClick={() => void toggleRecording()}
          aria-pressed={recording}
          className={`flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 text-[9px] font-extrabold tracking-wider transition ${
            recording ? 'fluo-pulse' : ''
          }`}
          style={
            recording
              ? {
                  background: 'rgb(var(--neon-red))',
                  borderColor: 'rgb(var(--neon-red))',
                  color: '#fff',
                  boxShadow: '0 0 14px -3px rgb(var(--neon-red))',
                }
              : {
                  background: 'color-mix(in srgb, rgb(var(--neon-red)) 10%, transparent)',
                  borderColor: 'color-mix(in srgb, rgb(var(--neon-red)) 45%, transparent)',
                  color: 'rgb(var(--neon-red))',
                }
          }
          title="Registra l'esibizione (media + MIDI + microfoni + pubblico) e scarica il file audio"
        >
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: 'currentColor' }} />
          {recording ? `■ STOP REC ${fmtTime(recSecs)}` : '● REC KARAOKE'}
        </button>

        {/* COUNT-IN 3·2·1 */}
        <button
          type="button"
          onClick={() => setCountInOn((value) => !value)}
          aria-pressed={countInOn}
          className={`flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[9px] font-extrabold tracking-wider transition ${
            countInOn ? 'on-accent' : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
          }`}
          style={
            countInOn
              ? {
                  background: 'rgb(var(--neon-amber))',
                  borderColor: 'rgb(var(--neon-amber))',
                  color: '#0a0a0a',
                  boxShadow: '0 0 12px -4px rgb(var(--neon-amber))',
                }
              : undefined
          }
          title="Conteggio battuta iniziale 3·2·1 con beep prima dell'avvio del brano"
        >
          3·2·1 COUNT-IN {countInOn ? 'ON' : 'OFF'}
        </button>

        {/* Pubblico live */}
        <div
          className="flex h-7 shrink-0 items-center gap-0.5 rounded-md border border-white/10 bg-black/30 p-0.5"
          role="group"
          aria-label="Tasti pubblico live"
        >
          <button
            type="button"
            onClick={() => playCrowd('applause')}
            className={`flex h-full items-center gap-1 rounded px-2 text-[9px] font-extrabold tracking-wider transition ${
              crowdFx === 'applause' ? 'fluo-pulse' : ''
            }`}
            style={
              crowdFx === 'applause'
                ? { background: '#39ff14', color: '#05140a', boxShadow: '0 0 12px -3px #39ff14' }
                : {
                    background: 'rgba(57,255,20,0.1)',
                    color: '#39ff14',
                    boxShadow: 'inset 0 0 0 1px rgba(57,255,20,0.32)',
                  }
            }
            title="APPLAUSI: applausi sintetici del pubblico"
          >
            👏 APPLAUSI
          </button>
          <button
            type="button"
            onClick={() => playCrowd('ovation')}
            className={`flex h-full items-center gap-1 rounded px-2 text-[9px] font-extrabold tracking-wider transition ${
              crowdFx === 'ovation' ? 'fluo-pulse' : ''
            }`}
            style={
              crowdFx === 'ovation'
                ? { background: '#ffd700', color: '#1a1300', boxShadow: '0 0 12px -3px #ffd700' }
                : {
                    background: 'rgba(255,215,0,0.1)',
                    color: '#ffd700',
                    boxShadow: 'inset 0 0 0 1px rgba(255,215,0,0.32)',
                  }
            }
            title="OVAZIONE: ovazione lunga con fischio di entusiasmo"
          >
            🎉 OVAZIONE
          </button>
        </div>

        {/* Velocità testo - / + */}
        <div
          className="flex h-7 shrink-0 items-center overflow-hidden rounded-md border border-white/10 bg-black/30"
          role="group"
          aria-label="Velocità testo karaoke"
        >
          <span className="label-micro px-1.5 text-[7px] text-white/35">VELOCITÀ TESTO</span>
          <button
            type="button"
            onClick={() => setLyricSpeed((value) => Math.max(0.5, Math.round((value - 0.1) * 100) / 100))}
            disabled={lyricSpeed <= 0.5}
            className="h-full px-2 text-[12px] font-bold leading-none text-white/75 transition hover:bg-white/10 disabled:opacity-25"
            aria-label="Rallenta scorrimento testi"
            title="Rallenta testi (-0.1x)"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => setLyricSpeed(1)}
            className={`readout flex h-full min-w-11 items-center justify-center px-1 text-[9px] font-bold transition hover:bg-white/10 ${
              Math.abs(lyricSpeed - 1) > 0.001 ? 'text-neon-amber' : 'text-white/55'
            }`}
            title="Velocità testi: clic per tornare a 1.00x"
            aria-label="Reset velocità testi"
          >
            {lyricSpeed.toFixed(2)}×
          </button>
          <button
            type="button"
            onClick={() => setLyricSpeed((value) => Math.min(2, Math.round((value + 0.1) * 100) / 100))}
            disabled={lyricSpeed >= 2}
            className="h-full px-2 text-[12px] font-bold leading-none text-white/75 transition hover:bg-white/10 disabled:opacity-25"
            aria-label="Accelera scorrimento testi"
            title="Accelera testi (+0.1x)"
          >
            +
          </button>
        </div>
      </div>

      {/* Riga info/stato */}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[8.5px] leading-tight text-white/35">
        <span className="min-w-0 truncate">
          {currentKind === 'midi'
            ? 'MIDI/KAR · sintesi Web Audio · KEY traspone le note · testi dal file'
            : currentKind === 'youtube'
              ? 'YouTube · play/pausa/stop, timeline e volume controllano il player incorporato'
              : !hasCurrent
                ? 'MP4 · MKV · WEBM · MOV · AVI · M4V · MP3 · WAV · FLAC · OGG · MID/KAR · YouTube · testi LRC/SRT/TXT'
                : `Pitch shifter: ${pitchWorkletOk ? 'AudioWorklet attivo' : 'fallback playbackRate'} · Vocal Remover ${supportsVocal ? 'pronto' : 'n/d'}`}
        </span>
        {message && <span className="shrink-0 text-neon-amber">{message}</span>}
        {!message && micError && <span className="shrink-0 text-neon-red">{micError}</span>}
        {!message && !micError && lyricsCount > 0 && (
          <span className="shrink-0 text-white/30">{lyricsCount} righe · {lyricScale.toFixed(1)}x</span>
        )}
      </div>
    </div>
  );

  /* ------------------------------------------------------------------ */
  /* Render                                                              */
  /* ------------------------------------------------------------------ */

  const lyricIdx = current ? findLyricIndex(current.lyrics, time * lyricSpeed) : -1;
  const activeLyric = current && lyricIdx >= 0 ? current.lyrics[lyricIdx] : null;
  const nextLyric = current
    ? current.lyrics[lyricIdx + 1] ?? (lyricIdx < 0 ? current.lyrics[0] : null)
    : null;
  const prevLyric = current && lyricIdx > 0 ? current.lyrics[lyricIdx - 1] : null;
  const label = current ? formatLabel(current) : '';

  /* ------------------------------------------------------------------ */
  /* API imperativa esposta verso KaraokeView (via ref)                 */
  /* ------------------------------------------------------------------ */
  useImperativeHandle(
    ref,
    () => ({
      togglePlay,
      play,
      pause,
      stop,
      seekTo,
      setVolume,
      toggleVocal,
      changeKey,
      toggleMicSlot,
      toggleDuetto,
      toggleRecording,
      cancelCountIn,
      setCountInOn,
      setShowLyrics,
      setLyricScale,
      setLyricColorKey,
      setVocalRemover,
      setKeyShift,
      setMicEcho,
      setMicReverb,
      handleTv,
      toggleFullscreen,
      playCrowd,
      applyPastedLyrics,
      getLyricColor: () => lyricColor,
      playing,
      time,
      duration,
      volume,
      vocalRemover,
      keyShift,
      showLyrics,
      mic1On,
      mic2On,
      micEcho,
      micReverb,
      countInOn,
      recording,
      crowdFx,
      lyricSpeed,
      lyricScale,
      lyricColorKey,
      pasteOpen,
      pasteText,
      micError,
      message,
      fullscreen,
      mediaError,
      pitchWorkletOk,
      lyricsCount,
      activeLyric: activeLyric ? { text: activeLyric.text, time: activeLyric.time } : null,
      nextLyric: nextLyric ? { text: nextLyric.text, time: nextLyric.time } : null,
      prevLyric: prevLyric ? { text: prevLyric.text, time: prevLyric.time } : null,
    }),
    [
      togglePlay,
      play,
      pause,
      stop,
      seekTo,
      setVolume,
      toggleVocal,
      changeKey,
      toggleMicSlot,
      toggleDuetto,
      toggleRecording,
      cancelCountIn,
      setCountInOn,
      setShowLyrics,
      setLyricScale,
      setLyricColorKey,
      setVocalRemover,
      setKeyShift,
      handleTv,
      toggleFullscreen,
      playCrowd,
      applyPastedLyrics,
      playing,
      time,
      duration,
      volume,
      vocalRemover,
      keyShift,
      showLyrics,
      mic1On,
      mic2On,
      micEcho,
      micReverb,
      countInOn,
      recording,
      crowdFx,
      lyricSpeed,
      lyricScale,
      lyricColorKey,
      pasteOpen,
      pasteText,
      micError,
      message,
      fullscreen,
      mediaError,
      pitchWorkletOk,
      lyricsCount,
      activeLyric,
      nextLyric,
      prevLyric,
    ],
  );

  return (
    <div
      ref={wrapRef}
      className={`relative flex flex-col overflow-hidden rounded-lg border border-white/10 bg-black ${
        fullscreen ? 'h-screen w-screen rounded-none' : className ?? ''
      }`}
      onDoubleClick={(event) => {
        if (event.target === event.currentTarget) void toggleFullscreen();
      }}
    >
      {/* Superficie media: il palco LED resta sempre come fondale */}
      <div className="relative min-h-0 flex-1 overflow-hidden bg-black">
        <KaraokeStage
          playing={playing}
          className="absolute inset-0 z-0 h-full w-full"
        />

        {!current && !hidePlaceholder && (
          <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-2 bg-black/25 px-4 text-center">
            <div
              className={`flex items-center justify-center rounded-2xl border-2 bg-black/45 backdrop-blur-sm ${
                compact ? 'h-12 w-12' : 'h-16 w-16'
              }`}
              style={{
                borderColor: 'var(--deck-b)',
                color: 'var(--deck-b)',
                boxShadow: '0 0 28px -6px var(--deck-b)',
              }}
            >
              <svg width={compact ? 22 : 28} height={compact ? 22 : 28} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="m10 9 5 3-5 3z" />
              </svg>
            </div>
            <p className={`max-w-md rounded-lg bg-black/55 px-4 py-1.5 font-semibold text-white/75 backdrop-blur-sm ${compact ? 'text-[10px]' : 'text-[12px]'}`}>
              Aggiungi un file MP4/MP3/MIDI o un link YouTube per iniziare il karaoke.
            </p>
            {!compact && (
              <p className="max-w-lg rounded-md bg-black/40 px-3 py-1 text-[9px] tracking-wider text-white/45">
                PALCO LED PRONTO · controlli sempre attivi qui sotto
              </p>
            )}
          </div>
        )}

        {current?.mediaKind === 'video' && (
          <video
            key={current.id}
            ref={setMediaEl}
            src={current.url}
            playsInline
            preload="metadata"
            className="relative z-10 h-full w-full bg-black object-contain"
            onClick={() => void togglePlay()}
            onLoadedMetadata={(event) => {
              const d = event.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) {
                durationRef.current = d;
                setDuration(d);
                reportDuration(current.id, d);
              }
            }}
            onPlay={() => {
              playingRef.current = true;
              setPlaying(true);
            }}
            onPause={() => {
              if (current.mediaKind !== 'midi') {
                playingRef.current = false;
                setPlaying(false);
              }
            }}
            onEnded={() => {
              playingRef.current = false;
              setPlaying(false);
            }}
            onError={() =>
              setMediaError(
                'Video non leggibile in questo ambiente (codec non supportato). Prova MP4/WEBM o usa il formato audio.',
              )
            }
          />
        )}

        {current?.mediaKind === 'audio' && (
          <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-2 bg-black/20 px-4 text-center">
            <audio
              key={current.id}
              ref={setMediaEl}
              src={current.url}
              preload="metadata"
              onLoadedMetadata={(event) => {
                const d = event.currentTarget.duration;
                if (Number.isFinite(d) && d > 0) {
                  durationRef.current = d;
                  setDuration(d);
                  reportDuration(current.id, d);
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
              onError={() => setMediaError('File audio non leggibile in questo ambiente.')}
            />
            <div
              className={`flex items-center justify-center rounded-full border-2 bg-black/45 backdrop-blur-sm ${compact ? 'h-10 w-10' : 'h-16 w-16'}`}
              style={{
                borderColor: 'var(--deck-b)',
                boxShadow: `0 0 ${playing ? 28 : 12}px -4px var(--deck-b)`,
                transform: playing ? 'scale(1.04)' : 'scale(1)',
                transition: 'transform 180ms ease, box-shadow 180ms ease',
              }}
            >
              <svg
                width={compact ? 16 : 24}
                height={compact ? 16 : 24}
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--deck-b)"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M9 18V5l12-2v13" />
                <circle cx="6" cy="18" r="3" />
                <circle cx="18" cy="16" r="3" />
              </svg>
            </div>
            {!compact && (
              <span className="max-w-[80%] truncate rounded-md bg-black/55 px-3 py-1 text-[12px] font-semibold text-white/85 backdrop-blur-sm">
                {current.title}
              </span>
            )}
            <span className="rounded border border-white/10 bg-black/45 px-2 py-0.5 text-[9px] tracking-widest text-white/55 backdrop-blur-sm">{label}</span>
          </div>
        )}

        {current?.mediaKind === 'midi' && (
          <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-2 bg-black/20 px-4 text-center">
            <div
              className={`flex items-center justify-center rounded-xl border backdrop-blur-sm ${compact ? 'h-10 w-12' : 'h-16 w-20'}`}
              style={{
                borderColor: 'var(--deck-b)',
                background: 'rgba(0,0,0,0.5)',
                boxShadow: `0 0 ${playing ? 26 : 10}px -6px var(--deck-b)`,
              }}
            >
              <svg width={compact ? 18 : 28} height={compact ? 18 : 28} viewBox="0 0 24 24" fill="none" stroke="var(--deck-b)" strokeWidth="1.8">
                <rect x="2" y="6" width="20" height="12" rx="1.5" />
                <path d="M6 6v7M10 6v7M14 6v7M18 6v7M2 13h20" />
              </svg>
            </div>
            {!compact && (
              <span className="max-w-[85%] truncate rounded-md bg-black/55 px-3 py-1 text-[12px] font-semibold text-white/85 backdrop-blur-sm">
                {current.title}
              </span>
            )}
            <span className="rounded border border-white/10 bg-black/45 px-2 py-0.5 text-[9px] tracking-widest text-white/55 backdrop-blur-sm">
              {label} · {current.midi ? `${current.midi.notes.length} note · ${current.lyrics.length} righe` : 'analisi…'}
            </span>
          </div>
        )}

        {current?.mediaKind === 'youtube' && (
          <iframe
            key={current.id}
            ref={ytIframeRef}
            src={youtubeSrc}
            title={current.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            onLoad={() => {
              ytListen();
              ytPost('setVolume', [volumeRef.current]);
            }}
            className="relative z-10 h-full w-full border-0"
          />
        )}

        {/* Overlay titolo + badge */}
        {current && !hideLyricsOverlay && (
        <div className="pointer-events-none absolute left-0 right-0 top-0 z-20 flex items-start justify-between gap-2 bg-gradient-to-b from-black/80 via-black/40 to-transparent px-2 py-1.5">
          <div className="min-w-0">
            <div className={`truncate font-semibold text-white/90 ${compact ? 'text-[10px]' : 'text-[12px]'}`}>
              {current.title}
            </div>
            {!compact && (
              <div className="mt-0.5 flex flex-wrap items-center gap-1">
                <span className="rounded border border-white/15 bg-black/40 px-1.5 py-[1px] text-[8px] font-bold tracking-wider text-white/60">
                  {label}
                </span>
                {current.lyrics.length > 0 && (
                  <span className="rounded border border-deckb/40 bg-deckb/10 px-1.5 py-[1px] text-[8px] font-bold tracking-wider text-deckb">
                    {current.lyricsName ? `TESTI · ${current.lyricsName}` : 'TESTI SYNC'}
                  </span>
                )}
                {vocalRemover && (
                  <span className="rounded border border-decka/50 bg-decka/15 px-1.5 py-[1px] text-[8px] font-bold tracking-wider text-decka">
                    VOCAL REMOVER
                  </span>
                )}
                {keyShift !== 0 && (
                  <span className="rounded border border-neon-amber/50 bg-neon-amber/10 px-1.5 py-[1px] text-[8px] font-bold tracking-wider text-neon-amber">
                    KEY {keyShift > 0 ? '+' : ''}
                    {keyShift}
                  </span>
                )}
                {micOn && (
                  <span className="fluo-pulse rounded border border-neon-red/60 bg-neon-red/15 px-1.5 py-[1px] text-[8px] font-bold tracking-wider text-neon-red">
                    {mic1On && mic2On ? 'DUETTO MIC 1+2' : mic1On ? 'MIC 1 ON' : 'MIC 2 ON'}
                  </span>
                )}
                {recording && (
                  <span className="fluo-pulse rounded border border-neon-red/60 bg-neon-red/15 px-1.5 py-[1px] text-[8px] font-bold tracking-wider text-neon-red">
                    ● REC {fmtTime(recSecs)}
                  </span>
                )}
                {Math.abs(lyricSpeed - 1) > 0.001 && (
                  <span className="rounded border border-deckb/50 bg-deckb/10 px-1.5 py-[1px] text-[8px] font-bold tracking-wider text-deckb">
                    TESTO {lyricSpeed.toFixed(2)}×
                  </span>
                )}
                {tvOpen && (
                  <span className="rounded border border-neon-cyan/50 bg-neon-cyan/10 px-1.5 py-[1px] text-[8px] font-bold tracking-wider text-neon-cyan">
                    TV ESTERNA
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
        )}

        {/* Overlay testi sincronizzati: giganti, alto contrasto, colore scelto */}
        {current && showLyrics && current.lyrics.length > 0 && !hideLyricsOverlay && (
          <div
            className={`pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center gap-1.5 px-4 text-center ${
              compact ? 'bottom-8' : fullscreen ? 'bottom-24' : 'bottom-14'
            }`}
          >
            {!compact && prevLyric && (
              <span className="max-w-[88%] truncate rounded-md bg-black/45 px-2 py-0.5 text-[11px] font-semibold text-white/55 backdrop-blur-sm">
                {prevLyric.text}
              </span>
            )}
            <span
              className="max-w-[96%] rounded-xl border px-3.5 py-1.5 font-extrabold leading-tight backdrop-blur-sm sm:px-5 sm:py-2"
              style={{
                color: lyricColor,
                background: 'rgba(0, 0, 0, 0.74)',
                borderColor: `color-mix(in srgb, ${lyricColor} 55%, transparent)`,
                boxShadow: `0 0 32px -8px ${lyricColor}, 0 6px 28px rgba(0,0,0,0.8)`,
                textShadow: `0 0 24px color-mix(in srgb, ${lyricColor} 75%, transparent), 0 2px 4px rgba(0,0,0,0.98)`,
                // Testo scorrevole gigante personalizzabile (lyricScale 0.6..3).
                fontSize: `clamp(11px, ${Math.round((compact ? 13 : fullscreen ? 34 : 19) * lyricScale)}px, 9vw)`,
              }}
            >
              {activeLyric?.text ?? (lyricIdx < 0 ? '♪ Intro' : current.title)}
            </span>
            {!compact && nextLyric && (
              <span
                className={`max-w-[88%] truncate rounded-md bg-black/45 px-2 py-0.5 font-semibold text-white/65 backdrop-blur-sm ${
                  fullscreen ? 'text-lg' : 'text-[12px]'
                }`}
              >
                {nextLyric.text}
              </span>
            )}
          </div>
        )}

        {/* Overlay count-in 3·2·1 */}
        {countIn !== null && (
          <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/55 backdrop-blur-[2px]">
            <span className="text-[10px] font-extrabold tracking-[0.35em] text-white/60">COUNT-IN</span>
            <div
              key={countIn}
              className="flex h-28 w-28 items-center justify-center rounded-full border-4 font-display text-[72px] font-black leading-none"
              style={{
                borderColor: 'rgb(var(--neon-amber))',
                color: 'rgb(var(--neon-amber))',
                background: 'rgba(0,0,0,0.55)',
                boxShadow: '0 0 48px -8px rgb(var(--neon-amber)), inset 0 0 30px -10px rgb(var(--neon-amber))',
                animation: 'countInPop 600ms ease-out',
              }}
            >
              {countIn}
            </div>
            <span className="text-[9px] font-bold tracking-widest text-white/45">PREPARATI A CANTARE…</span>
          </div>
        )}

        {/* Indicatore pubblico live */}
        {crowdFx && (
          <div className="pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded-full border border-white/20 bg-black/65 px-3 py-1 text-[10px] font-extrabold tracking-widest backdrop-blur-sm"
            style={{
              color: crowdFx === 'ovation' ? '#ffd700' : '#39ff14',
              boxShadow: `0 0 18px -6px ${crowdFx === 'ovation' ? '#ffd700' : '#39ff14'}`,
            }}
          >
            {crowdFx === 'ovation' ? '🎉 OVAZIONE DEL PUBBLICO' : '👏 APPLAUSI DEL PUBBLICO'}
          </div>
        )}

        {/* Errore media */}
        {mediaError && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/75 p-4">
            <div className="max-w-sm rounded-lg border border-neon-red/40 bg-neon-red/10 px-4 py-3 text-center">
              <p className="text-[11px] font-semibold text-neon-red">{mediaError}</p>
              <button
                type="button"
                onClick={() => setMediaError(null)}
                className="mt-2 rounded bg-white/10 px-2 py-1 text-[9px] font-bold tracking-wider text-white/70 hover:bg-white/20"
              >
                CHIUDI
              </button>
            </div>
          </div>
        )}

        {/* Pulsante play centrale quando in pausa */}
        {current && !playing && current.mediaKind !== 'youtube' && !mediaError && (
          <button
            type="button"
            onClick={() => void togglePlay()}
            aria-label="Play"
            className={`absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border backdrop-blur-sm transition hover:scale-105 ${
              compact ? 'h-9 w-9' : 'h-14 w-14'
            }`}
            style={{
              borderColor: 'var(--deck-b)',
              background: 'color-mix(in srgb, var(--deck-b) 18%, rgba(0,0,0,0.65))',
              color: 'var(--deck-b)',
              boxShadow: '0 0 24px -4px var(--deck-b)',
            }}
          >
            <svg width={compact ? 14 : 22} height={compact ? 14 : 22} viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 4l14 8-14 8z" />
            </svg>
          </button>
        )}
      </div>

      {!hideControls && controlDeck}
    </div>
  );
};

export const KaraokePlayer: ForwardRefExoticComponent<KaraokePlayerProps & RefAttributes<KaraokePlayerRef>> = forwardRef(KaraokePlayerInner);
