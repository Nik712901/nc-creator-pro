/**
 * Utility per link YouTube: estrazione ID dai piu comuni formati URL e
 * costruzione dell'embed (youtube-nocookie per la privacy).
 */

const ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

/** Estrae l'ID del video da un URL YouTube o da un ID grezzo. */
export function parseYouTubeId(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (ID_PATTERN.test(value)) return value;

  try {
    const url = new URL(value.startsWith('http') ? value : `https://${value}`);
    const host = url.hostname.replace(/^www\./, '');

    if (host === 'youtu.be') {
      const id = url.pathname.slice(1).split('/')[0];
      return ID_PATTERN.test(id) ? id : null;
    }
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const v = url.searchParams.get('v');
      if (v && ID_PATTERN.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      // /embed/ID, /shorts/ID, /v/ID
      const markerIndex = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'v');
      if (markerIndex >= 0 && parts[markerIndex + 1] && ID_PATTERN.test(parts[markerIndex + 1])) {
        return parts[markerIndex + 1];
      }
    }
  } catch {
    // URL non valido
  }
  return null;
}

/** URL di embed (nocookie) per un ID video. */
export function youTubeEmbedUrl(id: string, autoplay = false): string {
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    enablejsapi: '1',
  });
  if (autoplay) params.set('autoplay', '1');
  if (typeof window !== 'undefined' && window.location.origin && window.location.origin !== 'null') {
    params.set('origin', window.location.origin);
  }
  return `https://www.youtube-nocookie.com/embed/${id}?${params.toString()}`;
}
