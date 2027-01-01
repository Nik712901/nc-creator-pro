/**
 * Modalita del mixer centrale oltre al MIXER classico:
 *  - VIDEO  : dual preview Deck A/B + Master Out, transizioni (Double-Window,
 *             Doors, Crossfade, Wipe, Zoom), Video FX (Colorize, Strobe,
 *             Negative, Boom), video crossfader con LINK e POPOUT TV.
 *  - SCRATCH: doppie waveform verticali affiancate + CLONE DECK, BEATLOCK,
 *             MUTE REVERSE.
 *  - MASTER : limiter anti-clipping + SANDBOX (preascolto privato in cuffia).
 */
import { useRef, useState } from 'react';
/* eslint-disable react-hooks/exhaustive-deps */
import { useConsole, ALL_DECK_IDS } from '@/context/ConsoleContext';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { usePolledValue } from '@/hooks/usePolledValue';
import { VuMeter } from '@/components/controls/VuMeter';
import { Fader } from '@/components/controls/Fader';
import { DECK4_ACCENTS } from '@/components/deck/DeckPanel';
import type { DeckId, VideoFx, VideoTransition } from '@/types';

/* ------------------------------------------------------------------ */
/* VIDEO                                                               */
/* ------------------------------------------------------------------ */

const TRANSITIONS: Array<{ id: VideoTransition; label: string }> = [
  { id: 'doubleWindow', label: 'DOUBLE-WINDOW' },
  { id: 'doors', label: 'DOORS' },
  { id: 'crossfade', label: 'CROSSFADE' },
  { id: 'wipe', label: 'WIPE' },
  { id: 'zoom', label: 'ZOOM' },
];

const VIDEO_FX: Array<{ id: VideoFx; label: string }> = [
  { id: 'none', label: 'OFF' },
  { id: 'colorize', label: 'COLORIZE' },
  { id: 'strobe', label: 'STROBE' },
  { id: 'negative', label: 'NEGATIVE' },
  { id: 'boom', label: 'BOOM' },
];

interface PreviewState {
  level: number;
  bass: number;
  beat: number;
}

/** Disegna un preview deck (visualizer reattivo) su un canvas. */
function drawDeckPreview(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: PreviewState,
  accent: string,
  elapsed: number,
  hasTrack: boolean,
): void {
  const t = elapsed / 1000;
  // Sfondo
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, 'rgba(8,10,16,0.95)');
  bg.addColorStop(1, 'rgba(3,4,8,0.95)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  if (!hasTrack) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.font = '9px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NESSUN SEGNALE', width / 2, height / 2);
    ctx.textAlign = 'left';
    return;
  }

  // Barre spectrum simulate guidate dal livello del deck.
  const bars = 24;
  const gap = 2;
  const barW = (width - gap * (bars + 1)) / bars;
  for (let i = 0; i < bars; i += 1) {
    const wave = 0.5 + 0.5 * Math.sin(t * 3 + i * 0.55);
    const energy = (wave * 0.6 + state.level * 0.6) * (0.3 + state.bass * 0.7);
    const h = Math.max(2, energy * height * 0.72);
    const x = gap + i * (barW + gap);
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.35 + energy * 0.6;
    ctx.fillRect(x, height - h - 4, barW, h);
    ctx.globalAlpha = 0.18;
    ctx.fillRect(x, 4, barW, h * 0.4);
    ctx.globalAlpha = 1;
  }

  // Alone centrale sul beat.
  if (state.beat > 0.03) {
    const glow = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, width * 0.5);
    glow.addColorStop(0, `${accent}${Math.round(Math.min(120, state.beat * 160)).toString(16).padStart(2, '0')}`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }
}

