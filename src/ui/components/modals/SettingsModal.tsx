import { Settings, Volume2, Sparkles, Disc3, Maximize } from 'lucide-react';
import ModalShell from '@/ui/components/ModalShell';
import HorizontalSlider from '@/ui/components/controls/HorizontalSlider';
import { useConsole } from '@/ui/store/ConsoleContext';
import { DEFAULT_SIGNATURE_NAME, SIGNATURE_COLORS, THEME_OPTIONS, type DeckStyle } from '@/ui/types';
import { toggleAppFullscreen } from '@/utils/fullscreen';

const DECK_STYLES: Array<{ id: DeckStyle; label: string; hint: string }> = [
  { id: 'vinyl', label: 'Giradischi Vinile', hint: 'Piatto, solchi, stroboscopio e braccio vivo' },
  { id: 'cdj', label: 'CDJ Club Pro', hint: 'Jog nero spazzolato, display circolare e LED ring' },
];

export default function SettingsModal() {
  const {
    closeModal,
    theme,
    setTheme,
    masterVolume,
    setMasterVolume,
    pushToast,
    djSignature,
    setDjSignature,
    signatureColor,
    setSignatureColor,
    deckStyle,
    setDeckStyle,
  } = useConsole();

  return (
    <ModalShell
      title="Impostazioni"
      subtitle="Firma lusso, stile deck, tema, volume master e comportamento della consolle"
      icon={<Settings size={18} />}
      onClose={closeModal}
    >
      <div className="settings-section">
        <h3>
          <Sparkles size={14} /> Firma DJ / Producer
        </h3>
        <div className="settings-signature-row">
          <input
            type="text"
            className="settings-input"
            value={djSignature}
            maxLength={32}
            placeholder={DEFAULT_SIGNATURE_NAME}
            onChange={(event) => setDjSignature(event.target.value)}
            aria-label="Nome firma DJ Producer"
          />
          <button
            type="button"
            className="ghost-btn"
            onClick={() => setDjSignature(DEFAULT_SIGNATURE_NAME)}
          >
            Default
          </button>
        </div>
        <div className={`deck-signature settings-signature-preview deck-signature--${signatureColor}`}>
          <span className="deck-signature__plate">
            <span className="deck-signature__name">{djSignature.trim() || DEFAULT_SIGNATURE_NAME}</span>
          </span>
        </div>
        <div className="signature-color-grid">
          {SIGNATURE_COLORS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`signature-color-option ${signatureColor === option.id ? 'is-active' : ''}`}
              onClick={() => setSignatureColor(option.id)}
              aria-pressed={signatureColor === option.id}
            >
              <span
                className="signature-color-option__swatch"
                style={{
                  background: `linear-gradient(135deg, ${option.swatch[0]} 0 45%, ${option.swatch[1]} 55% 100%)`,
                }}
              />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="settings-section">
        <h3>
          <Disc3 size={14} /> Stile Deck
        </h3>
        <div className="deck-style-grid">
          {DECK_STYLES.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`deck-style-option ${deckStyle === option.id ? 'is-active' : ''}`}
              onClick={() => setDeckStyle(option.id)}
              aria-pressed={deckStyle === option.id}
            >
              <strong>{option.label}</strong>
              <small>{option.hint}</small>
            </button>
          ))}
        </div>
        <div className="settings-inline-actions">
          <button type="button" className="ghost-btn" onClick={() => void toggleAppFullscreen()}>
            <Maximize size={13} /> SCHERMO INTERO (F11)
          </button>
        </div>
      </div>

      <div className="settings-section">
        <h3>Multi-Tema</h3>
        <div className="theme-grid">
          {THEME_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`theme-option ${theme === option.id ? 'is-active' : ''}`}
              onClick={() => setTheme(option.id)}
              aria-pressed={theme === option.id}
            >
              <span
                className="theme-option__swatch"
                style={{
                  background: `linear-gradient(135deg, ${option.swatch[0]} 0 50%, ${option.swatch[1]} 50% 100%)`,
                }}
              />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="settings-section">
        <h3>
          <Volume2 size={14} /> Volume Master
        </h3>
        <div className="settings-volume">
          <HorizontalSlider
            value={masterVolume}
            min={0}
            max={100}
            onChange={setMasterVolume}
            color="var(--accent)"
            ariaLabel="Volume master"
            leftLabel="0"
            rightLabel="100"
          />
          <span className="settings-volume__value">{Math.round(masterVolume)}%</span>
        </div>
      </div>

      <div className="settings-section">
        <h3>Suggerimenti rapidi</h3>
        <ul className="tips-list">
          <li>Trascina il vinile o il jog CDJ per lo scratch reale avanti/indietro; tocca il centro per Play/Pausa.</li>
          <li>Il pulsante in alto cambia al volo stile deck Vinile ↔ CDJ Club Pro.</li>
          <li>Doppio click su un fader per riportarlo al valore neutro.</li>
          <li>Tasto destro su un Hot Cue per cancellarlo.</li>
          <li>Il tasto <strong>Funzioni</strong> in basso a sinistra sul piatto apre Hot Cues, Pad X/Y, EQ ed Stems.</li>
          <li>La scheda <strong>Vocal &amp; FX</strong> sul piatto attiva microfono, Auto-Tune, Voice Changer e Pad Vocali con coriste trance.</li>
          <li>Premi <strong>F11</strong> o SCHERMO INTERO per il fullscreen reale su desktop, Web e Android.</li>
        </ul>
      </div>

      <div className="settings-footer">
        <span>NC CREATOR PRO · Release finale</span>
        <button
          type="button"
          className="ghost-btn"
          onClick={() => {
            setMasterVolume(85);
            pushToast('Volume master riportato all\'85%', 'info');
          }}
        >
          Ripristina volume
        </button>
      </div>
    </ModalShell>
  );
}
