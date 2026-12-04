import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Album,
  User as Artist,  Clock3,
  Folder,
  Heart,
  ListMusic,
  Music2,
  Plus,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { formatDuration } from '@/utils/library';
import type { DeckKey, LibraryTrack } from '@/types';

export type BrowserTab = 'recenti' | 'brani' | 'artisti' | 'album' | 'cartelle' | 'playlist';

const TABS: { id: BrowserTab; label: string }[] = [
  { id: 'recenti', label: 'RECENTI' },
  { id: 'brani', label: 'BRANI' },
  { id: 'artisti', label: 'ARTISTI' },
  { id: 'album', label: 'ALBUM' },
  { id: 'cartelle', label: 'CARTELLE' },
  { id: 'playlist', label: 'PLAYLIST' },
];

const DECK_COLORS: Record<DeckKey, string> = {
  A: '#00f3ff',
  B: '#bc13fe',
  C: '#10b981',
  D: '#f59e0b',
};

/** Forma d'onda grafica deterministica: nessun decoding, anteprima immediata. */
function MiniWaveform({ seed, color, bars = 56 }: { seed: string; color: string; bars?: number }) {
  const heights = useMemo(() => {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i += 1) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const values: number[] = [];
    let state = Math.abs(hash) || 1;
    for (let i = 0; i < bars; i += 1) {
      state = (state * 1664525 + 1013904223) % 4294967296;
      const base = (state / 4294967296) * 0.7 + 0.12;
      const contour = Math.sin((i / bars) * Math.PI) * 0.32;
      values.push(Math.min(1, base + contour));
    }
    return values;
  }, [seed, bars]);

  return (
    <div className="flex items-center gap-[1px] h-7 w-full min-w-0" aria-hidden="true">
      {heights.map((value, index) => (
        <span
          key={index}
          className="flex-1 rounded-[1px]"
          style={{
            height: `${Math.round(value * 100)}%`,
            background: index / heights.length < 0.45 ? color : `${color}55`,
            boxShadow: index / heights.length < 0.45 ? `0 0 3px ${color}66` : undefined,
          }}
        />
      ))}
    </div>
  );
}

interface BrowserContentProps {
  tracks: LibraryTrack[];
  deckKeys: DeckKey[];
  targetDeck: DeckKey;
  onTargetDeckChange: (deckKey: DeckKey) => void;
  onLoadTrack: (deckKey: DeckKey, track: LibraryTrack) => void;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onAddFiles?: (files: File[]) => void;
  touch?: boolean;
  initialTab?: BrowserTab;
  initialPlaylist?: string;
  className?: string;
}

