const { contextBridge, ipcRenderer } = require('electron');

// Superficie minima esposta alla WebView: nessun accesso a Node/fs.
contextBridge.exposeInMainWorld('ncDesktop', {
  getMachineInfo: () => ipcRenderer.invoke('nc:machine-info'),
  getTrustedTime: () => ipcRenderer.invoke('nc:trusted-time'),
});
