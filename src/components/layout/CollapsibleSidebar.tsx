import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface CollapsibleSidebarProps {
  side: 'left' | 'right';
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  /** Larghezza del pannello aperto (default clamp responsive). */
  width?: string;
  /** Testo verticale mostrato sulla maniglia quando il pannello è chiuso. */
  handleLabel?: string;
  /** Testo del pulsante che richiude il pannello aperto. */
  collapseLabel?: string;
  /** Se false, i figli gestiscono da soli lo scroll (colonna Studio a due livelli). */
  scroll?: boolean;
  className?: string;
}

/**
 * Colonna laterale a scomparsa della Consolle Centrale.
 * Da chiuso mostra una maniglia verticale (es. "APRI STUDIO ▶"); da aperto
 * mostra il contenuto e il tasto "◀ ESPANDI PIATTI". Occupa spazio reale nel
 * flex, quindi non sovrappone mai i piatti: chiudendola la consolle centrale
 * si espande al 100%.
 */
export default function CollapsibleSidebar({
  side,
  title,
  open,
  onToggle,
  children,
  width = 'clamp(230px, 17vw, 310px)',
  handleLabel,
  collapseLabel,
  scroll = true,
  className,
}: CollapsibleSidebarProps) {
  const isLeft = side === 'left';

  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={false}
        aria-label={handleLabel ?? `Apri pannello ${isLeft ? 'sinistro' : 'destro'}`}
        title={handleLabel ?? `Apri pannello ${isLeft ? 'sinistro' : 'destro'}`}
        className={cn(
          'shrink-0 w-7 rounded-xl border border-white/12 bg-black/55 hover:bg-white/10',
          'text-white/55 hover:text-white flex flex-col items-center justify-center gap-1 py-2',
          'transition-all active:scale-95 touch-manipulation',
          className,
        )}
      >
        {isLeft ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
        <span
          className="text-xs font-black uppercase tracking-widest whitespace-nowrap"
          style={{ writingMode: 'vertical-rl', transform: isLeft ? 'rotate(180deg)' : undefined }}
        >
          {handleLabel ?? (isLeft ? 'PANNELLO SX' : 'PANNELLO DX')}
        </span>
      </button>
    );
  }

  return (
    <aside
      className={cn(
        'shrink-0 flex flex-col min-h-0 rounded-xl border border-white/12 bg-black/45 overflow-hidden',
        className,
      )}
      style={{ width }}
      aria-label={title}
    >
      <div className="flex items-center gap-1.5 px-2 py-1.5 border-b border-white/10 bg-black/45 shrink-0">
        <span className="min-w-0 flex-1 truncate text-xs font-black uppercase tracking-widest text-white/75">
          {title}
        </span>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded
          title={collapseLabel ?? 'Nascondi pannello'}
          className="shrink-0 inline-flex items-center gap-1 min-h-6 px-1.5 rounded-md border border-white/15 bg-white/5 text-xs font-black uppercase tracking-wider text-white/60 hover:text-white hover:bg-white/10 active:scale-95"
        >
          {collapseLabel ?? (isLeft ? '◀ NASCONDI' : 'NASCONDI ▶')}
        </button>
      </div>
      <div
        className={cn(
          'flex-1 min-h-0 p-1.5',
          scroll ? 'overflow-y-auto overflow-x-hidden' : 'overflow-hidden',
        )}
      >
        {children}
      </div>
    </aside>
  );
}
