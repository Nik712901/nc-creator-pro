import { useRef } from 'react';
import { Minus, Plus, Search } from 'lucide-react';
import { cn } from '@/utils/cn';
import { useViewportZoom } from '@/context/ViewportZoomContext';

const DOUBLE_TAP_MS = 350;

/**
 * Controllo zoom nella barra superiore.
 * Tocca il valore per passare 100% -> 125% -> 150% -> 200%; doppio tocco
 * (o doppio clic) ripristina il 100%. I pulsanti +/- agiscono per singolo passo.
 * La barra resta fuori dal livello scalato, quindi resta sempre raggiungibile.
 */
export default function ZoomControl() {
  const { zoom, isDefault, zoomIn, zoomOut, resetZoom, cycleZoom } = useViewportZoom();
  const lastTapRef = useRef(0);

  const handleZoomTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < DOUBLE_TAP_MS) {
      lastTapRef.current = 0;
      resetZoom();
      return;
    }
    lastTapRef.current = now;
    cycleZoom();
  };

  const percent = Math.round(zoom * 100);

  return (
    <div
      role="group"
      aria-label="Controllo zoom della console"
      className="flex items-center gap-0.5 rounded-lg bg-white/5 border border-white/10 p-0.5 shrink-0"
    >
      <button
        type="button"
        onClick={zoomOut}
        disabled={isDefault}
        className="touch-manipulation w-5 h-6 rounded flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        aria-label="Riduci zoom"
        title="Riduci zoom"
      >
        <Minus size={12} />
      </button>
      <button
        type="button"
        onClick={handleZoomTap}
        className={cn(
          'touch-manipulation h-6 min-w-[3.1rem] px-1 rounded flex items-center justify-center gap-1 font-mono text-xs font-extrabold tabular-nums transition-colors',
          isDefault
            ? 'text-white/70 hover:text-white hover:bg-white/10'
            : 'text-spatial-cyan bg-spatial-cyan/10 border border-spatial-cyan/40',
        )}
        aria-label={`Zoom ${percent}%. Tocca per ingrandire, doppio tocco per ripristinare il 100%`}
        title="Zoom: tocca per ingrandire, doppio tocco per il 100%"
      >
        <Search size={11} />
        <span>{percent}%</span>
      </button>
      <button
        type="button"
        onClick={zoomIn}
        disabled={zoom >= 2}
        className="touch-manipulation w-5 h-6 rounded flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        aria-label="Aumenta zoom"
        title="Aumenta zoom"
      >
        <Plus size={12} />
      </button>
    </div>
  );
}
