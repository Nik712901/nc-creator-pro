import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Capacitor } from '@capacitor/core';

export type InterfacePreference = 'auto' | 'touch' | 'desktop';
export type DeviceClass = 'smartphone' | 'tablet' | 'desktop';
export type ResolvedInterface = 'touch' | 'desktop';

/** Legge VITE_APP_TARGET dall'ambiente build di Vite. Disponibile in fase di runtime nel browser/Capacitor. */
export function getViteAppTarget(): 'phone' | 'tablet' | 'auto' {
  // Vite mette a disposizione import.meta.env in fase di build/browser.
  // Restituiamo 'auto' se la variabile non è impostata (SSR-safe).
  try {
    const target = import.meta.env.VITE_APP_TARGET;
    if (typeof target === 'string' && (target === 'phone' || target === 'tablet' || target === 'auto')) {
      return target;
    }
  } catch {
    // fallback: rilevamento standard
  }
  return 'auto';
}

const STORAGE_KEY = 'nc-creator-pro:interface-mode';
const DEVICE_STORAGE_KEY = 'nc-creator-pro:device-class';

/**
 * Rilevamento deterministico (djay Pro style):
 * - Smartphone: lato corto < 600px (qualsiasi orientamento).
 * - Tablet: Capacitor nativo, Android/iPadOS, oppure lato corto >= 600px
 *   con larghezza <= 1280px (iPad, tablet Android, PC touch).
 * - Desktop: larghezza > 1280px senza touch-first → STUDIO DESKTOP.
 */
export const PHONE_MAX_WIDTH = 600;
export const TABLET_MAX_WIDTH = 1280;
/** Sotto questa soglia (lato corto) il dispositivo è sempre uno smartphone. */
export const PHONE_MAX_SHORT_SIDE = 600;
/** Larghezza oltre la quale un dispositivo non-touch è Desktop. */
export const DESKTOP_MIN_WIDTH = 1280;

function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** Rileva Android/iPadOS: su queste piattaforme l'interfaccia Touch è obbligatoria. */
export function isAndroidOrIPadPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const iPadLike =
    navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1;
  return /android/i.test(ua) || /iPad|iPhone|iPod/i.test(ua) || iPadLike;
}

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
  // 0. Override deterministico da VITE_APP_TARGET (impone il target per build Android/Web).
  const viteTarget = getViteAppTarget();
  if (viteTarget === 'phone') return 'smartphone';
  if (viteTarget === 'tablet') return 'tablet';
  if (typeof window === 'undefined') return 'desktop';

  const width = window.innerWidth;
  // Lettura sincrona delle dimensioni reali: evita un primo render "desktop"
  // su schermi touch/compatti e il conseguente salto di layout.
  const height = window.innerHeight;
  const shortSide = Math.min(width, height);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const noHover = window.matchMedia('(hover: none)').matches;
  const touchPoints = typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 1;
  const isIPadLike =
    (typeof navigator !== 'undefined' &&
      navigator.platform === 'MacIntel' &&
      (navigator.maxTouchPoints ?? 0) > 1) ||
    /iPad/i.test(ua);
  const isIOS = isIPadLike || /iPhone|iPod/i.test(ua);
  const isAndroid = /android/i.test(ua);
  const isAndroidTablet = isAndroid && !/mobile/i.test(ua);
  const touchFirst = coarse || noHover || isIOS || isAndroid || touchPoints;

  // 1. Smartphone: il lato corto è sotto 600px (ritratto o orizzontale).
  if (shortSide < PHONE_MAX_SHORT_SIDE) return 'smartphone';

  // 2. Tablet: app nativa Capacitor, Android/iPadOS o touch-first <= 1280px.
  if (isNativePlatform() || isAndroid || isIOS || isAndroidTablet) return 'tablet';
  if (shortSide >= PHONE_MAX_SHORT_SIDE && width <= TABLET_MAX_WIDTH) return 'tablet';

  // 3. Desktop: oltre 1280px senza touch-first.
  if (width > TABLET_MAX_WIDTH) return touchFirst ? 'tablet' : 'desktop';

  // Schermi estremamente compatti non classificati: smartphone se touch.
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

  // Android e iPadOS usano sempre l'interfaccia touch quando il dispositivo
  // rilevato è smartphone/tablet. L'override manuale "Desktop" resta possibile.
  const platformForcesTouch = isAndroidOrIPadPlatform();

  const resolved: ResolvedInterface =
    preference === 'auto'
      ? deviceClass === 'desktop'
        ? 'desktop'
        : 'touch'
      : preference === 'touch'
        ? 'touch'
        : deviceClass === 'desktop'
          ? 'desktop'
          : platformForcesTouch
            ? 'touch'
            : 'desktop';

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
