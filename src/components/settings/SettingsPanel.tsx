import { useEffect } from 'react';
import {
  BookOpen,
  Cpu,
  Languages,
  Monitor,
  Scale,
  Settings,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useSettings, type SettingsTab } from '@/context/SettingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { useInterfaceMode } from '@/context/InterfaceModeContext';
import HardwareTab from './HardwareTab';
import DisplayTab from './DisplayTab';
import LanguageTab from './LanguageTab';
import GuideTab from './GuideTab';
import PrivacyTab from './PrivacyTab';
import TouchSettingsPanel from './TouchSettingsPanel';
import { cn } from '@/utils/cn';

interface TabDefinition {
  id: SettingsTab;
  icon: LucideIcon;
  emoji: string;
  labelKey: string;
  shortKey: string;
}

const TAB_DEFINITIONS: TabDefinition[] = [
  {
    id: 'hardware',
    icon: Cpu,
    emoji: '📡',
    labelKey: 'settings.tab.hardware',
    shortKey: 'settings.tab.hardwareShort',
  },
  {
    id: 'display',
    icon: Monitor,
    emoji: '🎛️',
    labelKey: 'settings.tab.display',
    shortKey: 'settings.tab.displayShort',
  },
  {
    id: 'language',
    icon: Languages,
    emoji: '🌍',
    labelKey: 'settings.tab.language',
    shortKey: 'settings.tab.languageShort',
  },
  {
    id: 'guide',
    icon: BookOpen,
    emoji: '📖',
    labelKey: 'settings.tab.guide',
    shortKey: 'settings.tab.guideShort',
  },
  {
    id: 'privacy',
    icon: Scale,
    emoji: '⚖️',
    labelKey: 'settings.tab.privacy',
    shortKey: 'settings.tab.privacyShort',
  },
];

export default function SettingsPanel() {
  const { isOpen, activeTab, closeSettings, setActiveTab } = useSettings();
  const { t, language } = useLanguage();
  const { resolved } = useInterfaceMode();

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeSettings();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeSettings]);

  if (!isOpen) return null;

  if (resolved === 'touch') return <TouchSettingsPanel />;

  const ActiveIcon = TAB_DEFINITIONS.find((tab) => tab.id === activeTab)?.icon ?? Settings;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-2 backdrop-blur-md sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('settings.title')}
      onClick={closeSettings}
    >
      <div
        className="glass-panel-strong flex h-[min(92vh,880px)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 shadow-[0_24px_90px_rgba(0,0,0,0.75)]"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header del pannello: identità, lingua attiva e chiusura. */}
        <div className="relative flex shrink-0 items-center gap-3 border-b border-white/10 bg-gradient-to-r from-spatial-cyan/10 via-transparent to-spatial-purple/10 px-3 py-3 sm:px-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-spatial-cyan to-spatial-purple text-black shadow-[0_0_22px_rgba(0,243,255,0.28)]">
            <Settings size={20} strokeWidth={2.4} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-2 truncate text-base font-black uppercase tracking-wider text-white sm:text-lg">
              <span aria-hidden="true">⚙️</span>
              {t('settings.title')}
            </h2>
            <p className="truncate text-[10px] text-white/45 sm:text-[11px]">{t('settings.subtitle')}</p>
          </div>
          <span className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-black/35 px-2 py-1 font-mono text-[9px] font-black uppercase tracking-widest text-spatial-cyan sm:inline-flex">
            <ActiveIcon size={11} />
            {language.toUpperCase()}
          </span>
          <button
            type="button"
            onClick={closeSettings}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/60 transition-all hover:border-rose-400/50 hover:bg-rose-500/10 hover:text-rose-200 active:scale-95"
            aria-label={t('settings.close')}
            title={t('common.close')}
          >
            <X size={16} />
          </button>
        </div>

        {/* Schede: 5 aree complete, sempre visibili e con bersagli touch ampi. */}
        <div className="shrink-0 border-b border-white/10 bg-black/30 px-2 py-2 sm:px-3" role="tablist" aria-label={t('settings.title')}>
          <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
            {TAB_DEFINITIONS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-xl border px-1.5 py-1 text-[9px] font-black uppercase tracking-wide leading-tight transition-all active:scale-[0.98] sm:min-h-11 sm:px-2 sm:text-[10px]',
                    active
                      ? 'border-spatial-cyan/55 bg-spatial-cyan/15 text-spatial-cyan shadow-[0_0_18px_rgba(0,243,255,0.16)]'
                      : 'border-white/10 bg-white/[0.03] text-white/45 hover:border-white/25 hover:bg-white/5 hover:text-white/80',
                  )}
                  title={t(tab.labelKey)}
                >
                  <span className="text-base leading-none" aria-hidden="true">
                    {tab.emoji}
                  </span>
                  <span className="hidden min-w-0 truncate sm:inline">{t(tab.labelKey)}</span>
                  <span className="min-w-0 truncate sm:hidden">{t(tab.shortKey)}</span>
                  <Icon size={12} className="hidden shrink-0 lg:block" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2.5 sm:p-4">
          {activeTab === 'hardware' && <HardwareTab />}
          {activeTab === 'display' && <DisplayTab />}
          {activeTab === 'language' && <LanguageTab />}
          {activeTab === 'guide' && <GuideTab />}
          {activeTab === 'privacy' && <PrivacyTab />}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-black/30 px-3 py-1.5">
          <span className="truncate text-[9px] font-mono uppercase tracking-wider text-white/30">
            {t('settings.footer')}
          </span>
          <span className="hidden shrink-0 items-center gap-1 text-[9px] font-mono uppercase tracking-wider text-white/30 sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            {t('common.live')}
          </span>
        </div>
      </div>
    </div>
  );
}
