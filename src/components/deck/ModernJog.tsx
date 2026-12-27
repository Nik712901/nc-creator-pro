/**
 * Jog Wheel digitale stile Pioneer CDJ-3000 (modalità MODERNO).
 *
 * - Ghiera esterna zigrinata in alluminio che ruota con il brano.
 * - Anello LED colorato con alone dinamico.
 * - Display OLED circolare centrale (copertina/iniziali, BPM, tempo) con
 *   arco di avanzamento e lancetta rotante.
 * - Trascinabile con cursore grab/grabbing: lo scratch reale comanda piatto,
 *   audio (engine.beginScratch/scratchTo/endScratch) e lancetta.
 */
import { useEffect, useRef, useState } from 'react';
import { useConsole } from '@/context/ConsoleContext';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { usePolledValue } from '@/hooks/usePolledValue';
import { useFitSquare } from '@/hooks/useFitSquare';
import type { DeckId } from '@/types';

/** Secondi di audio percorsi da un giro completo del jog (come il vinile). */
const SECONDS_PER_TURN = 1.8;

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

interface ModernJogProps {
  deckId: DeckId;
  accent: string;
  compact?: boolean;
}

export function ModernJog({ deckId, accent, compact = false }: ModernJogProps) {
  const { engine, decks } = useConsole();
  const [containerRef, containerSize] = useFitSquare<HTMLDivElement>();
  const jogRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const needleRef = useRef<HTMLDivElement>(null);
  const angleRef = useRef(0);
  const scratchRef = useRef<ScratchState | null>(null);
  const [scratching, setScratching] = useState(false);
  const track = decks[deckId].track;
  const hasTrack = Boolean(track);
  const trackSig = track ? `${track.libraryId ?? ''}|${track.title}|${track.artist}` : '';
  const playing = usePolledValue(() => engine.isDeckPlaying(deckId), 200);
  const position = usePolledValue(() => engine.getPosition(deckId), 100);
  const duration = usePolledValue(() => engine.getDuration(deckId), 500);
  const bpm = track?.bpm ?? 0;

  const progress = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;
  const initials =
    (track?.title ?? deckId)
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || deckId;

  // Reset rotazione al cambio brano.
  useEffect(() => {
    angleRef.current = 0;
    scratchRef.current = null;
    setScratching(false);
    if (ringRef.current) ringRef.current.style.transform = 'rotate(0deg)';
    if (needleRef.current) needleRef.current.style.transform = 'rotate(0deg)';
  }, [trackSig]);

  useAnimationFrame((delta) => {
    // Durante lo scratch il dito (o il mouse) comanda la rotazione.
    if (scratchRef.current) return;
    if (engine.isDeckPlaying(deckId)) {
      const rate = engine.getRate(deckId) || 1;
      angleRef.current = (angleRef.current + 90 * rate * (delta / 1000)) % 360;
      if (ringRef.current) ringRef.current.style.transform = `rotate(${angleRef.current}deg)`;
      if (needleRef.current) {
        // Lancetta sul display OLED: ruota seguendo il piatto.
        needleRef.current.style.transform = `rotate(${angleRef.current}deg)`;
      }
    }
  });

  const pointerAngle = (clientX: number, clientY: number): number => {
    const rect = jogRef.current?.getBoundingClientRect();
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
    // Ghiera e lancetta seguono il dito.
    angleRef.current = (angleRef.current + deltaAngle) % 360;
    if (ringRef.current) ringRef.current.style.transform = `rotate(${angleRef.current}deg)`;
    if (needleRef.current) needleRef.current.style.transform = `rotate(${angleRef.current}deg)`;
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

  const size = containerSize;
  const ringInset = compact ? '9%' : '8%';
  const oledInset = compact ? '29%' : '27%';
  const timeText =
    progress > 0 ? `${Math.floor(position / 60)}:${String(Math.floor(position % 60)).padStart(2, '0')}` : '--:--';

  return (
    <div
      ref={containerRef}
      className={`hw-jog-wrap relative flex h-full w-full min-h-0 min-w-0 items-center justify-center select-none ${
        compact ? 'p-0.5' : 'p-1'
      }`}
    >
      {size > 0 && (
        <div
          ref={jogRef}
          role="slider"
          aria-label={`Jog wheel Deck ${deckId} — trascina per scratch`}
          aria-valuemin={0}
          aria-valuemax={360}
          aria-valuenow={Math.round(angleRef.current)}
          title={hasTrack ? `Jog Deck ${deckId}: trascina per scratch` : `Jog Deck ${deckId}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endScratch}
          onPointerCancel={endScratch}
          onContextMenu={(event) => event.preventDefault()}
          className="hw-jog select-none"
          style={{
            width: size,
            height: size,
            touchAction: 'none',
            cursor: hasTrack ? (scratching ? 'grabbing' : 'grab') : 'default',
          }}
        >
      {/* Alone colorato del deck */}
      <div
        className="pointer-events-none absolute rounded-full blur-lg"
        style={{
          inset: compact ? -2 : -6,
          opacity: playing ? 0.7 : 0.28,
          background: `radial-gradient(circle, color-mix(in srgb, ${accent} 50%, transparent) 0%, transparent 68%)`,
          transition: 'opacity 200ms ease',
        }}
      />

      {/* Anello LED colorato esterno */}
      <div
        className="hw-jog-led absolute rounded-full"
        style={{
          border: `${compact ? 2.5 : 4}px solid ${accent}`,
          opacity: playing ? 1 : 0.5,
          boxShadow: playing
            ? `0 0 ${compact ? 10 : 18}px ${accent}, inset 0 0 ${compact ? 8 : 14}px color-mix(in srgb, ${accent} 40%, transparent)`
            : `0 0 ${compact ? 5 : 9}px color-mix(in srgb, ${accent} 60%, transparent)`,
          background: 'radial-gradient(circle at 50% 50%, #131517 0%, #090a0b 70%, #040405 100%)',
        }}
      />

      {/* Ghiera zigrinata in alluminio (ruota) */}
      <div
        ref={ringRef}
        className="hw-jog-ring"
        style={{ inset: ringInset, willChange: 'transform' }}
      />

      {/* Ghiera interna fissa con anello accent */}
      <div
        className="pointer-events-none absolute rounded-full"
        style={{
          inset: compact ? '26%' : '24%',
          border: `1px solid color-mix(in srgb, ${accent} 55%, transparent)`,
          boxShadow: `inset 0 0 12px -4px ${accent}, 0 0 8px -3px ${accent}`,
        }}
      />

      {/* Display OLED circolare centrale con arco avanzamento e lancetta rotante */}
      <div
        className="hw-jog-oled"
        style={{
          inset: oledInset,
          ['--jog-accent' as string]: accent,
        }}
      >
        <div
          className="hw-jog-progress"
          style={{
            background: `conic-gradient(from 0deg, ${accent} 0deg ${(progress * 360).toFixed(1)}deg, rgba(255,255,255,0.10) ${(progress * 360).toFixed(1)}deg 360deg)`,
          }}
        />
        {/* Lancetta rotante */}
        <div
          ref={needleRef}
          className="hw-jog-needle"
          style={{ ['--needle-color' as string]: accent }}
        >
          <span />
        </div>
        <div
          className="pointer-events-none relative z-[2] flex flex-col items-center justify-center leading-none"
          style={{ gap: compact ? 1 : 2 }}
        >
          <span
            className="font-bold tracking-[0.2em] text-white/55"
            style={{ fontSize: compact ? 6 : 7.5 }}
          >
            CDJ
          </span>
          <span
            className="font-display font-bold tracking-wide"
            style={{ fontSize: compact ? 11 : 15, color: accent, textShadow: `0 0 8px ${accent}` }}
          >
            {initials}
          </span>
          {bpm > 0 && (
            <span
              className="font-bold text-white/55"
              style={{ fontSize: compact ? 6.5 : 8 }}
            >
              {bpm.toFixed(0)} BPM
            </span>
          )}
          <span
            className="readout text-white/45"
            style={{ fontSize: compact ? 7 : 9 }}
          >
            {timeText}
          </span>
        </div>
      </div>
        </div>
      )}
    </div>
  );
}
