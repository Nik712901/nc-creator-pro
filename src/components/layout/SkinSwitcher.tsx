import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Palette, Check, LockKeyhole, Crown, X } from 'lucide-react';
import { SKIN_OPTIONS } from '@/utils/theme';
import { useDJTheme } from '@/context/DJThemeContext';
import { useInterfaceMode } from '@/context/InterfaceModeContext';
import { useLanguage } from '@/context/LanguageContext';
import { useLicense } from '@/licensing/LicenseContext';
import { themeFeature } from '@/licensing/config';
import { cn } from '@/utils/cn';

export default function SkinSwitcher() {
  const { skin, setSkin } = useDJTheme();
  const { deviceClass } = useInterfaceMode();
  const { t } = useLanguage();
  const { hasFeature, openUpgrade, plan } = useLicense();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Smartphone/tablet: lista tema in modale centrata a tutto schermo.
  const isMobileModal = deviceClass === 'smartphone' || deviceClass === 'tablet';

  // Se la licenza scade o viene declassata, torna a un tema BASIC disponibile.
  useEffect(() => {
    if (!hasFeature(themeFeature(skin))) setSkin('pro');
  }, [skin, hasFeature, setSkin]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      // Nella modale mobile il backdrop gestisce da sé la chiusura.
      if (isMobileModal) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, isMobileModal]);

  const current = SKIN_OPTIONS.find((option) => option.id === skin) ?? SKIN_OPTIONS[0];

  const chooseOption = (optionId: string, allowed: boolean, feature: ReturnType<typeof themeFeature>, label: string) => {
    if (!allowed) {
      openUpgrade(feature, `Tema ${label}`);
      setOpen(false);
      return;
    }
    setSkin(optionId as typeof skin);
    setOpen(false);
  };

  const skinList = (listClassName?: string) => (
    <div className={cn('space-y-2', listClassName)}>
      {SKIN_OPTIONS.map((option) => {
        const isActive = option.id === skin;
        const feature = themeFeature(option.id);
        const allowed = hasFeature(feature);
        return (
          <button
            key={option.id}
            type="button"
            tabIndex={open ? 0 : -1}
            onClick={(e) => {
              // Il clic sul tema deve cambiare la skin prima che i listener
              // globali (MENU ▾ / clic fuori) chiudano il menu su iPad/Android.
              e.stopPropagation();
              chooseOption(option.id, allowed, feature, option.label);
            }}
            className={cn(
              'flex w-full min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-all duration-200',
              isActive
                ? 'bg-spatial-cyan/10 border-spatial-cyan/40 text-white shadow-[0_0_20px_rgba(0,243,255,0.15)]'
                : allowed
                  ? 'bg-white/5 border-white/10 text-white/70 hover:text-white hover:bg-white/10'
                  : 'bg-amber-500/[0.04] border-amber-400/20 text-amber-100/45 hover:border-amber-300/40 hover:bg-amber-500/10',
            )}
            title={
              allowed
                ? option.label
                : `${t('skin.proOnly')}${plan === 'BASIC' ? ' (BASIC)' : ''}`
            }
          >
            <div className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-1.5 text-xs font-extrabold">
                {!allowed && <LockKeyhole size={11} className="shrink-0 text-amber-300" />}
                <span className="min-w-0 truncate">{option.label}</span>
                {!allowed && (
                  <span className="shrink-0 rounded border border-amber-300/35 bg-amber-400/10 px-1 py-0.5 text-[7px] font-black uppercase tracking-widest text-amber-200">
                    {t('skin.proActive')}
                  </span>
                )}
              </span>
              <span className="mt-0.5 block break-words text-[11px] font-medium leading-snug text-white/40">
                {option.tagline}
              </span>
            </div>
            {isActive && <Check size={14} className="shrink-0 text-spatial-cyan" />}
            {!allowed && !isActive && <Crown size={13} className="shrink-0 text-amber-300/70" />}
          </button>
        );
      })}
    </div>
  );

  const mobileModal = isMobileModal && open
    ? createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('skin.selector')}
          onClick={() => setOpen(false)}
        >
          <div
            data-theme-modal="true"
            className="flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border-2 border-spatial-cyan/35 bg-[#0a0f1d] shadow-[0_30px_120px_rgba(0,0,0,0.9)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-white">
                  <Palette size={15} className="text-spatial-cyan" />
                  {t('skin.title')}
                </p>
                <p className="mt-0.5 text-[10px] text-white/40">{t('skin.changeTitle')}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/60 transition-all hover:border-rose-400/50 hover:bg-rose-500/10 hover:text-rose-200 active:scale-95"
                aria-label={t('skin.close')}
              >
                <X size={16} />
              </button>
            </div>
            <div className="max-h-[82vh] w-full overflow-y-auto overscroll-contain p-3">
              {skinList()}
            </div>
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <div ref={containerRef} className="relative z-[9999]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2 px-2 py-1 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm text-white/80 hover:text-white hover:bg-white/10 transition-colors"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('skin.selector')}
        title={t('skin.changeTitle')}
      >
        <Palette size={14} className="text-spatial-cyan" />
        <span className="hidden md:inline text-xs font-extrabold max-w-[140px] truncate">{current.label}</span>
      </button>

      {mobileModal}

      {!isMobileModal && (
        <div
          data-theme-modal="true"
          className={cn(
            'absolute right-0 top-full mt-2 w-64 max-h-[75vh] overflow-y-auto overscroll-contain rounded-xl border-2 border-spatial-cyan/30 bg-[#0a0f1d] backdrop-blur-none p-3 z-[9999] space-y-2 origin-top-right transition-[opacity,transform] duration-150 shadow-2xl',
            open
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 -translate-y-1 pointer-events-none',
          )}
          aria-hidden={!open}
        >
          <p className="mb-1 text-xs font-extrabold uppercase tracking-wider text-white/50">
            {t('skin.title')}
          </p>
          {skinList()}
        </div>
      )}
    </div>
  );
}
