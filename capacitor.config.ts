import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nccreator.pro',
  appName: 'NC CREATOR PRO',
  webDir: 'dist',
  // Zoom disabilitato per evitare scaling incoerente su mobile/tablet (viewport gestito via CSS/layout).
  zoomEnabled: false,
  android: {
    zoomEnabled: false,
  },
  ios: {
    zoomEnabled: false,
  },
};

export default config;
