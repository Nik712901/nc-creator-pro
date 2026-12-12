const { contextBridge, ipcRenderer } = require('electron');

// Superficie minima esposta alla WebView: nessun accesso a Node/fs.
contextBridge.exposeInMainWorld('ncDesktop', {
  isElectron: true,
  getMachineInfo: () => ipcRenderer.invoke('nc:machine-info'),
  getTrustedTime: () => ipcRenderer.invoke('nc:trusted-time'),
  openModule: (module) => ipcRenderer.invoke('nc:open-module', module),
  setDockInsets: (insets) => ipcRenderer.invoke('nc:dock-insets', insets),
  toggleFullscreen: () => ipcRenderer.invoke('nc:window-toggle-fullscreen'),
  minimize: () => ipcRenderer.invoke('nc:window-minimize'),
  closeWindow: () => ipcRenderer.invoke('nc:window-close'),
});
