export interface DockInsets {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export const ZERO_INSETS: DockInsets = { left: 0, right: 0, top: 0, bottom: 0 };

/**
 * Desktop Electron: allarga/stringe fisicamente la finestra della misura
 * esatta del dock aperto, così la consolle centrale resta immobile.
 * Su Web/tablet è un no-op: i dock scorrono con transform: translate3d.
 */
export function applyDockInsets(insets: DockInsets): void {
  if (typeof window === 'undefined') return;
  const bridge = window.ncDesktop;
  if (!bridge?.setDockInsets) return;
  void bridge.setDockInsets(insets).catch(() => {
    // Bridge non disponibile: il layout CSS resta valido.
  });
}
