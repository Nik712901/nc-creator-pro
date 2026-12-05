import {
  Disc,
  Settings,
  Save,
  FolderOpen,
  Minus,
  Maximize,
  X,
  Volume2,
  Smartphone,
  Monitor,
  Tablet,
  RotateCcw,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { type LayoutId } from '@/utils/theme';
import { useInterfaceMode } from '@/context/InterfaceModeContext';
import { useMasterVolume } from '@/context/MasterVolumeContext';
import { useProject } from '@/context/ProjectContext';
import { useLanguage } from '@/context/LanguageContext';
import { useSettings } from '@/context/SettingsContext';
import LayoutSelector from './LayoutSelector';
import SkinSwitcher from './SkinSwitcher';
import AudioModal from '@/components/settings/AudioModal';
import LicenseBadge from '@/components/licensing/LicenseBadge';
import { cn } from '@/utils/cn';

interface TopBarProps {
  layout: LayoutId;
  onLayoutChange: (layout: LayoutId) => void;
}

function formatMasterDb(volume: number): string {
  if (volume <= 0) return '-8 dB';
  const db = 20 * Math.log10(Math.max(0.0001, volume / 100));
  return `${db >= 0 ? '+' : ''}${db.toFixed(1)} dB`;
}

function MasterControl({ onOpenAudio }: { onOpenAudio: () => void }) {
  const { volume, setVolume } = useMasterVolume();
  const { deviceClass, setDeviceClass, preference, setPreference } = useInterfaceMode();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={cn(
          'inline-flex items-center gap-1 min-h-7 px-2 py-1 rounded-lg border text-[11px] font-black uppercase tracking-wider transition-all active:scale-95',
          open
            ? 'border-spatial-cyan/60 bg-spatial-cyan/15 text-spatial-cyan'
            : 'border-white/15 bg-white/5 text-white/75 hover:text-white hover:border-spatial-cyan/40',
        )}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${t('header.master')} ${volume}%`}
        title={t('header.masterTitle')}
      >
        <Volume2 size={12} />
        <span className="hidden md:inline">{t('header.master')}</span>
        <span className="font-mono tabular-nums">{volume}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t('header.masterOut')}
          className="fixed right-2 top-[44px] z-[60] w-72 rounded-xl border border-spatial-cyan/30 bg-slate-950/95 backdrop-blur-md p-3 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-black uppercase tracking-widest text-spatial-cyan">
              {t('header.masterOut')}
            </span>
            <span className="text-[11px] font-extrabold font-mono text-white/55">
              {volume}% � {formatMasterDb(volume)}
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(event) => setVolume(Number(event.target.value))}
            className="w-full accent-cyan-400"
            aria-label="Volume master"
          />

          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenAudio();
              }}
              className="flex-1 inline-flex items-center justify-center gap-1 min-h-7 rounded-lg border border-white/15 bg-white/5 text-[11px] font-extrabold uppercase tracking-wider text-white/75 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
            >
              <Settings size={12} />
              {t('header.audioMidi')}
            </button>
            <button
              type="button"
              onClick={() => setVolume(85)}
              className="min-h-7 px-2 rounded-lg border border-white/15 bg-white/5 text-[11px] font-extrabold uppercase tracking-wider text-white/60 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
            >
              {t('header.reset')}
            </button>
          </div>

          <div className="mt-3 pt-2 border-t border-white/10">
            <span className="text-[10px] font-black uppercase tracking-widest text-white/35">
              {t('header.interface')}
            </span>
            <div className="mt-2 flex flex-col gap-1.5">
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'smartphone', labelKey: 'header.smartphone', Icon: Smartphone },
                    { id: 'tablet', labelKey: 'header.tablet', Icon: Tablet },
                    { id: 'desktop', labelKey: 'header.desktop', Icon: Monitor },
                  ] as const
                ).map(({ id, labelKey, Icon }) => {
                  const active = deviceClass === id;
                  const activeStyle =
                    id === 'desktop'
                      ? { background: 'rgba(168,85,247,0.2)', color: '#f5d0fe', borderColor: 'rgba(192,132,252,0.45)' }
                      : { background: 'rgba(34,211,238,0.2)', color: '#a5f3fc', borderColor: 'rgba(34,211,238,0.45)' };
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDeviceClass(id)}
                      className={
                        active
                          ? 'inline-flex items-center justify-center gap-1 min-h-7 px-1 text-center rounded-lg border text-[11px] font-extrabold uppercase tracking-wider transition-all active:scale-95'
                          : 'inline-flex items-center justify-center gap-1 min-h-7 px-1 text-center rounded-lg border text-[11px] font-extrabold uppercase tracking-wider transition-all active:scale-95'
                      }
                      style={active ? activeStyle : undefined}
                      aria-pressed={active}
                    >
                      <Icon size={12} />
                      {t(labelKey)}
                    </button>
                  );
                })}
              </div>
              {preference !== 'auto' && (
                <button
                  type="button"
                  onClick={() => setPreference('auto')}
                  className="inline-flex items-center justify-center gap-1 min-h-7 rounded-lg border border-white/15 bg-white/5 text-[11px] font-extrabold uppercase tracking-wider text-white/60 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
                >
                  <RotateCcw size={12} />
                  {t('header.reset')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DeviceQuickSwitch() {
  const { deviceClass, setDeviceClass } = useInterfaceMode();
  const { t } = useLanguage();
  return (
    <div className="inline-flex shrink-0 items-center gap-1">
      {(
        [
          { id: 'smartphone', labelKey: 'header.smartphone', Icon: Smartphone },
          { id: 'tablet', labelKey: 'header.tablet', Icon: Tablet },
          { id: 'desktop', labelKey: 'header.desktop', Icon: Monitor },
        ] as const
      ).map(({ id, labelKey, Icon }) => {
        const active = deviceClass === id;
        const activeStyle =
          id === 'desktop'
            ? { background: 'rgba(168,85,247,0.2)', color: '#f5d0fe', borderColor: 'rgba(192,132,252,0.45)' }
            : { background: 'rgba(34,211,238,0.2)', color: '#a5f3fc', borderColor: 'rgba(34,211,238,0.45)' };
        return (
          <button
            key={id}
            type="button"
            onClick={() => setDeviceClass(id)}
            className={cn(
              'inline-flex shrink-0 items-center justify-center gap-1 min-h-7 px-2 rounded-lg border text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap transition-all active:scale-95',
              active ? '' : 'border-white/15 bg-white/5 text-white/65 hover:text-white hover:border-white/30',
            )}
            style={active ? activeStyle : undefined}
            aria-pressed={active}
            title={t(labelKey)}
          >
            <Icon size={12} className="shrink-0" />
            <span>{t(labelKey)}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function TopBar({ layout, onLayoutChange }: TopBarProps) {
  const [audioOpen, setAudioOpen] = useState(false);
  const [projectNotice, setProjectNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const project = useProject();
  const { t } = useLanguage();
  const { openSettings } = useSettings();
  const { deviceClass } = useInterfaceMode();

  const flashNotice = (message: string) => {
    setProjectNotice(message);
    window.setTimeout(() => setProjectNotice(null), 2600);
  };

  const handleSave = () => {
    try {
      project.save();
      flashNotice(t('header.saveSuccess'));
    } catch (error) {
      flashNotice(error instanceof Error ? error.message : t('header.saveFailed'));
    }
  };

  const handleOpenFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const loaded = await project.open(file);
      flashNotice(`${t('header.openSuccess')}${loaded.name ? `: ${loaded.name}` : ''}`);
    } catch (error) {
      flashNotice(error instanceof Error ? error.message : t('header.invalidFile'));
    }
  };

  const handleWindowMinimize = () => {
    try {
      const w = window as unknown as { minimize?: () => void };
      w.minimize?.();
    } catch {
      // finestra non minimizzabile: no-op silenzioso
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      const root = document.documentElement;
      if (root.requestFullscreen) await root.requestFullscreen();
    } catch {
      // fullscreen non supportato: no-op silenzioso
    }
  };

  const handleWindowClose = () => {
    const ok = window.confirm(t('header.exitConfirm'));
    if (!ok) return;
    window.close();
    window.setTimeout(() => {
      if (!window.closed) {
        window.alert(t('header.notClosed'));
      }
    }, 300);
  };

  return (
    <>
      {deviceClass === 'smartphone' ? (
        <header className="glass-panel sticky top-0 z-40 flex w-full shrink-0 flex-col border-b border-white/10 px-2 py-1 gap-1">
          {/* Riga 1: Logo compatto NC PRO, Badge Licenza TRIAL/PRO e pulsante ⚙️ */}
          <div className="flex min-w-0 items-center justify-between gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap">
            <div className="flex min-w-0 shrink-0 items-center gap-1.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-spatial-cyan to-spatial-purple shadow-lg shadow-spatial-cyan/20">
                <Disc size={15} color="white" />
              </div>
              <h1 className="shrink-0 whitespace-nowrap text-[11px] font-black leading-none tracking-tight text-white">
                NC PRO
              </h1>
            </div>
            <div className="flex min-w-0 shrink-0 items-center gap-1">
              <LicenseBadge />
              <MasterControl onOpenAudio={() => setAudioOpen(true)} />
              <button
                type="button"
                onClick={() => openSettings()}
                className="group inline-flex min-h-7 shrink-0 items-center gap-1 rounded-lg border border-spatial-cyan/45 bg-gradient-to-r from-spatial-cyan/15 via-white/5 to-spatial-purple/15 px-2 py-1 text-[11px] font-black uppercase tracking-wider text-white shadow-[0_0_14px_rgba(0,243,255,0.12)] transition-all hover:border-spatial-cyan hover:shadow-[0_0_22px_rgba(0,243,255,0.28)] active:scale-95"
                title={t('header.settingsTitle')}
                aria-label={t('header.settingsAria')}
                aria-haspopup="dialog"
              >
                <Settings
                  size={13}
                  className="shrink-0 text-spatial-cyan transition-transform duration-300 group-hover:rotate-90"
                />
                <span className="shrink-0 whitespace-nowrap">{t('header.settings')}</span>
              </button>
            </div>
          </div>
          {/* Riga 2: Selettori rapidi Smartphone / Tablet / Desktop e Tema */}
          <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap">
            <DeviceQuickSwitch />
            <span className="h-5 w-px shrink-0 bg-white/10" aria-hidden="true" />
            <div className="shrink-0">
              <SkinSwitcher />
            </div>
            <span className="h-5 w-px shrink-0 bg-white/10" aria-hidden="true" />
            <div className="shrink-0">
              <LayoutSelector layout={layout} onLayoutChange={onLayoutChange} />
            </div>
          </div>
        </header>
      ) : deviceClass === 'tablet' ? (
        <header className="glass-panel sticky top-0 z-40 flex min-h-[42px] w-full shrink-0 items-center gap-2 overflow-x-auto no-scrollbar whitespace-nowrap border-b border-white/10 px-2 py-1">
          <div className="flex min-w-0 shrink-0 items-center gap-1.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-spatial-cyan to-spatial-purple shadow-lg shadow-spatial-cyan/20">
              <Disc size={15} color="white" />
            </div>
            <h1 className="shrink-0 whitespace-nowrap text-[11px] font-black leading-none tracking-tight text-white">
              <span>NC PRO</span>
            </h1>
            <span className="mx-0.5 h-5 w-px shrink-0 bg-white/10" aria-hidden="true" />
            <div className="shrink-0">
              <LayoutSelector layout={layout} onLayoutChange={onLayoutChange} />
            </div>
          </div>

          <div className="ml-auto flex min-w-0 shrink-0 items-center gap-1">
            <LicenseBadge />
            <button
              type="button"
              onClick={() => openSettings()}
              className="group inline-flex min-h-7 shrink-0 items-center gap-1 rounded-lg border border-spatial-cyan/45 bg-gradient-to-r from-spatial-cyan/15 via-white/5 to-spatial-purple/15 px-2 py-1 text-[11px] font-black uppercase tracking-wider text-white shadow-[0_0_14px_rgba(0,243,255,0.12)] transition-all hover:border-spatial-cyan hover:shadow-[0_0_22px_rgba(0,243,255,0.28)] active:scale-95"
              title={t('header.settingsTitle')}
              aria-label={t('header.settingsAria')}
              aria-haspopup="dialog"
            >
              <Settings
                size={13}
                className="shrink-0 text-spatial-cyan transition-transform duration-300 group-hover:rotate-90"
              />
              <span className="shrink-0 whitespace-nowrap">{t('header.settings')}</span>
            </button>

            <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Progetto">
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex min-h-7 shrink-0 items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2 py-1 text-[11px] font-black uppercase tracking-wider text-emerald-200 transition-all hover:bg-emerald-500/20 active:scale-95"
                title={t('header.saveTitle')}
              >
                <Save size={12} className="shrink-0" />
                <span className="shrink-0 whitespace-nowrap">{t('header.save')}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-7 shrink-0 items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2 py-1 text-[11px] font-black uppercase tracking-wider text-cyan-200 transition-all hover:bg-cyan-500/20 active:scale-95"
                title={t('header.openTitle')}
              >
                <FolderOpen size={12} className="shrink-0" />
                <span className="shrink-0 whitespace-nowrap">{t('header.open')}</span>
              </button>
            </div>

            <MasterControl onOpenAudio={() => setAudioOpen(true)} />
            <div className="shrink-0">
              <SkinSwitcher />
            </div>

            <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Tasti finestra">
              <button
                type="button"
                onClick={handleWindowMinimize}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 transition-all hover:border-spatial-cyan/50 hover:bg-spatial-cyan/10 hover:text-spatial-cyan active:scale-95"
                aria-label={t('header.minimize')}
                title={t('header.minimize')}
              >
                <Minus size={12} />
              </button>
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 transition-all hover:border-spatial-cyan/50 hover:bg-spatial-cyan/10 hover:text-spatial-cyan active:scale-95"
                aria-label={t('header.fullscreen')}
                title={t('header.fullscreen')}
              >
                <Maximize size={12} />
              </button>
              <button
                type="button"
                onClick={handleWindowClose}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 transition-all hover:border-rose-400/60 hover:bg-rose-500/10 hover:text-rose-200 active:scale-95"
                aria-label={t('header.close')}
                title={t('header.close')}
              >
                <X size={12} />
              </button>
            </div>
          </div>
        </header>
      ) : (
        <>
          {/* Header a riga unica da 42px: logo + viste a sinistra, comandi a destra.
              Nessuna seconda riga e nessuno scroll orizzontale: i gruppi si
              comprimono con etichette responsive, mai sovrapposti. */}
          {/* Nessuna overflow-hidden: il menu a tendina del selettore temi (z-50)
              si apre sotto l'header e deve poter fuoriuscire senza essere tagliato. */}
          <header className="glass-panel sticky top-0 z-40 flex h-[42px] w-full shrink-0 items-center justify-between gap-1.5 border-b border-white/10 px-2">
            <div className="flex min-w-0 shrink items-center gap-1.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-spatial-cyan to-spatial-purple shadow-lg shadow-spatial-cyan/20">
                <Disc size={15} color="white" />
              </div>
              <h1 className="hidden min-w-0 shrink-0 truncate whitespace-nowrap text-[11px] font-black leading-none tracking-tight text-white sm:block">
                <span className="lg:hidden">NC PRO</span>
                <span className="hidden lg:inline">NC CREATOR PRO</span>
              </h1>
              <span className="mx-0.5 hidden h-5 w-px shrink-0 bg-white/10 sm:block" aria-hidden="true" />
              <LayoutSelector layout={layout} onLayoutChange={onLayoutChange} />
            </div>

            <div className="flex min-w-0 shrink-0 items-center gap-1">
              <LicenseBadge />
              <button
                type="button"
                onClick={() => openSettings()}
                className="group inline-flex min-h-7 shrink-0 items-center gap-1 rounded-lg border border-spatial-cyan/45 bg-gradient-to-r from-spatial-cyan/15 via-white/5 to-spatial-purple/15 px-1.5 py-1 text-[11px] font-black uppercase tracking-wider text-white shadow-[0_0_14px_rgba(0,243,255,0.12)] transition-all hover:border-spatial-cyan hover:shadow-[0_0_22px_rgba(0,243,255,0.28)] active:scale-95 lg:px-2.5"
                title={t('header.settingsTitle')}
                aria-label={t('header.settingsAria')}
                aria-haspopup="dialog"
              >
                <Settings
                  size={13}
                  className="text-spatial-cyan transition-transform duration-300 group-hover:rotate-90"
                />
                <span className="hidden sm:inline">{t('header.settings')}</span>
              </button>

              <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Progetto">
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-1.5 py-1 text-[11px] font-black uppercase tracking-wider text-emerald-200 transition-all hover:bg-emerald-500/20 active:scale-95"
                  title={t('header.saveTitle')}
                >
                  <Save size={12} />
                  <span className="hidden xl:inline">{t('header.save')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-1.5 py-1 text-[11px] font-black uppercase tracking-wider text-cyan-200 transition-all hover:bg-cyan-500/20 active:scale-95"
                  title={t('header.openTitle')}
                >
                  <FolderOpen size={12} />
                  <span className="hidden xl:inline">{t('header.open')}</span>
                </button>
              </div>

              <MasterControl onOpenAudio={() => setAudioOpen(true)} />
              <SkinSwitcher />

              <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Tasti finestra">
                <button
                  type="button"
                  onClick={handleWindowMinimize}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 transition-all hover:border-spatial-cyan/50 hover:bg-spatial-cyan/10 hover:text-spatial-cyan active:scale-95"
                  aria-label={t('header.minimize')}
                  title={t('header.minimize')}
                >
                  <Minus size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => void toggleFullscreen()}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 transition-all hover:border-spatial-cyan/50 hover:bg-spatial-cyan/10 hover:text-spatial-cyan active:scale-95"
                  aria-label={t('header.fullscreen')}
                  title={t('header.fullscreen')}
                >
                  <Maximize size={12} />
                </button>
                <button
                  type="button"
                  onClick={handleWindowClose}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 transition-all hover:border-rose-400/60 hover:bg-rose-500/10 hover:text-rose-200 active:scale-95"
                  aria-label={t('header.close')}
                  title={t('header.close')}
                >
                  <X size={12} />
                </button>
              </div>
            </div>
          </header>
        </>
      )}

      {projectNotice && (
        <div className="fixed left-1/2 top-12 z-50 -translate-x-1/2 rounded-lg border border-white/15 bg-black/85 px-3 py-1.5 text-xs font-extrabold font-mono text-white/85 shadow-xl">
          {projectNotice}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".ncpro.json,application/json,.json"
        className="hidden"
        onChange={(event) => {
          void handleOpenFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />

      <AudioModal open={audioOpen} onClose={() => setAudioOpen(false)} />
    </>
  );
}
