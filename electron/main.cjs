const { app, BrowserWindow, Menu, ipcMain, net, screen } = require('electron');
const path = require('node:path');
const os = require('node:os');
const { computeStudioLayout } = require('./studioTiling.cjs');

const isDev = !app.isPackaged;
const MODULE_ORDER = ['piano', 'vocals', 'fx', 'video', 'library'];
const MODULES = new Set(MODULE_ORDER);
const MODULE_TITLES = {
  piano: 'Pianoforte / Synth — DJ.NC.AY',
  vocals: 'Vocali 1-Touch — DJ.NC.AY',
  fx: 'Effetti & Stems — DJ.NC.AY',
  video: 'Video / Karaoke — DJ.NC.AY',
  library: 'Libreria Brani — DJ.NC.AY',
};

let mainWindow = null;
const moduleWindows = new Map();
let tilingScheduled = false;

function livingModuleWindows() {
  return MODULE_ORDER
    .map((moduleId) => [moduleId, moduleWindows.get(moduleId)])
    .filter(([, win]) => win && !win.isDestroyed());
}

/**
 * Studio Window Tiling Manager.
 * Ricalcola e applica matematicamente il layout di TUTTE le finestre dentro
 * `screen.getPrimaryDisplay().workArea`: principale a sinistra, moduli a
 * destra (o in basso su schermi stretti). Zero sbavature fuori schermo.
 */
function applyStudioTiling() {
  tilingScheduled = false;
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const workArea = screen.getPrimaryDisplay().workArea;
  const moduleEntries = livingModuleWindows();
  const layout = computeStudioLayout(workArea, moduleEntries.length);

  // Se non ci sono moduli e l'utente ha scelto il tutto schermo, rispettalo.
  if (moduleEntries.length === 0 && mainWindow.isFullScreen()) return;

  const restoreNormal = (win) => {
    if (!win || win.isDestroyed()) return;
    if (win.isFullScreen()) win.setFullScreen(false);
    if (win.isMaximized()) win.unmaximize();
  };

  restoreNormal(mainWindow);
  mainWindow.setBounds(layout.main, false);

  moduleEntries.forEach(([, win], index) => {
    const bounds = layout.modules[index];
    if (!bounds) return;
    restoreNormal(win);
    win.setBounds(bounds, false);
  });
}

function scheduleStudioTiling() {
  if (tilingScheduled) return;
  tilingScheduled = true;
  // Un tick: evita di combattere con i setBounds in corso e mantiene
  // il riallineamento istantaneo alla chiusura/apertura di un modulo.
  setImmediate(applyStudioTiling);
}

function devServerUrl() {
  return process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
}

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
    if (url.startsWith('file://') || (!app.isPackaged && url.startsWith(devServerUrl()))) {
      return;
    }
    event.preventDefault();
  });

  contents.on('context-menu', (event) => {
    if (app.isPackaged) event.preventDefault();
  });
}

function loadWindow(win, moduleId) {
  if (isDev) {
    const url = new URL(devServerUrl());
    if (moduleId) url.searchParams.set('module', moduleId);
    void win.loadURL(url.toString());
    return;
  }
  const indexFile = path.join(__dirname, '..', 'dist', 'index.html');
  if (moduleId) {
    void win.loadFile(indexFile, { query: { module: moduleId } });
  } else {
    void win.loadFile(indexFile);
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 600,
    minHeight: 480,
    show: false,
    backgroundColor: '#050508',
    resizable: true,
    maximizable: true,
    minimizable: true,
    fullscreenable: true,
    frame: true,
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'build', 'icons', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
      spellcheck: false,
      devTools: !app.isPackaged,
      backgroundThrottling: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
    title: 'NC CREATOR PRO · DJ.NC.AY',
  });

  hardenWebContents(win.webContents);
  if (app.isPackaged) win.setMenuBarVisibility(false);

  // Anti schermata bianca: la finestra appare solo quando il renderer ha
  // dipinto il primo frame. Se il load fallisce (path errato / cache) riprova.
  let attempts = 0;
  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || isDev) return;
    attempts += 1;
    console.error(`[NC] load failed (${errorCode} ${errorDescription}) ${validatedURL}`);
    if (attempts <= 3) {
      setTimeout(() => {
        if (!win.isDestroyed()) loadWindow(win);
      }, 350 * attempts);
    }
  });

  win.once('ready-to-show', () => {
    if (win.isDestroyed()) return;
    applyStudioTiling();
    win.show();
  });

  loadWindow(win);
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });

  mainWindow = win;
  return win;
}

function createModuleWindow(moduleId, parent) {
  if (!MODULES.has(moduleId)) return null;
  const existing = moduleWindows.get(moduleId);
  if (existing && !existing.isDestroyed()) {
    existing.focus();
    scheduleStudioTiling();
    return existing;
  }

  const win = new BrowserWindow({
    // Bounds provvisori: il tiling deterministico li sostituisce subito.
    width: 560,
    height: 820,
    minWidth: 220,
    minHeight: 120,
    show: false,
    backgroundColor: '#0a0f1d',
    resizable: true,
    maximizable: true,
    fullscreenable: true,
    frame: true,
    autoHideMenuBar: true,
    title: MODULE_TITLES[moduleId] || 'DJ.NC.AY',
    icon: path.join(__dirname, '..', 'build', 'icons', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: !app.isPackaged,
      backgroundThrottling: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  hardenWebContents(win.webContents);
  if (app.isPackaged) win.setMenuBarVisibility(false);
  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) win.show();
  });
  win.on('closed', () => {
    moduleWindows.delete(moduleId);
    // Riallineamento immediato di principale + moduli rimanenti.
    scheduleStudioTiling();
  });
  win.on('maximize', () => scheduleStudioTiling());
  win.on('enter-full-screen', () => scheduleStudioTiling());

  moduleWindows.set(moduleId, win);
  loadWindow(win, moduleId);
  // Posiziona subito la nuova finestra dentro il layout, poi riallinea tutto.
  scheduleStudioTiling();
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

ipcMain.handle('nc:open-module', (event, moduleId) => {
  const parent = BrowserWindow.fromWebContents(event.sender);
  return Boolean(createModuleWindow(moduleId, parent));
});

ipcMain.handle('nc:window-toggle-fullscreen', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  const next = !win.isFullScreen();
  win.setFullScreen(next);
  return next;
});

ipcMain.handle('nc:window-minimize', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win && !win.isDestroyed()) win.minimize();
  return true;
});

ipcMain.handle('nc:window-close', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win && !win.isDestroyed()) win.close();
  return true;
});

app.whenReady().then(() => {
  if (app.isPackaged) {
    Menu.setApplicationMenu(null);
  }
  createWindow();

  // Adattamento automatico: risoluzione, taskbar, monitor e DPI cambiati.
  screen.on('display-metrics-changed', scheduleStudioTiling);
  screen.on('display-added', scheduleStudioTiling);
  screen.on('display-removed', scheduleStudioTiling);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
