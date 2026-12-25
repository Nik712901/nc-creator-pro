const { app, BrowserWindow, Menu, ipcMain, net, screen, session } = require('electron');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const ffmpegStatic = require('ffmpeg-static');
const { computeStudioLayout } = require('./studioTiling.cjs');

const isDev = !app.isPackaged;

// Permessi media completi (microfono, webcam, riproduzione audio/video) per
// la consolle DJ, sia in produzione (file://) sia in sviluppo (dev server).
const ALLOWED_PERMISSIONS = new Set([
  'media',
  'audioCapture',
  'videoCapture',
  'speaker-selection',
  'display-capture',
  'fullscreen',
  'clipboard-read',
  'clipboard-sanitized-write',
  'midi',
  'midiSysex',
  'notifications',
  'pointerLock',
]);

function isTrustedContents(contents) {
  if (!contents) return false;
  try {
    const url = contents.getURL();
    if (!url) return true;
    if (url.startsWith('file://')) return true;
    if (!app.isPackaged && url.startsWith(devServerUrl())) return true;
  } catch {
    // webContents non disponibile
  }
  return false;
}

function configureMediaPermissions() {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(ALLOWED_PERMISSIONS.has(permission) && isTrustedContents(webContents));
  });
  ses.setPermissionCheckHandler((webContents, permission, requestingOrigin) => {
    if (!ALLOWED_PERMISSIONS.has(permission)) return false;
    if (webContents) return isTrustedContents(webContents);
    try {
      const origin = String(requestingOrigin || '');
      if (origin.startsWith('file://')) return true;
      if (!app.isPackaged && origin.startsWith(devServerUrl())) return true;
    } catch {
      // origine non valida
    }
    return false;
  });
}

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

/* ========================================================================== */
/*  Stream Media Server locale (ffmpeg-static): transcodifica formati non     */
/*  nativi (.mkv/.avi/.mov/.wma ecc.) in MP4 H.264/AAC o MP3 via HTTP locale.  */
/* ========================================================================== */

const VIDEO_TRANSCODE_EXTS = new Set([
  'mkv', 'avi', 'mov', 'wmv', 'flv', 'mpg', 'mpeg', 'ts', 'm2ts', 'mts',
  'vob', '3gp', '3g2', 'divx', 'f4v', 'rm', 'rmvb', 'asf', 'ogm', 'mxf',
]);
const AUDIO_TRANSCODE_EXTS = new Set([
  'wma', 'mka', 'ape', 'wv', 'aiff', 'aif', 'amr', 'au', 'ra', 'dts', 'ac3',
]);
const NATIVE_MP4_AUDIO_CODECS = new Set(['aac', 'mp3']);

const mediaStreamState = {
  server: null,
  port: 0,
  ready: null,
  cacheDir: null,
  jobs: new Map(),
  children: new Set(),
};

function resolveFfmpegBinary() {
  const candidates = [];
  if (process.env.FFMPEG_PATH) candidates.push(process.env.FFMPEG_PATH);
  if (ffmpegStatic) {
    const raw = String(ffmpegStatic);
    if (raw.includes('app.asar')) candidates.push(raw.replace('app.asar', 'app.asar.unpacked'));
    candidates.push(raw);
  }
  candidates.push('ffmpeg');
  for (const candidate of candidates) {
    try {
      if (candidate === 'ffmpeg' || fs.existsSync(candidate)) return candidate;
    } catch {
      // candidato non valido, prova il successivo
    }
  }
  return 'ffmpeg';
}

function ensureMediaCacheDir() {
  if (!mediaStreamState.cacheDir) {
    mediaStreamState.cacheDir = path.join(app.getPath('temp'), 'nc-creator-pro-media-cache');
  }
  fs.mkdirSync(mediaStreamState.cacheDir, { recursive: true });
  return mediaStreamState.cacheDir;
}

