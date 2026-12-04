import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { DJEngine } from '@/engine/DJEngine';

const DJEngineContext = createContext<DJEngine | null>(null);

export function DJEngineProvider({ children }: { children: ReactNode }) {
  const engineRef = useRef<DJEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new DJEngine();
  }

  // Chrome/Safari/iOS/Android bloccano l'AudioContext finché non arriva un gesto
  // utente: sblocca subito al primo tocco/click/tastiera, ovunque nell'app.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const unlock = () => {
      void engine.unlock();
    };
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'touchstart', 'keydown'];
    events.forEach((event) => window.addEventListener(event, unlock, { passive: true }));
    return () => events.forEach((event) => window.removeEventListener(event, unlock));
  }, []);

  return <DJEngineContext.Provider value={engineRef.current}>{children}</DJEngineContext.Provider>;
}

export function useDJEngine(): DJEngine {
  const engine = useContext(DJEngineContext);
  if (!engine) {
    throw new Error('useDJEngine deve essere usato all\'interno di DJEngineProvider');
  }
  return engine;
}
