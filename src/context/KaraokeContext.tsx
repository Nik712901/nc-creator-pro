/**
 * Contesto karaoke universale: playlist di brani (video/audio/MIDI locali +
 * link YouTube) condivisa tra rack compatto e vista a schermo intero.
 *
 *  - Formati locali: MP4, MKV, WEBM, MOV, AVI, M4V, MP3, WAV, FLAC, OGG,
 *    MID/MIDI/KAR (via URL.createObjectURL)
 *  - Testi: .LRC / .SRT / .TXT allegabili al brano corrente (i MIDI/KAR
 *    estraggono automaticamente i testi sincronizzati)
 *  - TV / schermo esterno: popup dedicato (#karaoke-tv) sincronizzato via
 *    BroadcastChannel('spatialdj-karaoke-tv')
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { parseYouTubeId, youTubeEmbedUrl } from '@/utils/youtube';
import { parseLyrics } from '@/utils/lyrics';
import { isMidiFileName, parseMidi, type ParsedMidi } from '@/utils/midi';
import type { LyricLine } from '@/types';

export type KaraokeMediaKind = 'video' | 'audio' | 'midi' | 'youtube';

export interface KaraokeItem {
  id: string;
  type: 'local' | 'youtube';
  title: string;
  /** Object URL (local) o URL embed (youtube). */
  url: string;
  /** Tipo di media per il player. */
  mediaKind: KaraokeMediaKind;
  /** Nome file originale (per etichette formato). */
  fileName?: string;
  /** Durata in secondi (MIDI: dal parser; media: dal player). */
  duration?: number;
  /** Testi sincronizzati (LRC/SRT/TXT allegati oppure dal MIDI). */
  lyrics: LyricLine[];
  lyricsName?: string;
  /** Dati MIDI parsati (solo mediaKind === 'midi'). */
  midi?: ParsedMidi;
  addedAt: number;
}

/** Stato pubblicato dal player principale verso la finestra TV. */
export interface KaraokeTVState {
  title: string;
  mediaKind: KaraokeMediaKind | null;
  /** URL del media locale (per riproduzione sul TV). */
  mediaUrl?: string;
  /** URL embed YouTube (solo informativo). */
  youtubeUrl?: string;
  lyrics: LyricLine[];
  time: number;
  duration: number;
  playing: boolean;
  showLyrics: boolean;
  /** Scala testi giganti personalizzabile (0.6..3). */
  lyricScale: number;
  /** Velocità di scorrimento testi (0.5..2, default 1). */
  lyricSpeed?: number;
  /** Colore testi karaoke (NEON ACID / ORO / BIANCO). */
  lyricColor?: string;
  updatedAt: number;
}

interface KaraokeContextValue {
  items: KaraokeItem[];
  currentIndex: number;
  current: KaraokeItem | null;
  addLocalFile: (file: File) => Promise<boolean>;
  addYouTube: (input: string) => boolean;
  select: (index: number) => void;
  remove: (id: string) => void;
  attachLyrics: (files: FileList | File[]) => Promise<number>;
  /** Allega testi incollati/scritti (LRC, SRT o TXT) al brano corrente. */
  attachLyricsText: (text: string, name?: string) => Promise<number>;
  removeLyrics: (id: string) => void;
  reportDuration: (id: string, duration: number) => void;
  tvOpen: boolean;
  openTV: () => boolean;
  closeTV: () => void;
  publishTV: (state: Omit<KaraokeTVState, 'updatedAt'>) => void;
}

const KaraokeContext = createContext<KaraokeContextValue | null>(null);

let counter = 0;

const TV_CHANNEL = 'spatialdj-karaoke-tv';

const VIDEO_EXT = ['.mp4', '.mkv', '.webm', '.mov', '.avi', '.m4v'];
const AUDIO_EXT = ['.mp3', '.wav', '.flac', '.ogg', '.oga', '.m4a', '.aac', '.opus', '.aiff', '.aif'];
const MIDI_EXT = ['.mid', '.midi', '.kar', '.rmi'];

/** Classifica un file per il karaoke; null se non supportato. */
export function classifyKaraokeFile(file: File): 'video' | 'audio' | 'midi' | null {
  const lower = file.name.toLowerCase();
  if (MIDI_EXT.some((ext) => lower.endsWith(ext))) return 'midi';
  if (VIDEO_EXT.some((ext) => lower.endsWith(ext))) return 'video';
  if (AUDIO_EXT.some((ext) => lower.endsWith(ext))) return 'audio';
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  return null;
}

