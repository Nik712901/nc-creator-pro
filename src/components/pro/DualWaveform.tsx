import { useEffect, useRef } from 'react';
import { FolderOpen } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, DeckTrack, ProDeckState } from '@/types';

interface DualWaveformProps {
  engine: DJEngine;
  deckKeys: DeckKey[];
  tracks: Record<DeckKey, DeckTrack | null>;
  states: Record<DeckKey, ProDeckState>;
  bpmFor: (deckKey: DeckKey) => number;
  onOpenBrowser?: () => void;
  onOpenEQ?: () => void;
  onOpenVocal?: () => void;
  className?: string;
}

const ACCENTS: Record<DeckKey, string> = {
  A: '#00f3ff',
  B: '#bc13fe',
  C: '#10b981',
  D: '#f59e0b',
};

export default function DualWaveform({
  engine,
  deckKeys,
  tracks,
  states,
  bpmFor,
  onOpenBrowser,
  onOpenEQ,
  onOpenVocal,
  className,
}: DualWaveformProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [first, second] = deckKeys;

  // Animazione solo quando almeno uno dei deck visualizzati sta suonando
  // e l'AudioContext è realmente attivo (non 'suspended').
  const anyPlaying =
    (first ? Boolean(states[first]?.isPlaying) : false) ||
    (second ? Boolean(states[second]?.isPlaying) : false);
  const anyPlayingRef = useRef(anyPlaying);
  anyPlayingRef.current = anyPlaying;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!container || !canvas || !ctx) return;

    let rafId = 0;
    const draw = () => {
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
        const mid = height / 2;

        const drawDeck = (deckKey: DeckKey, alpha: number, mirror: boolean) => {
          const peaks = engine.getPeaks(deckKey);
          const duration = engine.getDuration(deckKey);
          if (peaks.length === 0 || duration <= 0) return;
          const played = Math.min(Math.max(engine.getPosition(deckKey) / duration, 0), 1);
          const barCount = Math.min(peaks.length, Math.max(40, Math.floor(width / 2.5)));
          const stride = Math.max(1, Math.floor(peaks.length / barCount));
          const step = width / barCount;
          const barWidth = Math.max(1, step - 0.7);
          const accent = ACCENTS[deckKey];

          ctx.save();
          ctx.globalAlpha = alpha;
          for (let i = 0; i < barCount; i += 1) {
            let peak = 0;
            for (let j = 0; j < stride; j += 1) {
              const value = peaks[i * stride + j] ?? 0;
              if (value > peak) peak = value;
            }
            const amplitude = Math.max(0.04, peak) * height * 0.44;
            const x = i * step;
            const isPlayed = i / barCount <= played;
            ctx.fillStyle = isPlayed ? accent : `${accent}44`;
            if (mirror) {
              ctx.fillRect(x, mid - amplitude, barWidth, amplitude);
            } else {
              ctx.fillRect(x, mid, barWidth, amplitude);
            }
          }
          const playheadX = played * width;
          ctx.globalAlpha = 0.95;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(playheadX - 1, 0, 1.5, height);
          ctx.restore();
        };

        if (first) drawDeck(first, 0.92, true);
        if (second) drawDeck(second, 0.72, false);

        // Linea centrale stile mixer.
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, mid);
        ctx.lineTo(width, mid);
        ctx.stroke();
      }
      if (anyPlayingRef.current && engine.isContextRunning()) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, [
    engine,
    first,
    second,
    anyPlaying,
    tracks[first ?? 'A']?.title,
    tracks[second ?? 'A']?.title,
  ]);

  return (
    <div
      className={cn(
        'relative w-full rounded-xl border border-white/12 bg-black/55 overflow-hidden shrink-0',
        'h-[clamp(78px,12vh,132px)]',
        className,
      )}
    >
      <div ref={containerRef} className="absolute inset-0">
        <canvas ref={canvasRef} className="w-full h-full" />
      </div>

      {/* Etichette deck sovrapposte, nessuna sovrapposizione di testo */}
      <div className="absolute inset-x-2 top-1.5 flex items-start justify-between gap-3 pointer-events-none">
        {first && (
          <div className="flex items-center gap-2 min-w-0 max-w-[42%]">
            <span
              className="shrink-0 w-5 h-5 rounded flex items-center justify-center text-xs font-black text-black"
              style={{ background: ACCENTS[first] }}
            >
              {first}
            </span>
            <span className="min-w-0 truncate text-xs font-extrabold text-white/85">
              {tracks[first]?.title ?? 'Nessuna traccia'}
            </span>
            <span className="shrink-0 whitespace-nowrap text-xs font-extrabold font-mono" style={{ color: ACCENTS[first] }}>
              {bpmFor(first).toFixed(2)} • {tracks[first]?.key ?? '--'}
            </span>
          </div>
        )}
        {second && (
          <div className="flex items-center gap-2 min-w-0 max-w-[42%] justify-end ml-auto">
            <span className="shrink-0 whitespace-nowrap text-xs font-extrabold font-mono" style={{ color: ACCENTS[second] }}>
              {bpmFor(second).toFixed(2)} • {tracks[second]?.key ?? '--'}
            </span>
            <span className="min-w-0 truncate text-xs font-extrabold text-white/85 text-right">
              {tracks[second]?.title ?? 'Nessuna traccia'}
            </span>
            <span
              className="shrink-0 w-5 h-5 rounded flex items-center justify-center text-xs font-black text-black"
              style={{ background: ACCENTS[second] }}
            >
              {second}
            </span>
          </div>
        )}
      </div>



      {/* Azioni rapide desktop */}
      <div className="absolute right-2 bottom-1.5 flex items-center gap-1">
        {onOpenEQ && (
          <button
            type="button"
            onClick={onOpenEQ}
            className="min-h-7 px-2 rounded-md border border-white/15 bg-black/60 text-xs font-extrabold uppercase tracking-wider text-white/70 hover:text-white hover:border-spatial-cyan/50 transition-all"
          >
            🎚️ EQ 10
          </button>
        )}
        {onOpenBrowser && (
          <button
            type="button"
            onClick={onOpenBrowser}
            className="min-h-7 px-2 rounded-md border border-white/15 bg-black/60 text-xs font-extrabold uppercase tracking-wider text-white/70 hover:text-white hover:border-spatial-cyan/50 transition-all inline-flex items-center gap-1"
          >
            <FolderOpen size={12} />
            BROWSER
          </button>
        )}
        {onOpenVocal && (
          <button
            type="button"
            onClick={onOpenVocal}
            className="min-h-7 px-2 rounded-md border border-white/15 bg-black/60 text-xs font-extrabold uppercase tracking-wider text-white/70 hover:text-white hover:border-fuchsia-400/50 transition-all inline-flex items-center gap-1"
          >
            🎤 VOCAL & EPIC
          </button>
        )}
      </div>
      <div className="absolute left-2 bottom-1.5 flex items-center gap-1.5 text-xs font-extrabold font-mono text-white/35">
        <span className="inline-flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-spatial-cyan" /> {first ?? 'A'}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-spatial-purple" /> {second ?? 'B'}
        </span>
        <span className="whitespace-nowrap">{states[first ?? 'A']?.isPlaying ? 'PLAYING' : 'STANDBY'}</span>
      </div>
    </div>
  );
}
