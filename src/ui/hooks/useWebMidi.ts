import { useCallback, useEffect, useRef, useState } from 'react';

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  state: 'connected' | 'disconnected';
}

export interface MidiLogEntry {
  id: number;
  time: string;
  text: string;
}

export interface WebMidiState {
  supported: boolean;
  enabled: boolean;
  devices: MidiDeviceInfo[];
  error: string | null;
  logs: MidiLogEntry[];
  connect: () => Promise<void>;
  disconnect: () => void;
}

function describeMessage(bytes: Uint8Array): string {
  if (bytes.length === 0) return '—';
  const status = bytes[0] & 0xf0;
  const d1 = bytes[1] ?? 0;
  const d2 = bytes[2] ?? 0;
  const channel = (bytes[0] & 0x0f) + 1;
  if (status === 0x90) return d2 > 0 ? `Note On  ${d1} · vel ${d2} · ch ${channel}` : `Note Off ${d1} · ch ${channel}`;
  if (status === 0x80) return `Note Off ${d1} · ch ${channel}`;
  if (status === 0xb0) return `CC ${d1} · ${d2} · ch ${channel}`;
  if (status === 0xe0) {
    const value = (d2 << 7) | d1;
    return `Pitch Bend ${value - 8192} · ch ${channel}`;
  }
  return `MIDI ${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ')}`;
}

/**
 * Hook Web MIDI reale: richiede l'accesso, tiene traccia dei dispositivi
 * connessi/scollegati, logga gli ultimi messaggi e inoltra i byte grezzi.
 */
export function useWebMidi(onMessage: (data: Uint8Array) => void): WebMidiState {
  const supported = typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;
  const [enabled, setEnabled] = useState(false);
  const [devices, setDevices] = useState<MidiDeviceInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<MidiLogEntry[]>([]);

  const accessRef = useRef<MIDIAccess | null>(null);
  const handlerRef = useRef(onMessage);
  handlerRef.current = onMessage;
  const logIdRef = useRef(0);

  const refreshDevices = useCallback((access: MIDIAccess) => {
    const list: MidiDeviceInfo[] = [];
    access.inputs.forEach((input) => {
      list.push({
        id: input.id,
        name: input.name ?? 'Dispositivo MIDI',
        manufacturer: input.manufacturer ?? 'Sconosciuta',
        state: input.state === 'connected' ? 'connected' : 'disconnected',
      });
    });
    setDevices(list);
  }, []);

  const attachInputs = useCallback((access: MIDIAccess) => {
    access.inputs.forEach((input) => {
      input.onmidimessage = (event: MIDIMessageEvent) => {
        const raw = event.data;
        if (!raw || raw.length === 0) return;
        const bytes = new Uint8Array(raw);
        const entry: MidiLogEntry = {
          id: (logIdRef.current += 1),
          time: new Date().toLocaleTimeString('it-IT', { hour12: false }),
          text: describeMessage(bytes),
        };
        setLogs((prev) => [entry, ...prev].slice(0, 24));
        handlerRef.current(bytes);
      };
    });
  }, []);

  const connect = useCallback(async () => {
    if (!supported) {
      setError('Web MIDI non supportato da questo browser. Usa Chrome, Edge o Opera.');
      return;
    }
    setError(null);
    try {
      const access = await navigator.requestMIDIAccess({ sysex: false });
      accessRef.current = access;
      access.onstatechange = () => {
        attachInputs(access);
        refreshDevices(access);
      };
      attachInputs(access);
      refreshDevices(access);
      setEnabled(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(
        message.includes('Permission') || message.includes('NotAllowed')
          ? 'Permesso MIDI negato dal browser.'
          : `Accesso MIDI non riuscito: ${message}`,
      );
      setEnabled(false);
    }
  }, [attachInputs, refreshDevices, supported]);

  const disconnect = useCallback(() => {
    const access = accessRef.current;
    if (access) {
      access.onstatechange = null;
      access.inputs.forEach((input) => {
        input.onmidimessage = null;
      });
    }
    accessRef.current = null;
    setDevices([]);
    setEnabled(false);
  }, []);

  useEffect(() => {
    return () => {
      const access = accessRef.current;
      if (access) {
        access.onstatechange = null;
        access.inputs.forEach((input) => {
          input.onmidimessage = null;
        });
      }
    };
  }, []);

  return { supported, enabled, devices, error, logs, connect, disconnect };
}
