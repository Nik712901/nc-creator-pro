/**
 * src/utils/realSamples.ts
 * ============================================================================
 * CAMPIONI AUDIO REALI INTEGRATI LOCALMENTE per NC CREATOR PRO / SpatialDJ-Studio.
 *
 * Tutti i suoni (applausi, ovazione, air horn, sirena, esplosione, sax, laser)
 * sono file audio REALI in formato MP3 collocati in public/samples/ e serviti
 * come risorse locali (./samples/*.mp3).
 *
 * Nessun generatore di rumore bianco / sintetico: se un file manca,
 * getRealSample restituisce null (silenzio sicuro, mai fruscio).
 * ============================================================================
 */

export type RealSampleId =
  | 'applause'
  | 'ovation'
  | 'airhorn'
  | 'siren'
  | 'explosion'
  | 'sax'
  | 'laser';

export interface RealSampleEntry {
  id: RealSampleId;
  /** Nome file in public/samples/. */
  file: string;
  /** Titolo / provenienza per i crediti. */
  credit: string;
  /** Durata approssimativa in secondi. */
  duration: number;
  /** Formato del file locale. */
  format: 'mp3';
}

/* ------------------------------------------------------------------ */
/* Catalogo campioni locali reali (public/samples/)                   */
/* ------------------------------------------------------------------ */

const SAMPLES_DIR = './samples';

export const REAL_SAMPLES: Record<RealSampleId, RealSampleEntry> = {
  applause: {
    id: 'applause',
    file: 'applause.mp3',
    credit: 'Applause.ogg - pubblico reale (Wikimedia Commons, CC BY-SA)',
    duration: 6.2,
    format: 'mp3',
  },
  ovation: {
    id: 'ovation',
    file: 'ovation.mp3',
    credit: 'CheeringCrowd - folla in ovazione (Internet Archive)',
    duration: 9,
    format: 'mp3',
  },
  airhorn: {
    id: 'airhorn',
    file: 'airhorn.mp3',
    credit: 'AirHorn - stadio (Internet Archive, CC0)',
    duration: 5.4,
    format: 'mp3',
  },
  siren: {
    id: 'siren',
    file: 'siren.mp3',
    credit: 'Police siren sound effect 1 (Internet Archive)',
    duration: 6.5,
    format: 'mp3',
  },
  explosion: {
    id: 'explosion',
    file: 'explosion.mp3',
    credit: 'Explosion Effects (78 rpm archive, Internet Archive)',
    duration: 6,
    format: 'mp3',
  },
  sax: {
    id: 'sax',
    file: 'sax.mp3',
    credit: 'Sax, Rock and Roll (ISRC USUAN1100086, Wikimedia Commons)',
    duration: 6.5,
    format: 'mp3',
  },
  laser: {
    id: 'laser',
    file: 'laser.mp3',
    credit: 'Laser - sound effect (Internet Archive)',
    duration: 1.3,
    format: 'mp3',
  },
};

/** URL relativo (compatibile con base './' di Electron e Capacitor). */
export function getRealSampleRelativeUrl(id: RealSampleId): string {
  return `${SAMPLES_DIR}/${REAL_SAMPLES[id].file}`;
}

/** URL assoluto risolto rispetto al documento corrente. */
export function resolveRealSampleUrl(id: RealSampleId): string {
  try {
    return new URL(getRealSampleRelativeUrl(id), document.baseURI).href;
  } catch {
    return getRealSampleRelativeUrl(id);
  }
}

/** Verifica che il file locale esista e superi i 10 KB (solo per http/https). */
async function sampleIsReal(url: string): Promise<boolean> {
  if (!/^https?:/i.test(url)) {
    // file:// (Electron) o protocolli Capacitor: i file sono inclusi nel bundle.
    return true;
  }
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (res.ok) {
      const size = Number(res.headers.get('content-length') ?? '0');
      if (size > 10240) return true;
      if (size > 0) return false;
    }
    const res2 = await fetch(url);
    if (!res2.ok) return false;
    const blob = await res2.blob();
    return blob.size > 10240;
  } catch {
    return false;
  }
}

/** Lista crediti di tutti i campioni configurati. */
export function getRealSampleCredits(): string[] {
  return Object.values(REAL_SAMPLES).map(
    (e) => `${e.file} - ${e.credit}`,
  );
}

/**
 * Restituisce l'URL locale di un campione reale dopo averne verificato
 * l'esistenza (> 10 KB). Restituisce null se il file manca o e' troppo
 * piccolo: mai rumore bianco di fallback, solo silenzio sicuro.
 */
export async function getRealSample(id: RealSampleId): Promise<string | null> {
  const entry = REAL_SAMPLES[id];
  if (!entry) return null;
  const url = resolveRealSampleUrl(id);
  const ok = await sampleIsReal(url);
  return ok ? url : null;
}

/** Precarica/verifica tutti i campioni in parallelo. */
export async function preloadAllRealSamples(): Promise<Record<RealSampleId, boolean>> {
  const ids = Object.keys(REAL_SAMPLES) as RealSampleId[];
  const entries = await Promise.all(
    ids.map(async (id) => {
      try {
        return [id, (await getRealSample(id)) !== null] as const;
      } catch {
        return [id, false] as const;
      }
    }),
  );
  const results = {} as Record<RealSampleId, boolean>;
  for (const [id, ok] of entries) results[id] = ok;
  return results;
}
