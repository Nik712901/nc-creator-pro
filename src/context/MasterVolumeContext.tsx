import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useDJEngine } from './DJEngineContext';

const STORAGE_KEY = 'nc-creator-pro:master-volume';
const DEFAULT_VOLUME = 85;

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_VOLUME;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function readStoredVolume(): number {
  if (typeof window === 'undefined') return DEFAULT_VOLUME;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === null) return DEFAULT_VOLUME;
  const stored = Number(raw);
  return Number.isFinite(stored) && stored >= 0 && stored <= 100 ? clampVolume(stored) : DEFAULT_VOLUME;
}

interface MasterVolumeContextValue {
  volume: number;
  setVolume: (value: number) => void;
}

const MasterVolumeContext = createContext<MasterVolumeContextValue | null>(null);

/**
 * Volume MASTER condiviso tra header e consolle: una sola fonte di verità,
 * così il comando in alto e il fader del mixer restano sempre sincronizzati.
 */
export function MasterVolumeProvider({ children }: { children: ReactNode }) {
  const engine = useDJEngine();
  const [volume, setVolumeState] = useState<number>(readStoredVolume);

  const setVolume = useCallback(
    (value: number) => {
      const next = clampVolume(value);
      setVolumeState(next);
      engine.setMasterVolume(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Storage non disponibile: il valore resta valido per la sessione.
      }
    },
    [engine],
  );

  useEffect(() => {
    engine.setMasterVolume(volume);
  }, [engine, volume]);

  const value = useMemo(() => ({ volume, setVolume }), [volume, setVolume]);

  return <MasterVolumeContext.Provider value={value}>{children}</MasterVolumeContext.Provider>;
}

export function useMasterVolume(): MasterVolumeContextValue {
  const context = useContext(MasterVolumeContext);
  if (!context) {
    throw new Error('useMasterVolume deve essere usato dentro MasterVolumeProvider');
  }
  return context;
}
