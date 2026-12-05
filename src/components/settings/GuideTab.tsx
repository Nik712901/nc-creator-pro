import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Lightbulb,
  MonitorPlay,
  StepForward,
} from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { GUIDE_STEPS } from '@/utils/guideSteps';
import { cn } from '@/utils/cn';

export default function GuideTab() {
  const { t } = useLanguage();
  const {
    guideIndex,
    setGuideIndex,
    highlightGuideStep,
    nextGuideStep,
    previousGuideStep,
  } = useSettings();

  const step = GUIDE_STEPS[guideIndex];
  const isFirst = guideIndex === 0;
  const isLast = guideIndex === GUIDE_STEPS.length - 1;

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-spatial-purple/25 bg-gradient-to-r from-spatial-purple/10 via-transparent to-spatial-cyan/10 p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-spatial-purple/35 bg-black/35 text-fuchsia-300">
            <Lightbulb size={19} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-black uppercase tracking-wider text-white">
              {t('guide.title')}
            </h3>
            <p className="mt-0.5 text-[11px] leading-snug text-white/45">{t('guide.desc')}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
        {GUIDE_STEPS.map((item, index) => {
          const active = guideIndex === index;
          return (
            <button
              key={item.titleKey}
              type="button"
              onClick={() => setGuideIndex(index)}
              className={cn(
                'flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1.5 transition-all active:scale-95',
                active
                  ? 'border-spatial-cyan/60 bg-spatial-cyan/15 text-spatial-cyan shadow-[0_0_16px_rgba(0,243,255,0.16)]'
                  : 'border-white/10 bg-black/35 text-white/45 hover:border-white/25 hover:text-white/75',
              )}
              aria-pressed={active}
              aria-label={`${t('guide.step')} ${index + 1}: ${t(item.titleKey)}`}
            >
              <span className="text-lg leading-none" aria-hidden="true">
                {item.emoji}
              </span>
              <span className="text-[9px] font-black uppercase tracking-widest">
                {index + 1}
              </span>
            </button>
          );
        })}
      </div>

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-black/40">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-2">
          <span className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-spatial-cyan">
            <StepForward size={12} />
            {t('guide.step')} {guideIndex + 1} {t('guide.of')} {GUIDE_STEPS.length}
          </span>
          <span className="flex gap-1">
            {GUIDE_STEPS.map((item, index) => (
              <span
                key={item.titleKey}
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  guideIndex === index ? 'w-5 bg-spatial-cyan' : 'w-1.5 bg-white/15',
                )}
              />
            ))}
          </span>
        </div>

        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-spatial-cyan/30 bg-[radial-gradient(circle_at_35%_30%,rgba(0,243,255,0.20),rgba(5,5,8,0.9))] text-4xl shadow-[0_0_24px_rgba(0,243,255,0.14)]">
            <span aria-hidden="true">{step.emoji}</span>
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-lg font-black tracking-tight text-white">{t(step.titleKey)}</h4>
            <p className="mt-1 text-[12px] leading-relaxed text-white/55">{t(step.descriptionKey)}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => highlightGuideStep(guideIndex)}
                className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-spatial-cyan/55 bg-spatial-cyan/15 px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-spatial-cyan shadow-[0_0_18px_rgba(0,243,255,0.18)] transition-all hover:bg-spatial-cyan/25 active:scale-95"
              >
                <Crosshair size={14} />
                {t('guide.highlight')}
              </button>
              <span className="inline-flex items-center gap-1 text-[10px] text-white/35">
                <MonitorPlay size={11} />
                {t('guide.highlightHint')}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-black/25 px-3 py-2">
          <button
            type="button"
            onClick={previousGuideStep}
            disabled={isFirst}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-[10px] font-black uppercase tracking-wider text-white/60 transition-all hover:text-white hover:bg-white/10 active:scale-95 disabled:pointer-events-none disabled:opacity-30"
          >
            <ChevronLeft size={13} />
            {t('guide.prev')}
          </button>
          <span className="font-mono text-[10px] uppercase tracking-widest text-white/25">
            {guideIndex + 1} / {GUIDE_STEPS.length}
          </span>
          <button
            type="button"
            onClick={nextGuideStep}
            disabled={isLast}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-spatial-purple/40 bg-spatial-purple/10 px-3 text-[10px] font-black uppercase tracking-wider text-fuchsia-200 transition-all hover:bg-spatial-purple/20 active:scale-95 disabled:pointer-events-none disabled:opacity-30"
          >
            {t('guide.next')}
            <ChevronRight size={13} />
          </button>
        </div>
      </section>
    </div>
  );
}
