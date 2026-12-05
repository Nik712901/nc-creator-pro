import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export const TEXT_SCALE_LEVELS = [100, 115, 130, 145] as const;
export type TextScalePercent = (typeof TEXT_SCALE_LEVELS)[number];

const STORAGE_KEY = 'nc-creator-text-scale';
const DEFAULT_SCALE: TextScalePercent = 115;

function isTextScalePercent(value: number): value is TextScalePercent {
  return (TEXT_SCALE_LEVELS as readonly number[]).includes(value);
}

function readStoredScale(): TextScalePercent {
  if (typeof window === 'undefined') return DEFAULT_SCALE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? Number(raw) : NaN;
    return isTextScalePercent(parsed) ? parsed : DEFAULT_SCALE;
  } catch {
    return DEFAULT_SCALE;
  }
}

function applyTextScale(percent: TextScalePercent) {
  if (typeof document === 'undefined') return;
  const scale = percent / 100;
  const root = document.documentElement;
  // La scala testi e' applicata via CSS alle utility tipografiche: i box
  // restano immutabili, quindi nessun pannello collassa o va in overflow.
  root.style.setProperty('--text-scale', String(scale));
  root.style.fontSize = '16px';
  root.dataset.textScale = String(percent);
  root.classList.add('text-scale-mode');
}

function clearTextScale() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--text-scale', '1');
  root.style.fontSize = '16px';
  root.dataset.textScale = String(DEFAULT_SCALE);
  root.classList.remove('text-scale-mode');
}

interface TextScaleContextValue {
  percent: TextScalePercent;
  scale: number;
  canIncrease: boolean;
  canDecrease: boolean;
  isDefault: boolean;
  setScale: (percent: TextScalePercent) => void;
  increase: () => void;
  decrease: () => void;
  reset: () => void;
  resetTo100: () => void;
}

const TextScaleContext = createContext<TextScaleContextValue | null>(null);

export function TextScaleProvider({ children }: { children: ReactNode }) {
  const [percent, setPercent] = useState<TextScalePercent>(readStoredScale);

  useEffect(() => {
    applyTextScale(percent);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(percent));
    } catch {
      // ignore storage failures
    }
  }, [percent]);

  useEffect(() => {
    return () => clearTextScale();
  }, []);

  const increase = useCallback(() => {
    setPercent((current) => {
      const idx = TEXT_SCALE_LEVELS.indexOf(current);
      return TEXT_SCALE_LEVELS[Math.min(idx + 1, TEXT_SCALE_LEVELS.length - 1)];
    });
  }, []);

  const decrease = useCallback(() => {
    setPercent((current) => {
      const idx = TEXT_SCALE_LEVELS.indexOf(current);
      return TEXT_SCALE_LEVELS[Math.max(idx - 1, 0)];
    });
  }, []);

  const reset = useCallback(() => setPercent(DEFAULT_SCALE), []);
  const resetTo100 = useCallback(() => setPercent(100), []);
  const setScale = useCallback((value: TextScalePercent) => setPercent(value), []);

  const value = useMemo<TextScaleContextValue>(
    () => ({
      percent,
      scale: percent / 100,
      canIncrease: percent < TEXT_SCALE_LEVELS[TEXT_SCALE_LEVELS.length - 1],
      canDecrease: percent > TEXT_SCALE_LEVELS[0],
      isDefault: percent === DEFAULT_SCALE,
      setScale,
      increase,
      decrease,
      reset,
      resetTo100,
    }),
    [percent, setScale, increase, decrease, reset, resetTo100],
  );

  return <TextScaleContext.Provider value={value}>{children}</TextScaleContext.Provider>;
}

export function useTextScale(): TextScaleContextValue {
  const context = useContext(TextScaleContext);
  if (!context) {
    throw new Error('useTextScale deve essere usato dentro TextScaleProvider');
  }
  return context;
}
