import { Disc, LayoutGrid, Sparkles, type LucideIcon } from 'lucide-react';
import { VIEW_MODES, type ViewMode } from '@/utils/theme';
import { cn } from '@/utils/cn';

const ICONS: Record<string, LucideIcon> = {
  disc: Disc,
  'layout-grid': LayoutGrid,
  sparkles: Sparkles,
};

export default function ModeSelector({
  activeMode,
  onModeChange,
}: {
  activeMode: ViewMode;
  onModeChange: (mode: ViewMode) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Selettore modalità"
      className="inline-flex items-center px-1 py-1 bg-white/5 rounded-2xl border border-white/10 backdrop-blur-sm"
    >
      {VIEW_MODES.map((mode) => {
        const Icon = ICONS[mode.icon] || Disc;
        const isActive = activeMode === mode.id;
        return (
          <button
            key={mode.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onModeChange(mode.id)}
            className={cn(
              'flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium transition-all duration-200',
              isActive
                ? 'bg-white/20 text-white shadow-lg shadow-black/40 border border-white/30'
                : 'text-white/50 hover:text-white/80 hover:bg-white/5',
            )}
          >
            <Icon size={14} />
            <span className="hidden sm:inline">{mode.label}</span>
          </button>
        );
      })}
    </div>
  );
}
