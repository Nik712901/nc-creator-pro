# PIANO COMPLETO RIDESIGN SPATIALDJ-STUDIO (NC CREATOR PRO)

## 📋 ARCHITETTURA GENERALE

### Viste da Mantenere (Desktop):
1. **Starter** - Vista semplificata per principianti
2. **Classic Pro** - Vista classica DJ con flip panel
3. **Studio Desktop** - Nuova vista console hardware fotorealistica (PRINCIPALE)

### Vista Mobile Automatica (< 768px):
- **SmartphoneHardwareView** ridisegnata con logica "zero schiacciamento"

### Rimuovere Completamente:
- ❌ 3D VIEW (ClassicProView: is3d state + button)
- ❌ Viste legacy non necessarie

---

## 🎯 FILE DA MODIFICARE / CREARE

### 1. CORE LAYOUT & SHELL
```
src/components/layout/Shell.tsx           # Nuovo layout 3-lati espandibili
src/components/layout/CoreConsole.tsx     # Consolle centrale hardware-style
src/components/layout/TopBar.tsx          # Barre superiore semplificata
src/components/layout/DockStage.tsx       # Dock perimetrali (top/left/right/bottom)
src/components/layout/CollapsibleSidebar.tsx  # Pannelli laterali espandibili
```

### 2. CONSOLE HARDWARE FOTOREALISTICA (Nuova Vista Principale)
```
src/views/StudioDesktopView.tsx           # NUOVA: Vista principale desktop
src/components/hardware/PhotorealJogWheel.tsx      # NUOVO: Jog wheel canvas 60/120fps
src/components/hardware/HardwareMixer.tsx          # NUOVO: Mixer centrale hardware
src/components/hardware/HardwareKnob.tsx           # NUOVO: Manopola 3D metallica
src/components/hardware/HardwareFader.tsx          # NUOVO: Fader verticale graduato
src/components/hardware/HardwarePitchSlider.tsx    # NUOVO: Pitch slider laterale
src/components/hardware/HardwareCrossfader.tsx     # NUOVO: Crossfader orizzontale
src/components/hardware/DualWaveformBar.tsx        # NUOVO: Barra waveform doppia + loop
src/components/hardware/LoopBarHardware.tsx        # NUOVO: Loop bar stile hardware
src/components/hardware/TransportButtons.tsx       # NUOVO: Tasti trasporto hardware
```

### 3. MOBILE / ANDROID APK - ZERO SCHIACCIAMENTO
```
src/components/touch/SmartphoneHardwareView.tsx    # RIDESIGN COMPLETO
src/components/touch/TouchDeck.tsx                  # RIDESIGN: Piatti sostituibili
src/components/touch/ModuleOverlay.tsx              # NUOVO: Overlay SAMPLER/FX/CUES/EQ/LIBRARY
src/components/touch/SamplerOverlay.tsx             # NUOVO: Griglia 3x3 pad colorati
src/components/touch/FxXYOverlay.tsx                # NUOVO: Pad X/Y con selezione effetto
src/components/touch/CuesOverlay.tsx                # NUOVO: Griglia 8 hot cues con tempi
src/components/touch/EQ10Fullscreen.tsx             # NUOVO: EQ 10 bande fullscreen
src/components/touch/LibraryCarousel.tsx            # NUOVO: Libreria con carosello copertine
```

### 4. DESKTOP 3-LATI ESPANDIBILI (Electron + Web)
```
src/components/pro/ProKeyboardWorkstation.tsx       # NUOVO: Tastiera elettronica professionale (LATO SUPERIORE)
src/components/pro/LeftRackPanel.tsx                # NUOVO: Regia Sinistra (Mic, Auto-Tune, Voice Changer, Vocal Pads)
src/components/pro/RightRackPanel.tsx               # NUOVO: Regia Destra (Stems, FX Pad, EQ10)
src/utils/windowExpansion.ts                        # NUOVO: Algoritmo espansione esterna Electron
electron/main.cjs                                   # MODIFICA: Gestione dock insets + finestre staccate
electron/preload.cjs                                # MODIFICA: API per espansione finestre
```

