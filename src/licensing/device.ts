import { formatDeviceId, randomHex, sha256Hex } from './crypto';
import { readStorage, STORAGE_KEYS, writeStorage } from './storage';

/**
 * Firma hardware SHA-256.
 *
 * Combina segnali stabili del dispositivo con un segreto di installazione
 * persistito. Il risultato è un ID univoco di 64 caratteri hex, mostrato
 * all'utente in forma leggibile (NC-XXXXXXXX-...). Lo stesso ID viene
 * incorporato nei token firmati e verificato lato client: un token emesso per
 * un dispositivo non funziona su un altro.
 */
async function collectHardwareSignals(): Promise<string> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const scr = typeof screen !== 'undefined' ? screen : undefined;
  const signals: string[] = ['ncpro-hw-v1'];

  if (nav) {
    signals.push(nav.platform ?? '');
    signals.push(String(nav.hardwareConcurrency ?? ''));
    signals.push(nav.language ?? '');
    signals.push(nav.languages?.join(',') ?? '');
  }

  if (scr) {
    signals.push(`${scr.width}x${scr.height}x${scr.colorDepth}`);
    signals.push(`${scr.availWidth}x${scr.availHeight}`);
  }

  try {
    signals.push(Intl.DateTimeFormat().resolvedOptions().timeZone ?? '');
  } catch {
    signals.push('');
  }

  // Info native Electron (se il preload è disponibile).
  try {
    const machine = await window.ncDesktop?.getMachineInfo?.();
    if (machine) {
      signals.push(machine.platform ?? '');
      signals.push(machine.arch ?? '');
      signals.push(machine.hostname ?? '');
      signals.push(machine.cpuModel ?? '');
      signals.push(String(machine.totalMemory ?? ''));
    }
  } catch {
    // ambienti web/Android: nessun bridge Electron
  }

  // Info piattaforma Capacitor (senza plugin aggiuntivi).
  const capacitor = (window as unknown as {
    Capacitor?: { getPlatform?: () => string; isNativePlatform?: () => boolean };
  }).Capacitor;
  if (capacitor?.isNativePlatform?.()) {
    signals.push(`capacitor:${capacitor.getPlatform?.() ?? 'native'}`);
  }

  return signals.join('|');
}

let cachedDeviceId: string | null = null;
let pendingDeviceId: Promise<string> | null = null;

export async function getDeviceId(): Promise<string> {
  if (cachedDeviceId) return cachedDeviceId;
  if (pendingDeviceId) return pendingDeviceId;

  pendingDeviceId = (async () => {
    const stored = readStorage(STORAGE_KEYS.deviceId);
    if (stored && stored.trim().length > 0) {
      cachedDeviceId = stored;
      return stored;
    }

    let secret = readStorage(STORAGE_KEYS.deviceSecret);
    if (!secret) {
      secret = randomHex(32);
      writeStorage(STORAGE_KEYS.deviceSecret, secret);
    }

    const signals = await collectHardwareSignals();
    const hash = await sha256Hex(`${signals}|secret:${secret}`);
    const formatted = formatDeviceId(hash);
    writeStorage(STORAGE_KEYS.deviceId, formatted);
    cachedDeviceId = formatted;
    return formatted;
  })();

  try {
    return await pendingDeviceId;
  } finally {
    pendingDeviceId = null;
  }
}

/** Forza il ricalcolo dopo un reset dati (usato dalla Privacy tab). */
export function resetDeviceIdentity(): void {
  cachedDeviceId = null;
}
