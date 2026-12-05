const PREFIX = 'ncpro.';

/** Prefisso comune di tutte le chiavi locali dell'app. */
export const STORAGE_PREFIX = PREFIX;

export const STORAGE_KEYS = {
  consents: `${PREFIX}consents.v1`,
  deviceId: `${PREFIX}device.id.v1`,
  deviceSecret: `${PREFIX}device.secret.v1`,
  licenseToken: `${PREFIX}license.token.v1`,
  trialStart: `${PREFIX}trial.start.v1`,
  maxTrustedTime: `${PREFIX}time.max.v1`,
  clockFlag: `${PREFIX}time.clockflag.v1`,
  lastTimeSync: `${PREFIX}time.last.v1`,
} as const;

export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage pieno o bloccato: l'app continua a funzionare in memoria.
  }
}

export function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // no-op
  }
}

export function readJson<T>(key: string): T | null {
  const raw = readStorage(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    writeStorage(key, JSON.stringify(value));
  } catch {
    // no-op
  }
}

export function readNumber(key: string): number | null {
  const raw = readStorage(key);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export function writeNumber(key: string, value: number): void {
  writeStorage(key, String(value));
}

/**
 * Rimuove TUTTE le chiavi locali dell'app (prefisso `ncpro.`), non solo quelle
 * note: usato dal diritto all'oblio / cancellazione dati locali.
 */
export function removeAllAppStorage(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(STORAGE_PREFIX)) keys.push(key);
    }
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Storage non disponibile: no-op.
  }
}
