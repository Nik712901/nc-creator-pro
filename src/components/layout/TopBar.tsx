import { useState } from 'react';
import { Disc, LayoutGrid, Sparkles, Menu, X, type LucideIcon } from 'lucide-react';
import { VIEW_MODES, type ViewMode } from '@/utils/theme';
import { cn } from '@/utils/cn';
import ModeSelector from './ModeSelector';

const ICONS: Record<string, LucideIcon> = {
  disc: Disc,
  'layout-grid': LayoutGrid,
  sparkles: Sparkles,
};

export default function TopBar({
  activeMode,
  onModeChange,
}: {
  activeMode: ViewMode;
  onModeChange: (mode: ViewMode) => void;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 glass-panel border-b border-white/10 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-spatial-cyan to-spatial-purple flex items-center justify-center shadow-lg shadow-spatial-cyan/20">
            <Disc size={18} color="white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">SpatialDJ-Studio</h1>
            <p className="text-xs text-white/60">PWA • Audio Spaziale</p>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-8">
          <ModeSelector activeMode={activeMode} onModeChange={onModeChange} />
        </div>

        <div className="md:hidden flex items-center gap-2">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 text-white hover:text-spatial-cyan transition-colors"
            aria-label="Apri selettore modalità"
          >
            <Menu size={24} />
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-spatial-dark/95 backdrop-blur-md flex flex-col md:hidden">
          <div className="px-4 py-4 flex justify-between items-center border-b border-white/10">
            <h2 className="text-lg font-bold text-white">Modalità</h2>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="p-2 text-white/60 hover:text-white"
              aria-label="Chiudi selettore"
            >
              <X size={24} />
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto p-4 space-y-2">
            {VIEW_MODES.map((mode) => {
              const Icon = ICONS[mode.icon] || Disc;
              const isActive = activeMode === mode.id;
              return (
                <button
                  key={mode.id}
                  onClick={() => {
                    onModeChange(mode.id);
                    setMobileMenuOpen(false);
                  }}
                  className={cn(
                    'w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200',
                    isActive
                      ? 'bg-white/10 border border-white/20 text-white shadow-lg shadow-black/30'
                      : 'text-white/60 hover:text-white hover:bg-white/5',
                  )}
                >
                  <Icon size={20} />
                  <span className="font-medium">{mode.label}</span>
                </button>
              );
            })}
          </nav>
          <div className="p-4 border-t border-white/10">
            <p className="text-xs text-white/40 uppercase tracking-wider mb-3">
              Sistema
            </p>
            <button className="w-full btn-spatial text-left justify-between">
              <span>Impostazioni Audio</span>
              <span className="text-xs">⚙</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