function execFfmpeg(args, timeoutMs = 0) {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(resolveFfmpegBinary(), args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    } catch (error) {
      reject(error);
      return;
    }
    mediaStreamState.children.add(child);
    let stderr = '';
    let settled = false;
    let timer = null;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      mediaStreamState.children.delete(child);
      fn(value);
    };
    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        try {
          child.kill();
        } catch {
          // ignorato
        }
        finish(reject, new Error('ffmpeg timeout'));
      }, timeoutMs);
    }
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      if (stderr.length > 16000) stderr = stderr.slice(-16000);
    });
    child.on('error', (error) => finish(reject, error));
    child.on('close', (code) => finish(resolve, { code, stderr }));
  });
}

function parseCodecsFromFfmpeg(stderr) {
  let videoCodec = null;
  let audioCodec = null;
  for (const line of String(stderr || '').split(/\r?\n/)) {
    if (!/Stream #0:/.test(line)) continue;
    const v = line.match(/Video:\s*([a-zA-Z0-9_]+)/);
    if (v && !/attached pic/i.test(line) && !videoCodec) videoCodec = v[1].toLowerCase();
    const a = line.match(/Audio:\s*([a-zA-Z0-9_]+)/);
    if (a && !audioCodec) audioCodec = a[1].toLowerCase();
  }
  return { videoCodec, audioCodec };
}

async function probeMediaCodecs(inputPath) {
  try {
    const probe = await execFfmpeg(['-hide_banner', '-i', inputPath], 12000);
    return parseCodecsFromFfmpeg(probe.stderr);
  } catch {
    return { videoCodec: null, audioCodec: null };
  }
}

async function buildTranscodedMedia(inputPath, ext, hintKind, cacheKey, audioOnly) {
  const cacheDir = ensureMediaCacheDir();
  const outExt = audioOnly ? '.mp3' : '.mp4';
  const finalPath = path.join(cacheDir, `${cacheKey}${outExt}`);
  try {
    const stat = await fs.promises.stat(finalPath);
    if (stat.isFile() && stat.size > 0) {
      return { filePath: finalPath, mime: audioOnly ? 'audio/mpeg' : 'video/mp4' };
    }
  } catch {
    // non ancora in cache
  }

  const existing = mediaStreamState.jobs.get(cacheKey);
  if (existing) return existing;

  const job = (async () => {
    const probe = await probeMediaCodecs(inputPath);
    const tmpPath = `${finalPath}.${process.pid}.${Date.now()}.part`;
    let args;
    if (audioOnly) {
      args = [
        '-y', '-hide_banner', '-loglevel', 'error',
        '-i', inputPath,
        '-vn', '-map', '0:a:0?',
        '-c:a', 'libmp3lame', '-q:a', '3',
        '-f', 'mp3', tmpPath,
      ];
    } else {
      const videoCodec = probe.videoCodec;
      const audioCodec = probe.audioCodec;
      const copyVideo = videoCodec === 'h264';
      const canCopyAudio = copyVideo && (!audioCodec || NATIVE_MP4_AUDIO_CODECS.has(audioCodec));
      args = [
        '-y', '-hide_banner', '-loglevel', 'error',
        '-i', inputPath,
        '-map', '0:V:0?', '-map', '0:a:0?',
        '-sn', '-dn',
      ];
      if (copyVideo) {
        args.push('-c:v', 'copy');
      } else {
        args.push(
          '-c:v', 'libx264',
          '-preset', 'veryfast',
          '-crf', '23',
          '-pix_fmt', 'yuv420p',
        );
      }
      if (audioCodec) {
        if (canCopyAudio) args.push('-c:a', 'copy');
        else args.push('-c:a', 'aac', '-b:a', '192k', '-ac', '2');
      } else {
        args.push('-an');
      }
      args.push('-movflags', '+faststart', '-f', 'mp4', tmpPath);
    }

    try {
      const result = await execFfmpeg(args);
      if (result.code !== 0) {
        const detail = result.stderr.trim().split(/\r?\n/).pop() || 'transcodifica fallita';
        throw new Error(detail);
      }
      try {
        await fs.promises.unlink(finalPath);
      } catch {
        // file finale non presente
      }
      await fs.promises.rename(tmpPath, finalPath);
      return { filePath: finalPath, mime: audioOnly ? 'audio/mpeg' : 'video/mp4' };
    } catch (error) {
      try {
        await fs.promises.unlink(tmpPath);
      } catch {
        // parziale già rimosso
      }
      throw error;
    }
  })();

  mediaStreamState.jobs.set(cacheKey, job);
  try {
    return await job;
  } finally {
    mediaStreamState.jobs.delete(cacheKey);
  }
}

function sendCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
}