/** Applica i Video FX al contenuto appena disegnato. */
function applyVideoFx(ctx: CanvasRenderingContext2D, width: number, height: number, fx: VideoFx, beat: number, elapsed: number): void {
  if (fx === 'none') return;
  if (fx === 'negative') {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'difference';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
    return;
  }
  if (fx === 'colorize') {
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = 'rgba(255,0,153,0.28)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }
  if (fx === 'strobe') {
    const flash = Math.sin(elapsed / 60) > 0.4 ? 0.35 : 0;
    if (flash > 0 || beat > 0.6) {
      ctx.save();
      ctx.fillStyle = `rgba(255,255,255,${Math.max(flash, beat > 0.6 ? 0.22 : 0)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    return;
  }
  if (fx === 'boom') {
    if (beat > 0.05) {
      ctx.save();
      ctx.strokeStyle = `rgba(255,40,40,${Math.min(0.8, beat)})`;
      ctx.lineWidth = 3 + beat * 8;
      ctx.strokeRect(4, 4, width - 8, height - 8);
      ctx.restore();
    }
  }
}

/** Accenti fissi dei preview video (Deck 1 verde / Deck 2 rosso). */
const PREV_A = '#39ff14';
const PREV_B = '#ff3131';

export function VideoMixer({ className }: { className?: string }) {
  const { engine, decks, videoTransition, setVideoTransition, videoFx, setVideoFx, videoCrossfader, setVideoCrossfader, videoLink, toggleVideoLink } =
    useConsole();
  const aRef = useRef<HTMLCanvasElement>(null);
  const bRef = useRef<HTMLCanvasElement>(null);
  const mRef = useRef<HTMLCanvasElement>(null);

  useAnimationFrame((delta, elapsed) => {
    void delta;
    const reactA = engine.getDeckReactivity('A');
    const reactB = engine.getDeckReactivity('B');
    const hasA = decks.A.track !== null;
    const hasB = decks.B.track !== null;

    // Preview A
    const aCanvas = aRef.current;
    if (aCanvas) {
      const ctx = aCanvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = aCanvas.clientWidth;
        const h = aCanvas.clientHeight;
        if (w > 0 && h > 0) {
          if (aCanvas.width !== Math.round(w * dpr) || aCanvas.height !== Math.round(h * dpr)) {
            aCanvas.width = Math.round(w * dpr);
            aCanvas.height = Math.round(h * dpr);
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          drawDeckPreview(ctx, w, h, reactA, PREV_A, elapsed, hasA);
        }
      }
    }

    // Preview B
    const bCanvas = bRef.current;
    if (bCanvas) {
      const ctx = bCanvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = bCanvas.clientWidth;
        const h = bCanvas.clientHeight;
        if (w > 0 && h > 0) {
          if (bCanvas.width !== Math.round(w * dpr) || bCanvas.height !== Math.round(h * dpr)) {
            bCanvas.width = Math.round(w * dpr);
            bCanvas.height = Math.round(h * dpr);
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          drawDeckPreview(ctx, w, h, reactB, PREV_B, elapsed, hasB);
        }
      }
    }

    // Master Out: transizione + FX.
    const mCanvas = mRef.current;
    if (mCanvas) {
      const ctx = mCanvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = mCanvas.clientWidth;
        const h = mCanvas.clientHeight;
        if (w > 0 && h > 0) {
          if (mCanvas.width !== Math.round(w * dpr) || mCanvas.height !== Math.round(h * dpr)) {
            mCanvas.width = Math.round(w * dpr);
            mCanvas.height = Math.round(h * dpr);
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = '#04050a';
          ctx.fillRect(0, 0, w, h);
          const t = (videoCrossfader + 1) / 2; // 0 = A, 1 = B
          drawTransition(ctx, w, h, t, videoTransition, reactA, reactB, elapsed, hasA, hasB);
          applyVideoFx(ctx, w, h, videoFx, Math.max(reactA.beat, reactB.beat), elapsed);
        }
      }
    }
  });

  return (
    <div className={`flex min-h-0 flex-col gap-2 ${className ?? ''}`}>
      {/* Dual preview */}
      <div className="grid shrink-0 grid-cols-2 gap-1.5">
        <div className="relative overflow-hidden rounded-lg border border-white/10">
          <canvas ref={aRef} className="block h-24 w-full" />
          <span className="absolute left-1.5 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[8px] font-extrabold tracking-widest" style={{ color: 'var(--deck4-1)' }}>
            DECK A
          </span>
        </div>
        <div className="relative overflow-hidden rounded-lg border border-white/10">
          <canvas ref={bRef} className="block h-24 w-full" />
          <span className="absolute left-1.5 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[8px] font-extrabold tracking-widest" style={{ color: 'var(--deck4-2)' }}>
            DECK B
          </span>
        </div>
      </div>

      {/* Master out */}
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg border border-white/15">
        <canvas ref={mRef} className="block h-full min-h-24 w-full" />
        <span className="absolute left-1.5 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[8px] font-extrabold tracking-widest text-white/80">
          MASTER OUT
        </span>
        <button
          type="button"
          onClick={() => openVideoTv()}
          title="POPOUT TV: schermo esterno"
          className="absolute right-1.5 top-1 rounded border border-white/20 bg-black/60 px-1.5 py-0.5 text-[8px] font-extrabold tracking-widest text-white/70 transition hover:text-white"
        >
          POPOUT TV
        </button>
      </div>

      {/* Transizioni */}
      <div className="shrink-0">
        <div className="label-micro mb-1">TRANSIZIONI</div>
        <div className="grid grid-cols-5 gap-1">
          {TRANSITIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setVideoTransition(item.id)}
              aria-pressed={videoTransition === item.id}
              className="rounded border px-0.5 py-1 text-[7.5px] font-extrabold tracking-wide transition"
              style={
                videoTransition === item.id
                  ? { background: 'var(--deck-a)', borderColor: 'var(--deck-a)', color: 'var(--on-accent)' }
                  : { borderColor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.55)' }
              }
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Video FX */}
      <div className="shrink-0">
        <div className="label-micro mb-1">VIDEO FX</div>
        <div className="grid grid-cols-5 gap-1">
          {VIDEO_FX.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setVideoFx(item.id)}
              aria-pressed={videoFx === item.id}
              className="rounded border px-0.5 py-1 text-[7.5px] font-extrabold tracking-wide transition"
              style={
                videoFx === item.id
                  ? { background: 'var(--deck-b)', borderColor: 'var(--deck-b)', color: 'var(--on-accent)' }
                  : { borderColor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.55)' }
              }
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Video crossfader + LINK */}
      <div className="shrink-0 rounded-lg border border-white/10 bg-black/25 px-2 py-1.5">
        <div className="mb-1 flex items-center justify-between">
          <span className="label-micro">VIDEO CROSSFADER</span>
          <button
            type="button"
            onClick={toggleVideoLink}
            aria-pressed={videoLink}
            title="LINK: il video crossfader segue il crossfader audio"
            className="rounded border px-1.5 py-0.5 text-[8px] font-extrabold tracking-widest transition"
            style={
              videoLink
                ? { background: 'var(--deck-a)', borderColor: 'var(--deck-a)', color: 'var(--on-accent)' }
                : { borderColor: 'rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.55)' }
            }
          >
            LINK {videoLink ? 'ON' : 'OFF'}
          </button>
        </div>
        <input
          type="range"
          min={-1}
          max={1}
          step={0.01}
          value={videoCrossfader}
          onChange={(event) => setVideoCrossfader(Number(event.target.value))}
          onDoubleClick={() => setVideoCrossfader(0)}
          className="h-1.5 w-full cursor-ew-resize"
          aria-label="Video crossfader"
        />
        <div className="mt-0.5 flex justify-between text-[8px] font-bold text-white/40">
          <span style={{ color: 'var(--deck4-1)' }}>A</span>
          <span>B</span>
        </div>
      </div>
    </div>
  );
}

/** Disegna la transizione video sul Master Out. */
function drawTransition(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  transition: VideoTransition,
  reactA: PreviewState,
  reactB: PreviewState,
  elapsed: number,
  hasA: boolean,
  hasB: boolean,
): void {
  if (transition === 'doubleWindow') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width / 2 - 1, height);
    ctx.clip();
    drawDeckPreview(ctx, width / 2, height, reactA, '#39ff14', elapsed, hasA);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(width / 2 + 1, 0, width / 2 - 1, height);
    ctx.clip();
    ctx.translate(width / 2, 0);
    drawDeckPreview(ctx, width / 2, height, reactB, '#ff3131', elapsed, hasB);
    ctx.restore();
    return;
  }
  if (transition === 'doors') {
    const half = width / 2;
    const openA = half * (1 - t);
    const openB = half * t;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, openA, height);
    ctx.clip();
    drawDeckPreview(ctx, half, height, reactA, '#39ff14', elapsed, hasA);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(width - openB, 0, openB, height);
    ctx.clip();
    ctx.translate(width - half, 0);
    drawDeckPreview(ctx, half, height, reactB, '#ff3131', elapsed, hasB);
    ctx.restore();
    return;
  }
  if (transition === 'wipe') {
    drawDeckPreview(ctx, width, height, reactA, '#39ff14', elapsed, hasA);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width * t, height);
    ctx.clip();
    drawDeckPreview(ctx, width, height, reactB, '#ff3131', elapsed, hasB);
    ctx.restore();
    return;
  }
  if (transition === 'zoom') {
    const scaleA = 1 + t * 0.35;
    const scaleB = 1.35 - t * 0.35;
    ctx.save();
    ctx.globalAlpha = 1 - t * 0.6;
    ctx.translate(width / 2, height / 2);
    ctx.scale(scaleA, scaleA);
    ctx.translate(-width / 2, -height / 2);
    drawDeckPreview(ctx, width, height, reactA, '#39ff14', elapsed, hasA);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = t * 0.85;
    ctx.translate(width / 2, height / 2);
    ctx.scale(scaleB, scaleB);
    ctx.translate(-width / 2, -height / 2);
    drawDeckPreview(ctx, width, height, reactB, '#ff3131', elapsed, hasB);
    ctx.restore();
    return;
  }
  // crossfade
  ctx.save();
  ctx.globalAlpha = 1 - t;
  drawDeckPreview(ctx, width, height, reactA, '#39ff14', elapsed, hasA);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = t;
  drawDeckPreview(ctx, width, height, reactB, '#ff3131', elapsed, hasB);
  ctx.restore();
}

let videoTvWindow: Window | null = null;

/**
 * Popup TV esterno (schermo esterno): apre la pagina standalone #video-tv
 * della stessa app (allowlist in electron/main.cjs).
 */
function openVideoTv(): void {
  if (videoTvWindow && !videoTvWindow.closed) {
    videoTvWindow.focus();
    return;
  }
  try {
    const url = new URL(window.location.href);
    url.hash = '#video-tv';
    const win = window.open(url.toString(), 'nc-video-tv', 'popup=yes,width=960,height=540,menubar=no,toolbar=no');
    if (win) videoTvWindow = win;
  } catch {
    // popup bloccato dal browser
  }
}

/* ------------------------------------------------------------------ */
/* SCRATCH                                                             */
/* ------------------------------------------------------------------ */

export function ScratchMixer({ className }: { className?: string }) {
  const { engine, decks, cloneDeck, scratchBeatlock, setScratchBeatlock, scratchMuteReverse, setScratchMuteReverse } = useConsole();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cloneFrom, setCloneFrom] = useState<DeckId>('A');
  const [cloneTo, setCloneTo] = useState<DeckId>('C');

  useAnimationFrame(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#04060a';
    ctx.fillRect(0, 0, width, height);

    // Playhead centrale.
    const centerY = height / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    ctx.lineTo(width, centerY);
    ctx.stroke();

    const windowSeconds = 10;
    const ids: DeckId[] = ['A', 'B'];
    ids.forEach((id, index) => {
      const key = id as 'A' | 'B';
      const centerX = (width / ids.length) * (index + 0.5);
      const accent = DECK4_ACCENTS[id];
      const peaks = engine.getPeaks(key);
      const duration = engine.getDuration(key);
      const position = engine.getPosition(key);

      ctx.strokeStyle = `${accent}22`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(centerX, 0);
      ctx.lineTo(centerX, height);
      ctx.stroke();

      if (peaks.length === 0 || duration <= 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.font = '9px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`DECK ${id}`, centerX, centerY);
        ctx.textAlign = 'left';
        return;
      }

      const maxAmp = (width / ids.length) * 0.42;
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 5;
      const step = 2;
      for (let y = 0; y < height; y += step) {
        const t = position - windowSeconds / 2 + (y / height) * windowSeconds;
        if (t < 0 || t > duration) continue;
        const peakIndex = (t / duration) * peaks.length;
        const i0 = Math.floor(peakIndex);
        const i1 = Math.min(peaks.length - 1, i0 + 1);
        const frac = peakIndex - i0;
        const amplitude = peaks[i0] * (1 - frac) + peaks[Math.min(peaks.length - 1, i1)] * frac;
        const amp = Math.max(1, amplitude * maxAmp);
        ctx.fillRect(centerX - amp, y, amp * 2, step);
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = accent;
      ctx.font = 'bold 9px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`DECK ${id}`, centerX, 12);
      ctx.textAlign = 'left';
    });
  });

  return (
    <div className={`flex min-h-0 flex-col gap-2 ${className ?? ''}`}>
      <div className="label-micro shrink-0">SCRATCH — WAVEFORM VERTICALI DUAL</div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-white/10">
        <canvas ref={canvasRef} className="block h-full min-h-32 w-full" />
      </div>

      {/* CLONE DECK */}
      <div className="shrink-0 rounded-lg border border-white/10 bg-black/25 p-2">
        <div className="label-micro mb-1">CLONE DECK</div>
        <div className="flex items-center gap-1.5">
          <select
            value={cloneFrom}
            onChange={(event) => setCloneFrom(event.target.value as DeckId)}
            aria-label="Deck sorgente"
            className="h-7 rounded border border-white/15 bg-black/40 px-1 text-[9px] font-bold text-white/75 outline-none"
          >
            {ALL_DECK_IDS.map((id) => (
              <option key={id} value={id}>
                DA {id}
              </option>
            ))}
          </select>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-white/40">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
          <select
            value={cloneTo}
            onChange={(event) => setCloneTo(event.target.value as DeckId)}
            aria-label="Deck destinazione"
            className="h-7 rounded border border-white/15 bg-black/40 px-1 text-[9px] font-bold text-white/75 outline-none"
          >
            {ALL_DECK_IDS.map((id) => (
              <option key={id} value={id}>
                SU {id}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void cloneDeck(cloneFrom, cloneTo)}
            disabled={!decks[cloneFrom].track || cloneFrom === cloneTo}
            className="tbtn h-7 flex-1 px-2 text-[9px] font-extrabold tracking-wider disabled:opacity-30"
            style={{ color: 'var(--deck-a)' }}
          >
            CLONE
          </button>
        </div>
      </div>

      {/* BEATLOCK + MUTE REVERSE */}
      <div className="grid shrink-0 grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => setScratchBeatlock(!scratchBeatlock)}
          aria-pressed={scratchBeatlock}
          title="BEATLOCK: mantiene il beat agganciato durante lo scratch"
          className="tbtn px-2 py-2 text-[9.5px] font-extrabold tracking-widest"
          style={
            scratchBeatlock
              ? { background: 'color-mix(in srgb, var(--deck-a) 18%, transparent)', borderColor: 'var(--deck-a)', color: 'var(--deck-a)' }
              : undefined
          }
        >
          BEATLOCK {scratchBeatlock ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => setScratchMuteReverse(!scratchMuteReverse)}
          aria-pressed={scratchMuteReverse}
          title="MUTE REVERSE: silenzia il reverse durante lo scratch"
          className="tbtn px-2 py-2 text-[9.5px] font-extrabold tracking-widest"
          style={
            scratchMuteReverse
              ? { background: 'color-mix(in srgb, var(--deck-b) 18%, transparent)', borderColor: 'var(--deck-b)', color: 'var(--deck-b)' }
              : undefined
          }
        >
          MUTE REVERSE {scratchMuteReverse ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* MASTER                                                              */
/* ------------------------------------------------------------------ */

export function MasterMixer({ className }: { className?: string }) {
  const { engine, sandbox, toggleSandbox, limiterEnabled, toggleLimiter, masterVolume, setMasterVolume } = useConsole();
  const clip = usePolledValue(() => engine.getMasterLevel() > 0.97, 90);

  return (
    <div className={`flex min-h-0 flex-1 flex-col gap-2 ${className ?? ''}`}>
      <div className="label-micro shrink-0">MASTER — LIMITER & SANDBOX</div>

      {/* Limiter anti-clipping */}
      <div className="shrink-0 rounded-lg border border-white/10 bg-black/25 p-2">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-extrabold tracking-widest text-white/85">LIMITER ANTI-CLIPPING</div>
            <div className="text-[8.5px] text-white/40">Protege il master dalla saturazione (brickwall)</div>
          </div>
          <button
            type="button"
            onClick={toggleLimiter}
            aria-pressed={limiterEnabled}
            className="tbtn px-3 py-2 text-[10px] font-extrabold tracking-widest"
            style={
              limiterEnabled
                ? { background: 'color-mix(in srgb, var(--deck-a) 18%, transparent)', borderColor: 'var(--deck-a)', color: 'var(--deck-a)' }
                : undefined
            }
          >
            {limiterEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="label-micro text-[8px]">CLIP</span>
          <span
            className="h-2.5 w-2.5 rounded-full transition"
            style={{
              background: clip ? 'rgb(var(--neon-red))' : 'rgba(255,255,255,0.08)',
              boxShadow: clip ? '0 0 10px rgb(var(--neon-red))' : 'none',
            }}
          />
          {clip && <span className="text-[8.5px] font-bold text-neon-red">OVER!</span>}
        </div>
      </div>

      {/* VU master + volume: 8 segmenti L/R ben visibili + fader >= 100px */}
      <div className="flex min-h-[120px] flex-1 items-stretch gap-2 rounded-lg border border-white/10 bg-black/25 p-2">
        <div className="flex min-h-[104px] flex-1 items-stretch justify-center gap-2">
          <VuMeter getLevel={() => engine.getMasterStereoLevel().left} segments={8} label="L" className="min-h-[104px]" />
          <VuMeter getLevel={() => engine.getMasterStereoLevel().right} segments={8} label="R" className="min-h-[104px]" />
        </div>
        <div className="h-full min-h-[104px] w-14">
          <Fader
            label="MASTER"
            value={masterVolume}
            min={0}
            max={100}
            defaultValue={85}
            accent="var(--deck-a)"
            format={(v) => `${Math.round(v)}`}
            onChange={setMasterVolume}
          />
        </div>
      </div>

      {/* SANDBOX preascolto privato */}
      <button
        type="button"
        onClick={toggleSandbox}
        aria-pressed={sandbox}
        title="SANDBOX MODE: preascolto privato in cuffia — la stanza e la registrazione restano mute"
        className={`shrink-0 rounded-lg border px-3 py-2.5 text-[10px] font-extrabold tracking-widest transition ${sandbox ? 'fluo-pulse' : ''}`}
        style={
          sandbox
            ? {
                background: 'var(--deck-a)',
                borderColor: 'var(--deck-a)',
                color: 'var(--on-accent)',
                boxShadow: '0 0 16px -3px var(--deck-a)',
              }
            : {
                background: 'color-mix(in srgb, var(--deck-a) 7%, transparent)',
                borderColor: 'color-mix(in srgb, var(--deck-a) 30%, transparent)',
                color: 'var(--deck-a)',
              }
        }
      >
        SANDBOX MODE — PREASCOLTO PRIVATO {sandbox ? 'ON' : 'OFF'}
      </button>
    </div>
  );
}