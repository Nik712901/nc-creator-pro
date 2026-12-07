import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { FolderOpen, Save, Settings, X, Palette, Crown, CheckCircle2 } from 'lucide-react';
import { usePerformanceMode, type PerformanceMode } from '@/context/PerformanceModeContext';
import { useLanguage } from '@/context/LanguageContext';
import { isAndroidOrIPadPlatform } from '@/context/InterfaceModeContext';
import { useLicense } from '@/licensing/LicenseContext';
import SkinSwitcher from './SkinSwitcher';
import { cn } from '@/utils/cn';

interface NCProMenuProps {
  open: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
  onSave: () => void;
  onOpenProject: () => void;
}

const MODES: Array<{ id: PerformanceMode; emoji: string; labelKey: string; hintKey: string }> = [
  { id: 'starter', emoji: '⚡', labelKey: 'menu.starter', hintKey: 'menu.starterHint' },
  { id: 'classic', emoji: '🎛️', labelKey: 'menu.classic', hintKey: 'menu.classicHint' },
  { id: 'four-deck', emoji: '💿', labelKey: 'menu.fourDeck', hintKey: 'menu.fourDeckHint' },
  { id: 'video', emoji: '📺', labelKey: 'menu.video', hintKey: 'menu.videoHint' },
  { id: 'automix', emoji: '🤖', labelKey: 'menu.automix', hintKey: 'menu.automixHint' },
  { id: 'studio-desktop', emoji: '🖥️', labelKey: 'menu.studioDesktop', hintKey: 'menu.studioDesktopHint' },
];

/**
 * Menu centrale a tutto schermo ◉ NC PRO.
 * Renderizzato in portale su document.body: nessun clipping da parte di
 * header, shell o contenitori con overflow.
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
  const { planLabel, status, openLicenseCenter } = useLicense();
  // Su Android/iPadOS l'interfaccia Touch è obbligatoria: la consolle desktop
  // non è utilizzabile, quindi il pulsante viene mostrato ma disabilitato.
  const desktopBlocked = isAndroidOrIPadPlatform();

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
              NC PRO
            </h2>
            <p className="truncate text-[10px] font-bold uppercase tracking-widest text-white/40">
              {t('menu.title')}
            </p>
          </div>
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

        {/* Modalità */}
        <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
          {MODES.map((item) => {
            const active = mode === item.id;
            const blocked = item.id === 'studio-desktop' && desktopBlocked;
            return (
              <button
                key={item.id}
                type="button"
                data-mode-btn={item.id}
                aria-pressed={active}
                aria-disabled={blocked || undefined}
                disabled={blocked}
                data-desktop-only={item.id === 'studio-desktop' ? 'true' : undefined}
                onClick={() => {
                  setMode(item.id);
                  onClose();
                }}
                className={cn(
                  'flex min-h-[68px] w-full items-center gap-3 rounded-2xl border px-3 py-2 text-left transition-all active:scale-[0.98]',
                  active
                    ? 'border-spatial-cyan/60 bg-spatial-cyan/15 text-white shadow-[0_0_22px_rgba(0,243,255,0.18)]'
                    : 'border-white/12 bg-white/[0.04] text-white/80 hover:bg-white/[0.08]',
                  blocked && 'cursor-not-allowed opacity-45 hover:bg-white/[0.04]',
                )}
              >
                <span className="text-2xl leading-none" aria-hidden="true">{item.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-black uppercase tracking-wider">
                    {t(item.labelKey)}
                  </span>
                  <span className="mt-0.5 block break-words text-[10px] font-medium leading-snug text-white/40">
                    {blocked ? t('menu.desktopOnly') : t(item.hintKey)}
                  </span>
                </span>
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
