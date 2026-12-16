import {
  Cable,
  Check,
  Gauge,
  Keyboard,
  LayoutDashboard,
  ListMusic,
  Mic,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useConsole } from '@/ui/store/ConsoleContext';
import { MODE_CARDS, THEME_OPTIONS, formatRecTime, type ConsoleMode } from '@/ui/types';
import { openDetachedModule, openKaraokeWindow } from '@/utils/detachedWindows';

const MODE_ICONS: Record<ConsoleMode, typeof Gauge> = {
  starter: Gauge,
  classic: SlidersHorizontal,
  studio: LayoutDashboard,
  automix: ListMusic,
};

export default function LogoMenu() {
  const {
    menuOpen,
    closeMenu,
    mode,
    setMode,
    theme,
    setTheme,
    recording,
    recElapsedMs,
    toggleRecording,
    openModal,
    midi,
  } = useConsole();

  const launchTastiera = () => {
    closeMenu();
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      openModal('tastiera');
      return;
    }
    const opened = openDetachedModule('piano');
    if (!opened) openModal('tastiera');
  };

  const launchKaraoke = () => {
    closeMenu();
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      openModal('karaoke');
      return;
    }
    const opened = openKaraokeWindow();
    if (!opened) openModal('karaoke');
  };

  return (
    <div className={`logo-menu-layer ${menuOpen ? 'is-open' : ''}`} aria-hidden={!menuOpen}>
      <div className="logo-menu-backdrop" onClick={closeMenu} />
      <section className="logo-menu" role="dialog" aria-modal="true" aria-label="Menu principale NC PRO">
        <div className="logo-menu__head">
          <div className="logo-menu__brand">
            <span className="logo-menu__mark">NC</span>
            <div>
              <h1>NC CREATOR PRO</h1>
              <p>Scegli la modalità di consolle e gli strumenti rapidi</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={closeMenu} aria-label="Chiudi menu">
            <X size={18} />
          </button>
        </div>

        <div className="mode-cards">
          {MODE_CARDS.map((card) => {
            const Icon = MODE_ICONS[card.id];
            const active = mode === card.id;
            return (
              <button
                key={card.id}
                type="button"
                className={`mode-card ${active ? 'is-active' : ''}`}
                style={{ ['--card-accent' as string]: card.accent }}
                onClick={() => setMode(card.id)}
                aria-pressed={active}
              >
                <span className="mode-card__glow" aria-hidden />
                <span className="mode-card__top">
                  <span className="mode-card__icon">
                    <Icon size={18} />
                  </span>
                  {active && (
                    <span className="mode-card__active">
                      <Check size={11} /> ATTIVA
                    </span>
                  )}
                </span>
                <span className="mode-card__label">{card.label}</span>
                <span className="mode-card__subtitle">{card.subtitle}</span>
                <span className="mode-card__hint">{card.hint}</span>
              </button>
            );
          })}
        </div>

        <div className="quick-toolbar">
          <div className="quick-actions">
            <button
              type="button"
              className={`quick-btn quick-btn--rec ${recording ? 'is-recording' : ''}`}
              onClick={() => void toggleRecording()}
              aria-pressed={recording}
              title="Registra il mix master in WAV"
            >
              <span className="rec-glyph" />
              <span>{recording ? `REC ${formatRecTime(recElapsedMs)}` : 'REC'}</span>
            </button>
            <button
              type="button"
              className="quick-btn"
              onClick={launchTastiera}
              title="Studio Tastiera: workstation synth in finestra dedicata"
            >
              <Keyboard size={15} />
              <span>Studio Tastiera</span>
            </button>
            <button
              type="button"
              className="quick-btn"
              onClick={launchKaraoke}
              title="Suite Karaoke Pro: player universale e regia cantanti"
            >
              <Mic size={15} />
              <span>Karaoke Pro</span>
            </button>
            <button
              type="button"
              className="quick-btn"
              onClick={() => openModal('settings')}
              title="Impostazioni UI"
            >
              <Settings size={15} />
              <span>Impostazioni</span>
            </button>
            <button
              type="button"
              className="quick-btn"
              onClick={() => openModal('midi')}
              title="Dispositivi e mapping MIDI"
            >
              <Cable size={15} />
              <span>MIDI</span>
              {midi.enabled && <i className="quick-dot" />}
            </button>
          </div>

          <div className="theme-picker" role="group" aria-label="Multi-Tema">
            <span className="theme-picker__label">TEMA</span>
            <div className="theme-picker__list">
              {THEME_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`theme-chip ${theme === option.id ? 'is-active' : ''}`}
                  onClick={() => setTheme(option.id)}
                  aria-pressed={theme === option.id}
                  title={option.label}
                >
                  <span
                    className="theme-chip__swatch"
                    style={{ background: `linear-gradient(135deg, ${option.swatch[0]} 0 50%, ${option.swatch[1]} 50% 100%)` }}
                  />
                  <span className="theme-chip__name">{option.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
