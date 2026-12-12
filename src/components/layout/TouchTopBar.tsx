import { useState } from 'react';
import { useDeckTitles } from '@/utils/deckTitleStore';
import { useLanguage } from '@/context/LanguageContext';
import { useGlobalDeck } from '@/context/GlobalDeckContext';
import { Box, LayoutGrid } from 'lucide-react';
import NCProMenu from './NCProMenu';
import { cn } from '@/utils/cn';

interface TouchTopBarProps {
  onOpenSettings: () => void;
  onSave: () => void;
  onOpenProject: () => void;
}

/**
 * TopBar minimal per STARTER / CLASSIC PRO con controlli globali 3D VIEW e 2/4 DECK.
 * Griglia: deck A | 3D VIEW | 2/4 DECK | NC PRO | deck B
 */
export default function TouchTopBar({ onOpenSettings, onSave, onOpenProject }: TouchTopBarProps) {
  const titles = useDeckTitles();
  const { t } = useLanguage();
  const { is3dView, toggle3dView, deckCount, setDeckCount } = useGlobalDeck();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <header
        className="glass-panel sticky top-0 z-40 grid w-full shrink-0 grid-cols-[1fr_auto_auto_auto_1fr] items-center h-12 px-2 border-b border-white/10"
        data-testid="touch-topbar"
      >
        <div className="flex min-w-0 items-center gap-1 justify-self-start" data-testid="touch-topbar-a">
          <span className="shrink-0 text-[14px] leading-none" aria-hidden="true">🎵</span>
          <span className="min-w-0 truncate text-[10px] font-black uppercase tracking-wider text-spatial-cyan">
            {titles.A || t('touchbar.deckA')}
          </span>
        </div>

        {/* Global 3D VIEW button */}
        <button
          type="button"
          onClick={toggle3dView}
          aria-pressed={is3dView}
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-[9px] font-black uppercase tracking-wider transition-all active:scale-95',
            is3dView
              ? 'border-spatial-purple/60 bg-spatial-purple/20 text-fuchsia-200 shadow-[0_0_18px_rgba(188,19,254,0.4)]'
              : 'border-white/12 bg-white/5 text-white/60 hover:text-white hover:border-white/20',
          )}
          data-testid="touch-topbar-3d-view"
          title={t('topbar.3dView')}
        >
          <Box size={14} />
        </button>

        {/* 2/4 DECK toggle */}
        <button
          type="button"
          onClick={() => setDeckCount(deckCount === 2 ? 4 : 2)}
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-[9px] font-black uppercase tracking-wider transition-all active:scale-95',
            deckCount === 4
              ? 'border-emerald-400/60 bg-emerald-400/20 text-emerald-200 shadow-[0_0_18px_rgba(16,185,129,0.4)]'
              : 'border-white/12 bg-white/5 text-white/60 hover:text-white hover:border-white/20',
          )}
          data-testid="touch-topbar-deck-count"
          title={t('topbar.deckCount').replace('{count}', String(deckCount))}
        >
          <LayoutGrid size={14} />
        </button>

        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="mx-1 inline-flex shrink-0 items-center justify-center gap-1 rounded-full border border-spatial-cyan/50 bg-spatial-cyan/10 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-white shadow-[0_0_16px_rgba(0,243,255,0.2)] active:scale-95"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          aria-label={t('menu.title')}
          data-testid="nc-pro-menu-trigger"
        >
          <span className="text-spatial-cyan" aria-hidden="true">◉</span>
          NC PRO
        </button>

        <div className="flex min-w-0 items-center gap-1 justify-self-end" data-testid="touch-topbar-b">
          <span className="min-w-0 truncate text-right text-[10px] font-black uppercase tracking-wider text-fuchsia-300">
            {titles.B || t('touchbar.deckB')}
          </span>
          <span className="shrink-0 text-[14px] leading-none" aria-hidden="true">🎵</span>
        </div>
      </header>

      <NCProMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onOpenSettings={onOpenSettings}
        onSave={onSave}
        onOpenProject={onOpenProject}
      />
    </>
  );
}
