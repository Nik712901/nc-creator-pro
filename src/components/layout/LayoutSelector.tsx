import { Disc, LayoutGrid, Video, SlidersHorizontal, Wand2, type LucideIcon } from 'lucide-react';
import { LAYOUT_OPTIONS, type LayoutId } from '@/utils/theme';
import { cn } from '@/utils/cn';

const ICONS: Record<string, LucideIcon> = {
  disc: Disc,
  'layout-grid': LayoutGrid,
  video: Video,
  sliders: SlidersHorizontal,
  wand: Wand2,
};

interface LayoutSelectorProps {
  layout: LayoutId;
  onLayoutChange: (layout: LayoutId) => void;
}

export default function LayoutSelector({ layout, onLayoutChange }: LayoutSelectorProps) {
  return (
    <div
      role="tablist"
      aria-label="Selettore vista"
      className="inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-white/10 bg-black/35 shrink-0"
    >
      {LAYOUT_OPTIONS.map((option) => {
        const Icon = ICONS[option.icon] || Disc;
        const isActive = layout === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onLayoutChange(option.id)}
            className={cn(
              'inline-flex items-center justify-center gap-1 min-h-7 px-1.5 rounded-md text-[10px] font-black uppercase tracking-wider whitespace-nowrap transition-all duration-150 active:scale-95',
              isActive
                ? 'bg-spatial-cyan/20 text-spatial-cyan border border-spatial-cyan/45 shadow-[0_0_12px_rgba(0,243,255,0.18)]'
                : 'text-white/50 border border-transparent hover:text-white/85 hover:bg-white/5',
            )}
            title={option.label}
          >
            <Icon size={11} className="shrink-0" />
            <span className="hidden xl:inline">{option.label}</span>
            <span className="xl:hidden">{option.short}</span>
          </button>
        );
      })}
    </div>
  );
}
