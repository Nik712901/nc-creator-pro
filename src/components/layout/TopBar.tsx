import { useRef, useState } from 'react';
import { Music2, Box, LayoutGrid } from 'lucide-react';
import { useDeckTitles } from '@/utils/deckTitleStore';
import { requestQuickLoad } from '@/utils/quickLoadBus';
import { useLanguage } from '@/context/LanguageContext';
import { useProject } from '@/context/ProjectContext';
import { useSettings } from '@/context/SettingsContext';
import { useGlobalDeck } from '@/context/GlobalDeckContext';
import type { LayoutId } from '@/utils/theme';
import NCProMenu from './NCProMenu';
import { cn } from '@/utils/cn';

interface TopBarProps {
  layout: LayoutId;
  onLayoutChange: (layout: LayoutId) => void;
}

/**
 * Barra superiore v2.0 — esattamente 3 elementi, stile djay Pro:
 *   🎵 + titolo Deck A  |  ◉ NC (menu centrale opaco)  |  titolo Deck B + 🎵
 * Il tap sul pulsante blu o sul titolo apre subito la libreria brani con
 * il pulsante grande + e il caricamento MP3 / WAV / VIDEO dal dispositivo.
 * Nessun selettore di layout, nessuna modalità 4 DECK.
 */
export default function TopBar({ layout: _layout, onLayoutChange: _onLayoutChange }: TopBarProps) {
  const titles = useDeckTitles();
  const { t } = useLanguage();
  const { openSettings } = useSettings();
  const project = useProject();
  const { is3dView, toggle3dView, deckCount, setDeckCount } = useGlobalDeck();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const projectInputRef = useRef<HTMLInputElement | null>(null);

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 2400);
  };

  const handleSave = () => {
    try {
      project.save();
      flash(`💾 ${t('header.saveSuccess')}`);
    } catch (error) {
      flash(error instanceof Error ? error.message : t('header.saveFailed'));
    }
  };

  const handleOpenProject = (file: File | undefined) => {
    if (!file) return;
    void project
      .open(file)
      .then((loaded) => flash(`${t('header.openSuccess')}${loaded.name ? `: ${loaded.name}` : ''}`))
      .catch((error) => flash(error instanceof Error ? error.message : t('header.invalidFile')));
  };

  const deckZone = (deck: 'A' | 'B') => {
    const isLeft = deck === 'A';
    const title = titles[deck];
    return (
      <div
        className={cn(
          'flex w-full min-w-0 items-center gap-1.5 sm:gap-2',
          isLeft ? 'justify-self-start' : 'justify-self-end flex-row-reverse',
        )}
        data-testid={`touch-topbar-${deck.toLowerCase()}`}
      >
        <button
          type="button"
          onClick={() => requestQuickLoad(deck)}
          className={cn(
            'relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-300 via-sky-400 to-blue-600 text-white shadow-[0_0_18px_rgba(14,165,233,0.55)] transition-all hover:brightness-110 active:scale-90 sm:h-10 sm:w-10',
            isLeft ? '' : '',
          )}
          aria-label={t('quick.openForDeck').replace('{deck}', deck)}
          title={t('quick.openForDeck').replace('{deck}', deck)}
          data-testid={`quick-load-${deck}`}
        >
          <Music2 size={17} strokeWidth={2.6} />
          <span
            className={cn(
              'absolute -top-0.5 h-2 w-2 rounded-full border border-[#0a0f1d]',
              isLeft ? '-right-0.5 bg-cyan-200' : '-left-0.5 bg-fuchsia-300',
            )}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={() => requestQuickLoad(deck)}
          className="min-w-0 rounded-lg px-0.5 py-1 text-left transition-colors hover:text-white active:scale-[0.99]"
          aria-label={t('quick.openForDeck').replace('{deck}', deck)}
          data-testid={`deck-title-${deck}`}
        >
          <span
            className={cn(
              'block truncate text-[10px] font-black uppercase leading-tight tracking-wider sm:text-[11px]',
              title ? (isLeft ? 'text-spatial-cyan' : 'text-fuchsia-300') : 'text-white/45',
            )}
          >
            {title || t('touchbar.tapToLoad')}
          </span>
          <span className="mt-0.5 block truncate text-[8px] font-bold uppercase tracking-[0.18em] text-white/30">
            DECK {deck}
          </span>
        </button>
      </div>
    );
  };

  return (
    <>
      <header
        className="glass-panel sticky top-0 z-40 grid h-12 w-full shrink-0 grid-cols-[minmax(0,1fr)_auto_auto_auto_minmax(0,1fr)] items-center gap-1 border-b border-white/10 px-2"
        data-testid="touch-topbar"
      >
        {deckZone('A')}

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
          data-testid="topbar-3d-view"
          title={t('topbar.3dView')}
        >
          <Box size={14} />
          <span className="hidden sm:inline">3D</span>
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
          data-testid="topbar-deck-count"
          title={t('topbar.deckCount').replace('{count}', String(deckCount))}
        >
          <LayoutGrid size={14} />
          <span className="hidden sm:inline">{deckCount} DECK</span>
        </button>

        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="group relative mx-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-spatial-cyan/70 bg-[#0a0f1d] text-[10px] font-black uppercase tracking-widest text-spatial-cyan shadow-[0_0_18px_rgba(0,243,255,0.55),inset_0_0_14px_rgba(0,243,255,0.18)] transition-all hover:shadow-[0_0_30px_rgba(0,243,255,0.8)] active:scale-90 sm:h-11 sm:w-11"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          aria-label={t('menu.title')}
          data-testid="nc-pro-menu-trigger"
        >
          <span className="absolute inset-0 rounded-full bg-spatial-cyan/10 blur-md" aria-hidden="true" />
          <span className="relative flex flex-col items-center leading-none">
            <span className="text-[13px] font-black tracking-tighter text-white">NC</span>
            <span className="mt-0.5 hidden text-[5px] font-black uppercase tracking-[0.2em] text-spatial-cyan/80 min-[380px]:block">
              DJ.NC.AY
            </span>
          </span>
        </button>

        {deckZone('B')}
      </header>

      {notice && (
        <div className="fixed left-1/2 top-14 z-[260] -translate-x-1/2 rounded-lg border border-white/15 bg-black/90 px-3 py-1.5 text-xs font-extrabold text-white/90 shadow-xl">
          {notice}
        </div>
      )}

      <input
        ref={projectInputRef}
        type="file"
        accept=".ncpro.json,application/json,.json"
        className="hidden"
        onChange={(event) => {
          handleOpenProject(event.target.files?.[0]);
          event.target.value = '';
        }}
      />

      <NCProMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onOpenSettings={() => openSettings()}
        onSave={handleSave}
        onOpenProject={() => projectInputRef.current?.click()}
      />
    </>
  );
}
