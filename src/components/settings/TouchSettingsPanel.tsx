import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bluetooth,
  BookOpenText,
  Cpu,
  Languages,
  LayoutList,
  Rocket,
  Scale,
  SlidersHorizontal,
  Volume2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { useLicense } from '@/licensing/LicenseContext';
import { useMasterVolume } from '@/context/MasterVolumeContext';
import DisplayTab from './DisplayTab';
import HardwareTab from './HardwareTab';
import LanguageTab from './LanguageTab';
import PrivacyTab from './PrivacyTab';
import { cn } from '@/utils/cn';

type TouchPageId =
  | 'general'
  | 'sound'
  | 'automix'
  | 'library'
  | 'hardware'
  | 'language'
  | 'license'
  | 'privacy';

interface PageDef {
  id: TouchPageId;
  emoji: string;
  icon: LucideIcon;
  labelKey: string;
  hintKey: string;
}

const PAGES: PageDef[] = [
  { id: 'general', emoji: '⚙️', icon: SlidersHorizontal, labelKey: 'tsettings.general', hintKey: 'tsettings.generalHint' },
  { id: 'sound', emoji: '🔊', icon: Volume2, labelKey: 'tsettings.sound', hintKey: 'tsettings.soundHint' },
  { id: 'automix', emoji: '🤖', icon: Rocket, labelKey: 'tsettings.automix', hintKey: 'tsettings.automixHint' },
  { id: 'library', emoji: '📁', icon: LayoutList, labelKey: 'tsettings.library', hintKey: 'tsettings.libraryHint' },
  { id: 'hardware', emoji: '📡', icon: Cpu, labelKey: 'tsettings.hardware', hintKey: 'tsettings.hardwareHint' },
  { id: 'language', emoji: '🌍', icon: Languages, labelKey: 'tsettings.language', hintKey: 'tsettings.languageHint' },
  { id: 'license', emoji: '👑', icon: BookOpenText, labelKey: 'tsettings.license', hintKey: 'tsettings.licenseHint' },
  { id: 'privacy', emoji: '⚖️', icon: Scale, labelKey: 'tsettings.privacy', hintKey: 'tsettings.privacyHint' },
];

function readFlag(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : raw === '1';
  } catch {
    return fallback;
  }
}

function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      aria-pressed={value}
      className={cn(
        'flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl border px-4 text-left text-xs font-black uppercase tracking-wider active:scale-[0.99]',
        value
          ? 'border-spatial-cyan/55 bg-spatial-cyan/15 text-white'
          : 'border-white/12 bg-white/[0.04] text-white/60',
      )}
    >
      <span>{label}</span>
      <span
        className={cn(
          'flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-all',
          value ? 'justify-end border-spatial-cyan/60 bg-spatial-cyan/30' : 'justify-start border-white/15 bg-black/40',
        )}
      >
        <span className={cn('h-5 w-5 rounded-full', value ? 'bg-spatial-cyan' : 'bg-white/40')} />
      </span>
    </button>
  );
}

/**
 * Impostazioni touch/classic a PAGINE INTERE con ← Indietro.
 * Sostituisce il modale a 5 schede quando l'interfaccia è STARTER/CLASSIC PRO.
 */
