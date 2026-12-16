/**
 * Fullscreen reale multipiattaforma:
 * - Electron: IPC `nc:window-toggle-fullscreen` -> win.setFullScreen(!win.isFullScreen())
 * - Web / Android (Capacitor WebView): requestFullscreen() / exitFullscreen()
 */
export async function toggleAppFullscreen(target?: HTMLElement | null): Promise<boolean> {
  const bridge = typeof window !== 'undefined' ? window.ncDesktop : undefined;
  if (bridge?.toggleFullscreen) {
    try {
      const next = await bridge.toggleFullscreen();
      return Boolean(next);
    } catch {
      // fallback API web
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return false;
    }
    const el = target ?? document.documentElement;
    if (el.requestFullscreen) {
      await el.requestFullscreen();
      return true;
    }
    const legacy = el as HTMLElement & { webkitRequestFullscreen?: () => void };
    if (legacy.webkitRequestFullscreen) {
      legacy.webkitRequestFullscreen();
      return true;
    }
  } catch {
    // Fullscreen non consentito (iframe / policy): nessun crash.
  }
  return false;
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(document.fullscreenElement);
}
