const { app, BrowserWindow, Menu, ipcMain, net } = require('electron');
const path = require('node:path');
const os = require('node:os');

const isDev = !app.isPackaged;

function hardenWebContents(contents) {
  // In build di produzione nessun DevTools, nessun menu contestuale di debug.
  contents.on('before-input-event', (event, input) => {
    if (!app.isPackaged) return;
    const key = String(input.key || '').toUpperCase();
    const isDevToolsShortcut =
      key === 'F12' ||
      (input.control && input.shift && ['I', 'J', 'C'].includes(key)) ||
      (input.control && key === 'U') ||
      (input.meta && input.alt && ['I', 'J', 'C'].includes(key));
    if (isDevToolsShortcut) event.preventDefault();
  });

  contents.on('devtools-opened', () => {
    if (app.isPackaged) contents.closeDevTools();
  });

  // Blocca popup/navigazioni verso origini non fidate.
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (event, url) => {
    if (url.startsWith('file://') || (!app.isPackaged && url.startsWith('http://localhost:5173'))) {
      return;
    }
    event.preventDefault();
  });

  contents.on('context-menu', (event) => {
    if (app.isPackaged) event.preventDefault();
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    icon: path.join(__dirname, '..', 'build', 'icons', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
      devTools: !app.isPackaged,
      preload: path.join(__dirname, 'preload.cjs'),
    },
    title: 'NC CREATOR PRO',
  });

  hardenWebContents(win.webContents);

  if (isDev) {
    void win.loadURL(process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173');
  } else {
    void win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  return win;
}

ipcMain.handle('nc:machine-info', () => {
  const cpus = os.cpus();
  return {
    platform: process.platform,
    arch: process.arch,
    hostname: os.hostname(),
    cpuModel: cpus.length > 0 ? cpus[0].model : '',
    totalMemory: os.totalmem(),
    appVersion: app.getVersion(),
  };
});

ipcMain.handle('nc:trusted-time', async () => {
  const endpoint = process.env.NC_TIME_API_URL;
  if (!endpoint) return null;
  try {
    const response = await net.fetch(endpoint, { cache: 'no-store' });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
});

app.whenReady().then(() => {
  if (app.isPackaged) {
    Menu.setApplicationMenu(null);
  }
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
