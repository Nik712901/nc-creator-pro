import { useEffect, useRef, useState } from 'react';

/**
 * Campiona un valore derivato dal motore audio a una cadenza fissa e lo
 * solleva in stato React (per readout testuali: tempo, BPM effettivo, ecc.).
 * Cadenza più bassa dei canvas per non affollare il reconciler.
 */
export function usePolledValue<T>(
  getter: () => T,
  intervalMs = 120,
): T {
  const getterRef = useRef(getter);
  getterRef.current = getter;
  const [value, setValue] = useState<T>(() => getter());

  useEffect(() => {
    let active = true;
    const id = window.setInterval(() => {
      if (!active) return;
      const next = getterRef.current();
      setValue((prev) => (Object.is(prev, next) ? prev : next));
    }, intervalMs);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [intervalMs]);

  return value;
}
