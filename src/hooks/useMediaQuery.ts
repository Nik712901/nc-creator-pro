import { useState, useEffect } from 'react';

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    const media = window.matchMedia(query);
    setMatches(media.matches);

    const handler = (e: MediaQueryListEvent) => setMatches(e.matches);
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, [query]);

  return matches;
}

export function useBreakpoint() {
  const isMobile = useMediaQuery('(max-width: 767px)');
  const isTablet = useMediaQuery('(min-width: 768px) and (max-width: 1180px)');
  const isDesktop = useMediaQuery('(min-width: 1181px)');
  const isWide = useMediaQuery('(min-width: 600px)');
  const isLandscape = useMediaQuery('(orientation: landscape)');
  const isPortrait = useMediaQuery('(orientation: portrait)');
  const isShort = useMediaQuery('(max-height: 620px)');
  const isPhoneLandscape = useMediaQuery('(orientation: landscape) and (max-height: 500px)');

  // Regola universale: consolle completa affiancata in landscape o su qualsiasi
  // schermo largo almeno 600px (tablet compresi). Il portrait stretto resta verticale.
  const isFullConsole = isLandscape || isWide;

  return {
    isMobile,
    isTablet,
    isDesktop,
    isWide,
    isLandscape,
    isPortrait,
    isShort,
    isPhoneLandscape,
    isFullConsole,
  };
}
