import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  FolderOpen,
  Save,
  Settings,
  X,
  Palette,
  Crown,
  CheckCircle2,
  Maximize,
  Minimize2,
  LayoutGrid,
} from 'lucide-react';
import { usePerformanceMode, type PerformanceMode } from '@/context/PerformanceModeContext';
import { useLanguage } from '@/context/LanguageContext';
import { useInterfaceMode, isAndroidOrIPadPlatform } from '@/context/InterfaceModeContext';
import { useLicense } from '@/licensing/LicenseContext';
import { isElectronDesktop, type DetachedModuleId } from '@/utils/detachedWindows';
import { useGlobalDeck } from '@/context/GlobalDeckContext';
import SkinSwitcher from './SkinSwitcher';
import { cn } from '@/utils/cn';

interface NCProMenuProps {
  open: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
  onSave: () => void;
  onOpenProject: () => void;
}

const STYLES: Array<{ id: PerformanceMode; emoji: string; labelKey: string; hintKey: string }> = [
  { id: 'starter', emoji: '📱', labelKey: 'menu.starter', hintKey: 'menu.starterHint' },
  { id: 'classic', emoji: '🎛️', labelKey: 'menu.classic', hintKey: 'menu.classicHint' },
  { id: 'studio-desktop', emoji: '🖥️', labelKey: 'menu.studioDesktop', hintKey: 'menu.studioDesktopHint' },
];

const MODULES: Array<{ id: DetachedModuleId; emoji: string; labelKey: string; hintKey: string }> = [
  { id: 'piano', emoji: '🎹', labelKey: 'menu.module.piano', hintKey: 'menu.module.pianoHint' },
  { id: 'vocals', emoji: '🎤', labelKey: 'menu.module.vocals', hintKey: 'menu.module.vocalsHint' },
  { id: 'fx', emoji: '🎛️', labelKey: 'menu.module.fx', hintKey: 'menu.module.fxHint' },
  { id: 'video', emoji: '📺', labelKey: 'menu.module.video', hintKey: 'menu.module.videoHint' },
  { id: 'library', emoji: '📁', labelKey: 'menu.module.library', hintKey: 'menu.module.libraryHint' },
];

const EXTRA_MODES: Array<{ id: PerformanceMode; emoji: string; labelKey: string }> = [
  { id: 'automix', emoji: '🤖', labelKey: 'menu.automix' },
  { id: 'sequencer', emoji: '🎼', labelKey: 'menu.studio' },
];

/**
 * Menu centrale ◉ NC PRO — pannello opaco #0a0f1d.
 * Stile consolle (STARTER / CLASSIC PRO), temi, impostazioni, licenza e
 * moduli a scomparto. Nessuna modalità 4 DECK.
 */