### 5. FINESTRE STACCATE 100% + KARAOKE ESTERNO
```
src/views/DetachedModuleView.tsx                    # FIX: Riempire 100% larghezza/altezza
src/views/KaraokeWindowView.tsx                     # FIX: Fullscreen button + 100% riempimento
src/utils/detachedWindows.ts                        # MODIFICA: Dimensioni finestre
```

### 6. BUILD & DEPLOY
```
package.json                                        # Verifica script build
capacitor.config.ts                                 # Verifica config Android
vite.config.ts                                      # Verifica build multi-piattaforma
electron/builder.yml                                # Config Electron builder
```

---

## 🔧 DETTAGLI IMPLEMENTAZIONE PER COMPONENTE

### PHOTOREALISTIC JOG WHEEL (Canvas 60/120 FPS)
```typescript
// PhotorealJogWheel.tsx
- Canvas rendering loop con requestAnimationFrame
- Piatto vinile nero lucido con:
  * Gradiente radiale nero profondo → grigio scuro
  * Bordo metallico forato (piccoli cerchi regolari)
  * Scanalature concentriche (anelli sottili)
  * Display circolare centrale: copertina album + BPM grande
  * Anello LED progresso (ciano/viola per deck A/B)
  * Marker rotante durante scrub
- Tasti trasporto hardware in basso:
  INDIETRO | PLAY/PAUSA | AVANTI | CUES | RESET | SYNC
- Touch/mouse: vinyl mode (scratch) + CDJ mode (pitch bend)
- 60fps desktop, 120fps se display supporta
```

### HARDWARE MIXER CENTRALE
```typescript
// HardwareMixer.tsx
- Manopole rotanti 3D (FILTER, GAIN, TREBLE, MID, BASS):
  * Corpo metallico con riflessi ambiente
  * Indicatore posizione (tacca bianca)
  * Ombra portata realistica
  * Hover: luce speculare animata
- Fader verticali con scale graduate luminose:
  * Track nero opaco, cursore metallico
  * Scala gialla (basso) → ciano (alto) con tacche
  * VU meter integrato a lato
- Pitch/Tempo slider laterale con tasto RESET centrale
- Crossfader orizzontale:
  * Track con tacche < A | CENTER | B >
  * Cursore metallico con curva risposta selezionabile
  * Pulsante HD REC con timer rosso lampeggiante in alto
```

### DUAL WAVEFORM BAR + LOOP BAR
```typescript
// DualWaveformBar.tsx (in alto, sopra i deck)
- Loop Bar: LOOP | IN | OUT | 1/8 | 1/4 | 1/2 | 1 | 2 | 4 | 8 | 16 | RELOOP
- Due waveform parallele ad alta definizione:
  * Deck A (ciano) sopra, Deck B (viola) sotto
  * Playhead bianco sincronizzato
  * Beat markers colorati
  * Overview completa traccia
- Altezza fissa ~120px, responsive
```

### MOBILE OVERLAY SYSTEM (Zero Schiacciamento)
```typescript
// ModuleOverlay.tsx - Sistema a schede che SOSTITUISCE il piatto
State: 'default' | 'sampler' | 'fx' | 'cues' | 'eq' | 'library'

Click SAMPLER su Deck A → Piattino A diventa griglia 3x3 pad grandi luminosi
Click FX su Deck A → Piattino A diventa Pad X/Y + selettore effetti
Click CUES su Deck A → Piattino A diventa griglia 8 hot cues con tempi
Click EQ (icona globale) → Fullscreen EQ 10 bande con preset dropdown
Click CARICA TRACCIA → Libreria fullscreen con tabs + carosello copertine
```

