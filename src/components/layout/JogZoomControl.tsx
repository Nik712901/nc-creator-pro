import { Minus, Plus } from 'lucide-react';
import { cn } from '@/utils/cn';
import { useJogZoom } from '@/context/JogZoomContext';

/**
 * Comando PIATTI −/+: scala il diametro dei jog-wheel senza toccare il resto
 * della consolle. Il valore percentuale è cliccabile per tornare a 100%.
 */
export default function JogZoomControl() {
  const { percent, canZoomIn, canZoomOut, isDefault, zoomIn, zoomOut, resetZoom } = useJogZoom();

  return (
    <div
      role="group"
      aria-label="Dimensione piatti"
      className="flex items-center gap-0.5 rounded-lg bg-white/5 border border-white/10 p-0.5 shrink-0"
    >
      <button
        type="button"
        onClick={zoomOut}
        disabled={!canZoomOut}
        className="touch-manipulation w-5 h-6 rounded flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        aria-label="Riduci dimensione piatti"
        title="Riduci dimensione piatti"
      >
        <Minus size={12} />
      </button>
      <button
        type="button"
        onClick={resetZoom}
        className={cn(
          'touch-manipulation h-6 min-w-[4.6rem] px-1 py-1 rounded flex items-center justify-center gap-1 font-mono text-[11px] font-extrabold tabular-nums transition-colors',
          isDefault
            ? 'text-white/70 hover:text-white hover:bg-white/10'
            : 'text-spatial-cyan bg-spatial-cyan/10 border border-spatial-cyan/40',
        )}
        aria-label={`Dimensione piatti ${percent}%. Clic per ripristinare il 100%`}
        title="Dimensione piatti: clic per ripristinare il 100%"
      >
        <span aria-hidden="true">🔍</span>
        <span className="tracking-wider">PIATTI</span>
        <span>{percent}%</span>
      </button>
      <button
        type="button"
        onClick={zoomIn}
        disabled={!canZoomIn}
        className="touch-manipulation w-5 h-6 rounded flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        aria-label="Aumenta dimensione piatti"
        title="Aumenta dimensione piatti"
      >
        <Plus size={12} />
      </button>
    </div>
  );
}
