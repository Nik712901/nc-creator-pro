export type DetachedModuleId = 'piano' | 'vocals' | 'fx' | 'video' | 'library';

const MODULE_TITLES: Record<DetachedModuleId, string> = {
  piano: 'Studio Tastiera — NC CREATOR PRO',
  vocals: 'Vocali 1-Touch — NC CREATOR PRO',
  fx: 'Effetti & Stems — NC CREATOR PRO',
  video: 'Suite Karaoke Pro — NC CREATOR PRO',
  library: 'Libreria Brani — NC CREATOR PRO',
};

export function detachedModuleTitle(id: DetachedModuleId): string {
  return MODULE_TITLES[id];
}

/** true se stiamo girando dentro Electron (finestre figlie native). */
export function isElectronDesktop(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.ncDesktop?.openModule || window.electronAPI?.openModule || window.electronAPI?.isElectron);
}

/** true se il modulo è aperto in una finestra desktop separata (Electron o popup). */
export function isDetachedModuleWindow(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.ncDesktop?.isElectron || window.electronAPI?.isElectron) return true;
  if (window.ncDesktop?.closeWindow || window.electronAPI?.closeWindow) return true;
  return window.opener != null;
}

/**
 * Apre un modulo in una finestra separata/affiancabile.
 * - Electron Win/Mac/Linux: BrowserWindow figlia nativa, ridimensionabile.
 * - Web / Vercel / Android: finestra popup del browser (dove consentito),
 *   altrimenti si continua nella stessa scheda tramite il menu.
 */
export function openDetachedModule(id: DetachedModuleId): boolean {
  const bridge = typeof window !== 'undefined' ? (window.electronAPI ?? window.ncDesktop) : undefined;
  if (bridge?.openModule) {
    void bridge.openModule(id);
    return true;
  }
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('module', id);
    const win = window.open(
      url.toString(),
      `nc-module-${id}`,
      'popup=yes,width=1280,height=800,resizable=yes,scrollbars=yes',
    );
    return Boolean(win);
  } catch {
    return false;
  }
}

/**
 * Apre il Karaoke / Video nel secondo schermo (finestra separata).
 * - Electron: finestra nativa dedicata, fullscreenabile.
 * - Web: popup sincronizzata via BroadcastChannel, con tasto schermo intero.
 */
export function openKaraokeWindow(): boolean {
  const bridge = typeof window !== 'undefined' ? (window.electronAPI ?? window.ncDesktop) : undefined;
  if (bridge?.openModule) {
    void bridge.openModule('video');
    return true;
  }
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('module', 'video');
    const win = window.open(
      url.toString(),
      'nc-karaoke',
      'popup=yes,width=1280,height=800,resizable=yes,scrollbars=no',
    );
    return Boolean(win);
  } catch {
    return false;
  }
}

export function closeDetachedModuleWindow(): void {
  if (typeof window === 'undefined') return;
  const bridge = window.electronAPI ?? window.ncDesktop;
  if (bridge?.closeWindow) {
    // Chiude questa finestra secondaria e riporta in primo piano la Consolle DJ.
    void bridge.focusMain?.();
    void bridge.closeWindow();
    try {
      window.close();
    } catch {
      // l'IPC ha già chiuso la finestra nativa
    }
    return;
  }
  // Su Android/Capacitor o schede senza opener window.close() è ignorato:
  // chiudiamo solo se la finestra è stata realmente aperta da una pagina padre.
  if (window.opener != null) {
    try {
      window.opener.focus?.();
    } catch {
      // opener cross-origin: il focus resta al browser
    }
    window.close();
  }
}
