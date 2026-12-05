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
export type DeviceClass = 'smartphone' | 'tablet' | 'desktop';
export type ResolvedInterface = 'touch' | 'desktop';

const STORAGE_KEY = 'nc-creator-pro:interface-mode';
const DEVICE_STORAGE_KEY = 'nc-creator-pro:device-class';

/**
 * Breakpoint canonici del rilevamento dispositivo:
 * - Smartphone: larghezza < 768px
 * - Tablet: larghezza 768px – 1180px
 * - Desktop: larghezza > 1180px
 */
export const PHONE_MAX_WIDTH = 768;
export const TABLET_MAX_WIDTH = 1180;

interface InterfaceModeContextValue {
  /** Preferenza scelta dall'utente (auto | touch | desktop). */
  preference: InterfacePreference;
  /** Interfaccia effettivamente mostrata in base a preferenza + hardware. */
  resolved: ResolvedInterface;
  /** true quando l'interfaccia attiva è la modalità touch-first. */
  isTouch: boolean;
  /** true quando l'interfaccia è in automatico (auto). */
  isAuto: boolean;
  /** Dispositivo attivo: smartphone | tablet | desktop (override manuale o rilevato). */
  deviceClass: DeviceClass;
  setPreference: (value: InterfacePreference) => void;
  setDeviceClass: (value: DeviceClass) => void;
  toggle: () => void;
}

const InterfaceModeContext = createContext<InterfaceModeContextValue | null>(null);

function detectDeviceClass(): DeviceClass {
  if (typeof window === 'undefined') return 'desktop';
  const width = window.innerWidth;
  // Lettura sincrona delle dimensioni reali: evita un primo render "desktop"
  // su schermi touch/compatti e il conseguente salto di layout.
  const height = window.innerHeight;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const noHover = window.matchMedia('(hover: none)').matches;
  const touchPoints = typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 1;
  const isIPadLike = typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1;
  const touchCapable = coarse || noHover || touchPoints;
  const compact = width <= 1023 || (height <= 560 && touchCapable);
  const touchFirst = (coarse && noHover) || compact || touchPoints || isIPadLike;

  if (isIPadLike) return 'tablet';
  if (width > 0 && width < PHONE_MAX_WIDTH) return 'smartphone';
  if (width >= PHONE_MAX_WIDTH && width <= TABLET_MAX_WIDTH) {
    // Tablet in landscape/portrait: layout touch-first proporzionato al tocco.
    return 'tablet';
  }
  if (width > TABLET_MAX_WIDTH) return 'desktop';
  // Schermi estremamente compatti: considera smartphone.
  return touchFirst ? 'smartphone' : 'desktop';
}

function readPreference(): InterfacePreference {
  if (typeof window === 'undefined') return 'auto';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === 'touch' || stored === 'desktop' || stored === 'auto') return stored;
  return 'auto';
}

function readStoredDeviceClass(): DeviceClass | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(DEVICE_STORAGE_KEY);
    if (stored === 'smartphone' || stored === 'tablet' || stored === 'desktop') return stored;
  } catch {
    // Storage non disponibile: override assente.
  }
  return null;
}

export function InterfaceModeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<InterfacePreference>(readPreference);
  const [manualDevice, setManualDeviceState] = useState<DeviceClass | null>(() =>
    typeof window === 'undefined' ? null : readStoredDeviceClass(),
  );
  // Inizializzazione sincrona dentro useState: il device class è già corretto
  // al primo render, senza attendere useEffect o un frame successivo.
  const [detectedDevice, setDetectedDevice] = useState<DeviceClass>(() => detectDeviceClass());

  useEffect(() => {
    const update = () => setDetectedDevice(detectDeviceClass());
    const queries = [
      window.matchMedia(`(max-width: ${PHONE_MAX_WIDTH - 1}px)`),
      window.matchMedia(`(min-width: ${PHONE_MAX_WIDTH}px) and (max-width: ${TABLET_MAX_WIDTH}px)`),
      window.matchMedia(`(min-width: ${TABLET_MAX_WIDTH + 1}px)`),
    ];
    const handler = () => update();
    queries.forEach((query) => {
      if (typeof query.addEventListener === 'function') {
        query.addEventListener('change', handler);
      } else {
        // Safari < 14
        (query as MediaQueryList & { addListener?: (l: (e: MediaQueryListEvent) => void) => void }).addListener?.(handler);
      }
    });
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      queries.forEach((query) => {
        if (typeof query.removeEventListener === 'function') {
          query.removeEventListener('change', handler);
        } else {
          (query as MediaQueryList & { removeListener?: (l: (e: MediaQueryListEvent) => void) => void }).removeListener?.(handler);
        }
      });
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  const deviceClass: DeviceClass = manualDevice ?? detectedDevice;

  const resolved: ResolvedInterface =
    preference === 'auto' ? (deviceClass === 'desktop' ? 'desktop' : 'touch') : preference;

  const setPreference = useCallback((value: InterfacePreference) => {
    setPreferenceState(value);
    setManualDeviceState(null);
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Storage non disponibile (private mode): la scelta vale per la sessione.
    }
  }, []);

  const setDeviceClass = useCallback((value: DeviceClass) => {
    setManualDeviceState(value);
    const nextPreference: InterfacePreference = value === 'desktop' ? 'desktop' : 'touch';
    setPreferenceState(nextPreference);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextPreference);
      window.localStorage.setItem(DEVICE_STORAGE_KEY, value);
    } catch {
      // Storage non disponibile: override valido per la sessione.
    }
  }, []);

  const toggle = useCallback(() => {
    setPreference(resolved === 'touch' ? 'desktop' : 'touch');
  }, [resolved, setPreference]);

  const value = useMemo<InterfaceModeContextValue>(
    () => ({
      preference,
      resolved,
      isTouch: resolved === 'touch',
      isAuto: preference === 'auto',
      deviceClass,
      setPreference,
      setDeviceClass,
      toggle,
    }),
    [preference, resolved, deviceClass, setPreference, setDeviceClass, toggle],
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
