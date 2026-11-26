import { useEffect, useRef } from 'react';
import { AudioWaveform } from 'lucide-react';
import { cn } from '@/utils/cn';

interface WaveformProps {
  className?: string;
}

export default function Waveform({ className }: WaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId: number;
    const draw = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const barCount = 40;
      const barWidth = width / barCount;
      const time = Date.now() / 1000;

      for (let i = 0; i < barCount; i++) {
        const noise = Math.sin(time * 2 + i) * 0.5 + 0.5;
        const barHeight = height * (0.2 + 0.6 * noise);
        const x = i * barWidth + barWidth * 0.2;
        const y = (height - barHeight) / 2;

        ctx.fillStyle = `rgba(0, 243, 255, ${0.3 + 0.5 * noise})`;
        ctx.fillRect(x, y, barWidth * 0.6, barHeight);
      }

      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);

    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className={cn(
        'relative w-full h-24 bg-black/40 rounded-lg border border-white/10 overflow-hidden',
        className,
      )}
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <AudioWaveform size={16} className="text-white/20" />
        <span className="absolute -bottom-6 text-xs text-white/40 font-mono">FORMA D'ONDA</span>
      </div>
    </div>
  );
}