function serveMediaFile(req, res, filePath, mime) {
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    sendCorsHeaders(res);
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Media non trovato');
    return;
  }
  const total = stat.size;
  const rangeHeader = req.headers.range;
  let start = 0;
  let end = total - 1;
  let status = 200;
  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(String(rangeHeader).trim());
    if (match) {
      if (match[1] === '' && match[2] !== '') {
        const suffix = Number(match[2]);
        start = Math.max(0, total - suffix);
        end = total - 1;
      } else {
        start = match[1] === '' ? 0 : Number(match[1]);
        end = match[2] === '' ? total - 1 : Number(match[2]);
      }
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end >= total || start > end) {
        sendCorsHeaders(res);
        res.writeHead(416, { 'Content-Range': `bytes */${total}`, 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Range non valido');
        return;
      }
      status = 206;
    }
  }
  const headers = {
    'Content-Type': mime,
    'Content-Length': end - start + 1,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
  };
  if (status === 206) headers['Content-Range'] = `bytes ${start}-${end}/${total}`;
  sendCorsHeaders(res);
  res.writeHead(status, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  const stream = fs.createReadStream(filePath, { start, end });
  stream.on('error', () => {
    try {
      res.destroy();
    } catch {
      // ignorato
    }
  });
  res.on('close', () => stream.destroy());
  stream.pipe(res);
}

async function handleMediaStreamRequest(req, res) {
  sendCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Metodo non consentito');
    return;
  }
  let requestUrl;
  try {
    requestUrl = new URL(req.url || '/', 'http://127.0.0.1');
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Richiesta non valida');
    return;
  }
  if (requestUrl.pathname !== '/stream-media') {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Endpoint non trovato');
    return;
  }
  const rawPath = requestUrl.searchParams.get('path');
  if (!rawPath) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Parametro path mancante');
    return;
  }
  const inputPath = path.resolve(rawPath);
  let stat;
  try {
    stat = await fs.promises.stat(inputPath);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('File non trovato');
    return;
  }
  if (!stat.isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('File non valido');
    return;
  }
  const ext = path.extname(inputPath).slice(1).toLowerCase();
  const hintKind = requestUrl.searchParams.get('kind') || '';
  const audioOnly = hintKind === 'audio'
    || AUDIO_TRANSCODE_EXTS.has(ext)
    || (!hintKind && !VIDEO_TRANSCODE_EXTS.has(ext) && ext !== 'mp4' && ext !== 'webm' && ext !== 'm4v' && ext !== 'ogv');
  const cacheKey = crypto
    .createHash('sha1')
    .update(`${inputPath}|${stat.size}|${stat.mtimeMs}|${audioOnly ? 'audio' : 'video'}`)
    .digest('hex');
  try {
    const media = await buildTranscodedMedia(inputPath, ext, hintKind, cacheKey, audioOnly);
    serveMediaFile(req, res, media.filePath, media.mime);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Errore transcodifica';
    console.error('[NC] stream-media:', message);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    res.end(`Transcodifica non riuscita: ${message}`);
  }
}

