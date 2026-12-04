import { useEffect, useRef } from 'react';
import { MonitorPlay, X, Tv } from 'lucide-react';
import { CUE_PAD_COLORS, CUE_PAD_LABELS } from '@/components/pro/VideoPreview';
import type { VideoTransition } from '@/types';

interface VideoOutWindowProps {
  open: boolean;
  onClose: () => void;
  title: string | null;
  transition?: VideoTransition;
}

const TRANSITION_ANIMATIONS: Record<VideoTransition, string> = {
  dissolve: 'spatial-dissolve 1.4s ease forwards',
  cube: 'spatial-cube 1.2s ease forwards',
  zoom: 'spatial-zoom 1.2s ease forwards',
  strobe: 'spatial-strobe 0.9s ease-in-out infinite',
  'spatial-ai': 'spatial-ai 2.4s linear infinite',
};

/** Finestra dedicata e pulita dell'uscita video Master per TV / proiettori. */
export default function VideoOutWindow({ open, onClose, title, transition = 'dissolve' }: VideoOutWindowProps) {
  const screenRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleFullscreen = () => {
    const el = screenRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    void el.requestFullscreen?.().catch(() => {
      // fullscreen non supportato: fallback silenzioso
    });
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/90 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Schermo Esterno - Master Video Out"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl deck-slot"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-white/80">
            <MonitorPlay size={14} className="text-spatial-cyan" />
            Schermo Esterno · Master Video Out
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-white/50 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Chiudi"
          >
            <X size={14} />
          </button>
        </div>

        {/* Screen dedicato */}
        <div
          ref={screenRef}
          className="relative aspect-video rounded-lg border border-white/10 bg-black overflow-hidden"
          style={{
            background: `radial-gradient(circle at 30% 20%, rgba(0,243,255,0.25), transparent 55%), radial-gradient(circle at 75% 80%, rgba(188,19,254,0.30), transparent 55%)`,
          }}
        >
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center">
            <Tv size={26} className="text-white/30" />
            <span className="text-xs font-extrabold uppercase tracking-[0.25em] text-white/50">MASTER VIDEO OUT</span>
            <span className="text-base font-bold text-white leading-tight line-clamp-2">{title ?? 'Nessun video caricato'}</span>
          </div>
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ animation: TRANSITION_ANIMATIONS[transition] }}
          />
        </div>

        {/* Controlli minimi */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold font-mono text-white/35 uppercase tracking-wider">Uscita HDMI 1 · TV / Proiettore</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleFullscreen}
              className="px-2.5 py-1.5 rounded-md text-xs font-extrabold uppercase tracking-wider text-spatial-cyan border border-spatial-cyan/40 bg-spatial-cyan/10 hover:bg-spatial-cyan/20 active:scale-95 transition-all"
              aria-label="Fullscreen schermo video"
            >
              Fullscreen
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1.5 rounded-md text-xs font-extrabold uppercase tracking-wider text-white/60 border border-white/15 bg-white/5 hover:bg-white/10 active:scale-95 transition-all"
              aria-label="Chiudi schermo esterno"
            >
              Chiudi
            </button>
          </div>
        </div>

        {/* Miniatura cue pad per riferimento */}
        <div className="mt-2 grid grid-cols-4 gap-1">
          {CUE_PAD_COLORS.map((color, index) => (
            <div
              key={index}
              className="min-h-[30px] h-8 rounded border flex items-center justify-center"
              style={{ borderColor: `${color}55`, background: `linear-gradient(160deg, ${color}22, rgba(0,0,0,0.45))` }}
            >
              <span className="text-[8px] font-bold uppercase" style={{ color }}>
                {CUE_PAD_LABELS[index]}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
