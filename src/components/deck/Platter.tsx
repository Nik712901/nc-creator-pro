/**
 * Piatto / vinile rotante fotorealistico (stile Technics SL-1200):
 * sempre perfettamente circolare (lato = minimo del contenitore, misurato con
 * ResizeObserver), con corona stroboscopica puntinata illuminata, solchi
 * vinile con riflesso luce rotante, perno cromato, braccetto cromato ad S con
 * puntina LED rossa che scende sul bordo del disco (18°) quando si preme PLAY
 * e segue l'avanzamento del brano fino al centro (36°), tornando in posizione
 * di riposo verticale accanto al piatto quando si preme PAUSE o non c'è musica.
 * La rotazione è aggiornata via ref a ogni frame, senza re-render React.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { useConsole } from '@/context/ConsoleContext';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { usePolledValue } from '@/hooks/usePolledValue';
import { useFitSquare } from '@/hooks/useFitSquare';
import { useDjStore } from '@/store/DjStore';
import type { DeckId } from '@/types';

/** Secondi di audio percorsi da un giro completo di vinile (33⅓ RPM ≈ 1.8s). */
const SECONDS_PER_TURN = 1.8;

export interface PlatterProps {
  deckId: DeckId;
  accent: string;
  compact?: boolean;
}

interface ScratchState {
  pointerId: number;
  lastAngle: number;
  position: number;
}

/** Normalizza un angolo in (-180, 180]. */
function normalizeAngle(deg: number): number {
  let a = deg % 360;
  if (a > 180) a -= 360;
  if (a <= -180) a += 360;
  return a;
}

/** SVG braccetto cromato ad S (stile Technics SL-1200) con contrappeso,
 *  snodo cardanico e testina con micro-LED rossa. A riposo il braccio è
 *  verticale lungo il bordo destro del piatto (0°); a PLAY ruota sui solchi
 *  (da 14° sul bordo esterno fino a 45° verso il centro con `progress`). */
