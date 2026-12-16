import { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { useConsole } from '@/ui/store/ConsoleContext';
import {
  getLiveVocalFx,
  type VoicePresetId,
  type VocalSnapshot,
} from '@/engine/LiveVocalFx';
import type { SamplerId } from '@/engine/Sampler';
import type { DeckSide } from '@/ui/types';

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

const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const VOICE_CHANGERS: Array<{ id: string; label: string; preset: VoicePresetId }> = [
  { id: 'deep', label: 'Deep', preset: 'male' },
  { id: 'chipmunk', label: 'Chipmunk', preset: 'chipmunk' },
  { id: 'robot', label: 'Robot', preset: 'robot' },
  { id: 'radio', label: 'Radio', preset: 'radio' },
  { id: 'megaphone', label: 'Megaphone', preset: 'megaphone' },
];

const VOCAL_PADS: Array<{ id: SamplerId; label: string; color: string }> = [
  { id: 'voxChop', label: 'VOX CHOP', color: '#d9ff00' },
  { id: 'voxHey', label: 'HEY!', color: '#00ff66' },
  { id: 'voxYeah', label: 'YEAH!', color: '#ff2bd6' },
  { id: 'voxOh', label: 'OH!', color: '#38bdf8' },
  { id: 'voxUp', label: 'VOX UP', color: '#f59e0b' },
  { id: 'voxDown', label: 'VOX DOWN', color: '#a78bfa' },
  { id: 'vox', label: 'VOX', color: '#fb7185' },
  { id: 'riser', label: 'RISER', color: '#22d3ee' },
  { id: 'choirAngelic', label: 'ANGELIC CHOIR', color: '#f2ff00' },
  { id: 'tranceDiva', label: 'TRANCE DIVA', color: '#ff5ad1' },
  { id: 'etherealPad', label: 'ETHEREAL PAD', color: '#67e8f9' },
];

export default function VocalFxPanel({ side }: { side: DeckSide }) {
  const { engine, playSampler } = useConsole();
  const vocal = useMemo(() => getLiveVocalFx(engine), [engine]);
  const [snapshot, setSnapshot] = useState<VocalSnapshot>(EMPTY_SNAPSHOT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gain, setGain] = useState(72);
  const [monitor, setMonitor] = useState(true);
  const [autoTune, setAutoTune] = useState(true);
  const [strength, setStrength] = useState(90);
  const [keyRoot, setKeyRoot] = useState('A');
  const [scaleMode, setScaleMode] = useState<'major' | 'minor'>('minor');
  const [preset, setPreset] = useState<VoicePresetId>('natural');
  const [hitPad, setHitPad] = useState<SamplerId | null>(null);
  const mountedRef = useRef(true);
  const hitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    const timer = window.setInterval(() => {
      if (mountedRef.current) setSnapshot(vocal.getSnapshot());
    }, 140);
    vocal.setDelay(22);
    vocal.setReverb(26);
    vocal.setInputLevel(gain);
    vocal.setMonitor(monitor);
    vocal.setAutoTune(autoTune);
    vocal.setAutoTuneStrength(strength / 100);
    vocal.setScale(scaleMode === 'minor' ? `${keyRoot}m` : keyRoot);
    return () => {
      mountedRef.current = false;
      window.clearInterval(timer);
      if (hitTimerRef.current !== null) window.clearTimeout(hitTimerRef.current);
      vocal.stop();
    };
    // I parametri vengono riallineati tramite gli effetti dedicati qui sotto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vocal]);

  useEffect(() => {
    vocal.setInputLevel(gain);
  }, [vocal, gain]);

  useEffect(() => {
    vocal.setMonitor(monitor);
  }, [vocal, monitor]);

  useEffect(() => {
    vocal.setAutoTune(autoTune);
  }, [vocal, autoTune]);

  useEffect(() => {
    vocal.setAutoTuneStrength(strength / 100);
  }, [vocal, strength]);

  useEffect(() => {
    vocal.setScale(scaleMode === 'minor' ? `${keyRoot}m` : keyRoot);
  }, [vocal, keyRoot, scaleMode]);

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
      setError(vocal.error ?? 'Microfono non disponibile o permesso negato.');
      setSnapshot(vocal.getSnapshot());
      return;
    }
    vocal.setPreset(preset);
    vocal.setInputLevel(gain);
    vocal.setMonitor(monitor);
    vocal.setAutoTune(autoTune);
    vocal.setAutoTuneStrength(strength / 100);
    vocal.setScale(scaleMode === 'minor' ? `${keyRoot}m` : keyRoot);
    setSnapshot(vocal.getSnapshot());
  };

  const pickChanger = (item: (typeof VOICE_CHANGERS)[number]) => {
    setPreset(item.preset);
    vocal.setPreset(item.preset);
  };

  const triggerPad = (pad: (typeof VOCAL_PADS)[number]) => {
    playSampler(pad.id);
    setHitPad(pad.id);
    if (hitTimerRef.current !== null) window.clearTimeout(hitTimerRef.current);
    hitTimerRef.current = window.setTimeout(() => setHitPad(null), 200);
  };

  return (
    <div className="vocal-panel">
      <div className="vocal-row vocal-row--mic">
        <button
          type="button"
          className={`vocal-mic-btn ${snapshot.running ? 'is-on' : ''}`}
          onClick={() => void toggleMic()}
          disabled={busy}
          title="Microfono live del deck"
        >
          {snapshot.running ? <Mic size={13} /> : <MicOff size={13} />}
          <span>{busy ? 'Attivo…' : snapshot.running ? 'MIC LIVE' : 'Microfono Live'}</span>
        </button>
        <div className="vocal-meter" aria-hidden>
          <div
            className="vocal-meter__fill"
            style={{ width: `${Math.min(100, Math.round(snapshot.level * 150))}%` }}
          />
        </div>
        <label className="vocal-control">
          <span>Gain</span>
          <input
            type="range"
            className="nc-range"
            min={0}
            max={100}
            value={gain}
            onChange={(event) => setGain(Number(event.target.value))}
            aria-label={`Gain microfono Deck ${side}`}
          />
          <em>{gain}%</em>
        </label>
        <button
          type="button"
          className={`vocal-chip ${monitor ? 'is-active' : ''}`}
          onClick={() => setMonitor((value) => !value)}
          aria-pressed={monitor}
          title="Monitor voce sul master"
        >
          {monitor ? <Volume2 size={12} /> : <VolumeX size={12} />}
          <span>Monitor</span>
        </button>
      </div>

      <div className="vocal-row vocal-row--tune">
        <span className="vocal-section-label">
          <Sparkles size={12} /> Auto-Tune Pro
        </span>
        <button
          type="button"
          className={`vocal-chip ${autoTune ? 'is-active' : ''}`}
          onClick={() => setAutoTune((value) => !value)}
          aria-pressed={autoTune}
        >
          Auto-Tune {autoTune ? 'ON' : 'OFF'}
        </button>
        <label className="vocal-select">
          <span>Tonalità</span>
          <select value={keyRoot} onChange={(event) => setKeyRoot(event.target.value)} aria-label="Tonalità Auto-Tune">
            {KEYS.map((note) => (
              <option key={note} value={note}>
                {note}
              </option>
            ))}
          </select>
        </label>
        <label className="vocal-select">
          <span>Scala</span>
          <select
            value={scaleMode}
            onChange={(event) => setScaleMode(event.target.value as 'major' | 'minor')}
            aria-label="Scala Auto-Tune"
          >
            <option value="minor">Minore</option>
            <option value="major">Maggiore</option>
          </select>
        </label>
        <label className="vocal-control vocal-control--strength">
          <span>Forza</span>
          <input
            type="range"
            className="nc-range"
            min={0}
            max={100}
            value={strength}
            onChange={(event) => setStrength(Number(event.target.value))}
            aria-label="Forza Auto-Tune"
          />
          <em>{strength}%</em>
        </label>
        <span className="vocal-readout" title="Intonazione rilevata / target">
          {snapshot.running
            ? `${snapshot.detectedNote ?? '—'} → ${snapshot.targetNote ?? '—'} · ${
                snapshot.detectedNote ? `${snapshot.cents > 0 ? '+' : ''}${snapshot.cents}¢` : '—'
              }`
            : 'Microfono spento'}
        </span>
      </div>

      {error && <div className="vocal-error">{error}</div>}

      <div className="vocal-row vocal-row--changer">
        <span className="vocal-section-label">Voice Changer</span>
        {VOICE_CHANGERS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`vocal-chip ${preset === item.preset ? 'is-active' : ''}`}
            onClick={() => pickChanger(item)}
            aria-pressed={preset === item.preset}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="vocal-pads-wrap">
        <span className="vocal-section-label">Pad Vocali 1-Touch</span>
        <div className="vocal-pads">
          {VOCAL_PADS.map((pad, index) => (
            <button
              key={pad.id}
              type="button"
              className={`vocal-pad ${hitPad === pad.id ? 'is-hit' : ''}`}
              style={{ ['--pad-color' as string]: pad.color }}
              onClick={() => triggerPad(pad)}
              aria-label={`Pad vocale ${pad.label}`}
            >
              <span className="vocal-pad__num">{index + 1}</span>
              <span className="vocal-pad__label">{pad.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
