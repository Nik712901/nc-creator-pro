import { base64UrlToBytes, bytesToUtf8, verifyEcdsaSignature } from './crypto';
import { LICENSE_TOKEN_PREFIX, CLOCK_ROLLBACK_TOLERANCE_MS } from './publicKey';
import type { PaidPlanId } from './config';

export interface LicensePayload {
  v: number;
  id: string;
  plan: PaidPlanId;
  customer: string;
  deviceIds: string[];
  maxDevices: number;
  issuedAt: number;
  expiresAt: number | null;
  note?: string;
}

export type LicenseValidationResult =
  | { ok: true; payload: LicensePayload }
  | {
      ok: false;
      error:
        | 'format'
        | 'signature'
        | 'payload'
        | 'plan'
        | 'device'
        | 'device-limit'
        | 'expired'
        | 'not-yet-valid';
      message: string;
    };

const TOKEN_REGEX = new RegExp(`^${LICENSE_TOKEN_PREFIX}\\.([A-Za-z0-9_-]+)\\.([A-Za-z0-9_-]+)$`);

function normalizeDeviceId(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Verifica un token di licenza firmato ECDSA P-256.
 *
 * Non esiste alcun percorso "offline keygen": senza la chiave privata la
 * firma non può essere prodotta. Il client verifica solo con la chiave
 * pubblica incorporata.
 */
export async function verifyLicenseToken(
  token: string,
  deviceId: string,
  now: number,
): Promise<LicenseValidationResult> {
  const cleaned = token.replace(/\s+/g, '');
  const match = TOKEN_REGEX.exec(cleaned);
  if (!match) {
    return {
      ok: false,
      error: 'format',
      message: 'Formato licenza non valido. Incolla il codice completo ricevuto.',
    };
  }

  const [, payloadPart, signaturePart] = match;
  const signedMessage = `${LICENSE_TOKEN_PREFIX}.${payloadPart}`;

  const signatureValid = await verifyEcdsaSignature(signedMessage, signaturePart);
  if (!signatureValid) {
    return {
      ok: false,
      error: 'signature',
      message: 'Firma crittografica non valida: licenza contraffatta o alterata.',
    };
  }

  let payload: LicensePayload;
  try {
    payload = JSON.parse(bytesToUtf8(base64UrlToBytes(payloadPart))) as LicensePayload;
  } catch {
    return { ok: false, error: 'payload', message: 'Contenuto della licenza illeggibile.' };
  }

  if (
    !payload ||
    payload.v !== 1 ||
    (payload.plan !== 'BASIC' && payload.plan !== 'PRO') ||
    !Array.isArray(payload.deviceIds) ||
    typeof payload.maxDevices !== 'number' ||
    typeof payload.issuedAt !== 'number' ||
    (payload.expiresAt !== null && typeof payload.expiresAt !== 'number')
  ) {
    return { ok: false, error: 'plan', message: 'Licenza non riconosciuta o piano non valido.' };
  }

  if (payload.deviceIds.length === 0 || payload.deviceIds.length > payload.maxDevices) {
    return {
      ok: false,
      error: 'device-limit',
      message: 'Licenza non valida: numero di dispositivi superiore al limite autorizzato.',
    };
  }

  const currentDevice = normalizeDeviceId(deviceId);
  const boundDevices = payload.deviceIds.map(normalizeDeviceId);
  if (!boundDevices.includes(currentDevice)) {
    return {
      ok: false,
      error: 'device',
      message:
        'Questa licenza è legata a un altro dispositivo. Attiva una licenza per il Device ID mostrato qui.',
    };
  }

  if (payload.issuedAt > now + CLOCK_ROLLBACK_TOLERANCE_MS) {
    return {
      ok: false,
      error: 'not-yet-valid',
      message: 'Data di emissione della licenza non valida.',
    };
  }

  if (payload.expiresAt !== null && now > payload.expiresAt) {
    return {
      ok: false,
      error: 'expired',
      message: 'Licenza scaduta. Contatta l’assistenza per il rinnovo.',
    };
  }

  return { ok: true, payload };
}
