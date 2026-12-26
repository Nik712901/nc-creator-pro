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

/** true se il target di build e' esplicitamente 'phone' (APK Phone). */
export function isPhoneBuildTarget(): boolean {
  return (import.meta.env.VITE_APP_TARGET as string | undefined)?.trim().toLowerCase() === 'phone';
}

/** Lato corto del viewport < 600px (verticale o orizzontale). */
export function isPhoneViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return Math.min(window.innerWidth, window.innerHeight) < 600;
}

/**
 * Rilevamento Smartphone reale, valido sia per APK Phone sia per Vercel Web
 * Mobile: VITE_APP_TARGET === 'phone' oppure lato corto del viewport < 600px.
 * Si aggiorna dinamicamente a resize e rotazione dello schermo.
 */
export function useIsPhone(): boolean {
  const envPhone = isPhoneBuildTarget();
  const [viewportPhone, setViewportPhone] = useState<boolean>(() => isPhoneViewport());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => setViewportPhone(isPhoneViewport());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    window.screen?.orientation?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
      window.screen?.orientation?.removeEventListener?.('change', update);
    };
  }, []);

  return envPhone || viewportPhone;
}

/** true quando il viewport è orizzontale (larghezza > altezza). */
export function useIsLandscape(): boolean {
  return useMediaQuery('(orientation: landscape)');
}