function ensureMediaStreamServer() {
  if (mediaStreamState.ready) return mediaStreamState.ready;
  mediaStreamState.ready = new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      void handleMediaStreamRequest(req, res).catch((error) => {
        console.error('[NC] stream-media handler:', error);
        if (!res.headersSent) {
          sendCorsHeaders(res);
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        }
        try {
          res.end('Errore interno stream-media');
        } catch {
          // ignorato
        }
      });
    });
    server.on('error', (error) => {
      mediaStreamState.ready = null;
      reject(error);
    });
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      mediaStreamState.server = server;
      mediaStreamState.port = typeof address === 'object' && address ? address.port : 0;
      resolve(mediaStreamState.port);
    });
  });
  return mediaStreamState.ready;
}

ipcMain.handle('nc:media-stream-url', async (_event, payload) => {
  const filePath = typeof payload === 'string' ? payload : payload && payload.path;
  const kind = typeof payload === 'object' && payload ? payload.kind : 'auto';
  if (!filePath || typeof filePath !== 'string') return null;
  const absolutePath = path.resolve(filePath);
  try {
    const stat = await fs.promises.stat(absolutePath);
    if (!stat.isFile()) return null;
  } catch {
    return null;
  }
  const port = await ensureMediaStreamServer();
  if (!port) return null;
  const url = new URL(`http://127.0.0.1:${port}/stream-media`);
  url.searchParams.set('path', absolutePath);
  if (kind === 'audio' || kind === 'video') url.searchParams.set('kind', kind);
  return url.toString();
});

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

  // Se non ci sono moduli e l'utente ha scelto il tutto schermo (o la finestra
  // è massimizzata), rispettalo senza riposizionare nulla.
  if (moduleEntries.length === 0 && (mainWindow.isFullScreen() || mainWindow.isMaximized())) return;

  const layout = computeStudioLayout(workArea, moduleEntries.length);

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

  // Popup: consente solo le finestre TV dell'app stessa (stesso documento con
  // hash #karaoke-tv oppure #video-tv); tutto il resto è bloccato.
  contents.setWindowOpenHandler(({ url }) => {
    let allowedHash = null;
    try {
      const target = new URL(url);
      const sameApp =
        target.protocol === 'file:' ||
        (!app.isPackaged && target.origin === new URL(devServerUrl()).origin);
      const hash = target.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
      if (sameApp && (hash === 'karaoke-tv' || hash === 'video-tv')) allowedHash = hash;
    } catch {
      allowedHash = null;
    }
    if (!allowedHash) return { action: 'deny' };
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        width: allowedHash === 'video-tv' ? 960 : 1280,
        height: allowedHash === 'video-tv' ? 540 : 760,
        minWidth: 640,
        minHeight: 360,
        backgroundColor: '#000000',
        autoHideMenuBar: true,
        title: allowedHash === 'video-tv' ? 'Video TV · NC CREATOR PRO' : 'Karaoke TV · NC CREATOR PRO',
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          spellcheck: false,
          devTools: !app.isPackaged,
          backgroundThrottling: false,
          preload: path.join(__dirname, 'preload.cjs'),
        },
      },
    };
  });
  contents.on('did-create-window', (child) => {
    if (child && child.webContents) hardenWebContents(child.webContents);
  });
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
    win.maximize();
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

// Autoplay audio/video senza richiesta di gesto utente (console DJ).
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

app.whenReady().then(() => {
  if (app.isPackaged) {
    Menu.setApplicationMenu(null);
  }
  configureMediaPermissions();
  createWindow();
  void ensureMediaStreamServer().catch((error) => {
    console.error('[NC] stream-media server:', error);
  });

  // Adattamento automatico: risoluzione, taskbar, monitor e DPI cambiati.
  screen.on('display-metrics-changed', scheduleStudioTiling);
  screen.on('display-added', scheduleStudioTiling);
  screen.on('display-removed', scheduleStudioTiling);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  mediaStreamState.children.forEach((child) => {
    try {
      child.kill();
    } catch {
      // ignorato
    }
  });
  mediaStreamState.children.clear();
  if (mediaStreamState.server) {
    try {
      mediaStreamState.server.close();
    } catch {
      // ignorato
    }
    mediaStreamState.server = null;
  }
  mediaStreamState.ready = null;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
