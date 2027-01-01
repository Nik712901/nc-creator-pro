/**
 * Header compatto (h-10): logo, selettori vista (2-DECK PRO / PIANO-ARRANGER
 * / KARAOKE / VJ MODE), selettore TEMA (4 skin), AUTOMIX ON/OFF, REC live con
 * timer, indicatore MASTER e pulsante CARICA BRANI / CARTELLE.
 */
import { useEffect, useRef, useState } from 'react';
import { useConsole } from '@/context/ConsoleContext';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { usePlatterMode } from '@/context/PlatterModeContext';
import { THEMES, useTheme } from '@/utils/theme';
import { useDjStore } from '@/store/DjStore';
import { BoltIcon, FxPiattoPanel } from '@/components/layout/FxPiattoPanel';
import type { ConsoleView } from '@/types';

export interface TopBarProps {
  onOpenSettings: () => void;
  /** Header ultra-compatto (h-8) solo smartphone: logo, VINILE/MODERNO, AUTOMIX, REC, TEMA. */
  phone?: boolean;
}

const VIEW_BUTTONS: Array<{ id: ConsoleView; label: string; short: string }> = [
  { id: 'decks', label: 'CONSOLE', short: 'DECKS' },
  { id: 'piano', label: 'PIANO / ARRANGER', short: 'PIANO' },
  { id: 'karaoke', label: 'KARAOKE', short: 'KARA' },
  { id: 'vj', label: 'VJ MODE', short: 'VJ' },
];

function formatRecTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function TopBar({ onOpenSettings, phone = false }: TopBarProps) {
  const {
    view,
    setView,
    engine,
    masterVolume,
    addFiles,
    automix,
    toggleAutomix,
    recording,
    recordingSeconds,
    toggleRecording,
    deckLayout,
    setDeckLayout,
  } = useConsole();
  const { theme, setTheme } = useTheme();
  const { mode: platterMode, setMode: setPlatterMode } = usePlatterMode();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [loadMenuOpen, setLoadMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [fxMenuOpen, setFxMenuOpen] = useState(false);
  const { bordoFluoEnabled, bordoFluoColor, bordoFluoMode } = useDjStore();
  const meterRef = useRef<HTMLDivElement>(null);

  const currentTheme = THEMES.find((item) => item.id === theme) ?? THEMES[0];

  // Indicatore MASTER: livello di uscita in tempo reale.
  useAnimationFrame(() => {
    const el = meterRef.current;
    if (!el) return;
    const level = engine.getMasterLevel();
    el.style.transform = `scaleX(${Math.max(0.02, level)})`;
  });

  // Chiude i menu a tendina cliccando fuori.
  useEffect(() => {
    if (!loadMenuOpen && !themeMenuOpen && !fxMenuOpen) return;
    const close = () => {
      setLoadMenuOpen(false);
      setThemeMenuOpen(false);
      setFxMenuOpen(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [loadMenuOpen, themeMenuOpen, fxMenuOpen]);

  const handleFiles = (files: FileList | null) => {
    if (files && files.length > 0) void addFiles(files, 'local');
  };

  /* ------------------------------------------------------------------ */
  /* Header smartphone ultra-compatto (h-8): solo logo, VINILE/MODERNO,  */
  /* AUTOMIX, REC e TEMA. Nessun spreco verticale, nessuna fascia extra. */
  /* ------------------------------------------------------------------ */
  if (phone) {
    return (
      <header className="relative z-40 flex h-8 shrink-0 items-center gap-1 border-b border-white/10 bg-ink-900 px-1.5">
        {/* Logo */}
        <div className="flex shrink-0 items-center">
          <LogoMark compact />
        </div>

        {/* Selettore piatto VINILE | MODERNO */}
        <div className="flex shrink-0 items-center gap-0.5 rounded border border-white/10 bg-black/30 p-0.5" role="group" aria-label="Modalità piatto DJ">
          <button
            type="button"
            onClick={() => setPlatterMode('vinile')}
            aria-pressed={platterMode === 'vinile'}
            className={`whitespace-nowrap rounded px-1 py-0.5 text-[8px] font-extrabold tracking-wider transition ${platterMode === 'vinile' ? 'bg-decka on-accent' : 'text-white/50 hover:bg-white/10 hover:text-white'}`}
          >
            VINILE
          </button>
          <button
            type="button"
            onClick={() => setPlatterMode('moderno')}
            aria-pressed={platterMode === 'moderno'}
            className={`whitespace-nowrap rounded px-1 py-0.5 text-[8px] font-extrabold tracking-wider transition ${platterMode === 'moderno' ? 'bg-decka on-accent' : 'text-white/50 hover:bg-white/10 hover:text-white'}`}
          >
            MODERNO
          </button>
        </div>

        <div className="min-h-0 min-w-0 flex-1" />

        {/* AUTOMIX ON/OFF */}
        <button
          type="button"
          onClick={toggleAutomix}
          title="Automix playlist: avvia il brano successivo a fine traccia"
          aria-pressed={automix}
          className="flex h-6 shrink-0 items-center gap-1 rounded border px-1 text-[8px] font-bold tracking-wider transition"
          style={
            automix
              ? {
                  background: 'color-mix(in srgb, rgb(var(--neon-green)) 16%, transparent)',
                  borderColor: 'rgb(var(--neon-green) / 0.7)',
                  color: 'rgb(var(--neon-green))',
                  boxShadow: '0 0 12px -4px rgb(var(--neon-green))',
                }
              : { borderColor: 'rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)' }
          }
        >
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${automix ? 'animate-pulse bg-neon-green' : 'bg-white/30'}`} />
          <span>AUTOMIX</span>
          <span className={automix ? '' : 'text-white/40'}>{automix ? 'ON' : 'OFF'}</span>
        </button>

        {/* REC live sul master */}
        <button
          type="button"
          onClick={toggleRecording}
          title={recording ? 'Ferma registrazione e scarica il mix' : 'Registra il mix master'}
          aria-pressed={recording}
          className="flex h-6 shrink-0 items-center gap-1 rounded border px-1 text-[8px] font-bold tracking-wider transition"
          style={
            recording
              ? {
                  background: 'rgb(var(--neon-red))',
                  borderColor: 'rgb(var(--neon-red))',
                  color: '#ffffff',
                  boxShadow: '0 0 14px -3px rgb(var(--neon-red))',
                }
              : { borderColor: 'rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)' }
          }
        >
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${recording ? 'animate-pulse bg-white' : 'bg-neon-red'}`} />
          <span className={recording ? '' : 'text-white/65'}>REC</span>
          {recording && <span className="readout text-[8px] font-normal tabular-nums">{formatRecTime(recordingSeconds)}</span>}
        </button>

        {/* Selettore TEMA (4 skin) */}
        <div className="relative shrink-0">
          <button
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => setThemeMenuOpen((open) => !open)}
            title={`Tema: ${currentTheme.label}`}
            aria-label="Seleziona tema"
            aria-expanded={themeMenuOpen}
            className="flex h-6 items-center gap-1 rounded border border-white/10 bg-white/5 px-1 text-[8px] font-bold tracking-wider text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
              style={{ background: `linear-gradient(135deg, ${currentTheme.swatch[0]}, ${currentTheme.swatch[1]})` }}
            />
            <span>TEMA</span>
            <svg width="7" height="7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {themeMenuOpen && (
            <div
              className="absolute right-0 top-full z-50 mt-1 w-44 overflow-hidden rounded-lg border border-white/10 bg-ink-800 p-1 shadow-xl"
              onPointerDown={(event) => event.stopPropagation()}
            >
              <div className="label-micro px-2 py-1">TEMA CONSOLE</div>
              {THEMES.map((item) => {
                const active = item.id === theme;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTheme(item.id);
                      setThemeMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[10px] font-bold tracking-wide transition ${
                      active ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span
                      className="flex h-4 w-6 shrink-0 items-center justify-center rounded border border-white/15"
                      style={{ background: `linear-gradient(135deg, ${item.swatch[0]}, ${item.swatch[1]})` }}
                    />
                    <span className="flex-1 truncate">{item.label}</span>
                    {active && (
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>
    );
  }

  return (
    <header className="relative z-40 flex h-10 shrink-0 items-center gap-1.5 border-b border-white/10 bg-ink-900 px-2 sm:gap-2 sm:px-2">
      {/* Logo */}
      <div className="flex shrink-0 items-center gap-2">
        <LogoMark />
        <div className="hidden leading-none xl:block">
          <div className="font-display text-[13px] font-bold tracking-wide text-white">
            NC CREATOR <span className="text-decka">PRO</span>
          </div>
          <div className="label-micro mt-0.5 hidden lg:block">SPATIALDJ STUDIO</div>
        </div>
      </div>

      {/* Selettori vista */}
      <nav className="topbar-nav ml-0.5 hidden min-w-0 items-center gap-0.5 overflow-x-auto md:flex" aria-label="Viste">
        {VIEW_BUTTONS.map((btn) => {
          const active = view === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => setView(btn.id)}
              className={`whitespace-nowrap rounded-md px-1.5 py-1 text-[10px] font-bold tracking-wider transition ${
                active ? 'bg-decka on-accent' : 'bg-white/5 text-white/55 hover:bg-white/10 hover:text-white'
              }`}
            >
              {btn.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onOpenSettings}
          className="whitespace-nowrap rounded-md bg-white/5 px-1.5 py-1 text-[10px] font-bold tracking-wider text-white/55 transition hover:bg-white/10 hover:text-white"
        >
          IMPOSTAZIONI
        </button>

        {/* Selettore layout consolle 2-DECK | 4-DECK */}
        <div
          className="ml-1 flex items-center gap-0.5 rounded-md border border-white/10 bg-black/30 p-0.5"
          role="group"
          aria-label="Layout consolle"
        >
          {(['2', '4'] as const).map((layout) => {
            const active = deckLayout === layout;
            return (
              <button
                key={layout}
                type="button"
                onClick={() => setDeckLayout(layout)}
                title={layout === '2' ? 'Layout 2-DECK PRO' : 'Layout 4-DECK PRO (Deck 1 verde · Deck 2 rosso · Deck 3 ambra · Deck 4 ciano)'}
                aria-pressed={active}
                className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-wider transition ${
                  active ? 'bg-decka on-accent' : 'text-white/50 hover:bg-white/10 hover:text-white'
                }`}
              >
                {layout}-DECK
              </button>
            );
          })}
        </div>

        {/* Selettore piatto VINILE | MODERNO */}
        <div className="ml-1 flex shrink-0 items-center gap-0.5 rounded-md border border-white/10 bg-black/30 p-0.5" role="group" aria-label="Modalità piatto DJ">
          <button
            type="button"
            onClick={() => setPlatterMode('vinile')}
            aria-pressed={platterMode === 'vinile'}
            className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider transition ${platterMode === 'vinile' ? 'bg-decka on-accent' : 'text-white/50 hover:bg-white/10 hover:text-white'}`}
          >
            VINILE
          </button>
          <button
            type="button"
            onClick={() => setPlatterMode('moderno')}
            aria-pressed={platterMode === 'moderno'}
            className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider transition ${platterMode === 'moderno' ? 'bg-decka on-accent' : 'text-white/50 hover:bg-white/10 hover:text-white'}`}
          >
            MODERNO
          </button>
        </div>
      </nav>

      <div className="flex-1" />

      {/* VJ rapido (visibile su mobile dove la nav e nascosta) */}
      <button
        type="button"
        onClick={() => setView('vj')}
        title="VJ Mode"
        className="rounded-md bg-white/5 px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-white/65 transition hover:bg-white/10 hover:text-white md:hidden"
      >
        VJ
      </button>

      {/* Selettore TEMA (4 skin) */}
      <div className="relative shrink-0">
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => {
            setLoadMenuOpen(false);
            setFxMenuOpen(false);
            setThemeMenuOpen((open) => !open);
          }}
          title={`Tema: ${currentTheme.label}`}
          aria-label="Seleziona tema"
          aria-expanded={themeMenuOpen}
          className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-1.5 py-1.5 text-[10px] font-bold tracking-wider text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
            style={{ background: `linear-gradient(135deg, ${currentTheme.swatch[0]}, ${currentTheme.swatch[1]})` }}
          />
          <span className="hidden lg:inline">{currentTheme.short}</span>
          <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>

        {themeMenuOpen && (
          <div
            className="absolute right-0 top-full z-50 mt-1 w-48 overflow-hidden rounded-lg border border-white/10 bg-ink-800 p-1 shadow-xl"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <div className="label-micro px-2 py-1">TEMA CONSOLE</div>
            {THEMES.map((item) => {
              const active = item.id === theme;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTheme(item.id);
                    setThemeMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[10px] font-bold tracking-wide transition ${
                    active ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span
                    className="flex h-4 w-6 shrink-0 items-center justify-center rounded border border-white/15"
                    style={{ background: `linear-gradient(135deg, ${item.swatch[0]}, ${item.swatch[1]})` }}
                  />
                  <span className="flex-1 truncate">{item.label}</span>
                  {active && (
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* AUTOMIX ON/OFF */}
      <button
        type="button"
        onClick={toggleAutomix}
        title="Automix playlist: avvia il brano successivo a fine traccia"
        aria-pressed={automix}
        className="flex shrink-0 items-center gap-1.5 rounded-md border px-1.5 py-1.5 text-[10px] font-bold tracking-wider transition"
        style={
          automix
            ? {
                background: 'color-mix(in srgb, rgb(var(--neon-green)) 16%, transparent)',
                borderColor: 'rgb(var(--neon-green) / 0.7)',
                color: 'rgb(var(--neon-green))',
                boxShadow: '0 0 12px -4px rgb(var(--neon-green))',
              }
            : { borderColor: 'rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)' }
        }
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${automix ? 'animate-pulse bg-neon-green' : 'bg-white/30'}`}
        />
        <span className="hidden lg:inline">AUTOMIX</span>
        <span className="lg:hidden">AUTO</span>
        <span className={automix ? '' : 'text-white/40'}>{automix ? 'ON' : 'OFF'}</span>
      </button>

      {/* FX PIATTO: pannello bordo fluo + palette 8 colori */}
      <div className="relative shrink-0">
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => {
            setLoadMenuOpen(false);
            setThemeMenuOpen(false);
            setFxMenuOpen((open) => !open);
          }}
          title="FX PIATTO: bordo fluo e palette colori"
          aria-haspopup="dialog"
          aria-expanded={fxMenuOpen}
          className="flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-1.5 text-[10px] font-bold tracking-wider transition"
          style={
            fxMenuOpen || bordoFluoEnabled
              ? {
                  color: bordoFluoColor,
                  background: `color-mix(in srgb, ${bordoFluoColor} 12%, rgba(255,255,255,0.04))`,
                  borderColor: `color-mix(in srgb, ${bordoFluoColor} 55%, transparent)`,
                  boxShadow: `0 0 12px -5px ${bordoFluoColor}`,
                }
              : { borderColor: 'rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)' }
          }
        >
          <BoltIcon size={11} />
          <span className="whitespace-nowrap">FX PIATTO</span>
          <svg
            width="8"
            height="8"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            aria-hidden="true"
            className={`shrink-0 transition-transform ${fxMenuOpen ? 'rotate-180' : ''}`}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>

        {fxMenuOpen && (
          <>
            {/* Etichetta stato per screen reader / test */}
            <span className="sr-only" data-fx-piatto-state={bordoFluoMode}>
              {bordoFluoEnabled ? 'BORDO FLUO ON' : 'BORDO FLUO OFF'}
            </span>
            <FxPiattoPanel />
          </>
        )}
      </div>

      {/* REC live sul master */}
      <button
        type="button"
        onClick={toggleRecording}
        title={recording ? 'Ferma registrazione e scarica il mix' : 'Registra il mix master'}
        aria-pressed={recording}
        className="flex shrink-0 items-center gap-1.5 rounded-md border px-1.5 py-1.5 text-[10px] font-bold tracking-wider transition"
        style={
          recording
            ? {
                background: 'rgb(var(--neon-red))',
                borderColor: 'rgb(var(--neon-red))',
                color: '#ffffff',
                boxShadow: '0 0 14px -3px rgb(var(--neon-red))',
              }
            : { borderColor: 'rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)' }
        }
      >
        <span className={`relative flex h-2 w-2 items-center justify-center`}>
          <span
            className={`h-2 w-2 rounded-full ${
              recording ? 'animate-pulse bg-white' : 'bg-neon-red'
            }`}
          />
        </span>
        <span className={recording ? '' : 'text-white/65'}>REC</span>
        {recording && <span className="readout text-[10px] font-normal tabular-nums">{formatRecTime(recordingSeconds)}</span>}
      </button>

      {/* Indicatore MASTER */}
      <div className="hidden items-center gap-2 lg:flex">
        <span className="label-micro">MASTER</span>
        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/10 xl:w-24">
          <div
            ref={meterRef}
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-neon-green via-neon-amber to-neon-red"
            style={{ transform: 'scaleX(0.02)' }}
          />
        </div>
        <span className="readout w-8 text-right text-[10px] text-white/60">{Math.round(masterVolume)}</span>
      </div>

      {/* Carica brani / cartelle */}
      <div className="relative shrink-0">
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => {
            setThemeMenuOpen(false);
            setFxMenuOpen(false);
            setLoadMenuOpen((open) => !open);
          }}
          className="flex items-center gap-1.5 rounded-md bg-decka px-2 py-1.5 text-[10px] font-bold tracking-wider on-accent transition hover:brightness-110"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <span className="hidden lg:inline">CARICA</span>
        </button>

        {loadMenuOpen && (
          <div
            className="absolute right-0 top-full z-50 mt-1 w-44 overflow-hidden rounded-lg border border-white/10 bg-ink-800 shadow-xl"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <MenuItem
              onClick={() => {
                setLoadMenuOpen(false);
                fileInputRef.current?.click();
              }}
              icon="music"
              label="Carica brani…"
            />
            <MenuItem
              onClick={() => {
                setLoadMenuOpen(false);
                folderInputRef.current?.click();
              }}
              icon="folder"
              label="Carica cartella…"
            />
          </div>
        )}
      </div>

      {/* Input file nascosti */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.aac,.opus"
        multiple
        className="hidden"
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        className="hidden"
        {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = '';
        }}
      />
    </header>
  );
}

function MenuItem({ onClick, icon, label }: { onClick: () => void; icon: 'music' | 'folder'; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2 px-3 py-2 text-left text-[11px] text-white/80 transition hover:bg-white/10"
    >
      {icon === 'music' ? (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      ) : (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
      )}
      {label}
    </button>
  );
}

/** Marchio logo: rombo neon con onda audio. */
function LogoMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`relative flex shrink-0 items-center justify-center ${compact ? 'h-5 w-5' : 'h-7 w-7'}`}>
      <div
        className="absolute inset-0 rotate-45 rounded-[5px] border border-decka/60"
        style={{
          background:
            'linear-gradient(135deg, color-mix(in srgb, var(--deck-a) 25%, transparent), color-mix(in srgb, var(--deck-b) 15%, transparent))',
        }}
      />
      <svg width={compact ? 11 : 14} height={compact ? 11 : 14} viewBox="0 0 24 24" fill="none" stroke="var(--deck-a)" strokeWidth="2.5" strokeLinecap="round">
        <path d="M2 12h3l2-6 3 12 3-9 2 3h5" />
      </svg>
    </div>
  );
}
