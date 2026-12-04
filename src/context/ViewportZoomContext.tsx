import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

/** Livelli di zoom rapido della console (100% e' il default auto-fit). */
export const ZOOM_STEPS = [1, 1.25, 1.5, 2] as const;

interface ViewportZoomContextValue {
  zoom: number;
  isDefault: boolean;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  cycleZoom: () => void;
}

const ViewportZoomContext = createContext<ViewportZoomContextValue | null>(null);

export function ViewportZoomProvider({ children }: { children: ReactNode }) {
  const [index, setIndex] = useState(0);

  const zoomIn = useCallback(() => {
    setIndex((current) => Math.min(current + 1, ZOOM_STEPS.length - 1));
  }, []);

  const zoomOut = useCallback(() => {
    setIndex((current) => Math.max(current - 1, 0));
  }, []);

  const resetZoom = useCallback(() => setIndex(0), []);

  const cycleZoom = useCallback(() => {
    setIndex((current) => (current + 1) % ZOOM_STEPS.length);
  }, []);

  const value = useMemo<ViewportZoomContextValue>(
    () => ({
      zoom: ZOOM_STEPS[index],
      isDefault: index === 0,
      zoomIn,
      zoomOut,
      resetZoom,
      cycleZoom,
    }),
    [index, zoomIn, zoomOut, resetZoom, cycleZoom],
  );

  return <ViewportZoomContext.Provider value={value}>{children}</ViewportZoomContext.Provider>;
}

export function useViewportZoom(): ViewportZoomContextValue {
  const context = useContext(ViewportZoomContext);
  if (!context) {
    throw new Error('useViewportZoom deve essere usato dentro ViewportZoomProvider');
  }
  return context;
}
