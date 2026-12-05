import { useEffect, useRef, useState } from 'react';
import { Palette, Check, LockKeyhole, Crown } from 'lucide-react';
import { SKIN_OPTIONS } from '@/utils/theme';
import { useDJTheme } from '@/context/DJThemeContext';
import { useLicense } from '@/licensing/LicenseContext';
import { themeFeature } from '@/licensing/config';
import { cn } from '@/utils/cn';

export default function SkinSwitcher() {
  const { skin, setSkin } = useDJTheme();
  const { hasFeature, openUpgrade, plan } = useLicense();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Se la licenza scade o viene declassata, torna a un tema BASIC disponibile.
  useEffect(() => {
    if (!hasFeature(themeFeature(skin))) setSkin('pro');
  }, [skin, hasFeature, setSkin]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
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
  }, [open]);

  const current = SKIN_OPTIONS.find((option) => option.id === skin) ?? SKIN_OPTIONS[0];

  return (
    <div ref={containerRef} className="relative z-[9999]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2 px-2 py-1 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm text-white/80 hover:text-white hover:bg-white/10 transition-colors"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Selettore tema grafico"
        title="Cambia skin / tema visivo dell'interfaccia"
      >
        <Palette size={14} className="text-spatial-cyan" />
        <span className="hidden md:inline text-xs font-extrabold max-w-[140px] truncate">{current.label}</span>
      </button>

      <div
        className={cn(
          'absolute right-0 top-full mt-2 w-64 max-h-[75vh] overflow-y-auto overscroll-contain rounded-xl border-2 border-spatial-cyan/30 bg-[#0a0f1d] backdrop-blur-none p-3 z-[9999] space-y-2 origin-top-right transition-[opacity,transform] duration-150 shadow-2xl',
          open
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-1 pointer-events-none',
        )}
        aria-hidden={!open}
      >
        <p className="text-xs text-white/50 font-extrabold uppercase tracking-wider mb-1">Skin / Tema</p>
        {SKIN_OPTIONS.map((option) => {
          const isActive = option.id === skin;
          const feature = themeFeature(option.id);
          const allowed = hasFeature(feature);
          return (
            <button
              key={option.id}
              type="button"
              tabIndex={open ? 0 : -1}
              onClick={() => {
                if (!allowed) {
                  openUpgrade(feature, `Tema ${option.label}`);
                  setOpen(false);
                  return;
                }
                setSkin(option.id);
                setOpen(false);
              }}
              className={cn(
                'w-full text-left px-3 py-2 rounded-xl border transition-all duration-200 flex items-center justify-between gap-2',
                isActive
                  ? 'bg-spatial-cyan/10 border-spatial-cyan/40 text-white shadow-[0_0_20px_rgba(0,243,255,0.15)]'
                  : allowed
                    ? 'bg-white/5 border-white/10 text-white/70 hover:text-white hover:bg-white/10'
                    : 'bg-amber-500/[0.04] border-amber-400/20 text-amber-100/45 hover:border-amber-300/40 hover:bg-amber-500/10',
              )}
              title={allowed ? option.label : `Tema PRO · upgrade richiesto${plan === 'BASIC' ? ' (BASIC attivo)' : ''}`}
            >
              <div className="min-w-0">
                <span className="flex items-center gap-1.5 text-xs font-extrabold">
                  {!allowed && <LockKeyhole size={11} className="shrink-0 text-amber-300" />}
                  <span className="min-w-0 truncate">{option.label}</span>
                  {!allowed && (
                    <span className="shrink-0 rounded border border-amber-300/35 bg-amber-400/10 px-1 py-0.5 text-[7px] font-black uppercase tracking-widest text-amber-200">
                      PRO
                    </span>
                  )}
                </span>
                <span className="block text-xs font-extrabold text-white/40">{option.tagline}</span>
              </div>
              {isActive && <Check size={14} className="text-spatial-cyan" />}
              {!allowed && !isActive && <Crown size={13} className="shrink-0 text-amber-300/70" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
