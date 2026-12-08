import type { DeckKey } from '@/types';

/**
 * Ponte leggero tra la barra superiore a 3 elementi e la consolle.
 * La TopBar non conosce la libreria interna di ProConsoleView: chiede
 * semplicemente di aprire il caricamento rapido per il deck A o B.
 */
type OpenLibraryHandler = (deck: DeckKey) => void;

let openLibraryHandler: OpenLibraryHandler | null = null;

export function registerQuickLoad(handlers: { openLibrary: OpenLibraryHandler }): () => void {
  openLibraryHandler = handlers.openLibrary;
  return () => {
    if (openLibraryHandler === handlers.openLibrary) openLibraryHandler = null;
  };
}

export function requestQuickLoad(deck: DeckKey): void {
  if (openLibraryHandler) {
    openLibraryHandler(deck);
    return;
  }
  // Fallback (consolle non ancora montata): evento globale ascoltabile.
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('nc:quick-load', { detail: { deck } }));
  }
}
