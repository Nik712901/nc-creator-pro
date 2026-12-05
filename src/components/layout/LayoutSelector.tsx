import { Disc, LayoutGrid, Video, SlidersHorizontal, Wand2, LockKeyhole, type LucideIcon } from 'lucide-react';
import { LAYOUT_OPTIONS, type LayoutId } from '@/utils/theme';
import type { Feature } from '@/licensing/config';
import { useLicense } from '@/licensing/LicenseContext';
import { cn } from '@/utils/cn';

const ICONS: Record<string, LucideIcon> = {
  disc: Disc,
  'layout-grid': LayoutGrid,
  video: Video,
  sliders: SlidersHorizontal,
  wand: Wand2,
};

const LAYOUT_FEATURE: Record<LayoutId, Feature> = {
  '2-deck': 'layout.2deck',
  '4-deck': 'layout.4deck',
  video: 'layout.video',
  studio: 'layout.studio',
  automix: 'layout.automix',
};

interface LayoutSelectorProps {
  layout: LayoutId;
  onLayoutChange: (layout: LayoutId) => void;
}

export default function LayoutSelector({ layout, onLayoutChange }: LayoutSelectorProps) {
  const { hasFeature, openUpgrade, plan } = useLicense();

  return (
    <div
      role="tablist"
      aria-label="Selettore vista"
      data-guide="layout"
      className="inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-white/10 bg-black/35 shrink-0"
    >
      {LAYOUT_OPTIONS.map((option) => {
        const Icon = ICONS[option.icon] || Disc;
        const isActive = layout === option.id;
        const feature = LAYOUT_FEATURE[option.id];
        const allowed = hasFeature(feature);
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-disabled={!allowed}
            onClick={() => {
              if (!allowed) {
                openUpgrade(feature, option.label);
                return;
              }
              onLayoutChange(option.id);
            }}
            className={cn(
              'relative inline-flex items-center justify-center gap-1 min-h-7 px-1.5 rounded-md text-[10px] font-black uppercase tracking-wider whitespace-nowrap transition-all duration-150 active:scale-95',
              isActive
                ? 'bg-spatial-cyan/20 text-spatial-cyan border border-spatial-cyan/45 shadow-[0_0_12px_rgba(0,243,255,0.18)]'
                : allowed
                  ? 'text-white/50 border border-transparent hover:text-white/85 hover:bg-white/5'
                  : 'text-amber-200/45 border border-amber-400/15 bg-amber-500/[0.04] hover:text-amber-100/80 hover:border-amber-300/35',
            )}
            title={
              allowed
                ? option.label
                : `${option.label} · disponibile con licenza PRO${plan === 'BASIC' ? ' (upgrade)' : ''}`
            }
          >
            {allowed ? <Icon size={11} className="shrink-0" /> : <LockKeyhole size={11} className="shrink-0" />}
            <span className="hidden xl:inline">{option.label}</span>
            <span className="xl:hidden">{option.short}</span>
            {!allowed && <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.9)]" />}
          </button>
        );
      })}
    </div>
  );
}
