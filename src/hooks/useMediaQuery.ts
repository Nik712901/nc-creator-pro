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

/** true su schermi smartphone: lato corto < 600px (verticale o orizzontale). */
function isPhoneViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return Math.min(window.innerWidth, window.innerHeight) < 600;
}

/** true su smartphone in verticale/orizzontale, reattivo a resize e rotazione. */
export function useIsPhone(): boolean {
  const [matches, setMatches] = useState<boolean>(() => isPhoneViewport());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => setMatches(isPhoneViewport());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return matches;
}

/** true quando il viewport è orizzontale (larghezza > altezza). */
export function useIsLandscape(): boolean {
  return useMediaQuery('(orientation: landscape)');
}
