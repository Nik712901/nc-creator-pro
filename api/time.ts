/**
 * Endpoint server-side per il timestamp firmato ECDSA P-256.
 *
 * La chiave privata arriva SOLO da variabili d'ambiente Vercel, mai dal client:
 *   NC_LICENSE_PRIVATE_KEY_JWK   = JSON della JWK privata (P-256)
 * oppure
 *   NC_LICENSE_PRIVATE_KEY_PKCS8_B64 = PKCS#8 base64 della chiave privata
 *
 * Il client verifica la firma con la chiave pubblica incorporata e usa `ts`
 * come tempo affidabile anti-rollback per il trial di 7 giorni.
 */
import { webcrypto } from 'node:crypto';

interface ApiRequest {
  method?: string;
}

interface ApiResponse {
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponse;
  json(body: unknown): void;
  end(): void;
}

const subtle = webcrypto.subtle;

function base64ToBytes(base64: string): Uint8Array {
  const normalized = base64.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

function bytesToBase64Url(bytes: ArrayBuffer): string {
  return Buffer.from(bytes).toString('base64url');
}

async function loadPrivateKey(): Promise<CryptoKey | null> {
  try {
    const jwkRaw = process.env.NC_LICENSE_PRIVATE_KEY_JWK;
    if (jwkRaw) {
      const jwk = JSON.parse(jwkRaw) as JsonWebKey;
      return await subtle.importKey(
        'jwk',
        jwk,
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['sign'],
      );
    }
    const pkcs8 = process.env.NC_LICENSE_PRIVATE_KEY_PKCS8_B64;
    if (pkcs8) {
      return await subtle.importKey(
        'pkcs8',
        base64ToBytes(pkcs8),
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['sign'],
      );
    }
    return null;
  } catch {
    return null;
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ error: 'method_not_allowed' });
    return;
  }

  const key = await loadPrivateKey();
  if (!key) {
    res.status(503).json({
      error: 'time_service_unavailable',
      message: 'NC_LICENSE_PRIVATE_KEY_JWK / PKCS8 non configurata.',
    });
    return;
  }

  const ts = Date.now();
  const nonceBytes = webcrypto.getRandomValues(new Uint8Array(16));
  const nonce = Buffer.from(nonceBytes).toString('hex');
  const message = `NC-TIME-V1|${ts}|${nonce}`;
  const signature = await subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(message),
  );

  res.status(200).json({
    v: 1,
    ts,
    nonce,
    signature: bytesToBase64Url(signature),
  });
}