function Tonearm({
  playing,
  accent,
  compact,
  progress,
}: {
  playing: boolean;
  accent: string;
  compact: boolean;
  progress: number;
}) {
  const uid = useId().replace(/:/g, '');
  const chromeId = `hw-arm-chrome-${uid}`;
  const darkId = `hw-arm-dark-${uid}`;
  const pivotId = `hw-arm-pivot-${uid}`;
  const p = Math.max(0, Math.min(1, progress));
  const armRotation = playing ? 14 + p * 31 : 0;

  return (
    <div
      className="hw-tonearm"
      style={{ transform: `rotate(${armRotation.toFixed(2)}deg)` }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <linearGradient id={chromeId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#585d63" />
            <stop offset="34%" stopColor="#f4f6f8" />
            <stop offset="64%" stopColor="#9aa0a6" />
            <stop offset="100%" stopColor="#474b50" />
          </linearGradient>
          <linearGradient id={darkId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#131518" />
            <stop offset="50%" stopColor="#3b4047" />
            <stop offset="100%" stopColor="#0d0f12" />
          </linearGradient>
          <radialGradient id={pivotId} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#f4f6f8" />
            <stop offset="45%" stopColor="#9aa0a6" />
            <stop offset="100%" stopColor="#282c31" />
          </radialGradient>
        </defs>

        {/* Contrappeso posteriore */}
        <rect x="88.2" y="0.2" width="7.6" height="9.4" rx="2.2" fill={`url(#${darkId})`} stroke="rgba(255,255,255,0.22)" strokeWidth="0.5" />
        <rect x="89.5" y="1.4" width="5" height="1.1" rx="0.55" fill="rgba(255,255,255,0.30)" />
        <rect x="89.5" y="7.6" width="5" height="0.9" rx="0.45" fill="rgba(0,0,0,0.55)" />

        {/* Braccetto cromato ad S */}
        <path d="M 91 11 C 89.5 24, 94.8 34, 91.8 46 C 89.2 56, 88.4 66, 90.4 79" fill="none" stroke="#121416" strokeWidth={compact ? 4 : 3.6} strokeLinecap="round" opacity="0.85" />
        <path d="M 91 11 C 89.5 24, 94.8 34, 91.8 46 C 89.2 56, 88.4 66, 90.4 79" fill="none" stroke={`url(#${chromeId})`} strokeWidth="2.3" strokeLinecap="round" />
        <path d="M 90.4 13 C 89.2 24, 93.6 34, 90.9 46 C 88.6 56, 88 66, 89.8 78" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="0.55" strokeLinecap="round" />

        {/* Snodo cardanico + perno + levetta di sollevamento */}
        <circle cx="92" cy="8" r="5.6" fill={`url(#${pivotId})`} stroke="#101214" strokeWidth="0.8" />
        <circle cx="92" cy="8" r="3.2" fill="#1b1e22" stroke="rgba(255,255,255,0.35)" strokeWidth="0.5" />
        <circle cx="92" cy="8" r="1.3" fill="#dcdfe2" />
        <path d="M 96.4 10.4 L 99 14.2" stroke={`url(#${chromeId})`} strokeWidth="1.6" strokeLinecap="round" />

        {/* Testina / guscio con puntina e micro-LED rossa */}
        <g transform="rotate(4 90 82)">
          <rect x="86.1" y="77.6" width="8.2" height="10.8" rx="1.6" fill="#1a1d21" stroke="rgba(255,255,255,0.28)" strokeWidth="0.5" />
          <rect x="87.2" y="78.8" width="6" height="2.8" rx="0.8" fill={accent} opacity="0.85" />
          <rect x="88" y="83" width="4.4" height="4.1" rx="0.8" fill="#2b2f35" />
          <path d="M 90.2 88.2 L 90.2 93.8" stroke={`url(#${chromeId})`} strokeWidth="1.15" strokeLinecap="round" />
          <circle cx="90.2" cy="94.2" r="4.2" fill="#ff2222" opacity="0.26" />
          <circle cx="90.2" cy="94.2" r="1.5" fill="#ff2222" />
          <circle cx="90.2" cy="94.2" r="0.6" fill="#ffd0d0" />
        </g>
      </svg>
    </div>
  );
}

export function Platter({ deckId, accent, compact = false }: PlatterProps) {
  const { engine, decks } = useConsole();
  const { bordoFluoEnabled, bordoFluoMode, bordoFluoColor } = useDjStore();
  const [containerRef, size] = useFitSquare<HTMLDivElement>();
  const platterRef = useRef<HTMLDivElement>(null);
  const vinylRef = useRef<HTMLDivElement>(null);
  const angleRef = useRef(0);
  const scratchRef = useRef<ScratchState | null>(null);
  const [scratching, setScratching] = useState(false);
  const track = decks[deckId].track;
  const hasTrack = Boolean(track);
  const trackSig = track ? `${track.libraryId ?? ''}|${track.title}|${track.artist}` : '';
  const playing = usePolledValue(() => engine.isDeckPlaying(deckId), 200);
  const position = usePolledValue(() => engine.getPosition(deckId), 100);
  const duration = usePolledValue(() => engine.getDuration(deckId), 500);

  // Progress puntina: 0 = bordo esterno, 1 = centro del disco.
  const progress = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;

  // Reset visivo al cambio brano.
  useEffect(() => {
    angleRef.current = 0;
    const vinyl = vinylRef.current;
    if (vinyl) vinyl.style.transform = 'rotate(0deg)';
  }, [trackSig]);

  // Ritmo globale --beat (0..1) su :root: attivo solo in PLAY, a 0 in STOP.
  useEffect(() => {
    let raf: number;
    if (!playing) {
      document.documentElement.style.setProperty('--beat', '0');
      return;
    }
    const loop = () => {
      const t = performance.now() / 1000;
      const beat = 0.5 + 0.5 * Math.sin(t * Math.PI * 2);
      document.documentElement.style.setProperty('--beat', beat.toFixed(3));
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  useAnimationFrame((delta) => {
    const vinyl = vinylRef.current;
    if (!vinyl) return;
    // Durante lo scratch il dito (o il mouse) comanda la rotazione.
    if (scratchRef.current) return;
    const key = deckId;
    if (engine.isDeckPlaying(key)) {
      const rate = engine.getRate(key) || 1;
      // 120 gradi/sec a rate=1 (un giro ogni 3 secondi).
      angleRef.current = (angleRef.current + 120 * rate * (delta / 1000)) % 360;
      vinyl.style.transform = `rotate(${angleRef.current}deg)`;
    }
  });

  const pointerAngle = (clientX: number, clientY: number): number => {
    const rect = platterRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!hasTrack) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // capture non disponibile
    }
    const angle = pointerAngle(event.clientX, event.clientY);
    const position = engine.getPosition(deckId);
    engine.beginScratch(deckId);
    scratchRef.current = { pointerId: event.pointerId, lastAngle: angle, position };
    setScratching(true);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const scratch = scratchRef.current;
    if (!scratch || scratch.pointerId !== event.pointerId) return;
    event.preventDefault();
    const angle = pointerAngle(event.clientX, event.clientY);
    const deltaAngle = normalizeAngle(angle - scratch.lastAngle);
    scratch.lastAngle = angle;
    const deltaSeconds = (deltaAngle / 360) * SECONDS_PER_TURN;
    scratch.position += deltaSeconds;
    engine.scratchTo(deckId, scratch.position, Math.sign(deltaAngle));
    // Il vinile segue il dito.
    angleRef.current = (angleRef.current + deltaAngle) % 360;
    const vinyl = vinylRef.current;
    if (vinyl) vinyl.style.transform = `rotate(${angleRef.current}deg)`;
  };

  const endScratch = (event: React.PointerEvent<HTMLDivElement>) => {
    const scratch = scratchRef.current;
    if (!scratch || scratch.pointerId !== event.pointerId) return;
    scratchRef.current = null;
    setScratching(false);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // capture già rilasciata
    }
    engine.endScratch(deckId, true);
  };

  const initials = getInitials(track?.title ?? '');
  const labelFont = Math.max(9, Math.round(size * (compact ? 0.085 : 0.09)));

  return (
    <div
      ref={containerRef}
      className={`hw-platter-wrap relative flex h-full w-full min-h-0 min-w-0 items-center justify-center select-none ${
        compact ? 'p-0.5' : 'p-1'
      }`}
    >
      {size > 0 && (
        <div
          ref={platterRef}
          role="slider"
          aria-label={`Piatto Deck ${deckId} — trascina per scratch`}
          aria-valuemin={0}
          aria-valuemax={360}
          aria-valuenow={Math.round(angleRef.current)}
          title={hasTrack ? `Piatto Deck ${deckId}: trascina per scratch` : `Piatto Deck ${deckId}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endScratch}
          onPointerCancel={endScratch}
          onContextMenu={(event) => event.preventDefault()}
          className="hw-platter relative touch-none rounded-full"
          style={{
            width: size,
            height: size,
            cursor: hasTrack ? (scratching ? 'grabbing' : 'grab') : 'default',
          }}
        >
          {/* alone accento sotto il piatto */}
          <div
            className="pointer-events-none absolute -inset-2 rounded-full opacity-60 blur-lg"
            style={{
              background: `radial-gradient(circle, color-mix(in srgb, ${accent} 24%, transparent), transparent 70%)`,
            }}
          />

          {/* anello LED colorato del deck */}
          <div
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              border: `${compact ? 1.5 : 2.5}px solid ${accent}`,
              opacity: playing ? 1 : 0.55,
              boxShadow: playing
                ? `0 0 ${compact ? 10 : 18}px ${accent}, inset 0 0 ${compact ? 8 : 14}px color-mix(in srgb, ${accent} 35%, transparent)`
                : `0 0 ${compact ? 5 : 9}px color-mix(in srgb, ${accent} 55%, transparent)`,
              transition: 'box-shadow 180ms ease, opacity 180ms ease',
            }}
          />

          {/* CORONA STROBOSCOPICA PUNTINATA ILLUMINATA */}
          <div className="hw-strobe-ring" />

          {/* vinile rotante (leggermente rientrato dall'anello LED) */}
          <div
            ref={vinylRef}
            className="vinile-grain absolute rounded-full border border-white/10 hw-vinyl-grooves"
            style={{
              inset: compact ? '5%' : '4%',
              willChange: 'transform',
              boxShadow: `inset 0 0 ${compact ? 10 : 18}px rgba(0,0,0,0.85), 0 0 ${compact ? 8 : 16}px -6px ${accent}`,
            }}
          >
            <div className="hw-vinyl-shine" />
            <div className="absolute inset-[7%] rounded-full border border-white/5" />
            <div className="absolute inset-[15%] rounded-full border border-white/5" />
            <div className="absolute inset-[23%] rounded-full border border-white/5" />
            <div
              className="absolute inset-0 rounded-full opacity-30"
              style={{
                background:
                  'linear-gradient(135deg, rgba(255,255,255,0.14) 0%, transparent 42%, transparent 58%, rgba(255,255,255,0.07) 100%)',
              }}
            />

            {/* indicatore posizione stroboscopico */}
            <div
              className="absolute rounded-full opacity-70"
              style={{
                inset: '30%',
                background:
                  'repeating-conic-gradient(from 0deg, rgba(255,255,255,0.72) 0deg 4deg, transparent 4deg 15deg)',
                WebkitMask:
                  'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))',
                mask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))',
              }}
            />
            {/* tacca di posizione del piatto */}
            <div
              className="absolute left-1/2 top-[3%] h-[12%] w-[2px] -translate-x-1/2 rounded-full"
              style={{ background: accent, boxShadow: `0 0 6px ${accent}` }}
            />
          </div>

          {/* etichetta centrale (copertina) vetro incassato */}
          <div
            className="hw-label"
            style={{
              ['--label-bg' as string]: `radial-gradient(circle at 50% 40%, color-mix(in srgb, ${accent} 32%, transparent), var(--card-alt) 75%)`,
            }}
          >
            <span
              className="font-display font-bold tracking-wide"
              style={{ color: accent, fontSize: labelFont, lineHeight: 1, textShadow: `0 0 10px ${accent}` }}
            >
              {initials || deckId}
            </span>
          </div>

          {/* perno centrale cromato */}
          <div className="hw-spindle" />

          {/* bordo fluo pulsante a ritmo */}
          {bordoFluoEnabled && playing && (
            <div
              className={`fx-fluo-ring mode-${bordoFluoMode.toLowerCase()}`}
              style={{ '--fluo-color': bordoFluoColor } as React.CSSProperties}
            />
          )}

          {/* braccetto cromato ad S con puntina LED rossa animata */}
          <Tonearm playing={playing} accent={accent} compact={compact} progress={progress} />
        </div>
      )}
    </div>
  );
}

/** Iniziali del titolo (max 2 caratteri) per l'etichetta centrale. */
function getInitials(title: string): string {
  const words = title.split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
