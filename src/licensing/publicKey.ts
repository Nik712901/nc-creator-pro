/**
 * Chiave pubblica ECDSA P-256 (SPKI, base64) incorporata nel client.
 *
 * La chiave PRIVATA non è presente nel bundle: vive esclusivamente dentro
 * `admin-license-generator/` e sul Desktop dell'amministratore. Senza la
 * chiave privata è matematicamente impossibile forgiare token validi.
 *
 * Rotazione chiavi: rigenerare con
 *   node admin-license-generator/scripts/generate-keypair.mjs
 * e sostituire il valore qui sotto.
 */
export const LICENSE_PUBLIC_KEY_SPKI_BASE64 =
  'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEc5qNoL+70gWEjw9HrfYsxkcgD8vU62C1TAtjBlMux3NjvljJ8GeWgFRmceTksniKujIySIOJBQvIwwJu6vwupQ==';

/** Prefisso dei token firmati. */
export const LICENSE_TOKEN_PREFIX = 'NCPRO1';

/** Versione corrente dell'informativa privacy. */
export const PRIVACY_POLICY_VERSION = '2026-12-05';

/** Versione corrente dell'EULA. */
export const EULA_VERSION = '2026-12-05';

/** Durata del periodo di prova. */
export const TRIAL_DAYS = 7;
export const TRIAL_DURATION_MS = TRIAL_DAYS * 24 * 60 * 60 * 1000;

/** Tolleranza anti-rollback dell'orologio (5 minuti). */
export const CLOCK_ROLLBACK_TOLERANCE_MS = 5 * 60 * 1000;

/** Endpoint server-side per il timestamp firmato. */
export const TIME_ENDPOINT = '/api/time';

/** Intervallo di persistenza del tempo massimo osservato. */
export const TIME_PERSIST_INTERVAL_MS = 30 * 1000;
