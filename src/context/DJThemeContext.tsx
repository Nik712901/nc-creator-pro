import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { SKIN_OPTIONS, type SkinId } from '@/utils/theme';

interface DJThemeContextValue {
  skin: SkinId;
  setSkin: (skin: SkinId) => void;
}

const DJThemeContext = createContext<DJThemeContextValue | null>(null);

const DEFAULT_SKIN: SkinId = 'pro';
const STORAGE_KEY = 'nc-creator-pro:skin';
const VALID_SKINS = new Set<string>(SKIN_OPTIONS.map((option) => option.id));

function readSkin(): SkinId {
  if (typeof window === 'undefined') return DEFAULT_SKIN;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw && VALID_SKINS.has(raw) ? (raw as SkinId) : DEFAULT_SKIN;
  } catch {
    return DEFAULT_SKIN;
  }
}

export function DJThemeProvider({ children }: { children: ReactNode }) {
  const [skin, setSkin] = useState<SkinId>(() => {
    // Applica subito il tema salvato su <html> (CSS puro, niente flash/remount).
    const initial = readSkin();
    if (typeof document !== 'undefined') document.documentElement.dataset.theme = initial;
    return initial;
  });

  useEffect(() => {
    // Cambio tema solo via attributo data-theme su <html> (CSS puro, nessun remount).
    document.documentElement.dataset.theme = skin;
    try {
      window.localStorage.setItem(STORAGE_KEY, skin);
    } catch {
      // Storage non disponibile: il tema resta attivo per la sessione.
    }
  }, [skin]);

  return <DJThemeContext.Provider value={{ skin, setSkin }}>{children}</DJThemeContext.Provider>;
}

export function useDJTheme(): DJThemeContextValue {
  const context = useContext(DJThemeContext);
  if (!context) {
    throw new Error('useDJTheme deve essere usato all\'interno di DJThemeProvider');
  }
  return context;
}

export function getSkinLabel(skin: SkinId): string {
  return SKIN_OPTIONS.find((option) => option.id === skin)?.label ?? SKIN_OPTIONS[0].label;
}
