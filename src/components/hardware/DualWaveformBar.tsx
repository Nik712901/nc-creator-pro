import { useEffect, useRef, useCallback } from 'react';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, DeckTrack, ProDeckState } from '@/types';
import LoopBarHardware from './LoopBarHardware';

const ACCENTS: Record<DeckKey, string> = {
  A: '#00f3ff',
  B: '#bc13fe',
  C: '#10b981',
  D: '#f59e0b',
};

interface DualWaveformBarProps {
  engine: DJEngine;
  deckKeys: DeckKey[];
  tracks: Record<DeckKey, DeckTrack | null>;
  states: Record<DeckKey, ProDeckState>;
  bpmFor: (deckKey: DeckKey) => number;
  onStateChange: (deckKey: DeckKey, patch: Partial<ProDeckState>) => void;
  /** Altezza waveform per deck (default 60) */
  _waveformHeight?: number;
  /** Mostra loop bar */
  showLoopBar?: boolean;
  /** Classe CSS */
  className?: string;
}

export default function DualWaveformBar({
  engine,
  deckKeys,
  tracks,
  states,
  bpmFor,
  onStateChange,
  _waveformHeight = 60,
  showLoopBar = true,
  className,
}: DualWaveformBarProps) {
  const _showLoopBar = showLoopBar;
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [first, second] = deckKeys;

  // Animazione solo quando almeno un deck suona e AudioContext attivo
  const anyPlaying = (first ? states[first]?.isPlaying : false) || (second ? states[second]?.isPlaying : false);
  const anyPlayingRef = useRef(anyPlaying);
  anyPlayingRef.current = anyPlaying;

  const drawWaveform = useCallback(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!container || !canvas || !ctx) return;

    const width = container.clientWidth;
    const totalHeight = container.clientHeight;
    const dpr = window.devicePixelRatio || 1;

    if (width > 0 && totalHeight > 0) {
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(totalHeight * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(totalHeight * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, totalHeight);

      // Disegna waveform per ogni deck
      const deckHeight = (totalHeight - (_showLoopBar ? 40 : 0)) / deckKeys.length;

      deckKeys.forEach((deckKey, deckIndex) => {
        const yOffset = deckIndex * deckHeight + (_showLoopBar ? 40 : 0);
        const mid = yOffset + deckHeight / 2;

        const peaks = engine.getPeaks(deckKey);
        const duration = engine.getDuration(deckKey);
        if (peaks.length === 0 || duration <= 0) return;

        const played = Math.min(Math.max(engine.getPosition(deckKey) / duration, 0), 1);
        const barCount = Math.min(peaks.length, Math.max(60, Math.floor(width / 2)));
        const stride = Math.max(1, Math.floor(peaks.length / barCount));
        const step = width / barCount;
        const barWidth = Math.max(1, step - 0.5);
        const accent = ACCENTS[deckKey];

        ctx.save();
        ctx.globalAlpha = 0.9;

        for (let i = 0; i < barCount; i += 1) {
          let peak = 0;
          for (let j = 0; j < stride; j += 1) {
            const value = peaks[i * stride + j] ?? 0;
            if (value > peak) peak = value;
          }
          const amplitude = Math.max(0.03, peak) * deckHeight * 0.4;
          const x = i * step;
          const isPlayed = i / barCount <= played;
          ctx.fillStyle = isPlayed ? accent : `${accent}33`;

          // Waveform simmetrica (mirror)
          ctx.fillRect(x, mid - amplitude, barWidth, amplitude);
          ctx.fillRect(x, mid, barWidth, amplitude);
        }

        // Playhead
        const playheadX = played * width;
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(playheadX - 1, yOffset, 1.5, deckHeight);
        ctx.restore();

        // Label deck
        const track = tracks[deckKey];
        if (track) {
          ctx.fillStyle = accent;
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          ctx.textAlign = deckIndex === 0 ? 'left' : 'right';
          ctx.fillText(
            `${deckKey} • ${bpmFor(deckKey).toFixed(1)} BPM • ${track.key}`,
            deckIndex === 0 ? 8 : width - 8,
            yOffset + 14
          );
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.font = '9px "JetBrains Mono", monospace';
          const title = track.title.length > 35 ? track.title.slice(0, 35) + '…' : track.title;
          ctx.fillText(title, deckIndex === 0 ? 8 : width - 8, yOffset + 28);
        }
      });

      // Linea centrale separazione deck
      if (deckKeys.length > 1) {
        const sepY = _showLoopBar ? 40 + deckHeight : deckHeight;
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(0, sepY);
        ctx.lineTo(width, sepY);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }, [engine, deckKeys, tracks, states, bpmFor, _showLoopBar]);

  // Loop di rendering
  useEffect(() => {
    let rafId = 0;
    const animate = () => {
      drawWaveform();
      if (anyPlayingRef.current && engine.isContextRunning()) {
        rafId = requestAnimationFrame(animate);
      }
    };
    drawWaveform();
    if (anyPlayingRef.current && engine.isContextRunning()) {
      rafId = requestAnimationFrame(animate);
    }
    return () => cancelAnimationFrame(rafId);
  }, [drawWaveform, engine, anyPlaying, tracks[first]?.title, tracks[second]?.title]);

  // Loop bar components per ogni deck
  const loopBars = deckKeys.map((deckKey) => (
    <LoopBarHardware
      key={deckKey}
      engine={engine}
      deckKey={deckKey}
      bpm={bpmFor(deckKey)}
      state={states[deckKey]}
      onStateChange={onStateChange}
      compact
    />
  ));

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative w-full rounded-xl border border-white/12 bg-black/55 overflow-hidden shrink-0',
        'h-[clamp(140px,20vh,220px)]',
        className
      )}
      style={{ minHeight: _showLoopBar ? '160px' : '120px' }}
    >
      {/* Loop Bar in alto */}
      {_showLoopBar && (
        <div className="absolute top-0 left-0 right-0 h-10 bg-black/40 border-b border-white/10 flex items-center px-2 z-10">
          {loopBars}
        </div>
      )}

      {/* Canvas waveform */}
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        style={{ display: 'block' }}
        aria-hidden="true"
      />

      {/* Overlay info playhead time */}
      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-2 text-[9px] font-extrabold font-mono text-white/35">
          <span className="inline-flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: ACCENTS[first ?? 'A'] }} /> {first ?? 'A'}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: ACCENTS[second ?? 'B'] }} /> {second ?? 'B'}
          </span>
          <span className="whitespace-nowrap">
            {states[first ?? 'A']?.isPlaying ? '▶ PLAYING' : '⏸ STANDBY'}
          </span>
        </div>
      </div>
    </div>
  );
}