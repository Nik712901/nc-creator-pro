export type DetachedModuleId = 'piano' | 'vocals' | 'fx' | 'video' | 'library';

const MODULE_TITLES: Record<DetachedModuleId, string> = {
  piano: 'Pianoforte / Synth — DJ.NC.AY',
  vocals: 'Vocali 1-Touch — DJ.NC.AY',
  fx: 'Effetti & Stems — DJ.NC.AY',
  video: 'Video / Karaoke — DJ.NC.AY',
  library: 'Libreria Brani — DJ.NC.AY',
};

export function detachedModuleTitle(id: DetachedModuleId): string {
  return MODULE_TITLES[id];
}

/** true se stiamo girando dentro Electron (finestre figlie native). */
export function isElectronDesktop(): boolean {
  return Boolean(typeof window !== 'undefined' && window.ncDesktop?.openModule);
}

/**
 * Apre un modulo in una finestra separata/affiancabile.
 * - Electron Win/Mac/Linux: BrowserWindow figlia nativa, ridimensionabile.
 * - Web / Vercel / Android: finestra popup del browser (dove consentito),
 *   altrimenti si continua nella stessa scheda tramite il menu.
 */
export function openDetachedModule(id: DetachedModuleId): boolean {
  const bridge = typeof window !== 'undefined' ? window.ncDesktop : undefined;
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
      'popup=yes,width=560,height=820,resizable=yes,scrollbars=yes',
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
  const bridge = typeof window !== 'undefined' ? window.ncDesktop : undefined;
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
  if (window.ncDesktop?.closeWindow) {
    void window.ncDesktop.closeWindow();
    return;
  }
  window.close();
}