export default function TouchSettingsPanel() {
  const { isOpen, closeSettings } = useSettings();
  const { t } = useLanguage();
  const { planLabel, status, openLicenseCenter } = useLicense();
  const { volume, setVolume } = useMasterVolume();
  const [page, setPage] = useState<TouchPageId | null>(null);
  const [autoMix, setAutoMix] = useState(() => readFlag('nc-creator-pro:automix-enabled', true));
  const [beatSync, setBeatSync] = useState(() => readFlag('nc-creator-pro:beat-sync', true));
  const [phraseSync, setPhraseSync] = useState(() => readFlag('nc-creator-pro:phrase-sync', true));

  useEffect(() => {
    if (!isOpen) setPage(null);
  }, [isOpen]);

  useEffect(() => {
    try {
      window.localStorage.setItem('nc-creator-pro:automix-enabled', autoMix ? '1' : '0');
      window.localStorage.setItem('nc-creator-pro:beat-sync', beatSync ? '1' : '0');
      window.localStorage.setItem('nc-creator-pro:phrase-sync', phraseSync ? '1' : '0');
    } catch {
      // Storage non disponibile.
    }
  }, [autoMix, beatSync, phraseSync]);

  if (!isOpen) return null;

  const goBack = () => {
    if (page) setPage(null);
    else closeSettings();
  };

  const current = PAGES.find((item) => item.id === page) ?? null;

  const content = (() => {
    if (!page) return null;
    if (page === 'general') return <DisplayTab />;
    if (page === 'hardware') return <HardwareTab />;
    if (page === 'language') return <LanguageTab />;
    if (page === 'privacy') return <PrivacyTab />;
    if (page === 'sound') {
      return (
        <div className="space-y-3">
          <section className="rounded-2xl border border-white/10 bg-black/35 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-white">
                {t('header.master')}
              </span>
              <span className="font-mono text-sm font-black text-spatial-cyan">{Math.round(volume)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={volume}
              onChange={(event) => setVolume(Number(event.target.value))}
              className="h-10 w-full accent-cyan-400"
              aria-label={t('header.master')}
            />
            <div className="mt-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-white/40">
              <Volume2 size={14} className="text-spatial-cyan" />
              0 — 100
            </div>
          </section>
          <section className="rounded-2xl border border-white/10 bg-black/35 p-4">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-white">
              <Bluetooth size={15} className="text-emerald-300" />
              {t('header.audioMidi')}
            </div>
            <p className="mt-1 text-[11px] leading-snug text-white/45">{t('tsettings.soundHint')}</p>
          </section>
        </div>
      );
    }
    if (page === 'automix') {
      return (
        <div className="space-y-2">
          <Toggle label={t('tsettings.autoMixOn')} value={autoMix} onChange={setAutoMix} />
          <Toggle label={t('tsettings.beatSync')} value={beatSync} onChange={setBeatSync} />
          <Toggle label={t('tsettings.phraseSync')} value={phraseSync} onChange={setPhraseSync} />
        </div>
      );
    }
    if (page === 'library') {
      return (
        <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-white">
            <LayoutList size={15} className="text-spatial-cyan" />
            {t('tsettings.library')}
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-white/50">{t('tsettings.libraryInfo')}</p>
        </div>
      );
    }
    if (page === 'license') {
      return (
        <div className="space-y-3">
          <section className="rounded-2xl border border-amber-300/30 bg-gradient-to-r from-amber-400/10 to-transparent p-4">
            <div className="text-[10px] font-black uppercase tracking-widest text-white/40">
              {t('tsettings.licensePlan')}
            </div>
            <div className="mt-1 text-lg font-black uppercase tracking-wider text-white">{planLabel}</div>
            <div className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-amber-200/80">
              {status}
            </div>
          </section>
          <button
            type="button"
            onClick={() => {
              closeSettings();
              openLicenseCenter();
            }}
            className="min-h-[52px] w-full rounded-2xl border border-spatial-cyan/45 bg-spatial-cyan/10 text-xs font-black uppercase tracking-wider text-spatial-cyan active:scale-[0.99]"
          >
            {t('tsettings.openLicense')}
          </button>
        </div>
      );
    }
    return null;
  })();

  return (
    <div
      className="fixed inset-0 z-[130] flex flex-col bg-[#0a0f1d] text-white"
      role="dialog"
      aria-modal="true"
      aria-label={t('tsettings.title')}
      data-testid="touch-settings"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-white/10 bg-black/35 px-2 py-2">
        <button
          type="button"
          onClick={goBack}
          className="flex min-h-11 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-[10px] font-black uppercase tracking-wider text-white/75 active:scale-95"
          aria-label={page ? t('tsettings.back') : t('menu.close')}
          data-testid="touch-settings-back"
        >
          <ArrowLeft size={15} />
          {page ? t('tsettings.back') : t('tsettings.done')}
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-black uppercase tracking-widest text-white">
            {page ? t(PAGES.find((item) => item.id === page)?.labelKey ?? 'tsettings.title') : t('tsettings.title')}
          </h2>
          <p className="truncate text-[9px] font-bold uppercase tracking-widest text-white/35">
            {t('tsettings.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={closeSettings}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-white/60 active:scale-95"
          aria-label={t('settings.close')}
        >
          <X size={17} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2.5 pb-10">
        {!page && (
          <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2" data-testid="touch-settings-pages">
            {PAGES.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-page-btn={item.id}
                  onClick={() => setPage(item.id)}
                  className="flex min-h-[70px] items-center gap-3 rounded-2xl border border-white/12 bg-white/[0.04] px-3 py-2 text-left active:scale-[0.99]"
                >
                  <span className="text-2xl leading-none" aria-hidden="true">{item.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-white">
                      <Icon size={13} className="shrink-0 text-spatial-cyan" />
                      <span className="truncate">{t(item.labelKey)}</span>
                    </span>
                    <span className="mt-0.5 block break-words text-[10px] leading-snug text-white/40">
                      {t(item.hintKey)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {page && (
          <div data-testid={`touch-settings-page-${page}`}>
            {current && (
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/35">
                {current.emoji} {t(current.hintKey)}
              </p>
            )}
            {content}
          </div>
        )}
      </div>
    </div>
  );
}
