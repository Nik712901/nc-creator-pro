# GENERATORE PRIVATO LICENZE — NC CREATOR PRO

⚠️ **Questa cartella non fa parte del bundle client.** Vite compila solo `src/`.
La chiave privata ECDSA P-256 è custodita **solo qui** e sul tuo Desktop
(`GENERATORE-LICENZE-NC-PRO.html`). Non copiarla mai in `src/`, `public/` o
`dist/`.

## Password della chiave privata

Password iniziale:

```text
NC-CREATOR-PRO-ADMIN-2026!
```

Puoi cambiarla rigenerando la coppia chiavi (vedi sotto).

## Strumento ad 1 clic (consigliato)

Apri:

```text
C:\Users\x\Desktop\GENERATORE-LICENZE-NC-PRO.html
```

1. Inserisci la password.
2. Incolla il **Device ID** del cliente (lo trova in ⚙️ Impostazioni →
   ⚖️ Privacy & Note Legali, oppure nel badge licenza dell'header).
3. Scegli piano **BASIC** o **PRO**, nome cliente, validità e numero massimo
   dispositivi.
4. Clicca **GENERA LICENZA FIRMATA**.
5. Copia il token `NCPRO1.…` o scarica il file `.nclic` e invialo al cliente.
6. Il cliente lo incolla in **Attiva licenza** dentro l'app.

## CLI Node

```powershell
$env:NC_ADMIN_PASSWORD="NC-CREATOR-PRO-ADMIN-2026!"
node admin-license-generator/generate-license.mjs `
  --plan PRO `
  --customer "Mario Rossi" `
  --device "NC-XXXXXXXX-XXXXXXXX-..." `
  --days 365 `
  --max-devices 1 `
  --out licenses/mario-rossi.nclic
```

Parametri:

- `--plan BASIC|PRO`
- `--customer "Nome"`
- `--device "NC-..."` (ripetibile per più dispositivi)
- `--days 0` = licenza permanente (default 365)
- `--max-devices 1`
- `--note "..."` (opzionale)
- `--out percorso` (opzionale)

La password può essere passata con `NC_ADMIN_PASSWORD`, altrimenti viene
richiesta a terminale.

## Sicurezza

- Firma: **ECDSA P-256 / SHA-256**, formato token `NCPRO1.<payload>.<firma>`.
- Il client verifica la firma usando **solo** la chiave pubblica incorporata.
- La chiave privata è cifrata con **AES-GCM-256** e derivazione **PBKDF2-SHA256**
  (250.000 iterazioni).
- Ogni token è legato agli ID dispositivo indicati e a `maxDevices`.
- La chiave privata non esiste nel codice client: keygen/crack offline impossibili.

## Endpoint timestamp firmato (trial anti-rollback)

Per abilitare la verifica server-side su Vercel imposta le variabili
d'ambiente del progetto.

Il modo più semplice per ottenere il valore da incollare:

```powershell
$env:NC_ADMIN_PASSWORD="NC-CREATOR-PRO-ADMIN-2026!"
node admin-license-generator/scripts/export-time-env.mjs
```

Lo script decifra la chiave **solo in memoria** e stampa il valore di
`NC_LICENSE_PRIVATE_KEY_JWK` (non scrive nulla su disco). Poi su Vercel →
Project → Settings → Environment Variables aggiungi:

```text
NC_LICENSE_PRIVATE_KEY_JWK={"kty":"EC","crv":"P-256","x":"...","y":"...","d":"..."}
```

oppure:

```text
NC_LICENSE_PRIVATE_KEY_PKCS8_B64=<PKCS8 base64>
```

L'endpoint `api/time.ts` restituisce `{ v, ts, nonce, signature }`; il client
verifica la firma con la chiave pubblica e usa `ts` come tempo affidabile.
Se l'endpoint non è configurato o non è raggiungibile, l'app continua a
funzionare con l'ora locale protetta dal build time e dal tempo massimo
osservato (anti-rollback locale).

## Rotazione chiavi

```powershell
node admin-license-generator/scripts/generate-keypair.mjs
```

Lo script rigenera:

- `admin-license-generator/private-key.encrypted.json` (segreta, ignorata da git)
- `admin-license-generator/public-key.json`
- stampa la nuova chiave pubblica da incollare in
  `src/licensing/publicKey.ts`.

Tutte le licenze emesse con la vecchia chiave cessano di funzionare: ruota le
chiavi solo con una migrazione pianificata.
