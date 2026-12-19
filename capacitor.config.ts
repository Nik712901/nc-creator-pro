import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nccreator.pro',
  appName: 'NC CREATOR PRO',
  webDir: 'dist',
  // Zoom disabilitato per evitare scaling incoerente su mobile/tablet (viewport gestito via CSS/layout).
  zoomEnabled: false,
  android: {
    zoomEnabled: false,
    // Schermo intero immersivo: StatusBar nascosta, orientamento orizzontale.
    statusBarOpacity: 0,
    allowMixedContent: true,
    // Orientamento sensore landscape per la consolle DJ.
    screenOrientation: 'sensorLandscape',
    // Accelerazione hardware abilitata.
    hardwareAccelerated: true,
  },
  ios: {
    zoomEnabled: false,
  },
};

export default config;
