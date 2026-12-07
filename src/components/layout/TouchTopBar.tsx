import { useState } from 'react';
import { useDeckTitles } from '@/utils/deckTitleStore';
import { useLanguage } from '@/context/LanguageContext';
import NCProMenu from './NCProMenu';

interface TouchTopBarProps {
  onOpenSettings: () => void;
  onSave: () => void;
  onOpenProject: () => void;
}

/**
 * TopBar minimal a 3 elementi per STARTER / CLASSIC PRO.
 * Griglia 1fr_auto_1fr: i titoli dei deck si troncano, il centro non si muove.
 * Zero sovrapposizioni a qualsiasi risoluzione.
 */
export default function TouchTopBar({ onOpenSettings, onSave, onOpenProject }: TouchTopBarProps) {
  const titles = useDeckTitles();
  const { t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <header
        className="glass-panel sticky top-0 z-40 grid w-full shrink-0 grid-cols-[1fr_auto_1fr] items-center h-12 px-2 border-b border-white/10"
        data-testid="touch-topbar"
      >
        <div className="flex min-w-0 items-center gap-1 justify-self-start" data-testid="touch-topbar-a">
          <span className="shrink-0 text-[14px] leading-none" aria-hidden="true">🎵</span>
          <span className="min-w-0 truncate text-[10px] font-black uppercase tracking-wider text-spatial-cyan">
            {titles.A || t('touchbar.deckA')}
          </span>
        </div>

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