export default function BrowserContent({
  tracks,
  deckKeys,
  targetDeck,
  onTargetDeckChange,
  onLoadTrack,
  favorites,
  onToggleFavorite,
  onAddFiles,
  touch = false,
  initialTab = 'brani',
  initialPlaylist = 'Preferiti',
  className,
}: BrowserContentProps) {
  const [tab, setTab] = useState<BrowserTab>(initialTab);
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const [playlist, setPlaylist] = useState<string>(initialPlaylist);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const targetColor = DECK_COLORS[targetDeck] ?? '#00f3ff';

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    let list = [...tracks];
    if (tab === 'recenti') list = list.reverse();
    if (tab === 'playlist') {
      if (playlist === 'Preferiti') list = list.filter((track) => favorites.includes(track.id));
      else if (playlist === 'Warmup') list = list.filter((track) => track.bpm < 124);
      else if (playlist === 'Peak Time') list = list.filter((track) => track.bpm >= 124 && track.bpm < 132);
      else list = list.filter((track) => track.bpm >= 132);
    }
    if (query) {
      list = list.filter(
        (track) =>
          track.title.toLowerCase().includes(query) ||
          track.artist.toLowerCase().includes(query) ||
          track.key.toLowerCase().includes(query),
      );
    }
    return list;
  }, [tracks, tab, playlist, favorites, search]);

  const groups = useMemo(() => {
    if (tab === 'artisti') {
      return Array.from(new Set(tracks.map((track) => track.artist))).sort((a, b) => a.localeCompare(b));
    }
    if (tab === 'album') {
      return Array.from(new Set(tracks.map((track) => `${track.artist} · Collection`))).sort((a, b) => a.localeCompare(b));
    }
    if (tab === 'cartelle') {
      return ['Musica Locale', 'Download', 'Preferiti', 'Stems Library'];
    }
    return [];
  }, [tab, tracks]);

  const visible = useMemo(() => {
    if (!group) return filtered;
    if (tab === 'artisti') return filtered.filter((track) => track.artist === group);
    if (tab === 'album') return filtered.filter((track) => `${track.artist} · Collection` === group);
    if (tab === 'cartelle') {
      if (group === 'Preferiti') return filtered.filter((track) => favorites.includes(track.id));
      return filtered;
    }
    return filtered;
  }, [filtered, group, tab, favorites]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) onAddFiles?.(files);
    e.target.value = '';
  };

  const handleLoad = (deckKey: DeckKey, track: LibraryTrack) => {
    onLoadTrack(deckKey, track);
  };

  return (
    <div className={cn('flex flex-col min-h-0 flex-1', touch ? 'gap-2' : 'gap-1.5', className)}>
      {/* Ricerca + A|B + aggiungi */}
      <div className="flex items-center gap-2 shrink-0 min-w-0">
        <div className="relative flex-1 min-w-0">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white/35" />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cerca titolo, artista, key…"
            className={cn(
              'w-full rounded-lg bg-black/55 border border-white/12 text-white/85 placeholder:text-white/30 outline-none focus:border-spatial-cyan/55',
              touch ? 'h-11 pl-9 pr-3 text-sm' : 'h-8 pl-8 pr-2 text-[11px]',
            )}
            aria-label="Ricerca brani"
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-black/45 border border-white/10 shrink-0">
          {deckKeys.slice(0, 2).map((deckKey) => (
            <button
              key={deckKey}
              type="button"
              onClick={() => onTargetDeckChange(deckKey)}
              className={cn(
                'rounded-md font-black transition-all active:scale-95',
                touch ? 'w-10 h-9 text-sm' : 'w-7 h-6 text-xs font-extrabold',
                targetDeck === deckKey ? 'text-black' : 'text-white/45 hover:text-white/85',
              )}
              style={targetDeck === deckKey ? { background: DECK_COLORS[deckKey] } : undefined}
              aria-pressed={targetDeck === deckKey}
              aria-label={`Carica su Deck ${deckKey}`}
            >
              {deckKey}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            'inline-flex items-center gap-1 rounded-lg border border-spatial-cyan/45 bg-spatial-cyan/10 text-spatial-cyan font-extrabold uppercase tracking-wide hover:bg-spatial-cyan/20 active:scale-95 transition-all shrink-0',
            touch ? 'min-h-11 px-3 text-[11px]' : 'h-8 px-2 text-xs font-extrabold',
          )}
          aria-label="Aggiungi brani"
        >
          <Plus size={touch ? 16 : 12} />
          Aggiungi
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="audio/*,.mp3,.wav,.ogg,.flac,.aac,.m4a"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {/* Schede */}
      <div className="flex items-center gap-1 overflow-x-auto shrink-0 pb-0.5">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              setGroup(null);
            }}
            className={cn(
              'shrink-0 whitespace-nowrap rounded-md border font-black uppercase tracking-widest transition-all active:scale-95',
              touch ? 'min-h-10 px-3 text-xs font-extrabold' : 'px-2 py-1 text-xs font-extrabold',
              tab === item.id
                ? 'bg-spatial-cyan/15 text-spatial-cyan border-spatial-cyan/45'
                : 'text-white/45 border-white/10 bg-white/[0.03] hover:text-white/80',
            )}
            aria-pressed={tab === item.id}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Playlist chips */}
      {tab === 'playlist' && (
        <div className="flex items-center gap-1 overflow-x-auto shrink-0">
          {['Preferiti', 'Warmup', 'Peak Time', 'Closing'].map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setPlaylist(name)}
              className={cn(
                'shrink-0 whitespace-nowrap rounded-full border font-extrabold uppercase tracking-wide transition-all',
                touch ? 'min-h-9 px-3 text-xs font-extrabold' : 'px-2 py-0.5 text-xs font-extrabold',
                playlist === name
                  ? 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/50'
                  : 'text-white/45 border-white/10 bg-white/5 hover:text-white/80',
              )}
            >
              {name}
            </button>
          ))}
        </div>
      )}

      {/* Gruppi artisti / album / cartelle */}
      {groups.length > 0 && (
        <div className="flex items-center gap-1 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setGroup(null)}
            className={cn(
              'shrink-0 whitespace-nowrap rounded-md border font-extrabold uppercase tracking-wide',
              touch ? 'min-h-9 px-2.5 text-xs font-extrabold' : 'px-2 py-0.5 text-xs font-extrabold',
              group === null
                ? 'bg-white/15 text-white border-white/30'
                : 'text-white/45 border-white/10 bg-white/5',
            )}
          >
            Tutti
          </button>
          {groups.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setGroup(name)}
              className={cn(
                'shrink-0 whitespace-nowrap rounded-md border font-extrabold uppercase tracking-wide inline-flex items-center gap-1',
                touch ? 'min-h-9 px-2.5 text-xs font-extrabold' : 'px-2 py-0.5 text-xs font-extrabold',
                group === name
                  ? 'bg-white/15 text-white border-white/30'
                  : 'text-white/45 border-white/10 bg-white/5 hover:text-white/80',
              )}
            >
              {tab === 'artisti' ? <Artist size={12} /> : tab === 'album' ? <Album size={12} /> : <Folder size={12} />}
              {name}
            </button>
          ))}
        </div>
      )}

      {/* Lista brani */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden rounded-lg border border-white/10 bg-black/30">
        {visible.length === 0 ? (
          <div className="h-full min-h-[160px] flex flex-col items-center justify-center gap-2 text-center px-4">
            <Music2 size={22} className="text-white/20" />
            <p className="text-[11px] text-white/40 leading-snug max-w-[320px]">
              {tracks.length === 0
                ? 'Libreria vuota. Aggiungi file audio con il pulsante +.'
                : 'Nessun brano in questa sezione.'}
            </p>
          </div>
        ) : (
          visible.map((track) => {
            const isFavorite = favorites.includes(track.id);
            return (
              <div
                key={track.id}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-2 px-2 py-1.5 border-b border-white/5 items-center hover:bg-spatial-cyan/[0.06] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onToggleFavorite(track.id)}
                  className={cn('transition-colors shrink-0', isFavorite ? 'text-amber-400' : 'text-white/20 hover:text-white/65')}
                  aria-label={isFavorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
                >
                  <Star size={touch ? 18 : 13} fill={isFavorite ? 'currentColor' : 'none'} />
                </button>

                <div className="min-w-0 flex flex-col gap-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <p className={cn('font-semibold text-white/90 truncate leading-tight', touch ? 'text-sm' : 'text-[11px]')}>
                      {track.title}
                    </p>
                    <span className="shrink-0 whitespace-nowrap text-xs font-extrabold font-mono text-spatial-cyan/90">{track.key}</span>
                    <span className="shrink-0 whitespace-nowrap text-xs font-extrabold font-mono text-white/55">{track.bpm.toFixed(2)} BPM</span>
                    <span className="shrink-0 whitespace-nowrap text-xs font-extrabold font-mono text-white/40 inline-flex items-center gap-0.5">
                      <Clock3 size={12} />
                      {formatDuration(track.duration)}
                    </span>
                  </div>
                  <p className={cn('text-white/35 truncate leading-tight', touch ? 'text-[11px]' : 'text-xs font-extrabold')}>
                    {track.artist}
                  </p>
                  <MiniWaveform seed={`${track.id}-${track.title}`} color={DECK_COLORS[targetDeck] ?? '#00f3ff'} bars={touch ? 72 : 56} />
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {deckKeys.slice(0, 2).map((deckKey) => (
                    <button
                      key={deckKey}
                      type="button"
                      onClick={() => handleLoad(deckKey, track)}
                      className={cn(
                        'rounded-md font-black border transition-all active:scale-95',
                        touch ? 'w-11 h-11 text-sm' : 'w-8 h-7 text-xs font-extrabold',
                        targetDeck === deckKey
                          ? 'text-black border-white/40'
                          : 'text-white/55 border-white/15 bg-white/[0.04] hover:text-white',
                      )}
                      style={targetDeck === deckKey ? { background: targetColor } : undefined}
                      aria-label={`Carica ${track.title} su Deck ${deckKey}`}
                    >
                      {deckKey}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleLoad(targetDeck, track)}
                    className={cn(
                      'inline-flex items-center justify-center rounded-md border border-emerald-400/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 active:scale-95 transition-all',
                      touch ? 'w-11 h-11' : 'w-8 h-7',
                    )}
                    aria-label={`Carica ${track.title} sul deck selezionato`}
                  >
                    <ListMusic size={touch ? 16 : 12} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer AI CO-PILOT: flex + gap + shrink-0 + truncate, mai sovrapposto */}
      <div className="flex items-center gap-3 w-full min-w-0 px-3 py-1.5 rounded-lg border border-emerald-400/35 bg-gradient-to-r from-emerald-500/20 via-emerald-400/10 to-transparent shrink-0">
        <span className="inline-flex items-center shrink-0 whitespace-nowrap px-2 py-0.5 text-xs font-extrabold uppercase tracking-widest text-emerald-300">
          <Sparkles size={12} className="text-emerald-300 shrink-0 mr-1.5" />
          AI CO-PILOT
        </span>
        <span className="flex-1 min-w-0 truncate text-white text-xs font-extrabold">
          LiveFeedback: {tracks.length} brani · {favorites.length} preferiti · analisi BPM/Key pronta.
        </span>
        <Heart size={12} className="shrink-0 text-rose-300/80" />
      </div>
    </div>
  );
}

interface FullBrowserProps extends BrowserContentProps {
  open: boolean;
  onClose: () => void;
}

export function FullBrowser({ open, onClose, initialTab, initialPlaylist, ...props }: FullBrowserProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[120] bg-black/92 backdrop-blur-md p-2 sm:p-4" role="dialog" aria-modal="true" aria-label="Browser libreria">
      <div className="w-full h-full rounded-2xl border border-white/12 bg-slate-950/95 shadow-2xl flex flex-col p-2 sm:p-4 min-h-0">
        <div className="flex items-center justify-between gap-2 shrink-0 mb-2">
          <span className="inline-flex items-center gap-2 min-w-0">
            <ListMusic size={18} className="text-spatial-cyan shrink-0" />
            <span className="text-sm font-black uppercase tracking-widest text-white/85 truncate">📁 Browser Libreria</span>
            <span className="shrink-0 whitespace-nowrap rounded-full border border-white/15 px-2 py-0.5 text-xs font-extrabold font-mono text-white/45">
              {props.tracks.length} brani
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 w-9 h-9 rounded-lg border border-white/15 bg-white/5 text-white/60 hover:text-white hover:bg-white/10 transition-all inline-flex items-center justify-center"
            aria-label="Chiudi browser"
          >
            <X size={18} />
          </button>
        </div>
        <BrowserContent
          key={`${initialTab ?? 'brani'}-${initialPlaylist ?? 'Preferiti'}`}
          {...props}
          initialTab={initialTab}
          initialPlaylist={initialPlaylist}
          touch
          className="flex-1 min-h-0"
        />
      </div>
    </div>
  );
}
