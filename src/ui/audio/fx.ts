import type { DJEngine } from '@/engine/DJEngine';
import type { DeckSide, CrossfaderFxId, XyEffectId, ConsoleDeckState } from '@/ui/types';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Applica un effetto X/Y ai deck indicati usando il motore audio esistente.
 * x = asse orizzontale 0..1, y = asse verticale 0..1 (1 = alto).
 */
export function applyXyEffect(
  engine: DJEngine,
  decks: DeckSide[],
  effect: XyEffectId,
  x: number,
  y: number,
): void {
  const nx = clamp(x, 0, 1);
  const ny = clamp(y, 0, 1);
  decks.forEach((deck) => {
    switch (effect) {
      case 'macro-up': {
        const energy = (nx + ny) / 2;
        engine.setFilter(deck, Math.round(ny * 65));
        engine.setEchoStrength(deck, Math.round(nx * 75));
        engine.setFX(deck, 2, Math.round(energy * 35));
        break;
      }
      case 'macro-down': {
        const energy = (nx + (1 - ny)) / 2;
        engine.setFilter(deck, Math.round((1 - ny) * 75));
        engine.setEchoStrength(deck, Math.round(nx * 85));
        engine.setFX(deck, 2, Math.round(energy * 20));
        break;
      }
      case 'filtro':
        engine.setFilter(deck, Math.round(nx * 100));
        break;
      case 'cut':
        engine.setFilter(deck, nx > 0.52 ? 100 : 0);
        break;
      case 'taglia':
        engine.setFilter(deck, Math.round(nx * 100));
        engine.setFX(deck, 1, Math.round(ny * 70));
        break;
      case 'juggle':
        engine.setPitchBend(deck, (nx - 0.5) * 0.4);
        engine.setEchoStrength(deck, Math.round(ny * 55));
        break;
      case 'resonate':
        engine.setEchoStrength(deck, Math.round(25 + nx * 75));
        engine.setFilter(deck, Math.round((1 - ny) * 55));
        engine.setFX(deck, 2, Math.round(ny * 45));
        break;
      case 'modulate':
        engine.setFilter(deck, Math.round(ny * 85));
        engine.setFX(deck, 2, Math.round(nx * 80));
        engine.setEchoStrength(deck, Math.round(nx * 35));
        break;
      case 'warp':
        engine.setPitchBend(deck, (nx - 0.5) * 0.5);
        engine.setFilter(deck, Math.round((1 - ny) * 60));
        engine.setEchoStrength(deck, Math.round(ny * 60));
        break;
      default:
        break;
    }
  });
}

/** Ripristina i parametri del deck dopo il rilascio del pad X/Y. */
export function resetXyDeckFx(engine: DJEngine, deck: DeckSide, state: ConsoleDeckState): void {
  engine.setPitchBend(deck, 0);
  engine.setFilter(deck, state.filter);
  engine.setEchoStrength(deck, 0);
  engine.setFX(deck, 2, 0);
  engine.setFX(deck, 1, 0);
}

export function applyCrossfaderFx(engine: DJEngine, crossfader: number, fx: CrossfaderFxId): void {
  if (fx === 'off') return;
  const outA = Math.max(0, crossfader);
  const outB = Math.max(0, -crossfader);
  const apply = (deck: DeckSide, amount: number) => {
    if (fx === 'filter') {
      engine.setFilter(deck, Math.round(amount * 85));
      engine.setEchoStrength(deck, 0);
    } else if (fx === 'echo') {
      engine.setEchoStrength(deck, Math.round(amount * 75));
      engine.setFilter(deck, Math.round(amount * 20));
    } else if (fx === 'riser') {
      engine.setFilter(deck, Math.round(amount * 55));
      engine.setEchoStrength(deck, Math.round(amount * 55));
      engine.setFX(deck, 2, Math.round(amount * 35));
    } else {
      engine.setFilter(deck, Math.round(amount * 95));
      engine.setEchoStrength(deck, Math.round(amount * 45));
    }
  };
  apply('A', outA);
  apply('B', outB);
}
