import { useEffect, useState } from 'react';

/** Media query reattiva (SSR-safe): true quando la viewport soddisfa la query. */
export default function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

/** Smartphone portrait: width < 768px e schermo più alto che largo. */
export const PORTRAIT_PHONE_QUERY = '(max-width: 767px) and (orientation: portrait)';

/** Smartphone landscape basso oppure tablet stretto (768–1024px). */
export const COMPACT_CONSOLE_QUERY = '(max-height: 539px), (min-width: 768px) and (max-width: 1024px)';

/** Mobile/tablet per i popover compatti AutoMix & Crossfader FX. */
export const MOBILE_POPOVER_QUERY = '(max-width: 1023px)';

/** Tastiera/karaoke su smartphone landscape (height < 540px). */
export const SHORT_VIEWPORT_QUERY = '(max-height: 539px)';
