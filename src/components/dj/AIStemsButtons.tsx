import { Mic, Drum, Guitar, Music, type LucideIcon } from 'lucide-react';
import { STEM_TYPES } from '@/utils/theme';
import { cn } from '@/utils/cn';
import { useInterfaceMode } from '@/context/InterfaceModeContext';

const ICONS: Record<string, LucideIcon> = {
  vocals: Mic,
  drums: Drum,
  bass: Guitar,
  melody: Music,
};

const STEM_STYLES: Record<string, { active: string; inactive: string; icon: string }> = {
  vocals: {
    active: 'bg-cyan-500/20 text-cyan-400 border-cyan-400/40 shadow-[0_0_15px_rgba(0,243,255,0.2)]',
    inactive: 'text-white/50 hover:text-white/80',
    icon: 'text-cyan-400',
  },
  drums: {
    active: 'bg-purple-500/20 text-purple-400 border-purple-400/40 shadow-[0_0_15px_rgba(188,19,254,0.2)]',
    inactive: 'text-white/50 hover:text-white/80',
    icon: 'text-purple-400',
  },
  bass: {
    active: 'bg-emerald-500/20 text-emerald-400 border-emerald-400/40 shadow-[0_0_15px_rgba(16,185,129,0.2)]',
    inactive: 'text-white/50 hover:text-white/80',
    icon: 'text-emerald-400',
  },
  melody: {
    active: 'bg-rose-500/20 text-rose-400 border-rose-400/40 shadow-[0_0_15px_rgba(244,63,94,0.2)]',
    inactive: 'text-white/50 hover:text-white/80',
    icon: 'text-rose-400',
  },
};

interface AIStemsButtonsProps {
  deckId: 'A' | 'B';
  onStemToggle: (deckId: 'A' | 'B', stemId: string) => void;
  activeStems: Record<string, boolean>;
  className?: string;
}

export default function AIStemsButtons({
  deckId,
  onStemToggle,
  activeStems,
  className,
}: AIStemsButtonsProps) {
  const { deviceClass } = useInterfaceMode();
  const isCompact = deviceClass === 'smartphone' || deviceClass === 'tablet';

  return (
    <div className={cn('grid gap-2 pt-1', isCompact ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4' : 'grid-cols-2', className)}>
      {STEM_TYPES.map((stem) => {
        const Icon = ICONS[stem.id] || Music;
        const isActive = activeStems[stem.id] || false;
        const styles = STEM_STYLES[stem.id] || STEM_STYLES.melody;
        return (
          <button
            key={stem.id}
            onClick={() => onStemToggle(deckId, stem.id)}
            className={cn(
              'btn-spatial relative h-11 rounded-xl flex items-center justify-center gap-2 text-xs font-bold transition-all duration-200 min-w-0',
              'active:scale-90',
              isActive
                ? styles.active
                : styles.inactive,
            )}
            title={`AI Stem: ${stem.label} (Deck ${deckId})`}
          >
            {isActive && (
              <span className="absolute inset-0 rounded-xl pointer-events-none animate-pulse-neon" />
            )}
            <Icon size={16} className={cn('shrink-0', isActive ? styles.icon : undefined)} />
            <span className="whitespace-nowrap truncate">{stem.label}</span>
          </button>
        );
      })}
    </div>
  );
}
