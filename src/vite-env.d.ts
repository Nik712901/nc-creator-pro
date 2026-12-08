/// <reference types="vite/client" />

/** Timestamp di build iniettato da Vite: impedisce di retrodatare l'orologio. */
declare const __NC_BUILD_TIME__: number;

interface NcDesktopMachineInfo {
  platform?: string;
  arch?: string;
  hostname?: string;
  cpuModel?: string;
  totalMemory?: number;
  appVersion?: string;
}

interface NcDesktopBridge {
  getMachineInfo?: () => Promise<NcDesktopMachineInfo>;
  getTrustedTime?: () => Promise<{ ts: number; nonce: string; signature: string } | null>;
  openModule?: (module: 'piano' | 'vocals' | 'fx' | 'video' | 'library') => Promise<boolean>;
  toggleFullscreen?: () => Promise<boolean>;
  minimize?: () => Promise<void>;
  closeWindow?: () => Promise<void>;
  isElectron?: boolean;
}

interface Window {
  ncDesktop?: NcDesktopBridge;
}