### DESKTOP 3-SIDE EXPANSION (Electron)
```typescript
// windowExpansion.ts + electron/main.cjs
function expandDock(side: 'top' | 'left' | 'right', panelWidth: number) {
  const win = BrowserWindow.getFocusedWindow();
  const display = screen.getDisplayMatching(win.getBounds());
  const workArea = display.workArea;
  const currentBounds = win.getBounds();
  
  // Calcola nuova posizione/dimensione espandendo VERSO L'ESTERNO
  // Mantenendo i 2 deck + mixer CENTRATI e INTACTI
  let newBounds = { ...currentBounds };
  
  switch(side) {
    case 'top':
      newBounds.y = Math.max(workArea.y, currentBounds.y - panelHeight);
      newBounds.height = currentBounds.height + panelHeight;
      break;
    case 'left':
      newBounds.x = Math.max(workArea.x, currentBounds.x - panelWidth);
      newBounds.width = currentBounds.width + panelWidth;
      break;
    case 'right':
      newBounds.width = currentBounds.width + panelWidth;
      break;
  }
  
  win.setBounds(newBounds, false); // animate=false per precisione
  // Notifica renderer per layout fluido
}
```

### PRO KEYBOARD WORKSTATION (Lato Superiore)
```typescript
// ProKeyboardWorkstation.tsx
- Ruote Pitch Bend & Modulation (sinistra, verticali)
- Tastiera multi-ottava suonabile (mouse/touch/MIDI/PC keyboard)
- Banchi strumenti: Grand Piano, E-Piano, Synth Lead, Pad, Bass, Brass, Strings, Organ, Choir, Acid
- Controlli: Octave ±, Arpeggiator, Sustain, Manopole Filter/ADSR/FX
- Integrazione motore audio esistente (PianoSynthBar esteso)
```

### LEFT RACK PANEL (Regia Sinistra)
```typescript
// LeftRackPanel.tsx
- Microfono Live: VU meter, guadagno, monitor
- Auto-Tune Live: Scala musicale, velocità, amount, bypass
- Voice Changer: Natural, Female, Male, Robot, Chipmunk, Demon, Arena, Megaphone
- Pad Vocali/Sequencer: 16 pad con pattern, sync BPM
```

### RIGHT RACK PANEL (Regia Destra)
```typescript
// RightRackPanel.tsx
- Stems Isolation: Vocal, Drums, Bass, Other (4 fader + solo/mute)
- FX Pad: X/Y pad con effetti selezionabili (AutoWah, Reverb, Echo, Filter, Delay, Flanger, Phaser, Distortion)
- EQ 10 Bande: 10 slider luminosi 31Hz-16kHz + preset dropdown
```

### DETACHED WINDOWS FIX (100% Fill)
```typescript
// DetachedModuleView.tsx + KaraokeWindowView.tsx
- CSS: width: 100vw; height: 100vh; position: fixed; top: 0; left: 0;
- Electron: win.setFullScreen(true) opzionale, ma sempre riempire bounds
- Karaoke: button.requestFullscreen() per TV/monitor secondario
- Rimuovere ogni padding/margin che causa spazio vuoto in basso
```

---

## 📦 ORDINE DI ESECUZIONE

### FASE 1: Fondamenta Hardware (Core)
1. Creare `PhotorealJogWheel.tsx` (canvas rendering)
2. Creare `HardwareMixer.tsx` + componenti knob/fader/crossfader
3. Creare `DualWaveformBar.tsx` + `LoopBarHardware.tsx`
4. Creare `TransportButtons.tsx`

### FASE 2: Vista Studio Desktop
5. Creare `StudioDesktopView.tsx` che assembla tutto
6. Aggiornare `Shell.tsx` + `CoreConsole.tsx` per nuova architettura
7. Aggiornare `App.tsx` per nuova vista `studio-desktop`

