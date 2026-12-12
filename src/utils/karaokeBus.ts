export type KaraokeDeckKey = 'A' | 'B';

export interface KaraokeDeckSnapshot {
  deck: KaraokeDeckKey;
  title: string | null;
  bpm: number;
  isPlaying: boolean;
  isCue: boolean;
  position: number;
  duration: number;
  vocalMuted: boolean;
  harmonizer: boolean;
  micLevel: number;
  vocalDelay: number;
  vocalReverb: number;
}

export type KaraokeControl =
  | { control: 'key'; semitones: number }
  | { control: 'speed'; direction: 'up' | 'down' }
  | { control: 'vocalMute' }
  | { control: 'harmonizer'; value: boolean }
  | { control: 'cuePad'; index: number }
  | { control: 'mic'; value: number }
  | { control: 'delay'; value: number }
  | { control: 'reverb'; value: number };

export type KaraokeMessage =
  | { type: 'state'; decks: KaraokeDeckSnapshot[]; activeDeck: KaraokeDeckKey; masterTitle: string | null }
  | { type: 'media'; deck: KaraokeDeckKey; blob: Blob | null }
  | { type: 'command'; deck: KaraokeDeckKey; action: string }
  | { type: 'control'; deck: KaraokeDeckKey; payload: KaraokeControl };

const CHANNEL_NAME = 'nc-creator-pro-karaoke';

let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!channel) channel = new BroadcastChannel(CHANNEL_NAME);
  return channel;
}

/** Invia un messaggio alla finestra Karaoke (Web + Electron, stessa origine). */
export function postKaraoke(message: KaraokeMessage): void {
  try {
    getChannel()?.postMessage(message);
  } catch {
    // Canale non disponibile: nessun impatto sulla consolle.
  }
}

/** Ascolta i messaggi Karaoke; restituisce la funzione di cleanup. */
export function subscribeKaraoke(handler: (message: KaraokeMessage) => void): () => void {
  const ch = getChannel();
  if (!ch) return () => {};
  const listener = (event: MessageEvent<KaraokeMessage>) => handler(event.data);
  ch.addEventListener('message', listener);
  return () => ch.removeEventListener('message', listener);
}
