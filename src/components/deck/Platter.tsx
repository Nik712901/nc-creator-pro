/**
 * Piatto / vinile rotante fotorealistico (stile Technics SL-1200):
 * sempre perfettamente circolare (lato = minimo del contenitore, misurato con
 * ResizeObserver), con corona stroboscopica puntinata illuminata, solchi
 * vinile con riflesso luce rotante, perno cromato e braccio realistico
 * (Tonearm) con perno fuori dal vinile, contrappeso, tubo a S cromato e
 * testina Ortofon Concorde. La rotazione è aggiornata via ref a ogni frame,
 * senza re-render React.
 */
import { useEffect, useRef, useState } from 'react';
import { useConsole } from '@/context/ConsoleContext';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { usePolledValue } from '@/hooks/usePolledValue';
import { useFitSquare } from '@/hooks/useFitSquare';
import { useDjStore } from '@/store/DjStore';
import { Tonearm } from '@/components/deck/Tonearm';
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
  const bassLevel = usePolledValue(() => engine.getDeckReactivity(deckId).bass, 100);

  // Progress puntina: 0 = bordo esterno, 1 = centro del disco (currentTime / duration).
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

          {/* disco vinile (contenitore circolare fisso, non ruota) */}
          <div
            className="vinyl-disc absolute rounded-full"
            style={{ inset: compact ? '5%' : '4%' }}
          >
            {/* vinile rotante (leggermente rientrato dall'anello LED) */}
            <div
              ref={vinylRef}
              className="vinile-grain absolute inset-0 rounded-full border border-white/10 hw-vinyl-grooves"
              style={{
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

          {/* braccio realistico con perno fuori dal vinile, contrappeso e testina */}
          <Tonearm
            size={compact ? 'compact' : 'large'}
            color={accent}
            isPlaying={playing}
            progress={progress}
            bassLevel={bassLevel}
          />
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