### FASE 3: Mobile Overlay System
8. Ridesign `SmartphoneHardwareView.tsx` con ModuleOverlay
9. Creare `SamplerOverlay`, `FxXYOverlay`, `CuesOverlay`
10. Creare `EQ10Fullscreen`, `LibraryCarousel`

### FASE 4: Desktop 3-Lati Espandibili
11. Creare `ProKeyboardWorkstation.tsx` (estende PianoSynthBar)
12. Creare `LeftRackPanel.tsx` + `RightRackPanel.tsx`
13. Implementare `windowExpansion.ts` + modifiche `electron/main.cjs`
14. Aggiornare `DockStage.tsx` per gestione 3 lati

### FASE 5: Finestre Staccate + Karaoke
15. Fix `DetachedModuleView.tsx` (100% fill)
16. Fix `KaraokeWindowView.tsx` (fullscreen button + 100%)
17. Aggiornare `detachedWindows.ts`

### FASE 6: Build & Deploy
18. `npm run build` - verifica zero errori TypeScript
19. `npx cap sync android` - sincronizza progetto Android
20. `npm run build:electron` - ricompila .exe
21. Copia `NC-CREATOR-PRO-Setup-1.0.0.exe` su `C:\Users\x\Desktop\`

---

## 🎨 DESIGN SYSTEM - COLORI HARDWARE

```css
:root {
  /* Deck A - Ciano Pioneer */
  --deck-a: #00f3ff;
  --deck-a-glow: rgba(0, 243, 255, 0.6);
  
  /* Deck B - Viola/Magenta Pioneer */
  --deck-b: #bc13fe;
  --deck-b-glow: rgba(188, 19, 254, 0.6);
  
  /* Hardware Metal */
  --metal-dark: #1a1a2e;
  --metal-mid: #2d2d44;
  --metal-light: #3d3d5c;
  --metal-highlight: #5a5a7a;
  --metal-rim: #4a4a6a;
  
  /* Vinile */
  --vinyl-black: #0a0a0a;
  --vinyl-groove: #151515;
  --vinyl-highlight: #1f1f1f;
  
  /* Fader Track */
  --fader-track: #0d0d1a;
  --fader-groove: #1a1a2e;
  
  /* LED Colors */
  --led-cyan: #00f3ff;
  --led-amber: #fbbf24;
  --led-emerald: #34d399;
  --led-rose: #f43f5e;
  --led-red: #ef4444;
  
  /* Scale Graduations */
  --scale-yellow: #fbbf24;
  --scale-cyan: #00f3ff;
}
```

---

## ✅ CHECKLIST VERIFICA FINALE

- [ ] 3D VIEW rimossa completamente
- [ ] 3 viste desktop: Starter, Classic Pro, Studio Desktop
- [ ] Vista mobile automatica < 768px
- [ ] Jog wheel fotorealistiche canvas 60/120fps
- [ ] Mixer centrale hardware con knob 3D, fader graduati, pitch slider, crossfader
- [ ] Barra waveform doppia + loop bar in alto
- [ ] Mobile: click SAMPLER → griglia 3x3 sul piatto
- [ ] Mobile: click FX → X/Y pad sul piatto
- [ ] Mobile: click CUES → griglia 8 hot cues sul piatto
- [ ] Mobile: click EQ → EQ 10 bande fullscreen
- [ ] Mobile: click Carica Traccia → Libreria tabs + carosello
- [ ] Desktop: 3 lati espandibili verso esterno (Electron)
- [ ] Lato superiore: Tastiera workstation completa
- [ ] Lato sinistro: Regia Mic/AutoTune/VoiceChanger/VocalPads
- [ ] Lato destro: Regia Stems/FX Pad/EQ10
- [ ] Finestre staccate riempiono 100% larghezza/altezza
- [ ] Karaoke: finestra dedicata + tasto fullscreen
- [ ] npm run build: zero errori TypeScript
- [ ] npx cap sync android: OK
- [ ] Electron build: .exe generato su Desktop