import {
  CLOCK_ROLLBACK_TOLERANCE_MS,
  TIME_ENDPOINT,
} from './publicKey';
import { base64UrlToBytes, bytesToUtf8, verifyEcdsaSignature } from './crypto';
import { readNumber, readStorage, STORAGE_KEYS, writeNumber, writeStorage } from './storage';

export interface TrustedTimeResult {
  ts: number;
  source: 'server' | 'local';
  tampered: boolean;
  serverError?: string;
}

interface SignedTimeResponse {
  v: number;
  ts: number;
  nonce: string;
  signature: string;
}

/** Timestamp minimo accettato: il build dell'app (anti-retrodatazione). */
function buildTime(): number {
  try {
    return typeof __NC_BUILD_TIME__ === 'number' && Number.isFinite(__NC_BUILD_TIME__)
      ? __NC_BUILD_TIME__
      : 0;
  } catch {
    return 0;
  }
}

function storedMax(): number {
  return Math.max(readNumber(STORAGE_KEYS.maxTrustedTime) ?? 0, buildTime());
}

function getTimeEndpoint(): string {
  const configured = import.meta.env.VITE_TIME_API_URL as string | undefined;
  return configured && configured.trim() ? configured.trim() : TIME_ENDPOINT;
}

/** Verifica il timestamp firmato dal server con la chiave pubblica ECDSA. */
async function fetchSignedServerTime(signal: AbortSignal): Promise<number | null> {
  const desktopTime = await window.ncDesktop?.getTrustedTime?.();
  if (desktopTime) {
    const message = `NC-TIME-V1|${desktopTime.ts}|${desktopTime.nonce}`;
    if (await verifyEcdsaSignature(message, desktopTime.signature)) return desktopTime.ts;
  }

  try {
    const response = await fetch(getTimeEndpoint(), {
      method: 'GET',
      cache: 'no-store',
      credentials: 'omit',
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const json = (await response.json()) as Partial<SignedTimeResponse>;
    if (
      json.v !== 1 ||
      typeof json.ts !== 'number' ||
      !Number.isFinite(json.ts) ||
      typeof json.nonce !== 'string' ||
      typeof json.signature !== 'string'
    ) {
      return null;
    }
    const message = `NC-TIME-V1|${json.ts}|${json.nonce}`;
    if (!(await verifyEcdsaSignature(message, json.signature))) return null;
    return json.ts;
  } catch {
    return null;
  }
}

/**
 * Restituisce l'ora affidabile applicando:
 *  - timestamp firmato server-side (quando raggiungibile);
 *  - floor del build time;
 *  - monotonicità del massimo tempo osservato;
 *  - rilevamento rollback dell'orologio di sistema.
 */
export async function resolveTrustedTime(forceServer = false): Promise<TrustedTimeResult> {
  const systemNow = Date.now();
  let maxSeen = storedMax();
  let serverError: string | undefined;
  let serverTs: number | null = null;

  const lastSync = readNumber(STORAGE_KEYS.lastTimeSync) ?? 0;
  const shouldFetch = forceServer || Date.now() - lastSync > 10 * 60 * 1000;
  let timeoutId: number | undefined;

  if (shouldFetch) {
    const controller = new AbortController();
    timeoutId = window.setTimeout(() => controller.abort(), 6500);
    try {
      serverTs = await fetchSignedServerTime(controller.signal);
      if (serverTs === null) serverError = 'time endpoint non disponibile';
      else writeNumber(STORAGE_KEYS.lastTimeSync, Date.now());
    } catch {
      serverError = 'time endpoint non disponibile';
    } finally {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    }
  }

  if (serverTs !== null && Number.isFinite(serverTs)) {
    maxSeen = Math.max(maxSeen, serverTs, buildTime());
  }

  // Rollback se il sistema è indietro rispetto al massimo già osservato.
  let tampered = systemNow + CLOCK_ROLLBACK_TOLERANCE_MS < maxSeen;
  if (tampered) {
    writeStorage(STORAGE_KEYS.clockFlag, '1');
  } else if (serverTs !== null && Math.abs(serverTs - systemNow) <= CLOCK_ROLLBACK_TOLERANCE_MS) {
    writeStorage(STORAGE_KEYS.clockFlag, '0');
    tampered = false;
  }

  if (serverTs === null && readStorage(STORAGE_KEYS.clockFlag) === '1') {
    tampered = true;
  }

  const effectiveNow = Math.max(systemNow, maxSeen, serverTs ?? 0);
  if (!tampered || serverTs !== null) {
    if (effectiveNow > (readNumber(STORAGE_KEYS.maxTrustedTime) ?? 0)) {
      writeNumber(STORAGE_KEYS.maxTrustedTime, effectiveNow);
    }
  }

  return {
    ts: tampered ? maxSeen : effectiveNow,
    source: serverTs !== null ? 'server' : 'local',
    tampered,
    serverError,
  };
}

/** Persistenza periodica del tempo massimo (protegge rollback a runtime). */
export function persistMaxObservedTime(ts: number): void {
  const stored = readNumber(STORAGE_KEYS.maxTrustedTime) ?? 0;
  if (ts > stored + 1000) writeNumber(STORAGE_KEYS.maxTrustedTime, ts);
}

export function decodeSignedTimeForDebug(payloadB64: string): string {
  try {
    return bytesToUtf8(base64UrlToBytes(payloadB64));
  } catch {
    return '';
  }
}
