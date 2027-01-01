/**
 * Store UI della consolle (Context, nessuna dipendenza esterna).
 * Gestisce lo stato del pannello FX PIATTO: toggle BORDO FLUO, modalita
 * bordo (DECK | FLUO | SOLID) e colore della palette griffata a 8 tinte.
 */
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

/** Modalita del bordo luminoso applicato ai pannelli. */
export type BordoFluoMode = 'DECK' | 'FLUO' | 'SOLID';

/** Voce della palette colori griffata. */
export interface BordoFluoColor {
  hex: string;
  name: string;
}

/** Palette ufficiale FX PIATTO: 8 colori con nome. */
export const BORDO_FLUO_COLORS: readonly BordoFluoColor[] = [
  { hex: '#39ff14', name: 'Verde Acido' },
  { hex: '#00f5ff', name: 'Ciano Elettrico' },
  { hex: '#ff00ff', name: 'Magenta Fluo' },
  { hex: '#ffb300', name: 'Oro' },
  { hex: '#8a2be2', name: 'Viola Reale' },
  { hex: '#ff3131', name: 'Rosso Fuoco' },
  { hex: '#ffffff', name: 'Bianco Ghiaccio' },
  { hex: '#ff6ec7', name: 'Rosa Shocking' },
];

export const BORDO_FLUO_MODES: readonly BordoFluoMode[] = ['DECK', 'FLUO', 'SOLID'];

export const DEFAULT_BORDO_FLUO_MODE: BordoFluoMode = 'FLUO';
export const DEFAULT_BORDO_FLUO_COLOR = '#39ff14';

export interface DjState {
  /** Toggle BORDO FLUO on/off. */
  bordoFluoEnabled: boolean;
  /** Modalita bordo: DECK | FLUO | SOLID. */
  bordoFluoMode: BordoFluoMode;
  /** Colore del bordo (hex della palette). */
  bordoFluoColor: string;
}

export interface DjActions {
  setBordoFluoEnabled: (enabled: boolean) => void;
  toggleBordoFluo: () => void;
  setBordoFluoMode: (mode: BordoFluoMode) => void;
  setBordoFluoColor: (color: string) => void;
}

export type DjStoreValue = DjState & DjActions;

const DjStoreContext = createContext<DjStoreValue | null>(null);

export function DjStoreProvider({ children }: { children: ReactNode }) {
  const [bordoFluoEnabled, setBordoFluoEnabled] = useState(true);
  const [bordoFluoMode, setBordoFluoMode] = useState<BordoFluoMode>(DEFAULT_BORDO_FLUO_MODE);
  const [bordoFluoColor, setBordoFluoColor] = useState<string>(DEFAULT_BORDO_FLUO_COLOR);

  const toggleBordoFluo = useCallback(() => setBordoFluoEnabled((value) => !value), []);

  const value = useMemo<DjStoreValue>(
    () => ({
      bordoFluoEnabled,
      bordoFluoMode,
      bordoFluoColor,
      setBordoFluoEnabled,
      toggleBordoFluo,
      setBordoFluoMode,
      setBordoFluoColor,
    }),
    [bordoFluoEnabled, bordoFluoMode, bordoFluoColor, toggleBordoFluo],
  );

  return <DjStoreContext.Provider value={value}>{children}</DjStoreContext.Provider>;
}

/** Stato completo + azioni dello store DJ. */
export function useDjStore(): DjStoreValue {
  const ctx = useContext(DjStoreContext);
  if (!ctx) throw new Error('useDjStore deve essere usato dentro DjStoreProvider');
  return ctx;
}

/** Solo le azioni (riferimenti stabili) dello store DJ. */
export function useDjActions(): DjActions {
  const { setBordoFluoEnabled, toggleBordoFluo, setBordoFluoMode, setBordoFluoColor } = useDjStore();
  return { setBordoFluoEnabled, toggleBordoFluo, setBordoFluoMode, setBordoFluoColor };
}
