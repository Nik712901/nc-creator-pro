import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useInterfaceMode } from './InterfaceModeContext';
import type { LayoutId } from '@/utils/theme';

/**
 * Modalità di performance scelte dal menu centrale ◉ NC PRO.
 * - starter: interfaccia STARTER a due piatti per smartphone.
 * - classic: CLASSIC PRO per tablet/iPad/PC touch.
 * - four-deck / video / automix: layout dedicati.
 * - studio-desktop: consolle desktop completa (STUDIO DESKTOP).
 */
export type PerformanceMode =
  | 'starter'
  | 'classic'
  | 'four-deck'
  | 'video'
  | 'automix'
  | 'sequencer'
  | 'studio-desktop';

interface PerformanceModeContextValue {
  mode: PerformanceMode;
  layout: LayoutId;
  setMode: (mode: PerformanceMode) => void;
  /** Aggiorna la modalità a partire da un layout scelto nel TopBar desktop. */
  setLayout: (layout: LayoutId) => void;
}

const PerformanceModeContext = createContext<PerformanceModeContextValue | null>(null);

const MODE_TO_LAYOUT: Record<PerformanceMode, LayoutId> = {
  starter: '2-deck',
  classic: '2-deck',
  'four-deck': '4-deck',
  video: 'video',
  automix: 'automix',
  sequencer: 'studio',
  'studio-desktop': '2-deck',
};

function initialMode(deviceClass: 'smartphone' | 'tablet' | 'desktop'): PerformanceMode {
  if (deviceClass === 'smartphone') return 'starter';
  if (deviceClass === 'tablet') return 'classic';
  return 'studio-desktop';
}

export function PerformanceModeProvider({ children }: { children: ReactNode }) {
  const { deviceClass, setPreference } = useInterfaceMode();
  const [mode, setModeState] = useState<PerformanceMode>(() => initialMode(deviceClass));

  const setMode = useCallback(
    (next: PerformanceMode) => {
      setModeState(next);
      // Le modalità puramente touch forzano l'interfaccia touch (utile su PC
      // touch / tablet). STUDIO DESKTOP torna alla consolle desktop completa.
      if (next === 'studio-desktop') {
        setPreference('desktop');
      } else if (next === 'starter' || next === 'classic') {
        setPreference('touch');
      }
    },
    [setPreference],
  );

  const setLayout = useCallback(
    (layout: LayoutId) => {
      if (layout === 'studio') {
        setModeState('sequencer');
        return;
      }
      if (layout === '4-deck') return setMode('four-deck');
      if (layout === 'video') return setMode('video');
      if (layout === 'automix') return setMode('automix');
      // 2 deck: STARTER su smartphone, CLASSIC PRO su tablet/PC touch.
      setModeState(deviceClass === 'smartphone' ? 'starter' : 'classic');
    },
    [deviceClass, setMode],
  );

  const value = useMemo<PerformanceModeContextValue>(
    () => ({ mode, layout: MODE_TO_LAYOUT[mode], setMode, setLayout }),
    [mode, setMode, setLayout],
  );

  return (
    <PerformanceModeContext.Provider value={value}>
      {children}
    </PerformanceModeContext.Provider>
  );
}

export function usePerformanceMode(): PerformanceModeContextValue {
  const context = useContext(PerformanceModeContext);
  if (!context) {
    throw new Error('usePerformanceMode deve essere usato dentro PerformanceModeProvider');
  }
  return context;
}
