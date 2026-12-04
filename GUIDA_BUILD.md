# SpatialDJ-Studio — Guida Build

Guida ai comandi per la generazione degli installer finali del progetto.

## Prerequisiti

- Node.js >= 20
- npm >= 10
- Per i pacchetti nativi: **Electron** / **electron-builder** (desktop) e **Capacitor** (mobile).

## 1. Build Web (base)

```bash
npm run build
```

Output: cartella `dist/`.

## 2. Desktop — Electron + electron-builder

I programmatori nativi offline per:

- **Windows**: `npm run build:win`
- **macOS**: `npm run build:mac`
- **Linux**: `npm run build:linux`

Comandi equivalenti:

```bash
npm run electron:build        # electron-builder (usa la configurazione in package.json "build")
npm run build:win              # electron-builder --win
npm run build:mac              # electron-builder --mac
npm run build:linux            # electron-builder --linux
npm run electron:dev           # avvia Electron in modalità sviluppo (http://localhost:5173)
```

Gli installer generati si trovano nella cartella `release/`.

## 3. Mobile / Tablet — Capacitor (Android / iOS)

```bash
npm run cap:sync               # npx cap sync
npm run cap:add:android        # npx cap add android
npm run cap:add:ios            # npx cap add ios
npm run cap:android            # npx cap run android
npm run cap:ios                # npx cap run ios
npm run mobile:android        # alias di cap:android
npm run mobile:ios             # alias di cap:ios
```

## 4. Verifica finale

```bash
npx tsc --noEmit
```
