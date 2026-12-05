import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

/** Limiti dello zoom dedicato ai piatti (JogWheel). */
export const JOG_ZOOM_MIN = 0.85;
export const JOG_ZOOM_MAX = 1.35;
export const JOG_ZOOM_STEP = 0.05;

export function clampJogZoom(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Math.min(JOG_ZOOM_MAX, Math.max(JOG_ZOOM_MIN, rounded));
}

interface JogZoomContextValue {
  zoom: number;
  percent: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  isDefault: boolean;
  setZoom: (value: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
}

const JogZoomContext = createContext<JogZoomContextValue | null>(null);

export function JogZoomProvider({ children }: { children: ReactNode }) {
  const [zoom, setZoomState] = useState(1);

  const setZoom = useCallback((value: number) => setZoomState(clampJogZoom(value)), []);
  const zoomIn = useCallback(() => setZoomState((current) => clampJogZoom(current + JOG_ZOOM_STEP)), []);
  const zoomOut = useCallback(() => setZoomState((current) => clampJogZoom(current - JOG_ZOOM_STEP)), []);
  const resetZoom = useCallback(() => setZoomState(1), []);

  const value = useMemo<JogZoomContextValue>(
    () => ({
      zoom,
      percent: Math.round(zoom * 100),
      canZoomIn: zoom < JOG_ZOOM_MAX - 0.001,
      canZoomOut: zoom > JOG_ZOOM_MIN + 0.001,
      isDefault: Math.abs(zoom - 1) < 0.001,
      setZoom,
      zoomIn,
      zoomOut,
      resetZoom,
    }),
    [zoom, setZoom, zoomIn, zoomOut, resetZoom],
  );

  return <JogZoomContext.Provider value={value}>{children}</JogZoomContext.Provider>;
}

export function useJogZoom(): JogZoomContextValue {
  const context = useContext(JogZoomContext);
  if (!context) {
    throw new Error('useJogZoom deve essere usato dentro JogZoomProvider');
  }
  return context;
}
