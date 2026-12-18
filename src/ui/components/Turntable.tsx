import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import CoverArt from './CoverArt';
import DeckSignature from './DeckSignature';
import { useConsole } from '@/ui/store/ConsoleContext';
import type { DeckSide } from '@/ui/types';

interface TurntableProps {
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

/** Angoli del braccio motorizzato (rotazione attorno al perno 86,16). */
const ARM_REST = -42.5; // parcheggiato fuori dal disco sul supporto di riposo
const ARM_OUTER = -33; // appoggio sul bordo esterno del vinile
const ARM_INNER = -7.5; // fine corsa verso l'etichetta centrale

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export default function Turntable({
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
}: TurntableProps) {
  const { engine } = useConsole();
  const rotorRef = useRef<HTMLDivElement>(null);
  const armRef = useRef<SVGGElement>(null);
  const angleRef = useRef(side === 'A' ? 12 : 204);
  const armAngleRef = useRef(ARM_REST);
  const needleLitRef = useRef(false);
  const playingRef = useRef(isPlaying);
  const rateRef = useRef(rate);
  const hasTrackRef = useRef(hasTrack);
  const scratchingRef = useRef(false);
  const pointerAngleRef = useRef(0);

  playingRef.current = isPlaying;
  rateRef.current = rate;
  hasTrackRef.current = hasTrack;

  // Rotazione fluida del vinile + braccio motorizzato vivo (senza re-render React)
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
      last = now;
      const playing = playingRef.current || scratchingRef.current;
      if (!scratchingRef.current && playingRef.current && hasTrackRef.current) {
        // ~33 giri/min visuali (200 deg/s), proporzionale al pitch.
        angleRef.current = (angleRef.current + dt * 200 * rateRef.current) % 360;
      }
      if (rotorRef.current) {
        rotorRef.current.style.transform = `rotate(${angleRef.current.toFixed(2)}deg)`;
      }

      // Braccio & puntina: riposo fuori dal disco se vuoto/pausa/stop,
      // altrimenti scende sul bordo esterno e avanza verso l'interno col brano.
      const onDisc = hasTrackRef.current && playing;
      let target = ARM_REST;
      if (onDisc) {
        const duration = engine.getDuration(side);
        const position = engine.getPosition(side);
        const progress = duration > 0 ? clamp(position / duration, 0, 1) : 0;
        target = ARM_OUTER + (ARM_INNER - ARM_OUTER) * progress;
      }
      const ease = 1 - Math.exp(-dt * (onDisc ? 7.5 : 9));
      armAngleRef.current += (target - armAngleRef.current) * ease;
      if (armRef.current) {
        armRef.current.setAttribute('transform', `rotate(${armAngleRef.current.toFixed(2)} 86 16)`);
      }
      const lit = onDisc;
      if (lit !== needleLitRef.current) {
        needleLitRef.current = lit;
        armRef.current?.classList.toggle('is-lit', lit);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine, side]);

  const pointerAngle = (event: ReactPointerEvent<HTMLDivElement>): { angle: number; cx: number; cy: number } | null => {
    const rect = event.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = (Math.atan2(event.clientY - cy, event.clientX - cx) * 180) / Math.PI;
    return { angle, cx, cy };
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!hasTrackRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    const info = pointerAngle(event);
    if (!info) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    scratchingRef.current = true;
    pointerAngleRef.current = info.angle;
    onScratchStart();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!scratchingRef.current) return;
    const info = pointerAngle(event);
    if (!info) return;
    let delta = info.angle - pointerAngleRef.current;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    pointerAngleRef.current = info.angle;
    if (Math.abs(delta) < 0.05) return;
    angleRef.current = (angleRef.current + delta) % 360;
    if (rotorRef.current) {
      rotorRef.current.style.transform = `rotate(${angleRef.current.toFixed(2)}deg)`;
    }
    // 360deg = 1 giro = 1.8s a 33 giri/min → 200 deg/s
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
      className={`turntable deck-${side.toLowerCase()} ${isPlaying ? 'is-spinning' : ''} ${hasTrack ? 'has-track' : ''}`}
      data-side={side}
      style={{
        width: 'var(--platter-w, 100%)',
        height: 'var(--platter-h, 100%)',
        maxWidth: 'var(--platter-max, 390px)',
        maxHeight: 'var(--platter-max, 390px)',
      } as React.CSSProperties}
    >
      <div className="tt-plinth" aria-hidden />
      <div className="tt-housing" aria-hidden />
      <div
        className="tt-platter"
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
        aria-label={`Giradischi Deck ${side}${hasTrack ? ' — trascina per scratch avanti/indietro' : ''}`}
      >
        <div className="tt-rim" aria-hidden>
          <div className="tt-strobe" />
          <div className="tt-rim-led" />
        </div>
        <div className="tt-rotor" ref={rotorRef}>
          <div className="tt-vinyl" aria-hidden>
            <div className="tt-grooves" />
            <div className="tt-reflection" />
            <div className="tt-light-band" />
            <div className="tt-notch" />
          </div>
        </div>
        <div className="tt-sheen" aria-hidden />

