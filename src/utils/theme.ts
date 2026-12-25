/**
 * Skin fluorescenti basate su variabili CSS ([data-theme] su <html>).
 * La scelta viene persistita in localStorage e applicata prima del render.
 */
import { useCallback, useEffect, useState } from 'react';
import type { ThemeId } from '@/types';

export interface ThemeOption {
  id: ThemeId;
  label: string;
  short: string;
  swatch: [string, string];
}

export const THEMES: ThemeOption[] = [
  { id: 'neon', label: 'NEON ACID', short: 'NEON', swatch: ['#ccff00', '#00f5ff'] },
  { id: 'cyber', label: 'CYBER NEON', short: 'CYBER', swatch: ['#00f5ff', '#ff0099'] },
  { id: 'solar', label: 'SOLAR GOLD', short: 'SOLAR', swatch: ['#ffd700', '#ff6a00'] },
  { id: 'crimson', label: 'HYPER CRIMSON', short: 'CRIMSON', swatch: ['#ff1e56', '#bf00ff'] },
];

export const DEFAULT_THEME: ThemeId = 'neon';
const STORAGE_KEY = 'spatialdj.theme';

export function isThemeId(value: unknown): value is ThemeId {
  return value === 'neon' || value === 'cyber' || value === 'solar' || value === 'crimson';
}

export function getStoredTheme(): ThemeId {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isThemeId(stored)) return stored;
  } catch {
    // storage non disponibile
  }
  return DEFAULT_THEME;
}

export function applyTheme(theme: ThemeId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', '#06070a');
}

export function useTheme(): { theme: ThemeId; setTheme: (theme: ThemeId) => void } {
  const [theme, setThemeState] = useState<ThemeId>(() => getStoredTheme());

  useEffect(() => {
    applyTheme(theme);
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // storage non disponibile
    }
  }, [theme]);

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next);
  }, []);

  return { theme, setTheme };
}
