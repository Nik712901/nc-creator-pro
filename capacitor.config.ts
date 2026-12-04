import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nccreator.pro',
  appName: 'NC CREATOR PRO',
  webDir: 'dist',
  // Pinch-to-zoom nativo: abilita lo zoom della WebView su Android e dello
  // UIScrollView della WKWebView su iOS/iPadOS (nessun pulsante +/- visibile).
  zoomEnabled: true,
  android: {
    zoomEnabled: true,
  },
  ios: {
    zoomEnabled: true,
  },
};

export default config;
