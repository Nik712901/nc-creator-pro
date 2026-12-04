import { useEffect, useRef, useState } from 'react';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, DeckTrack } from '@/types';

interface WaveformRowProps {
  deckKey: DeckKey;
  accent: string;
  engine: DJEngine;
  track: DeckTrack | null;
  bpm: number;
  isPlaying: boolean;
  loading?: boolean;
  onOpenBpmPoi?: (deckKey: DeckKey) => void;
  onStateChange?: (deckKey: DeckKey, patch: { loopIn: number | null; loopOut: number | null; isLooping: boolean }) => void;
  loopIn?: number | null;
  loopOut?: number | null;
  isLooping?: boolean;
  className?: string;
}

interface BandLane {
  label: string;
  color: string;
  dim: string;
  factor: number;
  phase: number;
  frequency: number;
}

const BANDS: BandLane[] = [
  { label: 'MEL', color: '#22d3ee', dim: 'rgba(34,211,238,0.18)', factor: 0.62, phase: 2.1, frequency: 0.23 },
  { label: 'VOX', color: '#fbbf24', dim: 'rgba(251,191,36,0.17)', factor: 0.8, phase: 1.2, frequency: 0.17 },
  { label: 'BASS', color: '#818cf8', dim: 'rgba(129,140,248,0.18)', factor: 0.98, phase: 0.4, frequency: 0.11 },
];

const SECTIONS = [
  { label: 'INTRO', start: 0, end: 0.12, color: '#38bdf8' },
  { label: 'VERSE', start: 0.12, end: 0.34, color: '#a78bfa' },
  { label: 'BUILDUP', start: 0.34, end: 0.52, color: '#f59e0b' },
  { label: 'DROP', start: 0.52, end: 0.78, color: '#f43f5e' },
  { label: 'OUTRO', start: 0.78, end: 1, color: '#94a3b8' },
];

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function drawSectionMarkers(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  activeSection: string | null,
  loopingSection: string | null,
): void {
  ctx.save();
  ctx.font = '700 8px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const section of SECTIONS) {
    const x = section.start * width;
    const sectionWidth = (section.end - section.start) * width;
    const isActive = activeSection === section.label;
    const isLooping = loopingSection === section.label;

    if (section.start > 0) {
      ctx.strokeStyle = `${section.color}${isActive ? 'cc' : '88'}`;
      ctx.lineWidth = isActive ? 1.5 : 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Evidenzia sezione attiva/loop.
    if (isActive || isLooping) {
      ctx.fillStyle = isLooping ? `${section.color}22` : `${section.color}10`;
      ctx.fillRect(x, 0, sectionWidth, height);
    }

    if (sectionWidth < 44) continue;
    const label = isLooping ? `↻ ${section.label}` : section.label;
    const textWidth = ctx.measureText(label).width;
    const chipWidth = Math.min(sectionWidth - 4, textWidth + 10);
    const chipX = x + sectionWidth / 2 - chipWidth / 2;
    const chipY = 2;

    ctx.fillStyle = isLooping ? 'rgba(0,0,0,0.78)' : 'rgba(0,0,0,0.58)';
    ctx.fillRect(chipX, chipY, chipWidth, 11);
    ctx.strokeStyle = isLooping ? section.color : 'transparent';
    ctx.lineWidth = 1;
    if (isLooping) ctx.strokeRect(chipX + 0.5, chipY + 0.5, chipWidth - 1, 10);
    ctx.fillStyle = section.color;
    ctx.fillText(label, x + sectionWidth / 2, chipY + 6);
  }

  ctx.restore();
}

function getSectionAtRatio(ratio: number) {
  return SECTIONS.find((s) => ratio >= s.start && ratio < s.end) ?? SECTIONS[SECTIONS.length - 1];
}

function getNextSection(ratio: number) {
  const idx = SECTIONS.findIndex((s) => ratio >= s.start && ratio < s.end);
  if (idx < 0) return null;
  return SECTIONS[idx + 1] ?? null;
}

