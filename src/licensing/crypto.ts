import { LICENSE_PUBLIC_KEY_SPKI_BASE64 } from './publicKey';

const textEncoder = new TextEncoder();

export function base64ToBytes(base64: string): Uint8Array {
  const normalized = base64.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToBytes(value: string): Uint8Array {
  return base64ToBytes(value);
}

export function utf8ToBytes(value: string): Uint8Array {
  return textEncoder.encode(value);
}

export function bytesToUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

let publicKeyPromise: Promise<CryptoKey> | null = null;

export function importLicensePublicKey(): Promise<CryptoKey> {
  if (!publicKeyPromise) {
    publicKeyPromise = crypto.subtle.importKey(
      'spki',
      base64ToBytes(LICENSE_PUBLIC_KEY_SPKI_BASE64),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
  }
  return publicKeyPromise;
}

/** Verifica una firma ECDSA P-256 / SHA-256. La firma è in base64url. */
export async function verifyEcdsaSignature(
  message: string,
  signatureBase64Url: string,
): Promise<boolean> {
  try {
    const key = await importLicensePublicKey();
    return await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      base64UrlToBytes(signatureBase64Url),
      utf8ToBytes(message),
    );
  } catch {
    return false;
  }
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', utf8ToBytes(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function randomHex(byteLength = 16): string {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

/** Rompe la firma in gruppi leggibili: NC-XXXX-XXXX-... */
export function formatDeviceId(hash: string): string {
  const upper = hash.toUpperCase();
  const groups = upper.match(/.{1,8}/g) ?? [upper];
  return `NC-${groups.join('-')}`;
}
