import { Minus, Plus } from 'lucide-react';
import { cn } from '@/utils/cn';
import { useTextScale } from '@/context/TextScaleContext';

/**
 * Selettore globale per la scala di testi e icone SVG.
 * 4 livelli: 100%, 115%, 130%, 145%. Default 115%, persistito in localStorage.
 */
export default function TextScaleControl() {
  const { percent, isDefault, canIncrease, canDecrease, increase, decrease, reset } = useTextScale();

  return (
    <div
      role="group"
      aria-label="Scala testi e simboli"
      className="flex items-center gap-0.5 rounded-lg bg-white/5 border border-white/10 p-0.5 shrink-0"
    >
      <button
        type="button"
        onClick={decrease}
        disabled={!canDecrease}
        className="touch-manipulation w-5 h-6 rounded flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        aria-label="Riduci dimensione testi e simboli"
        title="Riduci dimensione testi e simboli"
      >
        <Minus size={12} />
      </button>
      <button
        type="button"
        onClick={reset}
        className={cn(
          'touch-manipulation h-6 min-w-[4.9rem] px-1 py-1 rounded flex items-center justify-center gap-0.5 font-mono text-xs font-extrabold tabular-nums transition-colors',
          isDefault
            ? 'text-white/70 hover:text-white hover:bg-white/10'
            : 'text-spatial-cyan bg-spatial-cyan/10 border border-spatial-cyan/40',
        )}
        aria-label={`Scala testi ${percent}%. Clic per ripristinare il 115%`}
        title="Scala testi e simboli: clic per ripristinare il 115%"
      >
        <span className="text-[11px] leading-none" aria-hidden="true">🔠</span>
        <span className="tracking-wider text-xs font-extrabold">TESTO</span>
        <span>{percent}%</span>
      </button>
      <button
        type="button"
        onClick={increase}
        disabled={!canIncrease}
        className="touch-manipulation w-5 h-6 rounded flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        aria-label="Aumenta dimensione testi e simboli"
        title="Aumenta dimensione testi e simboli"
      >
        <Plus size={12} />
      </button>
    </div>
  );
}
