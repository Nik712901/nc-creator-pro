import { useEffect, useState } from 'react';
import { Bluetooth, Cable, Headphones, Music2, RefreshCw, Wifi, WifiOff, X } from 'lucide-react';
import { cn } from '@/utils/cn';

interface AudioDeviceInfo {
  deviceId: string;
  label: string;
  kind: 'audiooutput' | 'audioinput';
}

type MidiStatus = 'unsupported' | 'idle' | 'detecting' | 'ready' | 'denied';

interface MidiInputInfo {
  id: string;
  name?: string;
  state?: string;
}

interface MidiMappingState {
  play: boolean;
  cue: boolean;
  crossfader: boolean;
  pitch: boolean;
}

type OfflineStatus = 'unknown' | 'checking' | 'ok' | 'error';

interface AudioModalProps {
  open: boolean;
  onClose: () => void;
}

const EMPTY_MAPPING: MidiMappingState = { play: true, cue: true, crossfader: true, pitch: true };

export default function AudioModal({ open, onClose }: AudioModalProps) {
  const [audioOutputs, setAudioOutputs] = useState<AudioDeviceInfo[]>([]);
  const [audioInputs, setAudioInputs] = useState<AudioDeviceInfo[]>([]);
  const [selectedOutputId, setSelectedOutputId] = useState('');
  const [cueSplitMono, setCueSplitMono] = useState(false);
  const [cueOutputId, setCueOutputId] = useState('');
  const [midiStatus, setMidiStatus] = useState<MidiStatus>('idle');
  const [midiInputs, setMidiInputs] = useState<MidiInputInfo[]>([]);
  const [midiMapping, setMidiMapping] = useState<MidiMappingState>(EMPTY_MAPPING);
  const [offlineStatus, setOfflineStatus] = useState<OfflineStatus>('unknown');
  const [cacheNames, setCacheNames] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const run = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (cancelled) return;
        const outputs: AudioDeviceInfo[] = [];
        const inputs: AudioDeviceInfo[] = [];
        for (const device of devices) {
          if (device.kind === 'audiooutput') {
            outputs.push({ deviceId: device.deviceId, label: device.label || 'Uscita audio', kind: 'audiooutput' });
          }
          if (device.kind === 'audioinput') {
            inputs.push({ deviceId: device.deviceId, label: device.label || 'Ingresso audio', kind: 'audioinput' });
          }
        }
        if (!cancelled) {
          setAudioOutputs(outputs);
          setAudioInputs(inputs);
        }
      } catch {
        if (!cancelled) {
          setAudioOutputs([]);
          setAudioInputs([]);
        }
      }
    };

    void run();
    const onDeviceChange = () => void run();
    window.addEventListener('devicechange', onDeviceChange);
    return () => {
      cancelled = true;
      window.removeEventListener('devicechange', onDeviceChange);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const run = async () => {
      try {
        const access = await navigator.requestMIDIAccess();
        if (cancelled) return;
        const inputs: MidiInputInfo[] = Object.values(access.inputs ?? {}).map((input) => ({
          id: input.id,
          name: input.name,
          state: input.state,
        }));
        if (!cancelled) {
          setMidiInputs(inputs);
          setMidiStatus('ready');
        }
      } catch {
        if (!cancelled) setMidiStatus('denied');
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const runOfflineCheck = async () => {
    try {
      const names = await caches.keys();
      setCacheNames(names);
      setOfflineStatus(names.length > 0 ? 'ok' : 'error');
    } catch {
      setOfflineStatus('error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Impostazioni audio e MIDI"
    >
      <div className="glass-panel-strong w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl border border-white/10 p-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Headphones size={16} className="text-spatial-cyan" />
            <h2 className="text-base font-bold text-white uppercase tracking-wider">Audio / MIDI</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/60 hover:text-white bg-white/5 hover:bg-white/10 transition-colors"
            aria-label="Chiudi impostazioni audio"
          >
            <X size={14} />
          </button>
        </div>

        {/* Uscita Audio Principale */}
        <section className="rounded-xl border border-white/10 bg-black/40 p-3 mb-3">
          <h3 className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-white/50 mb-2">
            <Music2 size={10} className="text-spatial-cyan" />
            Uscita Audio Principale · Master Out
          </h3>
          <select
            value={selectedOutputId}
            onChange={(e) => setSelectedOutputId(e.target.value)}
            className="w-full h-8 rounded-lg bg-black/60 border border-white/15 px-2 text-[10px] text-white outline-none focus:border-spatial-cyan/60"
            aria-label="Dispositivo Master Out"
          >
            <option value="">Uscita di sistema (auto)</option>
            {audioOutputs.map((device) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label}
              </option>
            ))}
          </select>
          {audioOutputs.length === 0 && (
            <p className="mt-1.5 text-[8px] text-white/30 font-mono">Nessun dispositivo audio collegato o permesso negato per i label.</p>
          )}
          {audioInputs.length > 0 && (
            <div className="mt-2 space-y-0.5">
              {audioInputs.map((device) => (
                <div key={device.deviceId} className="flex items-center gap-1 text-[8px] text-white/40 font-mono">
                  <span className="w-1 h-1 rounded-full bg-spatial-purple/70" />
                  IN · {device.label}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Uscita Preascolto Cuffia */}
        <section className="rounded-xl border border-white/10 bg-black/40 p-3 mb-3">
          <h3 className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-white/50 mb-2">
            <Cable size={10} className="text-spatial-purple" />
            Uscita Preascollo Cuffia · Cue Out
          </h3>
          <label className="flex items-center gap-2 mb-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={cueSplitMono}
              onChange={(e) => setCueSplitMono(e.target.checked)}
              className="accent-spatial-cyan"
              aria-label="Split Mono cue out"
            />
            <span className="text-[9px] text-white/60">Modalità Split Mono (Cuffia a sinistra / Master a destra)</span>
          </label>
          <select
            value={cueOutputId}
            onChange={(e) => setCueOutputId(e.target.value)}
            disabled={cueSplitMono}
            className="w-full h-8 rounded-lg bg-black/60 border border-white/15 px-2 text-[10px] text-white outline-none focus:border-spatial-purple/60 disabled:opacity-40"
            aria-label="Dispositivo Cue Out"
          >
            <option value="">Uscita di sistema (auto)</option>
            {audioOutputs.map((device) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label}
              </option>
            ))}
          </select>
        </section>

        {/* MIDI */}
        <section className="rounded-xl border border-white/10 bg-black/40 p-3 mb-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-white/50">
              <Bluetooth size={10} className="text-emerald-300" />
              Controller MIDI Esterni
            </h3>
            <button
              type="button"
              onClick={() => setMidiStatus((prev) => (prev === 'detecting' ? 'idle' : 'detecting'))}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[7px] font-bold uppercase tracking-wider text-emerald-200 border border-emerald-400/40 bg-emerald-500/10 hover:bg-emerald-500/20 active:scale-95 transition-all"
              aria-label="Cerca controller MIDI"
            >
              <RefreshCw size={8} className={midiStatus === 'detecting' ? 'animate-spin' : ''} />
              {midiStatus === 'detecting' ? 'RICERCA…' : 'Cerca MIDI'}
            </button>
          </div>
          {midiStatus === 'unsupported' && (
            <p className="text-[8px] text-white/35 font-mono">Web MIDI API non supportata da questo browser.</p>
          )}
          {midiStatus === 'denied' && (
            <p className="text-[8px] text-amber-300/70 font-mono">Permesso MIDI negato o nessun controller collegato.</p>
          )}
          {midiStatus === 'ready' && (
            <div className="space-y-1.5">
              {midiInputs.length === 0 && (
                <p className="text-[8px] text-white/35 font-mono">Nessun controller MIDI collegato.</p>
              )}
              {midiInputs.map((input) => (
                <div key={input.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5">
                  <span className="text-[9px] text-white/70 truncate">{input.name ?? `MIDI ${input.id}`}</span>
                  <span className="flex items-center gap-1 shrink-0">
                    {(['play', 'cue', 'crossfader', 'pitch'] as const).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setMidiMapping((prev) => ({ ...prev, [key]: !prev[key] }))}
                        className={cn(
                          'px-1.5 py-0.5 rounded text-[6px] font-bold uppercase tracking-wider border transition-all active:scale-95',
                          midiMapping[key] ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50' : 'text-white/40 border-white/10 bg-white/5',
                        )}
                        aria-pressed={midiMapping[key]}
                      >
                        {key}
                      </button>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Offline & Rete */}
        <section className="rounded-xl border border-white/10 bg-black/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-white/50">
              {offlineStatus === 'ok' ? <Wifi size={10} className="text-emerald-300" /> : <WifiOff size={10} className="text-amber-300" />}
              Stato Offline & Rete
            </h3>
            <button
              type="button"
              onClick={() => void runOfflineCheck()}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[7px] font-bold uppercase tracking-wider text-spatial-cyan border border-spatial-cyan/40 bg-spatial-cyan/10 hover:bg-spatial-cyan/20 active:scale-95 transition-all"
              aria-label="Verifica cache offline"
            >
              <RefreshCw size={8} />
              Verifica Cache Offline
            </button>
          </div>
          <p className="mt-1.5 text-[8px] text-white/35 font-mono">
            {offlineStatus === 'checking'
              ? 'STATO: VERIFICA…'
              : offlineStatus === 'ok'
                ? `STATO: ONLINE · CACHE ${cacheNames.length} ASSET COMPLETI`
                : offlineStatus === 'error'
                  ? 'STATO: CACHE NON VERIFICATA · RIVISITARE DOPO LA BUILD'
                  : "STATO: NON VERIFICATA - AVVIARE L'APP E RIPROVARE."}
          </p>
        </section>
      </div>
    </div>
  );
}
