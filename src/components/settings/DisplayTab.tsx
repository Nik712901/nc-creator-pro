import { Disc3, Minus, Palette, Plus, RotateCcw, Scaling, Type } from 'lucide-react';
import type { ReactNode } from 'react';
import { JOG_ZOOM_MAX, JOG_ZOOM_MIN, useJogZoom } from '@/context/JogZoomContext';
import { TEXT_SCALE_LEVELS, useTextScale } from '@/context/TextScaleContext';
import { useLanguage } from '@/context/LanguageContext';
import { useDJTheme } from '@/context/DJThemeContext';
import { SKIN_OPTIONS } from '@/utils/theme';
import { cn } from '@/utils/cn';

function ControlCard({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-black/35 p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-spatial-cyan/30 bg-spatial-cyan/10 text-spatial-cyan">
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-black uppercase tracking-wider text-white">{title}</h3>
          <p className="mt-0.5 text-[11px] leading-snug text-white/45">{description}</p>
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function DisplayTab() {
  const { t } = useLanguage();
  const { skin, setSkin } = useDJTheme();
  const { percent: jogPercent, setZoom, zoomIn, zoomOut, canZoomIn, canZoomOut } = useJogZoom();
  const { percent: textPercent, setScale, increase, decrease, canIncrease, canDecrease, resetTo100 } =
    useTextScale();

  const resetAll = () => {
    setZoom(1);
    setScale(100);
  };

  const isAllAt100 = jogPercent === 100 && textPercent === 100;

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-spatial-cyan/25 bg-gradient-to-r from-spatial-cyan/10 via-transparent to-spatial-purple/10 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-spatial-cyan/35 bg-black/35 text-spatial-cyan">
              <Scaling size={19} />
            </span>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-white">
                {t('display.preview')}
              </h3>
              <p className="text-[11px] font-mono text-white/45">
                🔍 {jogPercent}% · 🔠 {textPercent}%
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAll}
            className={cn(
              'inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 py-1.5 text-[11px] font-black uppercase tracking-wider transition-all active:scale-95',
              isAllAt100
                ? 'border-white/10 bg-white/5 text-white/40'
                : 'border-spatial-cyan/55 bg-spatial-cyan/15 text-spatial-cyan hover:bg-spatial-cyan/25 shadow-[0_0_18px_rgba(0,243,255,0.18)]',
            )}
          >
            <RotateCcw size={13} />
            {t('display.resetAll')}
          </button>
        </div>

        <div className="mt-4 flex items-center justify-center gap-8 rounded-xl border border-white/10 bg-black/45 px-4 py-5">
          <div className="flex flex-col items-center gap-2">
            <div
              className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-spatial-cyan/50 bg-[radial-gradient(circle_at_35%_30%,rgba(0,243,255,0.28),rgba(5,5,8,0.95))] text-spatial-cyan shadow-[0_0_26px_rgba(0,243,255,0.22)] transition-transform duration-200"
              style={{ transform: `scale(${jogPercent / 100})` }}
            >
              <Disc3 size={34} />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-white/40">
              {t('display.platters')}
            </span>
          </div>
          <div className="h-16 w-px bg-white/10" />
          <div className="min-w-0 flex-1">
            <p
              className="truncate font-black text-white transition-all duration-200"
              style={{ fontSize: `${Math.max(12, textPercent * 0.17)}px` }}
            >
              NC CREATOR PRO
            </p>
            <p className="mt-1 text-[11px] font-mono uppercase tracking-wider text-spatial-cyan/80">
              {t('display.previewText')}
            </p>
          </div>
        </div>
      </div>

      <ControlCard
        icon={<Palette size={18} />}
        title={t('skin.title')}
        description={t('skin.changeTitle')}
      >
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {SKIN_OPTIONS.map((option) => {
            const active = skin === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setSkin(option.id)}
                aria-pressed={active}
                className={cn(
                  'min-h-[46px] rounded-xl border px-2 py-1.5 text-left text-[10px] font-black uppercase tracking-wide transition-all active:scale-95',
                  active
                    ? 'border-spatial-cyan/60 bg-spatial-cyan/15 text-white shadow-[0_0_14px_rgba(0,243,255,0.18)]'
                    : 'border-white/10 bg-white/[0.04] text-white/55 hover:text-white/85',
                )}
              >
                <span className="block truncate">{option.label}</span>
                <span className="mt-0.5 block truncate text-[8px] font-mono font-normal normal-case tracking-normal text-white/35">
                  {option.tagline}
                </span>
              </button>
            );
          })}
        </div>
      </ControlCard>

      <div className="grid gap-3 lg:grid-cols-2">
        <ControlCard
          icon={<Disc3 size={18} />}
          title={t('display.platters')}
          description={t('display.plattersDesc')}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={zoomOut}
              disabled={!canZoomOut}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/70 transition-all hover:border-spatial-cyan/50 hover:text-white active:scale-95 disabled:pointer-events-none disabled:opacity-30"
              aria-label={t('display.platters') + ' −'}
            >
              <Minus size={16} />
            </button>
            <div className="min-w-0 flex-1 text-center">
              <span className="block font-mono text-3xl font-black tabular-nums text-spatial-cyan">
                {jogPercent}%
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/35">
                {t('display.current')}
              </span>
            </div>
            <button
              type="button"
              onClick={zoomIn}
              disabled={!canZoomIn}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/70 transition-all hover:border-spatial-cyan/50 hover:text-white active:scale-95 disabled:pointer-events-none disabled:opacity-30"
              aria-label={t('display.platters') + ' +'}
            >
              <Plus size={16} />
            </button>
          </div>
          <input
            type="range"
            min={Math.round(JOG_ZOOM_MIN * 100)}
            max={Math.round(JOG_ZOOM_MAX * 100)}
            step={5}
            value={jogPercent}
            onChange={(event) => setZoom(Number(event.target.value) / 100)}
            className="mt-3 w-full accent-cyan-400"
            aria-label={t('display.platters')}
          />
          <div className="mt-1 flex justify-between text-[10px] font-mono text-white/30">
            <span>85%</span>
            <span>{t('display.range')}</span>
            <span>135%</span>
          </div>
        </ControlCard>

        <ControlCard
          icon={<Type size={18} />}
          title={t('display.text')}
          description={t('display.textDesc')}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={decrease}
              disabled={!canDecrease}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/70 transition-all hover:border-spatial-purple/50 hover:text-white active:scale-95 disabled:pointer-events-none disabled:opacity-30"
              aria-label={t('display.text') + ' −'}
            >
              <Minus size={16} />
            </button>
            <div className="min-w-0 flex-1 text-center">
              <span className="block font-mono text-3xl font-black tabular-nums text-fuchsia-300">
                {textPercent}%
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/35">
                {t('display.current')}
              </span>
            </div>
            <button
              type="button"
              onClick={increase}
              disabled={!canIncrease}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/70 transition-all hover:border-spatial-purple/50 hover:text-white active:scale-95 disabled:pointer-events-none disabled:opacity-30"
              aria-label={t('display.text') + ' +'}
            >
              <Plus size={16} />
            </button>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {TEXT_SCALE_LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setScale(level)}
                className={cn(
                  'min-h-8 rounded-lg border text-[11px] font-black font-mono transition-all active:scale-95',
                  textPercent === level
                    ? 'border-spatial-purple/60 bg-spatial-purple/20 text-fuchsia-200'
                    : 'border-white/10 bg-white/5 text-white/45 hover:text-white/80',
                )}
                aria-pressed={textPercent === level}
              >
                {level}%
              </button>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-white/35">{t('display.autosave')}</p>
        </ControlCard>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/30 px-4 py-3">
        <span className="text-[11px] text-white/45">{t('display.hint')}</span>
        <button
          type="button"
          onClick={() => {
            resetTo100();
            setScale(100);
          }}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-[10px] font-black uppercase tracking-wider text-white/60 transition-all hover:text-white hover:bg-white/10 active:scale-95"
        >
          <RotateCcw size={11} />
          {t('common.reset100')}
        </button>
      </div>
    </div>
  );
}
