import { useEffect, useRef, useState } from 'react';
import { Play, Pause, CircleDot, Repeat } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, DeckTrack, ProDeckState } from '@/types';

interface MiniDeckProps {
  deckKey: DeckKey;
  accent: string;
  engine: DJEngine;
  state: ProDeckState;
  track: DeckTrack | null;
  bpm: number;
  onStateChange: (deckKey: DeckKey, patch: Partial<ProDeckState>) => void;
  onSync: (deckKey: DeckKey) => void;
  onPhraseSync?: (deckKey: DeckKey) => void;
  className?: string;
}

export default function MiniDeck({
  deckKey,
  accent,
  engine,
  state,
  track,
  bpm,
  onStateChange,
  onSync,
  onPhraseSync,
  className,
}: MiniDeckProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [progress, setProgress] = useState(0);
  const isPlayingRef = useRef(state.isPlaying);
  isPlayingRef.current = state.isPlaying;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!container || !canvas || !ctx) return;

    let rafId = 0;
    let last = 0;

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

        if (peaks.length > 0 && dur > 0) {
          const barCount = Math.min(peaks.length, Math.max(20, Math.floor(width / 3)));
          const stride = Math.max(1, Math.floor(peaks.length / barCount));
          const step = width / barCount;
          const barWidth = Math.max(1, step - 1);
          const mid = height / 2;
          for (let i = 0; i < barCount; i += 1) {
            let peak = 0;
            for (let j = 0; j < stride; j += 1) {
              const value = peaks[i * stride + j] ?? 0;
              if (value > peak) peak = value;
            }
            const barHeight = Math.max(1.5, Math.max(0.05, peak) * height * 0.85);
            ctx.fillStyle = i / barCount <= played ? accent : 'rgba(255,255,255,0.15)';
            ctx.fillRect(i * step, mid - barHeight / 2, barWidth, barHeight);
          }
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fillRect(Math.min(played * width, width) - 1, 0, 2, height);
        } else {
          ctx.strokeStyle = 'rgba(255,255,255,0.1)';
          ctx.beginPath();
          ctx.moveTo(0, height / 2);
          ctx.lineTo(width, height / 2);
          ctx.stroke();
        }

        if (
          isPlayingRef.current &&
          engine.isContextRunning() &&
          time - last > 200
        ) {
          last = time;
          setProgress(played);
        }
      }
      if (isPlayingRef.current && engine.isContextRunning()) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw(performance.now());
    return () => cancelAnimationFrame(rafId);
  }, [engine, deckKey, accent, state.isPlaying, track?.title]);

  const startPlayback = async (seconds: number) => {
    if (engine.getDuration(deckKey) <= 0) return false;
    engine.seek(deckKey, seconds);
    const started = await engine.play(deckKey);
    if (started) onStateChange(deckKey, { isPlaying: true, isCue: false });
    return started;
  };

  const handlePlayPause = () => {
    if (state.isPlaying) {
      engine.pause(deckKey);
      onStateChange(deckKey, { isPlaying: false });
    } else {
      void startPlayback(engine.getPosition(deckKey));
    }
  };

  const handleCue = () => {
    if (!state.isCue) {
      const cuePoint = engine.getPosition(deckKey);
      engine.setCuePoint(deckKey, cuePoint);
      onStateChange(deckKey, { isCue: true, cueOffset: cuePoint });
      if (!state.isPlaying && engine.getDuration(deckKey) > 0) {
        void startPlayback(cuePoint);
      }
    } else {
      onStateChange(deckKey, { isCue: false });
      if (state.isPlaying) {
        engine.seek(deckKey, engine.getCuePoint(deckKey));
      }
    }
  };

  const handleScrub = (clientX: number) => {
    const container = containerRef.current;
    const dur = engine.getDuration(deckKey);
    if (!container || dur <= 0) return;
    const rect = container.getBoundingClientRect();
    const ratio = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    engine.seek(deckKey, ratio * dur);
    setProgress(ratio);
  };

  const handleLoop = () => {
    const pos = engine.getPosition(deckKey);
    if (state.isLooping) {
      onStateChange(deckKey, { isLooping: false });
      engine.setLoop(deckKey, state.loopIn, state.loopOut, false);
      return;
    }
    const loopIn = state.loopIn ?? pos;
    const loopOut = Math.max(engine.getPosition(deckKey), loopIn + 0.5);
    onStateChange(deckKey, { loopIn, loopOut, isLooping: true });
    engine.setLoop(deckKey, loopIn, loopOut, true);
  };

  return (
    <div className={cn('deck-slot flex items-center gap-2 p-2', className)}>
      <div className="flex flex-col items-center gap-0.5 w-16 shrink-0">
        <span
          className="w-5 h-5 rounded flex items-center justify-center text-xs font-black text-black"
          style={{ background: accent, boxShadow: `0 0 8px ${accent}66` }}
        >
          {deckKey}
        </span>
        <span className="text-xs font-extrabold text-white/40 truncate w-full text-center leading-none">
          {track?.title ?? 'Nessuna traccia'}
        </span>
        <span className="text-xs font-mono font-extrabold leading-none" style={{ color: accent }}>
          {bpm.toFixed(2)}
        </span>
      </div>

      <div
        ref={containerRef}
        className="relative flex-1 h-10 min-w-0 rounded border border-white/10 bg-black/40 overflow-hidden touch-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          handleScrub(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.buttons !== 0) handleScrub(e.clientX);
        }}
      >
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={handleCue}
          className={cn(
            'hw-press w-8 h-8 rounded-md flex flex-col items-center justify-center text-xs font-extrabold border active:scale-95 transition-all',
            state.isCue
              ? 'text-amber-300 border-amber-400/50 bg-amber-500/15'
              : 'text-white/60 border-white/10 bg-white/5',
          )}
          aria-label="Cue"
        >
          <CircleDot size={12} />
          CUE
        </button>
        <button
          type="button"
          onClick={handlePlayPause}
          className={cn(
            'hw-press w-9 h-9 rounded-md flex items-center justify-center border-2 active:scale-95 transition-all',
            state.isPlaying
              ? 'bg-red-950/80 border-red-500/70 text-red-300'
              : 'bg-slate-900 border-spatial-cyan/60 text-spatial-cyan',
          )}
          aria-label={state.isPlaying ? 'Pause' : 'Play'}
        >
          {state.isPlaying ? <Pause size={13} /> : <Play size={13} />}
        </button>
                <div className="flex flex-col gap-0.5 h-8">
          <button
            type="button"
            onClick={() => onSync(deckKey)}
            className="hw-press w-8 flex-1 min-h-0 rounded-[4px] flex items-center justify-center text-[8px] font-extrabold border border-white/10 bg-white/5 text-white/60 active:scale-95 transition-all leading-none"
            aria-label="Sync"
            title="SYNC"
          >
            SYNC
          </button>
          <button
            type="button"
            onClick={() => onPhraseSync?.(deckKey)}
            className="hw-press w-8 flex-1 min-h-0 rounded-[4px] flex items-center justify-center text-[6px] font-extrabold border border-fuchsia-400/25 bg-fuchsia-500/10 text-fuchsia-200/80 active:scale-95 transition-all leading-none"
            aria-label="Phrase Sync"
            title="PHRASE SYNC"
          >
            PHRASE
          </button>
        </div>
        <button
          type="button"
          onClick={handleLoop}
          className="hw-press w-8 h-8 rounded-md flex flex-col items-center justify-center text-xs font-extrabold border border-white/10 bg-white/5 text-white/60 active:scale-95 transition-all"
          aria-label="Loop"
        >
          <Repeat size={12} />
          LOOP
        </button>
      </div>

      <div className="w-10 shrink-0 text-right">
        <span className="text-xs font-extrabold font-mono text-white/40">{Math.round(progress * 100)}%</span>
      </div>
    </div>
  );
}
