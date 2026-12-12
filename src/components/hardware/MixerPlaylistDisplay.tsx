import { useMemo, useRef, useState } from 'react';
import { ListMusic, Search, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { DeckKey, LibraryTrack } from '@/types';

const DECK_ACCENTS: Record<DeckKey, string> = {
  A: '#00f3ff',
  B: '#bc13fe',
  C: '#10b981',
  D: '#f59e0b',
};

interface MixerPlaylistDisplayProps {
  tracks: LibraryTrack[];
  /** Titoli attualmente caricati sui due deck (solo A/B). */
  loadedTitles?: Partial<Record<DeckKey, string | null>>;
  onLoadTrack: (deckKey: DeckKey, track: LibraryTrack) => void;
  onAddFiles?: (files: File[]) => void;
  targetDeck?: DeckKey;
  onTargetDeckChange?: (deckKey: DeckKey) => void;
  className?: string;
  /** Altezza massima dell'elenco (px). */
  listHeight?: number;
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Display orizzontale rialzato stile Pioneer XDJ-RX3, posizionato sopra i
 * comandi del mixer nella vista hardware. Include playlist integrata,
 * ricerca rapida e pulsanti LOAD A / LOAD B accanto a ogni brano.
 *
 * Regola ferrea: SOLO due deck (A e B).
 */
export default function MixerPlaylistDisplay({
  tracks,
  loadedTitles,
  onLoadTrack,
  onAddFiles,
  targetDeck = 'A',
  onTargetDeckChange,
  className,
  listHeight = 132,
}: MixerPlaylistDisplayProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter((track) =>
      [track.title, track.artist, track.key, String(track.bpm)].some((value) =>
        String(value).toLowerCase().includes(q),
      ),
    );
  }, [tracks, query]);

  const loadedA = loadedTitles?.A ?? null;
  const loadedB = loadedTitles?.B ?? null;

  const load = (deckKey: DeckKey, track: LibraryTrack) => {
    onTargetDeckChange?.(deckKey);
    onLoadTrack(deckKey, track);
  };

  return (
    <section
      data-testid="mixer-playlist-display"
      className={cn(
        'mixer-playlist-display relative flex min-h-0 flex-col overflow-hidden',
        className,
      )}
      aria-label="Display Playlist sopra il mixer"
    >
      {/* Cornice metallica rialzata */}
      <div className="mixer-playlist-bezel flex min-h-0 flex-1 flex-col">
        {/* Riga superiore: brand + ricerca rapida */}
        <div className="flex shrink-0 items-center gap-2 border-b border-cyan-300/15 px-2 py-1.5">
          <span className="flex shrink-0 items-center gap-1 text-[9px] font-black uppercase tracking-[0.18em] text-cyan-200">
            <ListMusic size={12} className="text-cyan-300" />
            Playlist
          </span>
          <div className="flex min-w-0 flex-1 items-center gap-1 rounded-md border border-cyan-300/25 bg-black/70 px-1.5 py-0.5">
            <Search size={11} className="shrink-0 text-cyan-300/80" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cerca brano, artista, BPM, key…"
              aria-label="Ricerca rapida playlist"
              className="min-w-0 flex-1 bg-transparent text-[10px] font-bold text-white/85 placeholder:text-white/30 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="shrink-0 text-white/45 hover:text-white"
                aria-label="Cancella ricerca"
              >
                <X size={10} />
              </button>
            )}
          </div>
          <span className="shrink-0 font-mono text-[8px] font-bold text-cyan-200/70">
            {filtered.length}/{tracks.length}
          </span>
        </div>

        {/* Intestazione tabella */}
        <div className="grid shrink-0 grid-cols-[20px_minmax(0,1.6fr)_minmax(0,1fr)_52px_44px_56px_104px] items-center gap-2 border-b border-white/10 bg-black/40 px-2 py-0.5 text-[7px] font-black uppercase tracking-[0.16em] text-white/35">
          <span>#</span>
          <span>Brano</span>
          <span>Artista</span>
          <span className="text-right">BPM</span>
          <span className="text-center">Key</span>
          <span className="text-right">Durata</span>
          <span className="text-center">Load</span>
        </div>

        {/* Elenco brani */}
        <div
          className="mixer-playlist-list min-h-0 flex-1 overflow-y-auto overflow-x-hidden"
          style={{ maxHeight: listHeight }}
          data-testid="mixer-playlist-list"
        >
          {filtered.length === 0 ? (
            <div className="flex h-full min-h-[68px] flex-col items-center justify-center gap-1 px-2 text-center">
              <span className="text-[9px] font-black uppercase tracking-widest text-white/35">
                {tracks.length === 0 ? 'Nessun brano in libreria' : 'Nessun risultato'}
              </span>
              {onAddFiles && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="rounded border border-cyan-300/40 bg-cyan-300/10 px-2 py-1 text-[8px] font-black uppercase tracking-wider text-cyan-200 active:scale-95"
                >
                  + Aggiungi brani
                </button>
              )}
            </div>
          ) : (
            filtered.map((track, index) => {
              const isA = Boolean(loadedA && track.title === loadedA);
              const isB = Boolean(loadedB && track.title === loadedB);
              return (
                <div
                  key={track.id}
                  data-playlist-row
                  className={cn(
                    'group grid grid-cols-[20px_minmax(0,1.6fr)_minmax(0,1fr)_52px_44px_56px_104px] items-center gap-2 border-b border-white/[0.04] px-2 py-[4px] transition-colors',
                    'hover:bg-cyan-300/10',
                    isA && 'bg-cyan-400/10',
                    isB && 'bg-fuchsia-400/10',
                  )}
                >
                  <span className="font-mono text-[9px] text-white/30">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="min-w-0 flex-1 truncate text-[11px] font-bold text-white/85"
                      title={`${track.title} — ${track.artist}`}
                    >
                      {track.title}
                    </span>
                    {isA && (
                      <span className="shrink-0 rounded-sm bg-cyan-400 px-1 text-[8px] font-black text-black">A</span>
                    )}
                    {isB && (
                      <span className="shrink-0 rounded-sm bg-fuchsia-400 px-1 text-[8px] font-black text-black">B</span>
                    )}
                  </div>
                  <span className="min-w-0 truncate text-[10px] font-semibold text-white/45" title={track.artist}>
                    {track.artist}
                  </span>
                  <span className="text-right font-mono text-[10px] font-bold text-cyan-200/80">
                    {Number.isFinite(track.bpm) ? track.bpm.toFixed(1) : '--'}
                  </span>
                  <span className="text-center font-mono text-[9px] font-bold text-emerald-200/80">{track.key}</span>
                  <span className="text-right font-mono text-[9px] text-white/40">{formatDuration(track.duration)}</span>
                  <div className="flex items-center justify-center gap-1">
                    {(['A', 'B'] as const).map((deckKey) => {
                      const accent = DECK_ACCENTS[deckKey];
                      const active = targetDeck === deckKey;
                      const loaded = deckKey === 'A' ? isA : isB;
                      return (
                        <button
                          key={deckKey}
                          type="button"
                          data-load-deck={deckKey}
                          onClick={() => load(deckKey, track)}
                          onPointerDown={(event) => event.stopPropagation()}
                          className={cn(
                            'rounded border px-1 py-[2px] text-[7px] font-black uppercase tracking-wide transition-all active:scale-90',
                            active && 'ring-1 ring-white/70',
                            loaded && 'text-black',
                          )}
                          style={{
                            borderColor: accent,
                            color: loaded ? '#000' : accent,
                            background: loaded
                              ? accent
                              : active
                                ? `${accent}33`
                                : 'rgba(0,0,0,0.45)',
                            boxShadow: active ? `0 0 8px ${accent}77` : undefined,
                          }}
                          aria-label={`Carica ${track.title} sul Deck ${deckKey}`}
                          title={`LOAD ${deckKey} — ${track.title}`}
                        >
                          LOAD {deckKey}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {onAddFiles && (
        <>
          <input
            ref={fileRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.flac,.aac,.m4a,video/*,.mp4,.mov,.m4v,.webm"
            multiple
            className="hidden"
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              if (files.length > 0) onAddFiles(files);
              event.target.value = '';
            }}
          />
        </>
      )}
    </section>
  );
}
