import { useEffect, useState } from 'react';

/**
 * Osserva una media query CSS e restituisce true quando corrisponde.
 * Usato per passare dalla consolle desktop alla UI a schede su smartphone.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia(query);
    const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);
    setMatches(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

/** true su schermi stretti (< 768px): layout smartphone a schede. */
export function useIsPhone(): boolean {
  return useMediaQuery('(max-width: 767px)');
}