export default function WaveformRow({
  deckKey,
  accent,
  engine,
  track,
  bpm,
  isPlaying,
  loading = false,
  onOpenBpmPoi,
  onStateChange,
  loopIn = null,
  loopOut = null,
  isLooping = false,
  className,
}: WaveformRowProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const loopRef = useRef({ loopIn, loopOut, isLooping });
  loopRef.current = { loopIn, loopOut, isLooping };
  const onStateChangeRef = useRef(onStateChange);
  onStateChangeRef.current = onStateChange;
  const redrawRef = useRef<() => void>(() => {});

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!container || !canvas || !ctx) return;

    let rafId = 0;
    let lastUpdate = 0;

    const draw = (time: number) => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      const dpr = window.devicePixelRatio || 1;
      if (width > 0 && height > 0) {
        if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
          canvas.width = Math.round(width * dpr);
          canvas.height = Math.round(height * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const peaks = engine.getPeaks(deckKey);
        const dur = engine.getDuration(deckKey);
        const pos = engine.getPosition(deckKey);
        const played = dur > 0 ? pos / dur : 0;
        const activeSection = getSectionAtRatio(played)?.label ?? null;
        const looping = loopRef.current;
        let loopingSection: string | null = null;
        if (looping.isLooping && looping.loopIn != null && looping.loopOut != null && dur > 0) {
          const mid = ((looping.loopIn + looping.loopOut) / 2) / dur;
          loopingSection = getSectionAtRatio(mid)?.label ?? null;
        }

        if (peaks.length > 0 && dur > 0) {
          // Alta risoluzione: una barra ogni ~2.5px, non una per pixel.
          const barCount = Math.min(peaks.length, Math.max(48, Math.floor(width / 2.5)));
          const stride = Math.max(1, Math.floor(peaks.length / barCount));
          const step = width / barCount;
          const barWidth = Math.max(1, step - 0.7);
          const laneHeight = height / BANDS.length;

          // Sfondo a corsie: melodia (ciano), voce (oro), basso (blu/viola).
          BANDS.forEach((_band, laneIndex) => {
            const laneTop = laneIndex * laneHeight;
            ctx.fillStyle = laneIndex % 2 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.08)';
            ctx.fillRect(0, laneTop, width, laneHeight);
            ctx.strokeStyle = 'rgba(255,255,255,0.055)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, laneTop + laneHeight);
            ctx.lineTo(width, laneTop + laneHeight);
            ctx.stroke();
          });

          for (let i = 0; i < barCount; i += 1) {
            let peak = 0;
            for (let j = 0; j < stride; j += 1) {
              const value = peaks[i * stride + j] ?? 0;
              if (value > peak) peak = value;
            }
            const amplitude = Math.max(0.035, peak);
            const x = i * step;
            const isPlayed = i / barCount <= played;

            BANDS.forEach((band, laneIndex) => {
              const modulation = 0.55 + 0.45 * Math.abs(Math.sin(i * band.frequency + band.phase));
              const bandAmplitude = Math.max(0.02, amplitude * band.factor * modulation);
              const barHeight = Math.max(1.5, bandAmplitude * laneHeight * 0.88);
              const center = laneIndex * laneHeight + laneHeight / 2;
              ctx.fillStyle = isPlayed ? band.color : band.dim;
              ctx.fillRect(x, center - barHeight / 2, barWidth, barHeight);
            });
          }
        }

        // Marcatori automatici di struttura (cliccabili).
        drawSectionMarkers(ctx, width, height, activeSection, loopingSection);

        // Playhead luminoso.
        const dur2 = engine.getDuration(deckKey);
        const pos2 = engine.getPosition(deckKey);
        const played2 = dur2 > 0 ? pos2 / dur2 : 0;
        const playheadX = Math.min(Math.max(played2 * width, 0), width);
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.fillRect(playheadX - 1, 0, 2, height);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(playheadX - 3, 0, 6, height);
      }

      if (time - lastUpdate > 100) {
        lastUpdate = time;
        setPosition(engine.getPosition(deckKey));
        setDuration(engine.getDuration(deckKey));
      }
      if (isPlayingRef.current && engine.isContextRunning()) {
        rafId = requestAnimationFrame(draw);
      }
    };

    redrawRef.current = () => draw(performance.now());
    draw(performance.now());
    return () => cancelAnimationFrame(rafId);
  }, [engine, deckKey, accent, isPlaying, track?.title]);

  const handleSectionOrScrub = (clientX: number, clientY: number, detail: number, shiftKey: boolean) => {
    const canvas = canvasRef.current;
    const dur = engine.getDuration(deckKey);
    if (!canvas || dur <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    const y = clientY - rect.top;

    // Click sulla fascia marker (in alto) = azione sezione.
    if (y <= 16) {
      const section = getSectionAtRatio(ratio);
      const inSec = section.start * dur;
      const outSec = section.end * dur;
      const looping = loopRef.current;
      const sameLoop =
        looping.isLooping &&
        looping.loopIn != null &&
        looping.loopOut != null &&
        Math.abs(looping.loopIn - inSec) < 0.25 &&
        Math.abs(looping.loopOut - outSec) < 0.25;

      if (sameLoop) {
        // Toggle off loop sezione.
        engine.setLoop(deckKey, null, null, false);
        onStateChangeRef.current?.(deckKey, { loopIn: null, loopOut: null, isLooping: false });
        redrawRef.current();
        return;
      }

      // Doppio click o Shift+click = loop automatico sezione.
      if (detail >= 2 || shiftKey) {
        engine.setLoop(deckKey, inSec, outSec, true);
        onStateChangeRef.current?.(deckKey, { loopIn: inSec, loopOut: outSec, isLooping: true });
        engine.seek(deckKey, inSec);
        setPosition(inSec);
        redrawRef.current();
        return;
      }

      // Click singolo = salto istantaneo alla sezione.
      engine.seek(deckKey, inSec);
      setPosition(inSec);
      redrawRef.current();
      return;
    }

    // Scrub normale.
    engine.seek(deckKey, ratio * dur);
    setPosition(ratio * dur);
    redrawRef.current();
  };

  const durForMeter = duration > 0 ? duration : (track?.duration ?? 0);
  const playedRatio = durForMeter > 0 ? Math.min(Math.max(position / durForMeter, 0), 1) : 0;
  const currentSection = getSectionAtRatio(playedRatio);
  const nextSection = getNextSection(playedRatio);
  const beatSec = 60 / Math.max(1, bpm || 120);
  let sectionMeter = '--';
  if (nextSection && durForMeter > 0) {
    const remainingSec = Math.max(0, nextSection.start * durForMeter - position);
    const remainingBars = Math.max(0, Math.ceil(remainingSec / (beatSec * 4)));
    sectionMeter = `${remainingBars} BARS -> ${nextSection.label}`;
  } else if (durForMeter > 0) {
    const remainingSec = Math.max(0, durForMeter - position);
    const remainingBars = Math.max(0, Math.ceil(remainingSec / (beatSec * 4)));
    sectionMeter = `${remainingBars} BARS -> END`;
  }

  return (
    <div
      className={cn(
        'relative flex items-center gap-2 w-full overflow-hidden rounded-md border border-white/10 bg-black/55',
        className,
      )}
      style={{ borderLeftColor: accent }}
    >
      {/* Blocco sinistro: badge + titolo */}
      <div className="flex items-center gap-2 min-w-0 w-[clamp(96px,16%,180px)] shrink-0 pl-1.5">
        <span
          className="w-5 h-5 rounded flex items-center justify-center text-[11px] font-black text-black shrink-0"
          style={{ background: accent, boxShadow: `0 0 8px ${accent}66` }}
        >
          {deckKey}
        </span>
        <span
          className="flex-1 min-w-0 text-[11px] font-extrabold text-white/80 truncate"
          title={track ? track.title : 'Nessuna traccia'}
        >
          {track ? track.title : 'Nessuna traccia'}
        </span>
      </div>

      {/* Blocco centrale: tre corsie colorate + marcatori di struttura */}
      <div ref={containerRef} className="relative flex-1 min-w-0 h-full overflow-hidden">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full cursor-pointer"
          style={{ touchAction: 'pan-y pinch-zoom' }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            handleSectionOrScrub(e.clientX, e.clientY, e.detail, e.shiftKey);
          }}
          onPointerMove={(e) => {
            if (e.buttons !== 0) {
              // Durante drag mantieni scrub (non triggerare loop sezione).
              const canvas = canvasRef.current;
              const dur = engine.getDuration(deckKey);
              if (!canvas || dur <= 0) return;
              const rect = canvas.getBoundingClientRect();
              const y = e.clientY - rect.top;
              if (y <= 16) return;
              const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
              engine.seek(deckKey, ratio * dur);
              setPosition(ratio * dur);
            }
          }}
          onDoubleClick={(e) => {
            // Doppio click su marker = loop sezione (gestito anche via detail, ma teniamo robusto).
            const canvas = canvasRef.current;
            const dur = engine.getDuration(deckKey);
            if (!canvas || dur <= 0) return;
            const rect = canvas.getBoundingClientRect();
            const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
            const y = e.clientY - rect.top;
            if (y > 16) return;
            const section = getSectionAtRatio(ratio);
            const inSec = section.start * dur;
            const outSec = section.end * dur;
            engine.setLoop(deckKey, inSec, outSec, true);
            onStateChangeRef.current?.(deckKey, { loopIn: inSec, loopOut: outSec, isLooping: true });
            engine.seek(deckKey, inSec);
            setPosition(inSec);
            redrawRef.current();
          }}
        />
        {/* Section Meter: contatore battute alla prossima sezione */}
        <div className="absolute top-[14px] right-1 pointer-events-none z-10">
          <span
            className="px-1 py-[1px] rounded text-[8px] font-black font-mono tracking-wide"
            style={{
              color: currentSection.color,
              background: 'rgba(0,0,0,0.72)',
              border: `1px solid ${currentSection.color}55`,
              textShadow: '0 1px 2px rgba(0,0,0,0.9)',
            }}
            title="Section Meter: battute rimanenti alla prossima sezione (click marker = jump, doppio click/Shift = loop sezione)"
          >
            {sectionMeter}
          </span>
        </div>
        {loading && (
          <span className="absolute inset-0 flex items-center justify-center gap-1.5 text-[10px] font-extrabold text-spatial-cyan uppercase tracking-[0.2em] pointer-events-none bg-black/55">
            <span className="w-2 h-2 rounded-full border border-spatial-cyan border-t-transparent animate-spin" />
            decoding
          </span>
        )}
        {!isPlaying && track && !loading && (
          <span className="absolute inset-0 flex items-center justify-center text-[10px] font-extrabold text-white/25 uppercase tracking-[0.2em] pointer-events-none">
            {deckKey} - ready
          </span>
        )}
      </div>

      {/* Blocco destro: BPM / Key / timer */}
      <div className="wf-digital flex items-center justify-end gap-2 min-w-0 w-[clamp(112px,18%,200px)] shrink-0 pr-1.5 font-mono">
        <div className="flex items-center gap-1 shrink-0 whitespace-nowrap" title={`BPM ${bpm.toFixed(2)}`}>
          <span className="text-[11px] font-extrabold" style={{ color: accent }}>
            {bpm.toFixed(2)}
          </span>
          {onOpenBpmPoi && (
            <button
              type="button"
              onClick={() => onOpenBpmPoi(deckKey)}
              className="wf-poi px-0.5 py-0 rounded text-[6px] font-bold uppercase text-spatial-cyan border border-spatial-cyan/40 bg-spatial-cyan/10 hover:bg-spatial-cyan/20 active:scale-95 transition-all"
              aria-label={`Apri editor BPM e POI del Deck ${deckKey}`}
              title="BPM / POI"
            >
              POI
            </button>
          )}
        </div>
        <div
          className="shrink-0 whitespace-nowrap text-[11px] font-extrabold text-white/80"
          title={`Key ${track?.key ?? '--'}`}
        >
          {track?.key ?? '--'}
        </div>
        <div className="wf-elapsed shrink-0 whitespace-nowrap text-[10px] font-extrabold text-white/70" title="Elapsed / Remain">
          {formatTime(position)} / -{formatTime(Math.max(0, duration - position))}
        </div>
      </div>
    </div>
  );
}
