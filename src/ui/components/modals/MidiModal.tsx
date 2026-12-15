import { Cable, Plug, RefreshCw } from 'lucide-react';
import ModalShell from '@/ui/components/ModalShell';
import { useConsole } from '@/ui/store/ConsoleContext';

const MIDI_MAPPING: Array<{ input: string; action: string }> = [
  { input: 'Note 36 / 40', action: 'Play / Pausa Deck A / B' },
  { input: 'Note 37 / 41', action: 'CUE Deck A / B' },
  { input: 'Note 38 / 42', action: 'SYNC Deck A / B' },
  { input: 'Note 39 / 43', action: 'Loop on/off Deck A / B' },
  { input: 'Note 48–55', action: 'Hot Cue 1–8 Deck A' },
  { input: 'Note 56–63', action: 'Hot Cue 1–8 Deck B' },
  { input: 'CC 16', action: 'Crossfader' },
  { input: 'CC 0 / 1', action: 'Volume Deck A / B' },
  { input: 'CC 7', action: 'Volume Master' },
  { input: 'CC 8 / 9', action: 'Pitch Deck A / B' },
];

export default function MidiModal() {
  const { closeModal, midi } = useConsole();
  const { supported, enabled, devices, error, logs, connect, disconnect } = midi;

  return (
    <ModalShell
      title="MIDI"
      subtitle="Controller esterni via Web MIDI"
      icon={<Cable size={18} />}
      onClose={closeModal}
      wide
    >
      <div className="midi-status">
        <div className="midi-status__info">
          <span className={`pill ${enabled ? 'pill--ok' : supported ? 'pill--idle' : 'pill--warn'}`}>
            {enabled ? 'MIDI ATTIVO' : supported ? 'PRONTO' : 'NON SUPPORTATO'}
          </span>
          <span className="midi-hint">
            {enabled
              ? `${devices.length} ${devices.length === 1 ? 'dispositivo rilevato' : 'dispositivi rilevati'}`
              : supported
                ? 'Collega un controller e abilita l\'accesso MIDI del browser.'
                : 'Web MIDI richiede Chrome, Edge o Opera.'}
          </span>
        </div>
        {enabled ? (
          <button type="button" className="ghost-btn" onClick={disconnect}>
            Disconnetti
          </button>
        ) : (
          <button type="button" className="primary-btn" onClick={() => void connect()} disabled={!supported}>
            <Plug size={14} /> Connetti MIDI
          </button>
        )}
      </div>

      {error && <div className="midi-error">{error}</div>}

      <div className="midi-columns">
        <div className="midi-panel">
          <h3>Dispositivi</h3>
          {enabled && devices.length === 0 ? (
            <p className="muted">Nessun controller MIDI connesso. Collega un dispositivo USB/Bluetooth.</p>
          ) : !enabled ? (
            <p className="muted">Premi «Connetti MIDI» per autorizzare l'accesso ai dispositivi.</p>
          ) : (
            <ul className="midi-devices">
              {devices.map((device) => (
                <li key={device.id} className={device.state === 'connected' ? 'is-online' : ''}>
                  <span>
                    <strong>{device.name}</strong>
                    <small>{device.manufacturer}</small>
                  </span>
                  <span className="midi-device-state">{device.state === 'connected' ? 'online' : 'offline'}</span>
                </li>
              ))}
            </ul>
          )}

          <h3 className="midi-log-title">
            <RefreshCw size={12} /> Attività recente
          </h3>
          <div className="midi-log">
            {logs.length === 0 ? (
              <span className="muted">In attesa di messaggi MIDI…</span>
            ) : (
              logs.slice(0, 8).map((entry) => (
                <div key={entry.id} className="midi-log__row">
                  <span>{entry.time}</span>
                  <code>{entry.text}</code>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="midi-panel">
          <h3>Mapping predefinito</h3>
          <div className="midi-map">
            {MIDI_MAPPING.map((row) => (
              <div key={row.input} className="midi-map__row">
                <code>{row.input}</code>
                <span>{row.action}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
