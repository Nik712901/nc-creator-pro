import { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import ModalShell from '@/ui/components/ModalShell';
import HorizontalSlider from '@/ui/components/controls/HorizontalSlider';
import { useConsole } from '@/ui/store/ConsoleContext';
import { VOICE_PRESETS, getLiveVocalFx, type VoicePresetId, type VocalSnapshot } from '@/engine/LiveVocalFx';

const EMPTY_SNAPSHOT: VocalSnapshot = {
  running: false,
  level: 0,
  detectedMidi: null,
  detectedNote: null,
  detectedFreq: null,
  targetNote: null,
  cents: 0,
  preset: 'natural',
};

export default function KaraokeModal() {
  const { closeModal, engine } = useConsole();
  const vocal = useMemo(() => getLiveVocalFx(engine), [engine]);
  const [snapshot, setSnapshot] = useState<VocalSnapshot>(EMPTY_SNAPSHOT);
  const [preset, setPresetState] = useState<VoicePresetId>('natural');
  const [delay, setDelay] = useState(0.2);
  const [reverb, setReverb] = useState(0.25);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const timer = window.setInterval(() => {
      if (mountedRef.current) setSnapshot(vocal.getSnapshot());
    }, 160);
    return () => {
      mountedRef.current = false;
      window.clearInterval(timer);
      vocal.stop();
    };
  }, [vocal]);

  const toggleMic = async () => {
    if (snapshot.running) {
      vocal.stop();
      setSnapshot(vocal.getSnapshot());
      setError(null);
      return;
    }
    setBusy(true);
    setError(null);
    const ok = await vocal.start();
    if (!mountedRef.current) return;
    setBusy(false);
    if (!ok) {
      const snap = vocal.getSnapshot();
      setError('Microfono non disponibile o permesso negato dal browser.');
      setSnapshot(snap);
      return;
    }
    vocal.setPreset(preset);
    vocal.setDelay(delay);
    vocal.setReverb(reverb);
    setSnapshot(vocal.getSnapshot());
  };

  const selectPreset = (id: VoicePresetId) => {
    setPresetState(id);
    vocal.setPreset(id);
    const found = VOICE_PRESETS.find((item) => item.id === id);
    if (found) {
      setDelay(found.delay);
      setReverb(found.reverb);
      vocal.setDelay(found.delay);
      vocal.setReverb(found.reverb);
    }
  };

  return (
    <ModalShell
      title="Karaoke Pro"
      subtitle="Voce dal vivo con preset, delay e riverbero"
      icon={<Mic size={18} />}
      onClose={closeModal}
      wide
    >
      <div className="karaoke-top">
        <div className="karaoke-mic">
          <button
            type="button"
            className={`mic-btn ${snapshot.running ? 'is-on' : ''}`}
            onClick={() => void toggleMic()}
            disabled={busy}
          >
            {snapshot.running ? <Mic size={18} /> : <MicOff size={18} />}
            <span>{busy ? 'Attivazione…' : snapshot.running ? 'Microfono attivo' : 'Attiva microfono'}</span>
          </button>
          <div className="karaoke-meter" aria-hidden>
            <div className="karaoke-meter__fill" style={{ width: `${Math.min(100, Math.round(snapshot.level * 140))}%` }} />
          </div>
          <div className="karaoke-notes">
            <span>
              Rilevata <strong>{snapshot.detectedNote ?? '—'}</strong>
            </span>
            <span>
              Target <strong>{snapshot.targetNote ?? '—'}</strong>
            </span>
            <span>
              Intonazione <strong>{snapshot.detectedNote ? `${snapshot.cents > 0 ? '+' : ''}${snapshot.cents}¢` : '—'}</strong>
            </span>
          </div>
        </div>
        <div className="karaoke-fx">
          <div className="karaoke-fx__row">
            <span>Delay</span>
            <HorizontalSlider
              value={delay}
              min={0}
              max={1}
              step={0.01}
              onChange={(value) => {
                setDelay(value);
                vocal.setDelay(value);
              }}
              color="var(--accent)"
              ariaLabel="Delay voce"
            />
            <span className="value-tag">{Math.round(delay * 100)}%</span>
          </div>
          <div className="karaoke-fx__row">
            <span>Riverbero</span>
            <HorizontalSlider
              value={reverb}
              min={0}
              max={1}
              step={0.01}
              onChange={(value) => {
                setReverb(value);
                vocal.setReverb(value);
              }}
              color="var(--accent)"
              ariaLabel="Riverbero voce"
            />
            <span className="value-tag">{Math.round(reverb * 100)}%</span>
          </div>
        </div>
      </div>

      {error && <div className="midi-error">{error}</div>}

      <div className="karaoke-presets">
        {VOICE_PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`voice-preset ${preset === item.id ? 'is-active' : ''}`}
            onClick={() => selectPreset(item.id)}
            aria-pressed={preset === item.id}
          >
            <span className="voice-preset__emoji">{item.emoji}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      <p className="modal-note">
        La voce viene elaborata in tempo reale dal motore Live Vocal FX e mixata sul master. Disattiva il microfono prima di chiudere.
      </p>
    </ModalShell>
  );
}
