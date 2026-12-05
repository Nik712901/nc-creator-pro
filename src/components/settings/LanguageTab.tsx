import { Check, Globe2, Languages, Sparkles } from 'lucide-react';
import { LANGUAGES, useLanguage } from '@/context/LanguageContext';
import FlagIcon from './FlagIcon';
import { cn } from '@/utils/cn';

export default function LanguageTab() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-spatial-cyan/25 bg-gradient-to-r from-spatial-cyan/10 via-transparent to-spatial-purple/10 p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-spatial-cyan/35 bg-black/35 text-spatial-cyan">
            <Globe2 size={19} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-black uppercase tracking-wider text-white">{t('lang.title')}</h3>
            <p className="mt-0.5 text-[11px] leading-snug text-white/45">{t('lang.desc')}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        {LANGUAGES.map((option) => {
          const active = language === option.code;
          return (
            <button
              key={option.code}
              type="button"
              onClick={() => setLanguage(option.code)}
              className={cn(
                'group relative flex min-h-[96px] flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 text-center transition-all active:scale-[0.98]',
                active
                  ? 'border-spatial-cyan/60 bg-spatial-cyan/15 shadow-[0_0_22px_rgba(0,243,255,0.16)]'
                  : 'border-white/10 bg-black/35 hover:border-white/25 hover:bg-white/5',
              )}
              aria-pressed={active}
              aria-label={`${option.label} (${option.english})`}
            >
              {active && (
                <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-spatial-cyan text-black">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
              <FlagIcon code={option.code} className="h-8 w-12" />
              <span
                className={cn(
                  'text-xs font-black uppercase tracking-wider',
                  active ? 'text-spatial-cyan' : 'text-white/75 group-hover:text-white',
                )}
              >
                {option.label}
              </span>
              <span className="text-[9px] font-bold uppercase tracking-widest text-white/30">
                {option.english}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-black/35 p-4">
          <h3 className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-white/55">
            <Sparkles size={13} className="text-emerald-300" />
            {t('lang.instant')}
          </h3>
          <p className="mt-2 text-[11px] leading-snug text-white/45">{t('lang.note')}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-200">
              <Languages size={11} />
              {t('lang.current')}: {LANGUAGES.find((option) => option.code === language)?.label}
            </span>
            <span className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-white/40">
              localStorage · nc-creator-pro:language
            </span>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-black/35 p-4">
          <h3 className="text-[11px] font-black uppercase tracking-widest text-white/55">
            {t('lang.interface')}
          </h3>
          <div className="mt-3 space-y-1.5 font-mono text-[11px]">
            {LANGUAGES.map((option) => (
              <div
                key={option.code}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-lg border px-2 py-1',
                  language === option.code
                    ? 'border-spatial-cyan/40 bg-spatial-cyan/10 text-spatial-cyan'
                    : 'border-white/5 bg-white/5 text-white/35',
                )}
              >
                <span className="flex items-center gap-2">
                  <FlagIcon code={option.code} className="h-4 w-6" />
                  {option.english}
                </span>
                <span className="text-[9px] font-black uppercase tracking-widest">
                  {option.code}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
