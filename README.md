# SpatialDJ-Studio

Software DJ e studio di produzione musicale all-in-one, innovativo e "spaziale", utilizzabile su PC, tablet e smartphone.

## Fase 1 - Struttura base

- React 18 + TypeScript + Vite
- Tailwind CSS (design system dark-mode, glassmorphism, neon ciano/viola)
- Layout 100% responsive (PC/Tablet landscape + Smartphone portrait)
- Vista "DJ & Stems" con 2 deck, jog-wheel, forma d'onda, controlli play/cue, pitch slider e mixer centrale
- PWA base (manifest.json + service worker)

## Avvio

```bash
npm install
npm run dev
```

Il server si avvia su `http://localhost:5173` e su `http://<IP-locale>:5173` (grazie a `--host`), così puoi testarlo anche da smartphone sulla stessa rete Wi-Fi.

## Struttura

```
src/
  components/layout/     Shell, TopBar, ModeSelector
  components/dj/         Deck, JogWheel, Waveform, DeckControls, PitchSlider, AIStemsButtons
  components/mixer/      CentralMixer, Crossfader, MasterVolume, EQControls
  views/                 DJStemsView, StudioSequencerView, AICopilotView
  hooks/                 useMediaQuery
  utils/                 cn, theme
  types/                 index.ts
  main.tsx, App.tsx, index.css
```