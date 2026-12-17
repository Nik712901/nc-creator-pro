const { app, BrowserWindow, Menu, ipcMain, net, screen } = require('electron');
const path = require('node:path');
const os = require('node:os');
const { computeStudioLayout } = require('./studioTiling.cjs');

const isDev = !app.isPackaged;
const MODULE_ORDER = ['piano', 'vocals', 'fx', 'video', 'library'];
const MODULES = new Set(MODULE_ORDER);
const MODULE_TITLES = {
  piano: 'Studio Tastiera — NC CREATOR PRO',
  vocals: 'Vocali 1-Touch — NC CREATOR PRO',
  fx: 'Effetti & Stems — NC CREATOR PRO',
  video: 'Suite Karaoke Pro — NC CREATOR PRO',
  library: 'Libreria Brani — NC CREATOR PRO',
};

let mainWindow = null;
let pianoWindow = null;
let karaokeWindow = null;
const moduleWindows = new Map();
let tilingScheduled = false;
let dockInsets = { left: 0, right: 0, top: 0, bottom: 0 };
let dockBaseBounds = null;

function insetsAreZero(value) {
  return !value.left && !value.right && !value.top && !value.bottom;
}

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

  // Il tiling è autoritativo sui bordi: gli eventuali inset dei dock
  // ripartono dal nuovo rettangolo della finestra principale.
  dockInsets = { left: 0, right: 0, top: 0, bottom: 0 };
  dockBaseBounds = null;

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

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (!mainWindow.isVisible()) mainWindow.show();
  mainWindow.focus();
  return true;
}

/**
 * Studio Tastiera: finestra desktop ampia 1280x800, indipendente dal tiling
 * dei pannelli stretti, ridimensionabile e massimizzabile.
 */
function createPianoWindow() {
  if (pianoWindow && !pianoWindow.isDestroyed()) {
    pianoWindow.focus();
    return pianoWindow;
  }

  const workArea = screen.getPrimaryDisplay().workArea;
  const width = Math.min(1280, workArea.width);
  const height = Math.min(800, workArea.height);
  const win = new BrowserWindow({
    width,
    height,
    x: workArea.x + Math.round((workArea.width - width) / 2),
    y: workArea.y + Math.round((workArea.height - height) / 2),
    minWidth: 960,
    minHeight: 600,
    show: false,
    backgroundColor: '#0a0f1d',
    resizable: true,
    maximizable: true,
    fullscreenable: true,
    frame: true,
    autoHideMenuBar: true,
    title: MODULE_TITLES.piano || 'Studio Tastiera',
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
    if (pianoWindow === win) pianoWindow = null;
    focusMainWindow();
  });

  loadWindow(win, 'piano');
  pianoWindow = win;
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

/**
 * Second screen Karaoke / Video: finestra nativa dedicata, NON entra nel
 * tiling dei moduli (serve libera per TV/proiettore) e supporta il fullscreen.
 */
function createKaraokeWindow() {
  if (karaokeWindow && !karaokeWindow.isDestroyed()) {
    karaokeWindow.focus();
    return karaokeWindow;
  }

  const workArea = screen.getPrimaryDisplay().workArea;
  const width = Math.min(1280, workArea.width);
  const height = Math.min(800, workArea.height);
  const win = new BrowserWindow({
    width,
    height,
    x: workArea.x + Math.round((workArea.width - width) / 2),
    y: workArea.y + Math.round((workArea.height - height) / 2),
    minWidth: 720,
    minHeight: 480,
    show: false,
    backgroundColor: '#000000',
    resizable: true,
    maximizable: true,
    fullscreenable: true,
    frame: true,
    autoHideMenuBar: true,
    title: MODULE_TITLES.video || 'Video / Karaoke',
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
    if (karaokeWindow === win) karaokeWindow = null;
    focusMainWindow();
  });

  loadWindow(win, 'video');
  karaokeWindow = win;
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
  if (moduleId === 'video' || moduleId === 'karaoke') return Boolean(createKaraokeWindow());
  if (moduleId === 'piano' || moduleId === 'tastiera') return Boolean(createPianoWindow());
  return Boolean(createModuleWindow(moduleId, parent));
});

/**
 * Apertura dei dock verso l'esterno: la finestra principale cresce
 * esattamente della misura del pannello aperto e torna alle dimensioni
 * originali quando tutti i lati sono chiusi. La consolle centrale non
 * viene mai ridimensionata.
 */
ipcMain.handle('nc:dock-insets', (event, nextInsets) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return null;

  const target = {
    left: Math.max(0, Math.round(Number(nextInsets?.left) || 0)),
    right: Math.max(0, Math.round(Number(nextInsets?.right) || 0)),
    top: Math.max(0, Math.round(Number(nextInsets?.top) || 0)),
    bottom: Math.max(0, Math.round(Number(nextInsets?.bottom) || 0)),
  };

  if (win.isFullScreen() || win.isMaximized()) {
    dockInsets = target;
    return win.getBounds();
  }

  if (insetsAreZero(target)) {
    dockInsets = target;
    if (dockBaseBounds) {
      win.setBounds(dockBaseBounds, false);
      dockBaseBounds = null;
    }
    return win.getBounds();
  }

  if (insetsAreZero(dockInsets) || !dockBaseBounds) {
    dockBaseBounds = win.getBounds();
  }

  const base = dockBaseBounds;
  const workArea = screen.getDisplayMatching(win.getBounds()).workArea;
  let x = base.x - target.left;
  let y = base.y - target.top;
  let width = base.width + target.left + target.right;
  let height = base.height + target.top + target.bottom;

  x = Math.max(workArea.x, x);
  y = Math.max(workArea.y, y);
  width = Math.min(width, workArea.x + workArea.width - x);
  height = Math.min(height, workArea.y + workArea.height - y);

  win.setBounds(
    {
      x: Math.round(x),
      y: Math.round(y),
      width: Math.max(600, Math.round(width)),
      height: Math.max(480, Math.round(height)),
    },
    false,
  );
  dockInsets = target;
  return win.getBounds();
});

ipcMain.handle('nc:window-toggle-fullscreen', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  const next = !win.isFullScreen();
  win.setFullScreen(next);
  return next;
});

ipcMain.handle('nc:window-focus-main', () => focusMainWindow());

ipcMain.handle('nc:window-minimize', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win && !win.isDestroyed()) win.minimize();
  return true;
});

ipcMain.handle('nc:window-close', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const isSecondary = win && win !== mainWindow;
  if (win && !win.isDestroyed()) win.close();
  if (isSecondary) focusMainWindow();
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
