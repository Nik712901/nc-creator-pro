/**
 * src/context/PlatterModeContext.tsx
 * Selettore VINILE | MODERNO per i piatti DJ.
 *
 * VINILE  → giradischi Technics SL-1200 (Platter, già esistente).
 * MODERNO → Jog Wheel digitale stile Pioneer CDJ-3000 con display OLED
 *           centrale (copertina, BPM, fase battuta, testina rotante).
 */
import { createContext, useContext, useState, type ReactNode } from 'react';

export type PlatterMode = 'vinile' | 'moderno';

interface PlatterModeContextValue {
  mode: PlatterMode;
  setMode: (mode: PlatterMode) => void;
}

const PlatterModeContext = createContext<PlatterModeContextValue | null>(null);

export function PlatterModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<PlatterMode>('vinile');
  return (
    <PlatterModeContext.Provider value={{ mode, setMode }}>
      {children}
    </PlatterModeContext.Provider>
  );
}

export function usePlatterMode(): PlatterModeContextValue {
  const ctx = useContext(PlatterModeContext);
  if (!ctx) throw new Error('usePlatterMode deve essere usato dentro PlatterModeProvider');
  return ctx;
}
