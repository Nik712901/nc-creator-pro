#!/usr/bin/env node
/**
 * Rigenera la coppia chiavi ECDSA P-256 e cifra la chiave privata con AES-GCM.
 * ATTENZIONE: tutte le licenze emesse con la chiave precedente non saranno più
 * valide. Aggiorna poi src/licensing/publicKey.ts con la nuova chiave pubblica.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { webcrypto } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const subtle = webcrypto.subtle;
const password = process.env.NC_ADMIN_PASSWORD || 'NC-CREATOR-PRO-ADMIN-2026!';

function base64url(bytes) {
  return Buffer.from(bytes).toString('base64url');
}

async function main() {
  const pair = await subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  );
  const spki = await subtle.exportKey('spki', pair.publicKey);
  const jwk = await subtle.exportKey('jwk', pair.privateKey);

  const encoder = new TextEncoder();
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const baseKey = await subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  const aesKey = await subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );
  const secretJson = JSON.stringify({
    privateJwk: jwk,
    publicSpki: Buffer.from(spki).toString('base64'),
  });
  const cipher = await subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoder.encode(secretJson));

  const encrypted = {
    v: 1,
    alg: 'AES-GCM-256',
    kdf: 'PBKDF2-SHA256',
    iterations: 250000,
    salt: base64url(salt),
    iv: base64url(iv),
    data: base64url(cipher),
    note: 'Chiave privata ECDSA P-256 cifrata AES-GCM 256. NON committare.',
  };

  const publicBase64 = Buffer.from(spki).toString('base64');

  writeFileSync(
    path.join(root, 'private-key.encrypted.json'),
    `${JSON.stringify(encrypted, null, 2)}\n`,
    'utf8',
  );
  writeFileSync(
    path.join(root, 'public-key.json'),
    `${JSON.stringify(
      {
        alg: 'ECDSA',
        crv: 'P-256',
        spkiBase64: publicBase64,
        tokenPrefix: 'NCPRO1',
      },
      null,
      2,
    )}\n`,
    'utf8',
  );

  console.log('✅ Nuova coppia chiavi generata.');
  console.log(`Password usata: ${password}`);
  console.log('\nIncolla questa chiave pubblica in src/licensing/publicKey.ts:\n');
  console.log(publicBase64);
  console.log(
    '\n⚠️  Distribuisci una nuova build del client. Le vecchie licenze non saranno più valide.',
  );
}

main().catch((error) => {
  console.error('Errore:', error);
  process.exitCode = 1;
});
