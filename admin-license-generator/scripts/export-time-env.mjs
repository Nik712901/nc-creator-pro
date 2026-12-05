#!/usr/bin/env node
/**
 * Esporta la JWK privata per configurare il timestamp firmato su Vercel.
 *
 * NON scrive nulla su disco: stampa solo il valore da incollare nelle
 * Environment Variables del progetto Vercel.
 *
 *   $env:NC_ADMIN_PASSWORD="..."
 *   node admin-license-generator/scripts/export-time-env.mjs
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { webcrypto } from 'node:crypto';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const subtle = webcrypto.subtle;

function b64urlToBytes(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

async function getPassword() {
  if (process.env.NC_ADMIN_PASSWORD) return process.env.NC_ADMIN_PASSWORD;
  const rl = readline.createInterface({ input, output });
  try {
    return (await rl.question('Password chiave privata: ')).trim();
  } finally {
    rl.close();
  }
}

async function main() {
  const encrypted = JSON.parse(
    readFileSync(path.join(root, 'private-key.encrypted.json'), 'utf8'),
  );
  const password = await getPassword();
  if (!password) {
    console.error('❌ Password mancante.');
    process.exitCode = 1;
    return;
  }

  const baseKey = await subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const aesKey = await subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: b64urlToBytes(encrypted.salt),
      iterations: encrypted.iterations ?? 250000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );

  let payload;
  try {
    const plain = await subtle.decrypt(
      { name: 'AES-GCM', iv: b64urlToBytes(encrypted.iv) },
      aesKey,
      b64urlToBytes(encrypted.data),
    );
    payload = JSON.parse(new TextDecoder().decode(plain));
  } catch {
    console.error('❌ Password errata o chiave illeggibile.');
    process.exitCode = 1;
    return;
  }

  const jwk = JSON.stringify(payload.privateJwk);

  console.log('\nIncolla questa variabile su Vercel → Project → Settings → Environment Variables:\n');
  console.log('NC_LICENSE_PRIVATE_KEY_JWK');
  console.log(jwk);
  console.log('\n⚠️  Segreto: non condividerlo, non committarlo, non metterlo nel client.');
  console.log('Poi esegui il redeploy di api/time.ts.\n');
}

main().catch((error) => {
  console.error('Errore:', error);
  process.exitCode = 1;
});
