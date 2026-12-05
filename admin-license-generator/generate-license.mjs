#!/usr/bin/env node
/**
 * Generatore CLI di licenze firmate per NC CREATOR PRO.
 * Esecuzione locale amministratore. NON distribuire questo file al cliente.
 *
 * Esempio:
 *   node admin-license-generator/generate-license.mjs \
 *     --plan PRO --customer "Mario Rossi" \
 *     --device "NC-XXXX..." --days 365 --max-devices 1
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { webcrypto } from 'node:crypto';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const subtle = webcrypto.subtle;
const TOKEN_PREFIX = 'NCPRO1';
const DEFAULT_PASSWORD = 'NC-CREATOR-PRO-ADMIN-2026!';

function parseArgs(argv) {
  const args = { devices: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    const value = argv[i + 1];
    if (key === '--plan') { args.plan = value; i += 1; }
    else if (key === '--customer') { args.customer = value; i += 1; }
    else if (key === '--device') { args.devices.push(value); i += 1; }
    else if (key === '--days') { args.days = Number(value); i += 1; }
    else if (key === '--max-devices') { args.maxDevices = Number(value); i += 1; }
    else if (key === '--note') { args.note = value; i += 1; }
    else if (key === '--out') { args.out = value; i += 1; }
    else if (key === '--help' || key === '-h') { args.help = true; }
  }
  return args;
}

function usage() {
  console.log(`
Generatore licenze NC CREATOR PRO (locale, chiave privata ECDSA P-256)

  --plan BASIC|PRO          Piano licenza (obbligatorio)
  --customer "Nome"         Nome cliente (obbligatorio)
  --device "NC-..."         Device ID (ripetibile, obbligatorio)
  --days N                  Validità in giorni; 0 = permanente (default 365)
  --max-devices N           Numero massimo dispositivi (default: numero di --device)
  --note "..."              Nota interna opzionale
  --out file.nclic          Salva il token in un file
  --help                    Mostra questo aiuto

Password: variabile NC_ADMIN_PASSWORD oppure richiesta interattiva.
`);
}

function base64ToBytes(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

async function getPassword() {
  if (process.env.NC_ADMIN_PASSWORD) return process.env.NC_ADMIN_PASSWORD;
  const rl = readline.createInterface({ input, output });
  try {
    const answer = await rl.question('Password chiave privata: ');
    return answer.trim() || DEFAULT_PASSWORD;
  } finally {
    rl.close();
  }
}

async function loadPrivateJwk(password) {
  const file = path.join(__dirname, 'private-key.encrypted.json');
  const encrypted = JSON.parse(readFileSync(file, 'utf8'));
  const salt = base64ToBytes(encrypted.salt);
  const iv = base64ToBytes(encrypted.iv);
  const data = base64ToBytes(encrypted.data);
  const encoder = new TextEncoder();
  const baseKey = await subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  const aesKey = await subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: encrypted.iterations ?? 250000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const plain = await subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, data);
  return JSON.parse(new TextDecoder().decode(plain)).privateJwk;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    usage();
    return;
  }

  const plan = String(args.plan || '').toUpperCase();
  if (plan !== 'BASIC' && plan !== 'PRO') {
    console.error('❌ Specifica --plan BASIC oppure --plan PRO');
    usage();
    process.exitCode = 1;
    return;
  }

  const customer = String(args.customer || '').trim();
  if (!customer) {
    console.error('❌ Specifica --customer "Nome cliente"');
    process.exitCode = 1;
    return;
  }

  const deviceIds = [...new Set(args.devices.map((id) => id.trim().toUpperCase()).filter(Boolean))];
  if (deviceIds.length === 0) {
    console.error('❌ Specifica almeno un --device "NC-..."');
    process.exitCode = 1;
    return;
  }

  const maxDevices = Number.isFinite(args.maxDevices)
    ? Math.max(1, Math.trunc(args.maxDevices))
    : deviceIds.length;
  if (deviceIds.length > maxDevices) {
    console.error(
      `❌ Hai indicato ${deviceIds.length} dispositivi ma --max-devices è ${maxDevices}.`,
    );
    process.exitCode = 1;
    return;
  }

  const days = Number.isFinite(args.days) ? Math.max(0, Math.trunc(args.days)) : 365;
  const password = await getPassword();

  let privateJwk;
  try {
    privateJwk = await loadPrivateJwk(password);
  } catch {
    console.error('❌ Password errata o chiave privata illeggibile.');
    process.exitCode = 1;
    return;
  }

  const key = await subtle.importKey(
    'jwk',
    privateJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );

  const issuedAt = Date.now();
  const expiresAt = days === 0 ? null : issuedAt + days * 24 * 60 * 60 * 1000;
  const payload = {
    v: 1,
    id: `NCP-${plan}-${Date.now().toString(36).toUpperCase()}-${webcrypto.getRandomValues(new Uint8Array(3)).reduce((acc, b) => acc + b.toString(16).padStart(2, '0'), '').toUpperCase()}`,
    plan,
    customer,
    deviceIds,
    maxDevices,
    issuedAt,
    expiresAt,
    note: args.note || '',
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const message = `${TOKEN_PREFIX}.${payloadB64}`;
  const signature = await subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(message),
  );
  const token = `${message}.${Buffer.from(signature).toString('base64url')}`;

  console.log('\n✅ LICENZA GENERATA');
  console.log(`Piano:      ${plan}`);
  console.log(`Cliente:    ${customer}`);
  console.log(`Device(s):  ${deviceIds.join(', ')}`);
  console.log(`Max device: ${maxDevices}`);
  console.log(
    `Scadenza:   ${expiresAt ? new Date(expiresAt).toLocaleString('it-IT') : 'PERMANENTE'}`,
  );
  console.log('\nToken:\n');
  console.log(token);

  if (args.out) {
    const outPath = path.resolve(process.cwd(), args.out);
    mkdirSync(path.dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${token}\n`, 'utf8');
    console.log(`\n💾 Salvato in: ${outPath}`);
  }
}

main().catch((error) => {
  console.error('Errore inatteso:', error);
  process.exitCode = 1;
});
