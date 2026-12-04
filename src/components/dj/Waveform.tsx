import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { AudioWaveform } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';

interface WaveformProps {
  peaks?: Float32Array;
  duration?: number;
  isPlaying?: boolean;
  position?: number;
  onScrub?: (seconds: number) => void;
  /** Motore audio: usato per non ridisegnare mentre il contesto è sospeso. */
  engine?: DJEngine;
  className?: string;
}

export default function Waveform({
  peaks,
  duration = 0,
  isPlaying = false,
  position = 0,
  onScrub,
  engine,
  className,
}: WaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isPlayingRef = useRef(isPlaying);
  const positionRef = useRef(position);
  const durationRef = useRef(duration);
  const onScrubRef = useRef(onScrub);

  isPlayingRef.current = isPlaying;
  positionRef.current = position;
  durationRef.current = duration;
  onScrubRef.current = onScrub;

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !container || !ctx) return;

    let rafId = 0;

    const draw = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      const dpr = window.devicePixelRatio || 1;
      if (width === 0 || height === 0) {
        // Layout non ancora pronto: continua solo se c'è audio da animare.
        if (isPlayingRef.current) rafId = requestAnimationFrame(draw);
        return;
      }
      // Fermo e senza dati: nessun ridisegno del canvas (niente frame vuoti).
      if ((!peaks || peaks.length === 0) && !isPlayingRef.current) return;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const bars = peaks && peaks.length > 0 ? peaks : new Float32Array(64);
      const barCount = bars.length;
      const gap = 2;
      const step = (width + gap) / barCount;
      const barWidth = Math.max(1, step - gap);
      const mid = height / 2;

      for (let i = 0; i < barCount; i += 1) {
        const amplitude = Math.max(0.04, bars[i] ?? 0);
        const barHeight = Math.max(2, amplitude * height * 0.9);
        const x = i * step + (step - barWidth) / 2;
        const y = mid - barHeight / 2;
        ctx.fillStyle = isPlayingRef.current ? 'rgba(0, 243, 255, 0.55)' : 'rgba(0, 243, 255, 0.28)';
        ctx.fillRect(x, y, barWidth, barHeight);
      }

      const durationValue = durationRef.current;
      if (durationValue > 0) {
        const playheadX = Math.min(Math.max((positionRef.current / durationValue) * width, 0), width);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(playheadX - 1, 0, 2, height);
      }

      // Animazione solo con audio realmente attivo: da fermo un solo frame.
      const running = !engine || engine.isContextRunning();
      if (isPlayingRef.current && running) rafId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, [peaks, isPlaying, engine]);

  const handleScrub = (clientX: number) => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const durationValue = durationRef.current;
    if (!container || !canvas || durationValue <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    onScrubRef.current?.(ratio * durationValue);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    handleScrub(e.clientX);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.buttons === 0) return;
    handleScrub(e.clientX);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative w-full h-24 bg-black/40 rounded-lg border border-white/10 overflow-hidden',
        className,
      )}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      />
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <AudioWaveform size={16} className="text-white/20" />
        <span className="absolute -bottom-6 text-xs text-white/40 font-mono">FORMA D'ONDA</span>
      </div>
    </div>
  );
}
