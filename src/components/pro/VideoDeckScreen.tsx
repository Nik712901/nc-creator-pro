import { useEffect, useRef, useState } from 'react';
import { MonitorPlay, Tv, Play, Pause, Volume2, VolumeX } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { DeckKey } from '@/types';

interface VideoDeckScreenProps {
  deckKey: DeckKey;
  accent: string;
  title: string | null;
  artist?: string | null;
  bpm: number;
  isPlaying: boolean;
  /** Current playback position in seconds */
  position: number;
  /** Track duration in seconds */
  duration: number;
  /** Optional media source (video/audio url) for live preview */
  mediaSrc?: string | null;
  onOpenExternal: () => void;
  className?: string;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Schermo Video HD & Karaoke per la vista VIDEO desktop.
 * Mostra anteprima live (canvas animato + <video>), barra avanzamento,
 * testo karaoke grande sincronizzato e pulsante schermo esterno.
 */
export default function VideoDeckScreen({
  deckKey,
  accent,
  title,
  artist,
  bpm,
  isPlaying,
  position,
  duration,
  mediaSrc,
  onOpenExternal,
  className,
}: VideoDeckScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const posRafRef = useRef<number | null>(null);
  const canvasRafRef = useRef<number | null>(null);
  const [localPos, setLocalPos] = useState(position);
  const [videoVolume, setVideoVolume] = useState(0.8);
  const [videoMuted, setVideoMuted] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const controlsTimeoutRef = useRef<number | null>(null);

  // Auto-play video when mediaSrc is available and video is ready
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !mediaSrc) return;
    v.volume = videoVolume;
    v.muted = videoMuted;
    v.play().catch(() => {
      // Autoplay was prevented, user interaction needed
    });
  }, [mediaSrc, videoVolume, videoMuted]);

  // Keep a smooth local progress while playing.
  useEffect(() => {
    setLocalPos(position);
  }, [position]);

  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setLocalPos((p) => {
        const next = p + dt;
        return duration > 0 ? Math.min(next, duration) : next;
      });
      posRafRef.current = requestAnimationFrame(tick);
    };
    posRafRef.current = requestAnimationFrame(tick);
    return () => {
      if (posRafRef.current) cancelAnimationFrame(posRafRef.current);
      posRafRef.current = null;
    };
  }, [isPlaying, duration]);

  // Sync native video element with playback state.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (mediaSrc) {
      if (v.getAttribute('data-src') !== mediaSrc) {
        v.setAttribute('data-src', mediaSrc);
        v.src = mediaSrc;
        v.load();
      }
    } else {
      v.removeAttribute('data-src');
      v.removeAttribute('src');
      v.load();
    }
  }, [mediaSrc]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !mediaSrc) return;
    if (isPlaying) void v.play().catch(() => undefined);
    else v.pause();
  }, [isPlaying, mediaSrc]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !mediaSrc || !Number.isFinite(localPos)) return;
    // Avoid constant seeking; only correct big drift.
    if (Math.abs(v.currentTime - localPos) > 0.6) {
      try {
        v.currentTime = Math.max(0, localPos);
      } catch {
        /* noop */
      }
    }
  }, [localPos, mediaSrc]);

  // Show/hide controls on hover
  const handleMouseEnter = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) window.clearTimeout(controlsTimeoutRef.current);
  };
  const handleMouseLeave = () => {
    controlsTimeoutRef.current = window.setTimeout(() => setShowControls(false), 2000);
  };

  // Video event handlers
  const handleLoadedData = () => setVideoReady(true);
  const handleVideoError = () => setVideoReady(false);
  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (v && mediaSrc) setLocalPos(v.currentTime);
  };

  // Animated canvas visual (live preview always on).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let running = true;
    const draw = (t: number) => {
      if (!running) return;
      const w = (canvas.width = canvas.clientWidth || 640);
      const h = (canvas.height = canvas.clientHeight || 360);
      ctx.clearRect(0, 0, w, h);

      // background gradient
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#050812');
      g.addColorStop(0.5, '#0a1030');
      g.addColorStop(1, '#12061f');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // animated glow blobs
      const tt = t * 0.001;
      for (let i = 0; i < 3; i++) {
        const x = w * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(tt * (0.6 + i * 0.2) + i)));
        const y = h * (0.25 + 0.5 * (0.5 + 0.5 * Math.cos(tt * (0.5 + i * 0.15) + i * 1.3)));
        const r = Math.min(w, h) * (0.18 + i * 0.06);
        const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
        const c = i === 0 ? accent : i === 1 ? '#bc13fe' : '#00f3ff';
        rg.addColorStop(0, `${c}66`);
        rg.addColorStop(1, 'transparent');
        ctx.fillStyle = rg;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }

      // spectrum bars
      const bars = 48;
      const bw = w / bars;
      for (let i = 0; i < bars; i++) {
        const n = 0.35 + 0.65 * Math.abs(Math.sin(tt * 2.2 + i * 0.45) * Math.cos(tt * 1.1 + i * 0.18));
        const bh = (isPlaying ? n : n * 0.25) * h * 0.45;
        const x = i * bw;
        const y = h - bh;
        const bg = ctx.createLinearGradient(0, y, 0, h);
        bg.addColorStop(0, accent);
        bg.addColorStop(1, '#bc13fe88');
        ctx.fillStyle = bg;
        ctx.fillRect(x + 1, y, Math.max(1, bw - 2), bh);
      }

      // scanlines
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);

      canvasRafRef.current = requestAnimationFrame(draw);
    };
    canvasRafRef.current = requestAnimationFrame(draw);
    return () => {
      running = false;
      if (canvasRafRef.current) cancelAnimationFrame(canvasRafRef.current);
      canvasRafRef.current = null;
    };
  }, [accent, isPlaying]);

  // Karaoke "sync" line: cycle through words of title/artist based on position.
  const sourceText = (title || 'NC CREATOR PRO KARAOKE').trim();
  const words = sourceText.split(/\s+/).filter(Boolean);
  const wordsPerLine = 5;
  const lineIndex = words.length > 0 ? Math.floor((localPos / 2) % Math.max(1, Math.ceil(words.length / wordsPerLine))) : 0;
  const start = lineIndex * wordsPerLine;
  const lineWords = words.slice(start, start + wordsPerLine);
  const activeWord = words.length > 0 ? Math.floor(localPos / 0.6) % Math.max(1, lineWords.length) : -1;

  const progress = duration > 0 ? Math.max(0, Math.min(1, localPos / duration)) : 0;

  return (
    <div className={cn('flex flex-col min-h-0 min-w-0 rounded-xl border border-white/10 bg-black/50 overflow-hidden', className)}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-white/10 bg-black/40 shrink-0">
        <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-white/70">
          <MonitorPlay size={14} style={{ color: accent }} />
          <span style={{ color: accent }}>DECK {deckKey} VIDEO</span>
          <span className="text-white/40">HD / KARAOKE</span>
        </span>
        <span className="flex items-center gap-2 text-[10px] font-mono font-bold text-white/50">
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{
              background: isPlaying ? '#22c55e' : '#f59e0b',
              boxShadow: `0 0 6px ${isPlaying ? '#22c55e' : '#f59e0b'}`,
            }}
          />
          {isPlaying ? 'LIVE' : 'READY'} · {bpm.toFixed(2)} BPM
        </span>
      </div>

      {/* Screen */}
      <div
        className="relative flex-1 min-h-[240px] bg-black overflow-hidden"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
        {/* video layer (shows when a real video source is available) */}
        <video
          ref={videoRef}
          className={cn('absolute inset-0 w-full h-full object-contain', videoReady ? 'opacity-100' : 'opacity-0')}
          playsInline
          webkit-playsinline="true"
          preload="auto"
          onLoadedData={handleLoadedData}
          onError={handleVideoError}
          onTimeUpdate={handleTimeUpdate}
          onClick={() => {
            const v = videoRef.current;
            if (v) v.paused ? v.play() : v.pause();
          }}
        />

        {/* overlay info - hidden when video is ready */}
        {!videoReady && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center pointer-events-none">
            <span className="text-[10px] font-extrabold uppercase tracking-[0.35em] text-white/50 mb-2">
              KARAOKE / VIDEO HD
            </span>
          <div className="text-2xl md:text-3xl lg:text-4xl font-black leading-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)]">
            {lineWords.length > 0 ? (
              lineWords.map((w, i) => (
                <span
                  key={`${start}-${i}-${w}`}
                  className="mx-1 inline-block transition-all duration-200"
                  style={{
                    color: i === activeWord ? accent : '#ffffff',
                    textShadow:
                      i === activeWord
                        ? `0 0 18px ${accent}, 0 2px 10px rgba(0,0,0,0.9)`
                        : '0 2px 10px rgba(0,0,0,0.9)',
                    transform: i === activeWord ? 'scale(1.08)' : 'scale(1)',
                  }}
                >
                  {w}
                </span>
              ))
            ) : (
              <span className="text-white/70">Nessun brano caricato</span>
            )}
          </div>
          {artist && <div className="mt-3 text-sm font-bold text-white/70 tracking-wide">{artist}</div>}
        </div>
        )}

        {/* corner badges */}
        <span className="absolute left-2 top-2 px-1.5 py-0.5 rounded bg-black/60 border border-white/10 text-[9px] font-extrabold font-mono text-white/60">
          HD 1080p
        </span>
        <span className="absolute right-2 top-2 px-1.5 py-0.5 rounded bg-black/60 border border-white/10 text-[9px] font-extrabold font-mono text-white/60">
          DECK {deckKey}
        </span>
        <span
          className="absolute left-2 bottom-10 px-1.5 py-0.5 rounded bg-black/60 border border-white/10 text-[9px] font-extrabold font-mono"
          style={{ color: accent }}
        >
          {formatTime(localPos)} / {formatTime(duration)}
        </span>
      </div>

      {/* Progress bar */}
      <div className="px-3 py-1.5 bg-black/60 border-t border-white/10 shrink-0">
        <div className="h-2 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full transition-[width] duration-150"
            style={{ width: `${progress * 100}%`, background: `linear-gradient(90deg, ${accent}, #bc13fe)` }}
          />
        </div>
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-[9px] font-mono text-white/40">{formatTime(localPos)}</span>
          <button
            type="button"
            onClick={onOpenExternal}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-spatial-cyan/50 bg-spatial-cyan/10 text-spatial-cyan text-[10px] font-extrabold uppercase tracking-wider hover:bg-spatial-cyan/20 active:scale-95 transition-all"
            aria-label="Apri schermo esterno HDMI/TV"
            title="Schermo esterno HDMI/TV"
          >
            <Tv size={12} />
            SCHERMO ESTERNO HDMI/TV
          </button>
          <span className="text-[9px] font-mono text-white/40">-{formatTime(Math.max(0, duration - localPos))}</span>
        </div>
      </div>

      {/* Video Controls: Play/Pause, Timeline, Volume */}
      {mediaSrc && (
        <div className={cn('px-3 py-2 bg-black/60 border-t border-white/10 shrink-0', showControls ? 'opacity-100' : 'opacity-0 transition-opacity duration-300')}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const v = videoRef.current;
                if (v) v.paused ? v.play() : v.pause();
              }}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-white/15 bg-white/5 text-white/80 hover:bg-white/10 active:scale-95 transition-all"
              aria-label="Play/Pause Video"
              title="Play/Pause Video"
            >
              {videoRef.current?.paused ? <Play size={18} /> : <Pause size={18} />}
            </button>
            <div className="flex-1 min-w-0">
              <input
                type="range"
                min={0}
                max={duration > 0 ? duration : 100}
                value={localPos}
                onChange={(e) => {
                  const v = videoRef.current;
                  if (v) v.currentTime = Number(e.target.value);
                }}
                className="w-full h-1.5 rounded-full bg-white/10 accent-cyan-400 appearance-none cursor-pointer"
                aria-label="Video timeline"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setVideoMuted((m) => !m)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-white/15 bg-white/5 text-white/70 hover:bg-white/10 active:scale-95 transition-all"
                aria-label={videoMuted ? 'Unmute' : 'Mute'}
                title={videoMuted ? 'Unmute' : 'Mute'}
              >
                {videoMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={videoVolume}
                onChange={(e) => setVideoVolume(Number(e.target.value))}
                className="w-20 h-1.5 rounded-full bg-white/10 accent-cyan-400 appearance-none cursor-pointer"
                aria-label="Video volume"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
