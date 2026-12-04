import type { DeckKey, DeckTrack, ProDeckState, VideoTransition } from '@/types';
import type { VocalSettings } from '@/engine/vocalSettingsStore';

/**
 * Formato di progetto NC CREATOR PRO: file JSON `.ncpro.json` che contiene
 * l'intera configurazione della sessione (brani, BPM, hot cues, loop,
 * EQ 10-band, impostazioni vocal/pitch/reverb).
 */
export interface NCProjectFile {
  format: 'ncpro';
  version: number;
  savedAt?: string;
  layout?: '2' | '4';
  tracks?: Partial<Record<DeckKey, DeckTrack | null>>;
  deckStates?: Partial<Record<DeckKey, ProDeckState>>;
  bpmOverrides?: Partial<Record<DeckKey, number>>;
  crossfader?: number;
  masterVolume?: number;
  favorites?: string[];
  videoTransition?: VideoTransition;
  vocal?: VocalSettings;
  /** Nome del progetto mostrato nei messaggi. */
  name?: string;
}

export function createEmptyProject(vocal: VocalSettings): NCProjectFile {
  return {
    format: 'ncpro',
    version: 1,
    savedAt: new Date().toISOString(),
    vocal,
  };
}

export function downloadProjectFile(project: NCProjectFile): string {
  const stamp = new Date()
    .toISOString()
    .replace(/[:T]/g, '-')
    .replace(/\..+$/, '');
  const fileName = `NC-Creator-Pro-${stamp}.ncpro.json`;
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return fileName;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseProjectFile(text: string): NCProjectFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Il file non è un JSON valido.');
  }
  if (!isRecord(parsed) || parsed.format !== 'ncpro') {
    throw new Error('File .ncpro.json non riconosciuto.');
  }
  return parsed as unknown as NCProjectFile;
}
