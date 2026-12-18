const { contextBridge, ipcRenderer, webUtils } = require('electron');

// Superficie minima esposta alla WebView: nessun accesso a Node/fs.
const desktopBridge = {
  isElectron: true,
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file) || '';
    } catch {
      return '';
    }
  },
  getMediaStreamUrl: (filePath, kind = 'auto') =>
    ipcRenderer.invoke('nc:media-stream-url', { path: filePath, kind }),
  getMachineInfo: () => ipcRenderer.invoke('nc:machine-info'),
  getTrustedTime: () => ipcRenderer.invoke('nc:trusted-time'),
  openModule: (module) => ipcRenderer.invoke('nc:open-module', module),
  setDockInsets: (insets) => ipcRenderer.invoke('nc:dock-insets', insets),
  toggleFullscreen: () => ipcRenderer.invoke('nc:window-toggle-fullscreen'),
  focusMain: () => ipcRenderer.invoke('nc:window-focus-main'),
  minimize: () => ipcRenderer.invoke('nc:window-minimize'),
  closeWindow: () => ipcRenderer.invoke('nc:window-close'),
};

contextBridge.exposeInMainWorld('ncDesktop', desktopBridge);
// Alias storico usato dalle finestre modulo/script esterni.
contextBridge.exposeInMainWorld('electronAPI', desktopBridge);
