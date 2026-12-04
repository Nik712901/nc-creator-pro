import type { ChoirStyle } from './ChoirSynth';
import type { NeuralVoiceId } from './HybridVocal';

/**
 * Impostazioni vocali condivise tra il pannello, il salvataggio progetto
 * (.ncpro.json) e il ripristino della sessione. Persistono anche quando il
 * VocalPanel viene smontato (chiusura modale / cambio scheda).
 */
export interface VocalSettings {
  lyricText: string;
  style: ChoirStyle;
  pitch: number;
  echo: number;
  reverb: number;
  loop: boolean;
  voice: NeuralVoiceId;
}

export const DEFAULT_VOCAL_SETTINGS: VocalSettings = {
  lyricText: '',
  style: 'trance-anthem',
  pitch: 0,
  echo: 34,
  reverb: 42,
  loop: false,
  voice: 'af_heart',
};

let current: VocalSettings = { ...DEFAULT_VOCAL_SETTINGS };
const listeners = new Set<(settings: VocalSettings) => void>();

function notify(): void {
  listeners.forEach((listener) => listener(current));
}

export function getVocalSettings(): VocalSettings {
  return current;
}

export function updateVocalSettings(patch: Partial<VocalSettings>): void {
  current = { ...current, ...patch };
  notify();
}

/** Sostituisce in blocco le impostazioni (usato dal caricamento progetto). */
export function replaceVocalSettings(next: Partial<VocalSettings> | undefined): void {
  current = { ...DEFAULT_VOCAL_SETTINGS, ...(next ?? {}) };
  notify();
}

export function subscribeVocalSettings(listener: (settings: VocalSettings) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