/** true se il file è un testo karaoke allegabile. */
export function isLyricsFile(file: File): boolean {
  return /\.(lrc|srt|txt)$/i.test(file.name);
}

export function KaraokeProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<KaraokeItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [tvOpen, setTvOpen] = useState(false);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;

  const channelRef = useRef<BroadcastChannel | null>(null);
  const lastTVStateRef = useRef<KaraokeTVState | null>(null);
  const tvWinRef = useRef<Window | null>(null);
  const tvPollRef = useRef<number | null>(null);

  /* ---------------- Canale TV ---------------- */
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(TV_CHANNEL);
    channelRef.current = channel;
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as { type?: string } | null;
      if (data?.type === 'hello' && lastTVStateRef.current) {
        try {
          channel.postMessage({ type: 'state', ...lastTVStateRef.current });
        } catch {
          // canale chiuso
        }
      }
    };
    return () => {
      channel.close();
      if (channelRef.current === channel) channelRef.current = null;
      if (tvPollRef.current !== null) {
        window.clearInterval(tvPollRef.current);
        tvPollRef.current = null;
      }
      try {
        tvWinRef.current?.close();
      } catch {
        // ignorato
      }
    };
  }, []);

  const openTV = useCallback((): boolean => {
    try {
      const url = new URL(window.location.href);
      url.hash = '#karaoke-tv';
      const popup = window.open(
        url.toString(),
        'SpatialDJ_KaraokeTV',
        'popup=yes,width=1280,height=760,menubar=no,toolbar=no,location=no,status=no',
      );
      if (!popup) return false;
      tvWinRef.current = popup;
      setTvOpen(true);
      if (tvPollRef.current !== null) window.clearInterval(tvPollRef.current);
      tvPollRef.current = window.setInterval(() => {
        if (!tvWinRef.current || tvWinRef.current.closed) {
          if (tvPollRef.current !== null) {
            window.clearInterval(tvPollRef.current);
            tvPollRef.current = null;
          }
          tvWinRef.current = null;
          setTvOpen(false);
        }
      }, 600);
      return true;
    } catch {
      return false;
    }
  }, []);

  const closeTV = useCallback(() => {
    if (tvPollRef.current !== null) {
      window.clearInterval(tvPollRef.current);
      tvPollRef.current = null;
    }
    try {
      tvWinRef.current?.close();
    } catch {
      // ignorato
    }
    tvWinRef.current = null;
    setTvOpen(false);
  }, []);

  const publishTV = useCallback((state: Omit<KaraokeTVState, 'updatedAt'>) => {
    const payload: KaraokeTVState = { ...state, updatedAt: Date.now() };
    lastTVStateRef.current = payload;
    try {
      channelRef.current?.postMessage({ type: 'state', ...payload });
    } catch {
      // canale non disponibile
    }
  }, []);

  /* ---------------- Aggiunta brani ---------------- */
  const addLocalFile = useCallback(async (file: File): Promise<boolean> => {
    const kind = classifyKaraokeFile(file);
    if (!kind) return false;
    const url = URL.createObjectURL(file);
    counter += 1;
    const id = `local-${counter}`;
    const item: KaraokeItem = {
      id,
      type: 'local',
      title: file.name.replace(/\.[^/.]+$/, '') || file.name,
      url,
      mediaKind: kind,
      fileName: file.name,
      lyrics: [],
      addedAt: Date.now(),
    };
    setItems((prev) => {
      const next = [...prev, item];
      if (next.length === 1) setCurrentIndex(0);
      return next;
    });

    if (kind === 'midi') {
      try {
        const buffer = await file.arrayBuffer();
        const parsed = parseMidi(buffer);
        setItems((prev) =>
          prev.map((entry) =>
            entry.id === id
              ? {
                  ...entry,
                  duration: parsed.duration,
                  lyrics: parsed.lyrics.length > 0 ? parsed.lyrics : entry.lyrics,
                  lyricsName: parsed.lyrics.length > 0 ? 'MIDI lyrics' : undefined,
                  midi: parsed,
                }
              : entry,
          ),
        );
      } catch {
        // MIDI non valido: il brano resta in lista ma non riproducibile.
        setItems((prev) => prev.map((entry) => (entry.id === id ? { ...entry, midi: undefined } : entry)));
      }
    }
    return true;
  }, []);

  const addYouTube = useCallback((input: string): boolean => {
    const id = parseYouTubeId(input);
    if (!id) return false;
    counter += 1;
    const item: KaraokeItem = {
      id: `yt-${id}-${counter}`,
      type: 'youtube',
      title: `YouTube · ${id}`,
      url: youTubeEmbedUrl(id),
      mediaKind: 'youtube',
      lyrics: [],
      addedAt: Date.now(),
    };
    setItems((prev) => {
      const next = [...prev, item];
      if (next.length === 1) setCurrentIndex(0);
      return next;
    });
    return true;
  }, []);

  const select = useCallback((index: number) => {
    setCurrentIndex(index);
  }, []);

  const remove = useCallback((id: string) => {
    setItems((prev) => {
      const index = prev.findIndex((item) => item.id === id);
      if (index < 0) return prev;
      const item = prev[index];
      if (item.type === 'local') {
        try {
          URL.revokeObjectURL(item.url);
        } catch {
          // gia revocato
        }
      }
      const next = prev.filter((entry) => entry.id !== id);
      setCurrentIndex((current) => {
        if (next.length === 0) return 0;
        return Math.min(current, next.length - 1);
      });
      return next;
    });
  }, []);

  /* ---------------- Testi ---------------- */
  const attachLyrics = useCallback(async (files: FileList | File[]): Promise<number> => {
    const list = Array.from(files);
    const item = itemsRef.current[currentIndexRef.current];
    if (!item || list.length === 0) return 0;
    const duration = item.duration && item.duration > 0 ? item.duration : item.midi?.duration ?? 180;
    let attached = 0;
    let lines: LyricLine[] = [];
    let name = '';
    for (const file of list) {
      if (!isLyricsFile(file)) continue;
      try {
        const text = await file.text();
        const parsed = parseLyrics(text, file.name, duration);
        if (parsed.length > 0) {
          lines = [...lines, ...parsed];
          name = file.name;
          attached += 1;
        }
      } catch {
        // file illeggibile
      }
    }
    if (attached > 0) {
      lines.sort((a, b) => a.time - b.time);
      const targetId = item.id;
      setItems((prev) =>
        prev.map((entry) => (entry.id === targetId ? { ...entry, lyrics: lines, lyricsName: name } : entry)),
      );
    }
    return attached;
  }, []);

  /** Allega testi scritti/incollati (LRC/SRT/TXT) al brano corrente. */
  const attachLyricsText = useCallback(async (text: string, name = 'Testo incollato'): Promise<number> => {
    const item = itemsRef.current[currentIndexRef.current];
    if (!item || !text.trim()) return 0;
    const duration = item.duration && item.duration > 0 ? item.duration : item.midi?.duration ?? 180;
    let lines: LyricLine[] = [];
    try {
      lines = parseLyrics(text, name, duration);
    } catch {
      return 0;
    }
    if (lines.length === 0) return 0;
    lines.sort((a, b) => a.time - b.time);
    const targetId = item.id;
    setItems((prev) =>
      prev.map((entry) =>
        entry.id === targetId ? { ...entry, lyrics: lines, lyricsName: name } : entry,
      ),
    );
    return lines.length;
  }, []);

  const removeLyrics = useCallback((id: string) => {
    setItems((prev) =>
      prev.map((entry) => (entry.id === id ? { ...entry, lyrics: [], lyricsName: undefined } : entry)),
    );
  }, []);

  const reportDuration = useCallback((id: string, duration: number) => {
    if (!Number.isFinite(duration) || duration <= 0) return;
    const rounded = Math.round(duration * 10) / 10;
    setItems((prev) => {
      const item = prev.find((entry) => entry.id === id);
      if (!item || Math.abs((item.duration ?? 0) - rounded) < 0.2) return prev;
      return prev.map((entry) => (entry.id === id ? { ...entry, duration: rounded } : entry));
    });
  }, []);

  const current = items[currentIndex] ?? null;

  const value = useMemo<KaraokeContextValue>(
    () => ({
      items,
      currentIndex,
      current,
      addLocalFile,
      addYouTube,
      select,
      remove,
      attachLyrics,
      attachLyricsText,
      removeLyrics,
      reportDuration,
      tvOpen,
      openTV,
      closeTV,
      publishTV,
    }),
    [
      items,
      currentIndex,
      current,
      addLocalFile,
      addYouTube,
      select,
      remove,
      attachLyrics,
      attachLyricsText,
      removeLyrics,
      reportDuration,
      tvOpen,
      openTV,
      closeTV,
      publishTV,
    ],
  );

  return <KaraokeContext.Provider value={value}>{children}</KaraokeContext.Provider>;
}

/** Hook di accesso al karaoke. */
export function useKaraoke(): KaraokeContextValue {
  const ctx = useContext(KaraokeContext);
  if (!ctx) throw new Error('useKaraoke deve essere usato dentro KaraokeProvider');
  return ctx;
}
