/**
 * Pagina TV standalone (#karaoke-tv): finestra/popup per schermo esterno.
 * Riceve lo stato dal player principale via BroadcastChannel
 * ('spatialdj-karaoke-tv'), riproduce il media locale (video/audio) tenendolo
 * sincronizzato e mostra testi sincronizzati + timeline + titolo.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { KaraokeTVState } from '@/context/KaraokeContext';
import { KaraokeStage } from '@/components/rack/KaraokePlayer';
import { findLyricIndex } from '@/utils/lyrics';

const TV_CHANNEL = 'spatialdj-karaoke-tv';

function fmtTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function kindLabel(state: KaraokeTVState): string {
  switch (state.mediaKind) {
    case 'youtube':
      return 'YOUTUBE';
    case 'midi':
      return 'MIDI / KAR';
    case 'audio':
      return 'AUDIO';
    case 'video':
      return 'VIDEO';
    default:
      return '';
  }
}

export default function KaraokeTVPage() {
  const [tv, setTv] = useState<KaraokeTVState | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [connected, setConnected] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const tvRef = useRef<KaraokeTVState | null>(null);
  tvRef.current = tv;

  const setMediaEl = useCallback((el: HTMLVideoElement | HTMLAudioElement | null) => {
    mediaRef.current = el;
    setMediaError(null);
  }, []);

  /* ---------------- Canale BroadcastChannel ---------------- */
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(TV_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as (KaraokeTVState & { type?: string }) | null;
      if (!data || data.type !== 'state') return;
      setConnected(true);
      setTv(data);
    };
    const hello = () => {
      try {
        channel.postMessage({ type: 'hello' });
      } catch {
        // ignorato
      }
    };
    hello();
    // Riprova finché il player principale non risponde (utile se il popup
    // viene aperto prima che il canale del main sia pronto).
    const retry = window.setInterval(() => {
      if (tvRef.current) {
        window.clearInterval(retry);
        return;
      }
      hello();
    }, 700);
    return () => {
      window.clearInterval(retry);
      channel.close();
    };
  }, []);

  /* ---------------- Sincronizzazione media locale ---------------- */
  const tryPlay = useCallback(() => {
    const el = mediaRef.current;
    const state = tvRef.current;
    if (!el || !state || !state.playing) return;
    const promise = el.play();
    if (promise && typeof promise.catch === 'function') {
      promise
        .then(() => setBlocked(false))
        .catch(() => setBlocked(true));
    }
  }, []);

  useEffect(() => {
    const el = mediaRef.current;
    if (!el || !tv || !tv.mediaUrl) return;
    if (Number.isFinite(tv.time) && Math.abs(el.currentTime - tv.time) > 0.7) {
      try {
        el.currentTime = tv.time;
      } catch {
        // metadati non ancora pronti
      }
    }
    if (tv.playing) {
      if (el.paused) tryPlay();
    } else if (!el.paused) {
      el.pause();
    }
  }, [tv?.time, tv?.playing, tv?.mediaUrl, tv?.mediaKind, tryPlay]);

  // Reset quando cambia il media.
  useEffect(() => {
    setBlocked(false);
    setMediaError(null);
  }, [tv?.mediaUrl]);

  // Fullscreen listener.
  useEffect(() => {
    const handler = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = rootRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.requestFullscreen();
    } catch {
      // ignorato
    }
  }, []);

  /* ---------------- Stato vuoto ---------------- */
  if (!tv || !tv.title) {
    return (
      <div
        ref={rootRef}
        className="relative flex h-screen w-screen flex-col items-center justify-center gap-3 overflow-hidden bg-black text-center text-white"
      >
        <KaraokeStage playing={false} className="absolute inset-0 z-0 h-full w-full" />
        <div
          className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl border bg-black/50 backdrop-blur-sm"
          style={{ borderColor: 'var(--deck-b)', color: 'var(--deck-b)', boxShadow: '0 0 28px -6px var(--deck-b)' }}
        >
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
            <rect x="2" y="4" width="20" height="13" rx="2" />
            <path d="M8 21h8M12 17v4" />
          </svg>
        </div>
        <p className="relative z-10 font-display text-lg font-bold tracking-widest" style={{ color: 'var(--deck-b)' }}>
          KARAOKE TV
        </p>
        <p className="relative z-10 max-w-md rounded-lg bg-black/50 px-4 py-2 text-[12px] text-white/60 backdrop-blur-sm">
          {connected
            ? 'TV collegata. Avvia un brano dal player principale per vedere testi e video su questo schermo.'
            : 'In attesa del player karaoke principale… Avvia la riproduzione nella finestra di NC CREATOR PRO.'}
        </p>
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          className="relative z-10 mt-2 rounded-md border border-white/15 bg-black/50 px-3 py-1.5 text-[10px] font-bold tracking-widest text-white/70 backdrop-blur-sm transition hover:bg-white/10 hover:text-white"
        >
          {fullscreen ? 'ESCI DA SCHERMO INTERO' : 'SCHERMO INTERO'}
        </button>
      </div>
    );
  }

  const lyricIdx = findLyricIndex(tv.lyrics, tv.time * (tv.lyricSpeed || 1));
  const activeLyric = lyricIdx >= 0 ? tv.lyrics[lyricIdx] : null;
  const prevLyric = lyricIdx > 0 ? tv.lyrics[lyricIdx - 1] : null;
  const nextLyric = tv.lyrics[lyricIdx + 1] ?? (lyricIdx < 0 ? tv.lyrics[0] : null);
  const durationSafe = tv.duration > 0 ? tv.duration : 1;
  const progress = Math.max(0, Math.min(100, (tv.time / durationSafe) * 100));
  const hasMedia = (tv.mediaKind === 'video' || tv.mediaKind === 'audio') && Boolean(tv.mediaUrl);
  const lyricColor = tv.lyricColor || 'var(--deck-b)';
  const lyricScale = Math.max(0.6, Math.min(3, tv.lyricScale || 1));

  return (
    <div
      ref={rootRef}
      className="relative flex h-screen w-screen cursor-pointer flex-col overflow-hidden bg-black text-white select-none"
      onClick={() => {
        if (blocked) tryPlay();
      }}
    >
      {/* Palco LED animato come fondale (video/YouTube restano sopra) */}
      <KaraokeStage playing={Boolean(tv.playing)} className="absolute inset-0 z-0 h-full w-full" />

      {/* Media di sfondo */}
      {hasMedia && tv.mediaKind === 'video' && (
        <video
          key={tv.mediaUrl}
          ref={setMediaEl}
          src={tv.mediaUrl}
          playsInline
          preload="auto"
          className="absolute inset-0 z-[1] h-full w-full bg-black object-contain"
          onError={() => setMediaError('Video non riproducibile su questo schermo.')}
          onLoadedMetadata={() => {
            const el = mediaRef.current;
            const state = tvRef.current;
            if (el && state) {
              try {
                el.currentTime = state.time;
              } catch {
                // ignorato
              }
              if (state.playing) tryPlay();
            }
          }}
        />
      )}
      {hasMedia && tv.mediaKind === 'audio' && (
        <audio
          key={tv.mediaUrl}
          ref={setMediaEl}
          src={tv.mediaUrl}
          preload="auto"
          onError={() => setMediaError('File audio non riproducibile su questo schermo.')}
          onLoadedMetadata={() => {
            if (tvRef.current?.playing) tryPlay();
          }}
        />
      )}

      {/* Gradiente per leggibilità testi */}
      {hasMedia && tv.mediaKind === 'video' && (
        <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-black/70 via-transparent to-black/85" />
      )}
      {!hasMedia && (
        <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-black/45 via-transparent to-black/70" />
      )}

      {/* Header */}
      <header className="relative z-10 flex items-center gap-3 px-5 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className="rounded border px-1.5 py-[1px] text-[9px] font-extrabold tracking-widest"
              style={{
                borderColor: 'color-mix(in srgb, var(--deck-b) 55%, transparent)',
                color: 'var(--deck-b)',
                background: 'color-mix(in srgb, var(--deck-b) 12%, transparent)',
              }}
            >
              KARAOKE TV
            </span>
            <span className="rounded border border-white/15 bg-black/40 px-1.5 py-[1px] text-[9px] font-bold tracking-widest text-white/60">
              {kindLabel(tv)}
            </span>
            {tv.mediaKind === 'youtube' && (
              <span className="text-[9px] tracking-wider text-white/40">
                video sul player principale · TV mostra testi e avanzamento
              </span>
            )}
            {tv.mediaKind === 'midi' && (
              <span className="text-[9px] tracking-wider text-white/40">
                sintesi audio sul player principale · TV mostra testi e avanzamento
              </span>
            )}
          </div>
          <h1 className="mt-1 truncate font-display text-lg font-bold tracking-wide text-white/95 md:text-2xl">
            {tv.title}
          </h1>
        </div>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            void toggleFullscreen();
          }}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-black/50 text-white/70 backdrop-blur-sm transition hover:bg-white/10 hover:text-white"
          title={fullscreen ? 'Esci da schermo intero' : 'Schermo intero'}
          aria-label="Schermo intero"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            {fullscreen ? (
              <path d="M9 3H5a2 2 0 0 0-2 2v4M15 3h4a2 2 0 0 1 2 2v4M9 21H5a2 2 0 0 1-2-2v-4M15 21h4a2 2 0 0 0 2-2v-4" />
            ) : (
              <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />
            )}
          </svg>
        </button>
      </header>

      {/* Testi */}
      {tv.showLyrics && tv.lyrics.length > 0 && (
        <main className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center md:px-12">
          {prevLyric && (
            <p className="max-w-4xl truncate rounded-lg bg-black/45 px-3 py-1 text-sm font-semibold text-white/55 backdrop-blur-sm md:text-xl">
              {prevLyric.text}
            </p>
          )}
          <p
            className="max-w-5xl rounded-2xl border px-5 py-2.5 font-extrabold leading-tight backdrop-blur-sm"
            style={{
              color: lyricColor,
              background: 'rgba(0,0,0,0.7)',
              borderColor: `color-mix(in srgb, ${lyricColor} 55%, transparent)`,
              boxShadow: `0 0 44px -12px ${lyricColor}, 0 8px 32px rgba(0,0,0,0.8)`,
              textShadow: `0 0 28px color-mix(in srgb, ${lyricColor} 70%, transparent), 0 2px 4px rgba(0,0,0,0.98)`,
              // Scala testi giganti personalizzata dal player principale.
              fontSize: `calc(clamp(1.5rem, 5vw, 3.75rem) * ${lyricScale})`,
            }}
          >
            {activeLyric?.text ?? (lyricIdx < 0 ? '♪ Intro' : tv.title)}
          </p>
          {nextLyric && (
            <p className="max-w-4xl truncate rounded-lg bg-black/45 px-3 py-1 text-base font-semibold text-white/65 backdrop-blur-sm md:text-2xl">
              {nextLyric.text}
            </p>
          )}
        </main>
      )}

      {(!tv.showLyrics || tv.lyrics.length === 0) && (
        <main className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-6 text-center">
          <p className="rounded-xl border border-white/10 bg-black/55 px-5 py-3 text-sm text-white/60 backdrop-blur-sm md:text-lg">
            {hasMedia
              ? '♪'
              : tv.mediaKind === 'youtube'
                ? 'Guarda il video YouTube sul player principale.'
                : 'Riproduzione in corso sul player principale.'}
          </p>
        </main>
      )}

      {/* Errore media */}
      {mediaError && (
        <div className="absolute inset-x-0 bottom-24 z-20 flex justify-center px-4">
          <span className="rounded-md border border-neon-red/50 bg-black/80 px-3 py-1.5 text-[11px] font-semibold text-neon-red">
            {mediaError}
          </span>
        </div>
      )}

      {/* Avviso autoplay bloccato */}
      {blocked && tv.playing && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/50">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setBlocked(false);
              tryPlay();
            }}
            className="rounded-xl border px-6 py-3 text-sm font-extrabold tracking-widest shadow-2xl backdrop-blur-sm transition hover:scale-105"
            style={{
              borderColor: 'var(--deck-b)',
              color: 'var(--deck-b)',
              background: 'color-mix(in srgb, var(--deck-b) 14%, rgba(0,0,0,0.8))',
            }}
          >
            ▶ CLICCA PER ATTIVARE L&apos;AUDIO
          </button>
        </div>
      )}

      {/* Footer: timeline */}
      <footer className="relative z-10 shrink-0 px-5 pb-4 pt-2">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-[width] duration-200 ease-linear"
            style={{
              width: `${progress}%`,
              background: 'var(--deck-b)',
              boxShadow: '0 0 12px var(--deck-b)',
            }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-white/45">
          <span className="readout">{fmtTime(tv.time)}</span>
          <span className="truncate px-3 text-[10px] tracking-widest text-white/30">
            {tv.playing ? '● IN RIPRODUZIONE' : '❚❚ IN PAUSA'}
            {!connected ? ' · IN ATTESA SEGNALE' : ''}
          </span>
          <span className="readout">{fmtTime(tv.duration)}</span>
        </div>
      </footer>
    </div>
  );
}
