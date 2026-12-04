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
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { type LayoutId } from '@/utils/theme';
import { useInterfaceMode } from '@/context/InterfaceModeContext';
import { useMasterVolume } from '@/context/MasterVolumeContext';
import { useProject } from '@/context/ProjectContext';
import LayoutSelector from './LayoutSelector';
import SkinSwitcher from './SkinSwitcher';
import JogZoomControl from './JogZoomControl';
import TextScaleControl from './TextScaleControl';
import AudioModal from '@/components/settings/AudioModal';
import { cn } from '@/utils/cn';

interface TopBarProps {
  layout: LayoutId;
  onLayoutChange: (layout: LayoutId) => void;
}

function formatMasterDb(volume: number): string {
  if (volume <= 0) return '-∞ dB';
  const db = 20 * Math.log10(Math.max(0.0001, volume / 100));
  return `${db >= 0 ? '+' : ''}${db.toFixed(1)} dB`;
}

function MasterControl({ onOpenAudio }: { onOpenAudio: () => void }) {
  const { volume, setVolume } = useMasterVolume();
  const { resolved, setPreference } = useInterfaceMode();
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
        aria-label={`Master volume ${volume}%`}
        title="Volume master e impostazioni audio"
      >
        <Volume2 size={12} />
        <span className="hidden md:inline">MASTER</span>
        <span className="font-mono tabular-nums">{volume}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Controllo master"
          className="fixed right-2 top-[44px] z-[60] w-72 rounded-xl border border-spatial-cyan/30 bg-slate-950/95 backdrop-blur-md p-3 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-black uppercase tracking-widest text-spatial-cyan">
              Master Out
            </span>
            <span className="text-[11px] font-extrabold font-mono text-white/55">
              {volume}% · {formatMasterDb(volume)}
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
              Audio / MIDI
            </button>
            <button
              type="button"
              onClick={() => setVolume(85)}
              className="min-h-7 px-2 rounded-lg border border-white/15 bg-white/5 text-[11px] font-extrabold uppercase tracking-wider text-white/60 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
            >
              Reset
            </button>
          </div>

          <div className="mt-3 pt-2 border-t border-white/10">
            <span className="text-[10px] font-black uppercase tracking-widest text-white/35">
              Interfaccia
            </span>
            <div className="mt-1 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setPreference('touch')}
                className={cn(
                  'inline-flex items-center justify-center gap-1 min-h-7 rounded-lg border text-[11px] font-extrabold uppercase tracking-wider transition-all active:scale-95',
                  resolved === 'touch'
                    ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/45'
                    : 'text-white/50 border-white/10 bg-white/5 hover:text-white/85',
                )}
                aria-pressed={resolved === 'touch'}
              >
                <Smartphone size={12} />
                Touch
              </button>
              <button
                type="button"
                onClick={() => setPreference('desktop')}
                className={cn(
                  'inline-flex items-center justify-center gap-1 min-h-7 rounded-lg border text-[11px] font-extrabold uppercase tracking-wider transition-all active:scale-95',
                  resolved === 'desktop'
                    ? 'bg-spatial-purple/20 text-fuchsia-200 border-spatial-purple/45'
                    : 'text-white/50 border-white/10 bg-white/5 hover:text-white/85',
                )}
                aria-pressed={resolved === 'desktop'}
              >
                <Monitor size={12} />
                Desktop
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TopBar({ layout, onLayoutChange }: TopBarProps) {
  const [audioOpen, setAudioOpen] = useState(false);
  const [projectNotice, setProjectNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const project = useProject();

  const flashNotice = (message: string) => {
    setProjectNotice(message);
    window.setTimeout(() => setProjectNotice(null), 2600);
  };

  const handleSave = () => {
    try {
      project.save();
      flashNotice('💾 Progetto .ncpro.json salvato');
    } catch (error) {
      flashNotice(error instanceof Error ? error.message : 'Salvataggio non riuscito');
    }
  };

  const handleOpenFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const loaded = await project.open(file);
      flashNotice(`📂 Progetto caricato${loaded.name ? `: ${loaded.name}` : ''}`);
    } catch (error) {
      flashNotice(error instanceof Error ? error.message : 'File non valido');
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
    const ok = window.confirm(
      'Uscire da NC CREATOR PRO?\n\nAssicurati di aver salvato il progetto (.ncpro.json) prima di chiudere.',
    );
    if (!ok) return;
    window.close();
    window.setTimeout(() => {
      if (!window.closed) {
        window.alert('Se la finestra non si chiude, chiudi questa scheda del browser.');
      }
    }, 300);
  };

  return (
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
          <JogZoomControl />
          <TextScaleControl />

          <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Progetto">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-1.5 py-1 text-[11px] font-black uppercase tracking-wider text-emerald-200 transition-all hover:bg-emerald-500/20 active:scale-95"
              title="Salva la sessione in un file .ncpro.json"
            >
              <Save size={12} />
              <span className="hidden xl:inline">SALVA</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-1.5 py-1 text-[11px] font-black uppercase tracking-wider text-cyan-200 transition-all hover:bg-cyan-500/20 active:scale-95"
              title="Apri un progetto .ncpro.json"
            >
              <FolderOpen size={12} />
              <span className="hidden xl:inline">APRI</span>
            </button>
          </div>

          <MasterControl onOpenAudio={() => setAudioOpen(true)} />
          <SkinSwitcher />

          <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Tasti finestra">
            <button
              type="button"
              onClick={handleWindowMinimize}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 transition-all hover:border-spatial-cyan/50 hover:bg-spatial-cyan/10 hover:text-spatial-cyan active:scale-95"
              aria-label="Riduci finestra"
              title="Riduci finestra"
            >
              <Minus size={12} />
            </button>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 transition-all hover:border-spatial-cyan/50 hover:bg-spatial-cyan/10 hover:text-spatial-cyan active:scale-95"
              aria-label="Tutto schermo"
              title="Tutto schermo"
            >
              <Maximize size={12} />
            </button>
            <button
              type="button"
              onClick={handleWindowClose}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 transition-all hover:border-rose-400/60 hover:bg-rose-500/10 hover:text-rose-200 active:scale-95"
              aria-label="Chiudi"
              title="Chiudi"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      </header>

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
