import { useEffect, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Crosshair, X } from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { GUIDE_STEPS } from '@/utils/guideSteps';
import { cn } from '@/utils/cn';

/**
 * Barra flottante della modalità "illumina nella consolle": mantiene la
 * navigazione Avanti/Indietro attiva mentre il passo corrente viene evidenziato.
 */
export default function GuideCoach() {
  const { t } = useLanguage();
  const {
    guideHighlighting,
    guideIndex,
    stopGuide,
    nextGuideStep,
    previousGuideStep,
    openGuide,
  } = useSettings();
  const [missing, setMissing] = useState(false);
  const [usedFallback, setUsedFallback] = useState(false);

  useEffect(() => {
    if (!guideHighlighting) return undefined;
    const step = GUIDE_STEPS[guideIndex];
    let targets = Array.from(document.querySelectorAll<HTMLElement>(step.selector));
    let fallbackUsed = false;
    if (targets.length === 0 && step.fallbackSelector) {
      targets = Array.from(document.querySelectorAll<HTMLElement>(step.fallbackSelector));
      fallbackUsed = targets.length > 0;
    }

    setMissing(targets.length === 0);
    setUsedFallback(fallbackUsed);

    targets.forEach((target) => target.classList.add('guide-highlight-target'));
    const [first] = targets;
    if (first) {
      try {
        first.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      } catch {
        // scrollIntoView non disponibile: l'evidenziazione resta attiva.
      }
    }

    return () => {
      targets.forEach((target) => target.classList.remove('guide-highlight-target'));
    };
  }, [guideHighlighting, guideIndex]);

  if (!guideHighlighting) return null;

  const step = GUIDE_STEPS[guideIndex];
  const isFirst = guideIndex === 0;
  const isLast = guideIndex === GUIDE_STEPS.length - 1;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-[115] flex justify-center px-2">
      <div className="pointer-events-auto w-full max-w-2xl rounded-2xl border border-spatial-cyan/35 bg-slate-950/95 p-2.5 shadow-[0_16px_60px_rgba(0,0,0,0.65),0_0_28px_rgba(0,243,255,0.12)] backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-spatial-cyan/40 bg-spatial-cyan/10 text-lg">
            <span aria-hidden="true">{step.emoji}</span>
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-spatial-cyan">
              <Crosshair size={10} />
              {t('guide.spotlight')} · {guideIndex + 1}/{GUIDE_STEPS.length}
            </div>
            <p className="truncate text-[12px] font-black text-white">{t(step.titleKey)}</p>
            {(missing || usedFallback) && (
              <p className="truncate text-[9px] text-amber-200/80">
                {missing ? t('guide.missing') : t('guide.videoFallback')}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={previousGuideStep}
              disabled={isFirst}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/65 transition-all hover:text-white hover:bg-white/10 active:scale-95 disabled:pointer-events-none disabled:opacity-30"
              aria-label={t('guide.prev')}
              title={t('guide.prev')}
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              onClick={nextGuideStep}
              disabled={isLast}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/65 transition-all hover:text-white hover:bg-white/10 active:scale-95 disabled:pointer-events-none disabled:opacity-30"
              aria-label={t('guide.next')}
              title={t('guide.next')}
            >
              <ChevronRight size={15} />
            </button>
            <button
              type="button"
              onClick={openGuide}
              className={cn(
                'hidden h-8 items-center gap-1 rounded-lg border border-spatial-purple/40 bg-spatial-purple/10 px-2 text-[9px] font-black uppercase tracking-wider text-fuchsia-200 transition-all hover:bg-spatial-purple/20 active:scale-95 sm:inline-flex',
              )}
            >
              <BookOpen size={12} />
              {t('guide.reopen')}
            </button>
            <button
              type="button"
              onClick={stopGuide}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-400/30 bg-rose-500/10 text-rose-200 transition-all hover:bg-rose-500/20 active:scale-95"
              aria-label={t('guide.close')}
              title={t('guide.finish')}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
