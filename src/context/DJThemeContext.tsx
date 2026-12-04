import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { SKIN_OPTIONS, type SkinId } from '@/utils/theme';

interface DJThemeContextValue {
  skin: SkinId;
  setSkin: (skin: SkinId) => void;
}

const DJThemeContext = createContext<DJThemeContextValue | null>(null);

const DEFAULT_SKIN: SkinId = 'pro';

export function DJThemeProvider({ children }: { children: ReactNode }) {
  const [skin, setSkin] = useState<SkinId>(() => {
    // Applica subito il tema iniziale su <html> (CSS puro, niente flash/remount).
    document.documentElement.dataset.theme = DEFAULT_SKIN;
    return DEFAULT_SKIN;
  });

  useEffect(() => {
    // Cambio tema solo via attributo data-theme su <html> (CSS puro, nessun remount).
    document.documentElement.dataset.theme = skin;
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