export default function NCProMenu({
  open,
  onClose,
  onOpenSettings,
  onSave,
  onOpenProject,
}: NCProMenuProps) {
  const { mode, setMode } = usePerformanceMode();
  const { t } = useLanguage();
  const { deviceClass } = useInterfaceMode();
  const { planLabel, status, openLicenseCenter } = useLicense();
  const { deckCount, setDeckCount } = useGlobalDeck();
  const desktopBlocked = isAndroidOrIPadPlatform();
  const isDesktop = deviceClass === 'desktop' || isElectronDesktop();

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleModule = (id: DetachedModuleId) => {
    onClose();
    // Regia/console: apri il dock integrato (desktop) o il modale interno (touch/web).
    // La finestra esterna resta disponibile solo dal pulsante "↗ STACCA FINESTRA".
    window.dispatchEvent(new CustomEvent('nc:open-module', { detail: { id } }));
  };

  const toggleFullscreen = () => {
    if (window.ncDesktop?.toggleFullscreen) {
      void window.ncDesktop.toggleFullscreen();
      return;
    }
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[250] flex flex-col overflow-y-auto overscroll-contain bg-[#0a0f1d] text-white"
      role="dialog"
      aria-modal="true"
      aria-label={t('menu.title')}
      data-testid="nc-pro-menu"
      data-mode={mode}
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-3 pb-8 pt-3 sm:px-5">
        {/* Intestazione */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-black uppercase tracking-widest text-white">
              <span className="text-spatial-cyan" aria-hidden="true">◉</span>
              NC DJ.NC.AY
            </h2>
            <p className="truncate text-[10px] font-bold uppercase tracking-widest text-white/40">
              {t('menu.title')} · v2.0
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {isDesktop && (
              <>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-white/65 active:scale-95"
                  aria-label={t('header.fullscreen')}
                  title={t('header.fullscreen')}
                >
                  <Maximize size={17} />
                </button>
                <button
                  type="button"
                  onClick={() => void window.ncDesktop?.minimize?.()}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-white/65 active:scale-95 disabled:opacity-30"
                  aria-label={t('header.minimize')}
                  title={t('header.minimize')}
                  disabled={!window.ncDesktop?.minimize}
                >
                  <Minimize2 size={17} />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/70 transition-all hover:border-rose-400/50 hover:bg-rose-500/10 hover:text-rose-200 active:scale-95"
              aria-label={t('menu.close')}
              data-testid="nc-pro-menu-close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Stato licenza */}
        <button
          type="button"
          onClick={() => {
            onClose();
            openLicenseCenter();
          }}
          className="flex w-full items-center gap-2 rounded-2xl border border-amber-300/30 bg-gradient-to-r from-amber-400/10 via-transparent to-spatial-cyan/10 px-3 py-2.5 text-left active:scale-[0.99]"
        >
          <Crown size={16} className="shrink-0 text-amber-300" />
          <span className="min-w-0 flex-1">
            <span className="block text-[9px] font-black uppercase tracking-widest text-white/40">
              {t('menu.license')}
            </span>
            <span className="block truncate text-xs font-black uppercase tracking-wider text-white">
              {planLabel} · {status.toUpperCase()}
            </span>
          </span>
          <CheckCircle2 size={15} className="shrink-0 text-emerald-300" />
        </button>

        {/* Stile consolle */}
        <section>
          <h3 className="mb-1.5 px-1 text-[10px] font-black uppercase tracking-widest text-white/40">
            {t('menu.styleTitle')}
          </h3>
          <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
            {STYLES.map((item) => {
              const active = mode === item.id;
              const blocked = item.id === 'studio-desktop' && desktopBlocked;
              if (blocked) return null;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-mode-btn={item.id}
                  aria-pressed={active}
                  onClick={() => {
                    setMode(item.id);
                    onClose();
                  }}
                  className={cn(
                    'flex min-h-[68px] w-full items-center gap-3 rounded-2xl border px-3 py-2 text-left transition-all active:scale-[0.98]',
                    active
                      ? 'border-spatial-cyan/60 bg-spatial-cyan/15 text-white shadow-[0_0_22px_rgba(0,243,255,0.18)]'
                      : 'border-white/12 bg-white/[0.04] text-white/80 hover:bg-white/[0.08]',
                  )}
                >
                  <span className="text-2xl leading-none" aria-hidden="true">{item.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-black uppercase tracking-wider">
                      {t(item.labelKey)}
                    </span>
                    <span className="mt-0.5 block break-words text-[10px] font-medium leading-snug text-white/40">
                      {t(item.hintKey)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2/4 DECK Toggle */}
        <section>
          <h3 className="mb-1.5 px-1 text-[10px] font-black uppercase tracking-widest text-white/40">
            {t('menu.deckCountTitle')}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {([2, 4] as const).map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => {
                  setDeckCount(count);
                  onClose();
                }}
                className={cn(
                  'flex min-h-[68px] w-full items-center justify-center gap-3 rounded-2xl border px-3 py-2 text-left transition-all active:scale-[0.98]',
                  deckCount === count
                    ? 'border-emerald-400/60 bg-emerald-400/15 text-white shadow-[0_0_22px_rgba(16,185,129,0.18)]'
                    : 'border-white/12 bg-white/[0.04] text-white/80 hover:bg-white/[0.08]',
                )}
              >
                <LayoutGrid size={28} className="text-emerald-300" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-black uppercase tracking-wider">
                    {count} DECK
                  </span>
                  <span className="mt-0.5 block break-words text-[10px] font-medium leading-snug text-white/40">
                    {count === 2 ? t('menu.deckCount2Hint') : t('menu.deckCount4Hint')}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Moduli a scomparto */}
        <section>
          <h3 className="mb-1.5 px-1 text-[10px] font-black uppercase tracking-widest text-white/40">
            {t('menu.modulesTitle')}
          </h3>
          <div className="grid grid-cols-2 gap-2 min-[560px]:grid-cols-3">
            {MODULES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleModule(item.id)}
                data-module-btn={item.id}
                className="flex min-h-[64px] items-center gap-2 rounded-2xl border border-white/12 bg-white/[0.04] px-2.5 py-2 text-left transition-all hover:border-spatial-cyan/40 hover:bg-spatial-cyan/[0.07] active:scale-[0.98]"
              >
                <span className="text-xl leading-none" aria-hidden="true">{item.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[10px] font-black uppercase tracking-wider text-white">
                    {t(item.labelKey)}
                  </span>
                  <span className="mt-0.5 block break-words text-[9px] font-medium leading-snug text-white/35">
                    {t(item.hintKey)}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Automix / Studio */}
        <div className="grid grid-cols-2 gap-2">
          {EXTRA_MODES.map((item) => {
            if (item.id === 'sequencer' && desktopBlocked) return null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMode(item.id);
                  onClose();
                }}
                className={cn(
                  'flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-2 text-[10px] font-black uppercase tracking-wider active:scale-95',
                  mode === item.id
                    ? 'border-spatial-purple/60 bg-spatial-purple/15 text-white'
                    : 'border-white/12 bg-white/[0.03] text-white/60',
                )}
              >
                <span className="text-base leading-none" aria-hidden="true">{item.emoji}</span>
                {t(item.labelKey)}
              </button>
            );
          })}
        </div>

        {/* Tema / Skin */}
        <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-3">
          <div className="mb-2 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/50">
            <Palette size={14} className="text-spatial-cyan" />
            {t('menu.theme')}
          </div>
          <div className="min-w-0 [&>div]:w-full [&>div>button]:w-full [&>div>button]:justify-center">
            <SkinSwitcher />
          </div>
          <p className="mt-2 text-[9px] font-bold uppercase tracking-widest text-white/25">
            Pro Club 3D · White Platinum · Neon Nightclub LED · Acid Rave Fluo
          </p>
        </div>

        {/* Azioni */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border border-spatial-cyan/40 bg-spatial-cyan/10 text-[10px] font-black uppercase tracking-wider text-spatial-cyan active:scale-95"
          >
            <Settings size={17} />
            {t('menu.settings')}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onSave();
            }}
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 text-[10px] font-black uppercase tracking-wider text-emerald-200 active:scale-95"
          >
            <Save size={17} />
            {t('menu.save')}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenProject();
            }}
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border border-cyan-400/35 bg-cyan-500/10 text-[10px] font-black uppercase tracking-wider text-cyan-200 active:scale-95"
          >
            <FolderOpen size={17} />
            {t('menu.open')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