        <div className="tt-label">
          <CoverArt title={title} side={side} className="tt-cover" />
          <DeckSignature className="tt-signature" />
          <div className="tt-bpm" aria-label={hasTrack ? `${bpm} BPM` : 'Nessuna traccia caricata'}>
            <span className="tt-bpm__value">{hasTrack ? bpm : '—'}</span>
            <span className="tt-bpm__unit">BPM</span>
          </div>
        </div>

        <button
          type="button"
          className="tt-center-hit"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onTogglePlay();
          }}
          aria-label={isPlaying ? `Pausa Deck ${side}` : `Riproduci Deck ${side}`}
          title={isPlaying ? 'Pausa' : 'Play'}
        />

        {loopActive && <div className="tt-loop-badge">LOOP</div>}
      </div>

      <svg className="tt-arm" viewBox="0 0 100 100" aria-hidden>
        <defs>
          <linearGradient id={`armMetal-${side}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f6f7fb" />
            <stop offset="45%" stopColor="#b8bec9" />
            <stop offset="100%" stopColor="#565d6b" />
          </linearGradient>
          <radialGradient id={`armBase-${side}`} cx="35%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#4c5362" />
            <stop offset="60%" stopColor="#1c2029" />
            <stop offset="100%" stopColor="#06080c" />
          </radialGradient>
        </defs>

        {/* Supporto di riposo fuori dal disco */}
        <g className="tt-arm-rest">
          <ellipse cx="95" cy="73" rx="6.4" ry="2.6" fill="#05070b" opacity="0.8" />
          <rect
            x="92.1"
            y="64"
            width="5.8"
            height="9"
            rx="2.3"
            fill={`url(#armBase-${side})`}
            stroke="rgba(255,255,255,0.24)"
            strokeWidth="0.5"
          />
          <ellipse cx="95" cy="64.3" rx="3.1" ry="1.4" fill="#3a4150" />
        </g>

        <g ref={armRef} className="tt-arm-group">
          <circle cx="86" cy="16" r="10.5" fill={`url(#armBase-${side})`} stroke="rgba(255,255,255,0.22)" strokeWidth="0.6" />
          <circle cx="86" cy="16" r="5.6" fill={`url(#armMetal-${side})`} opacity="0.9" />
          <circle cx="86" cy="16" r="1.8" fill="#0b0e14" />
          {/* Contrappeso */}
          <circle cx="91.5" cy="9.6" r="3.4" fill={`url(#armBase-${side})`} stroke="rgba(255,255,255,0.25)" strokeWidth="0.4" />
          <path
            d="M85 21 L75 38 L61 57"
            fill="none"
            stroke={`url(#armMetal-${side})`}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <g transform="translate(60 58) rotate(34)">
            <rect x="-4.2" y="-4" width="8.4" height="15" rx="2.2" fill="#e9ecf3" stroke="#6c7484" strokeWidth="0.5" />
            <rect x="-3.4" y="-2.6" width="6.8" height="4.2" rx="1" fill="#2b303b" />
            <rect x="-2.2" y="10" width="4.4" height="5.6" rx="1.2" fill="#f5d67b" />
            <circle cx="0" cy="-1.2" r="0.9" fill="#f2f4f8" />
            {/* Puntina / LED illuminato quando appoggia sul vinile */}
            <ellipse className="tt-stylus-glow" cx="0" cy="16" rx="6.5" ry="4.2" />
            <circle className="tt-stylus-led" cx="0" cy="16" r="1.9" />
          </g>
        </g>
      </svg>

      {!hasTrack && (
        <div className="tt-idle" aria-hidden>
          <span>33⅓</span>
          <span>VINYL READY</span>
        </div>
      )}
    </div>
  );
}
