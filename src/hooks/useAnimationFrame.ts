import { useEffect, useRef } from 'react';

/**
 * Esegue `callback(deltaMs, elapsedMs)` a ogni animation frame finche il
 * componente e montato. La callback viene tenuta in un ref così il loop non
 * riavvia ad ogni render.
 */
export function useAnimationFrame(callback: (deltaMs: number, elapsedMs: number) => void): void {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const start = last;

    const loop = (now: number) => {
      const delta = now - last;
      last = now;
      callbackRef.current(delta, now - start);
      frame = requestAnimationFrame(loop);
    };

    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);
}
