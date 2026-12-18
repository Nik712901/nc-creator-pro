import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import CoverArt from './CoverArt';
import DeckSignature from './DeckSignature';
import { useConsole } from '@/ui/store/ConsoleContext';
import type { DeckSide } from '@/ui/types';

interface CdjJogProps {
  side: DeckSide;
  title: string;
  hasTrack: boolean;
  bpm: number;
  isPlaying: boolean;
  rate: number;
  loopActive: boolean;
  onTogglePlay: () => void;
  onScratchStart: () => void;
  onScratchMove: (deltaSeconds: number, direction: number) => void;
  onScratchEnd: () => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

const WAVE_BARS = 84;

/**
 * CDJ Club Pro: jog in metallo nero spazzolato stile Pioneer CDJ-3000,
 * display circolare con cover, BPM, tempo rimanente e forma d'onda circolare,
 * anello LED perimetrale luminoso rotante con reattività beat.
 */
export default function CdjJog({
  side,
  title,
  hasTrack,
  bpm,
  isPlaying,
  rate,
  loopActive,
  onTogglePlay,
  onScratchStart,
  onScratchMove,
  onScratchEnd,
}: CdjJogProps) {
  const { engine } = useConsole();
  const rotorRef = useRef<HTMLDivElement>(null);
  const ledRef = useRef<HTMLDivElement>(null);
  const remainRef = useRef<HTMLSpanElement>(null);
  const elapsedRef = useRef<HTMLSpanElement>(null);
  const angleRef = useRef(side === 'A' ? 12 : 204);
  const ledAngleRef = useRef(0);
  const playingRef = useRef(isPlaying);
  const rateRef = useRef(rate);
  const hasTrackRef = useRef(hasTrack);
  const scratchingRef = useRef(false);
  const pointerAngleRef = useRef(0);

  playingRef.current = isPlaying;
  rateRef.current = rate;
  hasTrackRef.current = hasTrack;

  // Forma d'onda circolare campionata dai peak del brano caricato.
  const waveform = useMemo(() => {
    const peaks = hasTrack ? engine.getPeaks(side) : new Float32Array(0);
    const bars: number[] = [];
    for (let i = 0; i < WAVE_BARS; i += 1) {
      if (peaks.length > 0) {
        const idx = Math.min(peaks.length - 1, Math.floor((i / WAVE_BARS) * peaks.length));
        bars.push(0.22 + clamp(peaks[idx], 0, 1) * 0.78);
      } else {
        bars.push(0.2 + 0.12 * Math.abs(Math.sin(i * 0.55)));
      }
    }
    return bars;
  }, [engine, side, hasTrack, title]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastText = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
      last = now;
      const spinning = (playingRef.current || scratchingRef.current) && hasTrackRef.current;
      if (!scratchingRef.current && playingRef.current && hasTrackRef.current) {
        // 33 giri/min visuali proporzionali al pitch.
        angleRef.current = (angleRef.current + dt * 200 * rateRef.current) % 360;
        ledAngleRef.current = (ledAngleRef.current + dt * 140 * rateRef.current) % 360;
      } else if (scratchingRef.current) {
        ledAngleRef.current = (ledAngleRef.current + dt * 200) % 360;
      }
      if (rotorRef.current) {
        rotorRef.current.style.transform = `rotate(${angleRef.current.toFixed(2)}deg)`;
      }
      if (ledRef.current && spinning) {
        ledRef.current.style.transform = `rotate(${ledAngleRef.current.toFixed(2)}deg)`;
      }
      if (now - lastText > 120) {
        lastText = now;
        const duration = hasTrackRef.current ? engine.getDuration(side) : 0;
        const position = hasTrackRef.current ? engine.getPosition(side) : 0;
        if (remainRef.current) remainRef.current.textContent = `-${formatTime(Math.max(0, duration - position))}`;
        if (elapsedRef.current) elapsedRef.current.textContent = formatTime(position);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine, side]);

  const pointerAngle = (event: ReactPointerEvent<HTMLDivElement>): number => {
    const rect = event.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(event.clientY - cy, event.clientX - cx) * 180) / Math.PI;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!hasTrackRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    scratchingRef.current = true;
    pointerAngleRef.current = pointerAngle(event);
    onScratchStart();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!scratchingRef.current) return;
    let delta = pointerAngle(event) - pointerAngleRef.current;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    pointerAngleRef.current = pointerAngle(event);
    if (Math.abs(delta) < 0.05) return;
    angleRef.current = (angleRef.current + delta) % 360;
    if (rotorRef.current) rotorRef.current.style.transform = `rotate(${angleRef.current.toFixed(2)}deg)`;
    onScratchMove(delta / 200, delta > 0 ? 1 : -1);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!scratchingRef.current) return;
    scratchingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    onScratchEnd();
  };

  return (
    <div
      className={`cdj-jog deck-${side.toLowerCase()} ${isPlaying ? 'is-spinning' : ''} ${hasTrack ? 'has-track' : ''}`}
      data-side={side}
      style={{
        width: 'var(--platter-w, 100%)',
        height: 'var(--platter-h, 100%)',
        maxWidth: 'var(--platter-max, 390px)',
        maxHeight: 'var(--platter-max, 390px)',
      } as React.CSSProperties}
    >
      <div className="cdj-housing" aria-hidden />
      <div className="cdj-chassis" aria-hidden />
      {/* Anello LED perimetrale luminoso rotante */}
      <div className="cdj-led-ring" aria-hidden>
        <div ref={ledRef} className="cdj-led-ring__rotor" />
      </div>

      <div
        className="cdj-platter"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onLostPointerCapture={() => {
          if (scratchingRef.current) {
            scratchingRef.current = false;
            onScratchEnd();
          }
        }}
        aria-label={`CDJ Deck ${side}${hasTrack ? ' — trascina per scratch avanti/indietro' : ''}`}
      >
        <div className="cdj-brushed" ref={rotorRef}>
          <div className="cdj-brushed__grain" aria-hidden />
          <div className="cdj-reflection" aria-hidden />
          <div className="cdj-notch" aria-hidden />
        </div>
        <div className="cdj-sheen" aria-hidden />
        <div className="cdj-touch-ring" aria-hidden />

        {/* Display circolare centrale */}
        <div className="cdj-display">
          <svg className="cdj-wave" viewBox="0 0 100 100" aria-hidden>
            {waveform.map((amp, index) => {
              const angle = (index / WAVE_BARS) * Math.PI * 2 - Math.PI / 2;
              const inner = 35.5;
              const outer = inner + amp * 8.5;
              const x1 = 50 + Math.cos(angle) * inner;
              const y1 = 50 + Math.sin(angle) * inner;
              const x2 = 50 + Math.cos(angle) * outer;
              const y2 = 50 + Math.sin(angle) * outer;
              return (
                <line
                  key={index}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  strokeWidth={0.85}
                  strokeLinecap="round"
                  className={index < WAVE_BARS * 0.34 ? 'is-played' : ''}
                />
              );
            })}
          </svg>

          <div className="cdj-screen">
            <CoverArt title={title} side={side} className="cdj-cover" />
            <div className="cdj-screen__bpm">
              <strong>{hasTrack ? bpm : '—'}</strong>
              <span>BPM</span>
            </div>
            <div className="cdj-screen__time">
              <span ref={remainRef} className="cdj-screen__remain">
                {hasTrack ? '-0:00' : '--:--'}
              </span>
              <span ref={elapsedRef} className="cdj-screen__elapsed">
                0:00
              </span>
            </div>
            <DeckSignature className="cdj-signature" />
          </div>
        </div>

        <button
          type="button"
          className="cdj-center-hit"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onTogglePlay();
          }}
          aria-label={isPlaying ? `Pausa Deck ${side}` : `Riproduci Deck ${side}`}
          title={isPlaying ? 'Pausa' : 'Play'}
        />

        {loopActive && <div className="tt-loop-badge cdj-loop-badge">LOOP</div>}
      </div>

      {!hasTrack && (
        <div className="cdj-idle" aria-hidden>
          <span>CDJ-3000 PRO</span>
          <span>NO TRACK</span>
        </div>
      )}
    </div>
  );
}
