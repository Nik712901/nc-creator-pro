import type { DJEngine } from '@/engine/DJEngine';
import type { ConsoleDeckState, DeckSide, StemId } from '@/ui/types';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Traduce EQ 3 bande + Neural Mix (simulato via EQ / vocal isolator del motore)
 * in parametri reali del DJEngine. A livelli neutri (eq 12, stems 100) il suono
 * resta esattamente invariato.
 */
export function applyEngineEq(engine: DJEngine, side: DeckSide, state: ConsoleDeckState): void {
  const { eq, stems } = state;
  const drumFactor = stems.drums.muted ? 0 : stems.drums.level / 100;
  const harmFactor = stems.harmonic.muted ? 0 : stems.harmonic.level / 100;
  const vocalFactor = stems.vocals.muted ? 0.4 : 0.6 + 0.4 * (stems.vocals.level / 100);

  const low = clamp(eq.low * drumFactor, 0, 24);
  const mid = clamp(eq.mid * Math.sqrt(harmFactor) * vocalFactor, 0, 24);
  const high = clamp(eq.high * harmFactor * vocalFactor, 0, 24);

  engine.setEQ(side, { low, mid, high });

  const soloVocals = !stems.vocals.muted && stems.drums.muted && stems.harmonic.muted;
  engine.setVocalIsolation(side, soloVocals);
}

/** Restituisce una copia dello stato con gli stem non instradati silenziati. */
export function routeStems(
  stems: ConsoleDeckState['stems'],
  routing: Record<StemId, boolean>,
): ConsoleDeckState['stems'] {
  return {
    drums: { ...stems.drums, muted: stems.drums.muted || !routing.drums },
    harmonic: { ...stems.harmonic, muted: stems.harmonic.muted || !routing.harmonic },
    vocals: { ...stems.vocals, muted: stems.vocals.muted || !routing.vocals },
  };
}
