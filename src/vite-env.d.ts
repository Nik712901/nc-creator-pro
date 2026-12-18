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
  getPathForFile?: (file: File) => string;
  getMediaStreamUrl?: (filePath: string, kind?: 'video' | 'audio' | 'auto') => Promise<string | null>;
  getMachineInfo?: () => Promise<NcDesktopMachineInfo>;
  getTrustedTime?: () => Promise<{ ts: number; nonce: string; signature: string } | null>;
  openModule?: (module: 'piano' | 'vocals' | 'fx' | 'video' | 'library') => Promise<boolean>;
  setDockInsets?: (insets: {
    left: number;
    right: number;
    top: number;
    bottom: number;
  }) => Promise<{ x: number; y: number; width: number; height: number } | null>;
  toggleFullscreen?: () => Promise<boolean>;
  focusMain?: () => Promise<boolean>;
  minimize?: () => Promise<void>;
  closeWindow?: () => Promise<void>;
  isElectron?: boolean;
}

interface Window {
  ncDesktop?: NcDesktopBridge;
  electronAPI?: NcDesktopBridge;
}
