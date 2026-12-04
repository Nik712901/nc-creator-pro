import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type InterfacePreference = 'auto' | 'touch' | 'desktop';
export type ResolvedInterface = 'touch' | 'desktop';

const STORAGE_KEY = 'nc-creator-pro:interface-mode';

interface InterfaceModeContextValue {
  /** Preferenza scelta dall'utente (auto | touch | desktop). */
  preference: InterfacePreference;
  /** Interfaccia effettivamente mostrata in base a preferenza + hardware. */
  resolved: ResolvedInterface;
  isTouch: boolean;
  isAuto: boolean;
  setPreference: (value: InterfacePreference) => void;
  toggle: () => void;
}

const InterfaceModeContext = createContext<InterfaceModeContextValue | null>(null);

function detectTouchHardware(): boolean {
  if (typeof window === 'undefined') return false;
  // Lettura sincrona delle dimensioni reali: evita un primo render "desktop"
  // su schermi touch/compatti e il conseguente salto di layout.
  const width = window.innerWidth;
  const height = window.innerHeight;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const noHover = window.matchMedia('(hover: none)').matches;
  const touchPoints = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1;
  const touchCapable = coarse || noHover || touchPoints;
  const compact = width <= 1023 || (height <= 560 && touchCapable);
  return (coarse && noHover) || compact || touchPoints;
}

function readPreference(): InterfacePreference {
  if (typeof window === 'undefined') return 'auto';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === 'touch' || stored === 'desktop' || stored === 'auto') return stored;
  return 'auto';
}

export function InterfaceModeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<InterfacePreference>(readPreference);
  // Inizializzazione sincrona dentro useState: il touch mode è già corretto
  // al primo render, senza aspettare useEffect o un frame successivo.
  const [isTouchMode, setIsTouchMode] = useState<boolean>(() => detectTouchHardware());

  useEffect(() => {
    const queries = [
      window.matchMedia('(pointer: coarse)'),
      window.matchMedia('(hover: none)'),
      window.matchMedia('(max-width: 1023px)'),
    ];
    const update = () => setIsTouchMode(detectTouchHardware());
    queries.forEach((query) => {
      if (typeof query.addEventListener === 'function') {
        query.addEventListener('change', update);
      } else {
        query.addListener?.(update);
      }
    });
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      queries.forEach((query) => {
        if (typeof query.removeEventListener === 'function') {
          query.removeEventListener('change', update);
        } else {
          query.removeListener?.(update);
        }
      });
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  const setPreference = useCallback((value: InterfacePreference) => {
    setPreferenceState(value);
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Storage non disponibile (private mode): la scelta vale per la sessione.
    }
  }, []);

  const resolved: ResolvedInterface =
    preference === 'auto' ? (isTouchMode ? 'touch' : 'desktop') : preference;

  const toggle = useCallback(() => {
    setPreference(resolved === 'touch' ? 'desktop' : 'touch');
  }, [resolved, setPreference]);

  const value = useMemo<InterfaceModeContextValue>(
    () => ({
      preference,
      resolved,
      isTouch: resolved === 'touch',
      isAuto: preference === 'auto',
      setPreference,
      toggle,
    }),
    [preference, resolved, setPreference, toggle],
  );

  return <InterfaceModeContext.Provider value={value}>{children}</InterfaceModeContext.Provider>;
}

export function useInterfaceMode(): InterfaceModeContextValue {
  const context = useContext(InterfaceModeContext);
  if (!context) {
    throw new Error('useInterfaceMode deve essere usato dentro InterfaceModeProvider');
  }
  return context;
}
