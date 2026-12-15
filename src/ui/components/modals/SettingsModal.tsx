import { Settings, Volume2 } from 'lucide-react';
import ModalShell from '@/ui/components/ModalShell';
import HorizontalSlider from '@/ui/components/controls/HorizontalSlider';
import { useConsole } from '@/ui/store/ConsoleContext';
import { THEME_OPTIONS } from '@/ui/types';

export default function SettingsModal() {
  const { closeModal, theme, setTheme, masterVolume, setMasterVolume, pushToast } = useConsole();

  return (
    <ModalShell
      title="Impostazioni"
      subtitle="Tema, volume master e comportamento della consolle"
      icon={<Settings size={18} />}
      onClose={closeModal}
    >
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
          <li>Trascina il vinile per lo scratch; tocca la copertina centrale per Play/Pausa.</li>
          <li>Doppio click su un fader per riportarlo al valore neutro.</li>
          <li>Tasto destro su un Hot Cue per cancellarlo.</li>
          <li>Il tasto <strong>Funzioni</strong> in basso a sinistra sul piatto apre Hot Cues, Pad X/Y, EQ ed Stems.</li>
          <li>Nella modalità Starter il tasto FX centrale apre il Pad X/Y al posto dei piatti.</li>
        </ul>
      </div>

      <div className="settings-footer">
        <span>NC CREATOR PRO · Fase 1 Core Console</span>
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
