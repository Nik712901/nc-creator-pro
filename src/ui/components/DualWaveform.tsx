import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type RefObject } from 'react';
import { useConsole } from '@/ui/store/ConsoleContext';
import type { DeckSide } from '@/ui/types';

const BUCKETS = 512;

function readColor(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const value = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/** Doppia forma d'onda parallela (Deck A sopra, Deck B sotto) con seek al click. */
export default function DualWaveform() {
  const { engine, theme, decks } = useConsole();
  const canvasARef = useRef<HTMLCanvasElement>(null);
  const canvasBRef = useRef<HTMLCanvasElement>(null);
  const colorsRef = useRef<Record<DeckSide, string>>({ A: '#38bdf8', B: '#c084fc' });

  useEffect(() => {
    colorsRef.current = {
      A: readColor('--deck-a', '#38bdf8'),
      B: readColor('--deck-b', '#c084fc'),
    };
  }, [theme]);

  useEffect(() => {
    let raf = 0;
    const sides: Array<{ side: DeckSide; canvasRef: RefObject<HTMLCanvasElement> }> = [
      { side: 'A', canvasRef: canvasARef },
      { side: 'B', canvasRef: canvasBRef },
    ];

    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      sides.forEach(({ side, canvasRef }) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const width = Math.max(1, Math.floor(rect.width * dpr));
        const height = Math.max(1, Math.floor(rect.height * dpr));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, width, height);

        // Griglia tempo
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = Math.max(1, dpr * 0.5);
        for (let i = 1; i < 4; i += 1) {
          const x = Math.round((width * i) / 4) + 0.5;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
        }
        // Linea centrale
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.beginPath();
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.stroke();

        const peaks = engine.getPeaks(side);
        const duration = engine.getDuration(side);
        const position = engine.getPosition(side);
        const color = colorsRef.current[side];
        const progress = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;

        if (peaks.length > 0) {
          const count = Math.min(BUCKETS, peaks.length);
          const step = width / count;
          const barWidth = Math.max(1, step * 0.66);
          for (let i = 0; i < count; i += 1) {
            const peak = peaks[i];
            const amp = Math.max(1, peak * height * 0.84);
            const x = i * step;
            const y = (height - amp) / 2;
            const played = i / count <= progress;
            ctx.globalAlpha = played ? 0.95 : 0.34;
            ctx.fillStyle = color;
            ctx.fillRect(x, y, barWidth, amp);
          }
          ctx.globalAlpha = 1;
        } else {
          // Traccia vuota: linea piatta tratteggiata
          ctx.strokeStyle = 'rgba(255,255,255,0.16)';
          ctx.setLineDash([dpr * 3, dpr * 4]);
          ctx.beginPath();
          ctx.moveTo(0, height / 2);
          ctx.lineTo(width, height / 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (duration > 0) {
          const playX = Math.round(progress * width) + 0.5;
          ctx.shadowColor = color;
          ctx.shadowBlur = dpr * 8;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(1.2, dpr * 1.4);
          ctx.beginPath();
          ctx.moveTo(playX, 0);
          ctx.lineTo(playX, height);
          ctx.stroke();
          ctx.shadowBlur = 0;
        }
      });
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  const seekFromEvent = (side: DeckSide, event: ReactMouseEvent<HTMLDivElement>) => {
    const duration = engine.getDuration(side);
    if (duration <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / Math.max(1, rect.width)));
    engine.seek(side, ratio * duration);
  };

  return (
    <div className="dual-wave">
      {(['A', 'B'] as DeckSide[]).map((side) => (
        <div key={side} className={`wave-row deck-${side.toLowerCase()}`}>
          <div className="wave-row__head">
            <span className="wave-badge">{side}</span>
            <span className="wave-title" title={decks[side].track?.title ?? undefined}>
              {decks[side].track?.title ?? 'Nessuna traccia'}
            </span>
            <span className="wave-time">
              <DeckTimeInline side={side} />
            </span>
          </div>
          <div
            className="wave-canvas-wrap"
            onClick={(event) => seekFromEvent(side, event)}
            role="slider"
            aria-label={`Waveform Deck ${side}`}
            title="Click per spostare la riproduzione"
          >
            <canvas ref={side === 'A' ? canvasARef : canvasBRef} className="wave-canvas" />
          </div>
        </div>
      ))}
    </div>
  );
}

function DeckTimeInline({ side }: { side: DeckSide }) {
  const { engine } = useConsole();
  const [text, setText] = useState('00:00 / 00:00');
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last > 150) {
        last = now;
        const pos = engine.getPosition(side);
        const dur = engine.getDuration(side);
        const format = (s: number) => {
          const total = Math.max(0, Math.floor(s));
          return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
        };
        setText(`${format(pos)} / ${format(dur)}`);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine, side]);
  return <>{text}</>;
}
