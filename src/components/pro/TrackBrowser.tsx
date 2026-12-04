import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Search,
  Plus,
  Star,
  Folder,
  Heart,
  Layers,
  History,
  Disc3,
  ListMusic,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { formatDuration } from '@/utils/library';
import type { DeckKey, LibraryTrack } from '@/types';

type FolderId = 'local' | 'favorites' | 'stems' | 'history';

const FOLDERS: { id: FolderId; label: string; icon: LucideIcon }[] = [
  { id: 'local', label: 'Musica Locale', icon: Folder },
  { id: 'favorites', label: 'Preferiti', icon: Heart },
  { id: 'stems', label: 'Stems Library', icon: Layers },
  { id: 'history', label: 'Cronologia', icon: History },
];

const DECK_KEYS: DeckKey[] = ['A', 'B', 'C', 'D'];

const DECK_COLORS: Record<DeckKey, string> = {
  A: '#00f3ff',
  B: '#bc13fe',
  C: '#10b981',
  D: '#f59e0b',
};

interface TrackBrowserProps {
  tracks: LibraryTrack[];
  targetDeck: DeckKey;
  onTargetDeckChange: (deckKey: DeckKey) => void;
  onAddFiles: (files: File[]) => void;
  onLoadTrack: (deckKey: DeckKey, track: LibraryTrack) => void;
  favorites?: string[];
  onToggleFavorite?: (id: string) => void;
  onAutoMix?: () => void;
  className?: string;
}

export default function TrackBrowser({
  tracks,
  targetDeck,
  onTargetDeckChange,
  onAddFiles,
  onLoadTrack,
  favorites: favoritesProp,
  onToggleFavorite,
  className,
}: TrackBrowserProps) {
  const [folder, setFolder] = useState<FolderId>('local');
  const [search, setSearch] = useState('');
  const [localFavorites, setLocalFavorites] = useState<string[]>([]);
  const [historyIds, setHistoryIds] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const favorites = favoritesProp ?? localFavorites;

  const toggleFavorite = (id: string) => {
    if (onToggleFavorite) {
      onToggleFavorite(id);
      return;
    }
    setLocalFavorites((prev) => (prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]));
  };

  const handleRowLoad = (deckKey: DeckKey, track: LibraryTrack) => {
    onLoadTrack(deckKey, track);
    setHistoryIds((prev) => [track.id, ...prev.filter((id) => id !== track.id)].slice(0, 40));
  };

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    let list = tracks;

    if (folder === 'favorites') list = list.filter((track) => favorites.includes(track.id));
    if (folder === 'stems') list = [];
    if (folder === 'history') {
      list = historyIds
        .map((id) => tracks.find((track) => track.id === id))
        .filter((track): track is LibraryTrack => Boolean(track));
    }

    if (query) {
      list = list.filter(
        (track) =>
          track.title.toLowerCase().includes(query) || track.artist.toLowerCase().includes(query),
      );
    }
    return list;
  }, [tracks, folder, favorites, historyIds, search]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) onAddFiles(files);
    e.target.value = '';
  };

  const emptyMessage = () => {
    if (search.trim()) return `Nessun risultato per "${search.trim()}"`;
    if (folder === 'favorites') return 'Nessun preferito: tocca la stella accanto a un brano.';
    if (folder === 'stems') return 'Nessuno stem analizzato. Carica un brano e usa AI Stems.';
    if (folder === 'history') return 'La cronologia si popola quando carichi i brani sui deck.';
    return 'Libreria vuota. Aggiungi file audio con il pulsante +.';
  };

  return (
    <div className={cn('deck-slot flex flex-col gap-1.5 p-2 min-h-0', className)}>
      {/* Header */}
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-widest text-white/60 shrink-0">
          <ListMusic size={12} className="text-spatial-cyan" />
          <span className="hidden sm:inline">Browser</span>
        </span>

        <div className="relative flex-1 min-w-0">
          <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-white/35" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ricerca istantanea…"
            className="w-full h-6 pl-6 pr-2 rounded-md bg-black/50 border border-white/10 text-xs font-extrabold text-white/80 placeholder:text-white/30 outline-none focus:border-spatial-cyan/50"
            aria-label="Ricerca brani"
          />
        </div>

        <div className="hidden sm:flex items-center gap-0.5 px-0.5 py-0.5 rounded-md bg-black/40 border border-white/10 shrink-0">
          <span className="text-xs font-extrabold uppercase tracking-wider text-white/30 px-1">Load</span>
          {DECK_KEYS.map((deckKey) => (
            <button
              key={deckKey}
              type="button"
              onClick={() => onTargetDeckChange(deckKey)}
              className={cn(
                'w-4 h-4 rounded text-xs font-black transition-all',
                targetDeck === deckKey ? 'text-black' : 'text-white/40 hover:text-white/80',
              )}
              style={targetDeck === deckKey ? { background: DECK_COLORS[deckKey] } : undefined}
              aria-label={`Seleziona deck ${deckKey} come destinazione`}
              aria-pressed={targetDeck === deckKey}
            >
              {deckKey}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="h-6 px-2 rounded-md flex items-center gap-1 text-xs font-extrabold border border-spatial-cyan/40 bg-spatial-cyan/10 text-spatial-cyan hover:bg-spatial-cyan/20 active:scale-95 transition-all shrink-0"
          aria-label="Aggiungi brani alla libreria"
        >
          <Plus size={12} />
          <span className="hidden md:inline">Aggiungi</span>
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

      {/* Folders + tabella */}
      <div className="flex-1 min-h-0 flex gap-1.5">
        <nav className="hidden md:grid md:grid-cols-2 gap-1 w-[210px] shrink-0 content-start" aria-label="Cartelle libreria">
          {FOLDERS.map((item) => {
            const Icon = item.icon;
            const active = folder === item.id;
            const count =
              item.id === 'local'
                ? tracks.length
                : item.id === 'favorites'
                  ? favorites.length
                  : item.id === 'history'
                    ? historyIds.length
                    : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFolder(item.id)}
                className={cn(
                  'flex w-full items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-extrabold transition-all min-w-0',
                  active
                    ? 'bg-spatial-cyan/10 text-spatial-cyan border-spatial-cyan/30'
                    : 'text-white/50 border-transparent hover:text-white/80 hover:bg-white/5',
                )}
                aria-pressed={active}
              >
                <Icon size={11} className="shrink-0" />
                <span className="flex-1 text-left leading-tight whitespace-nowrap">{item.label}</span>
                <span className="shrink-0 font-mono text-[9px] font-extrabold text-white/30">{count}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex-1 min-w-0 flex flex-col min-h-0 rounded-md border border-white/10 bg-black/30 overflow-hidden">
          <div className="grid grid-cols-[14px_minmax(0,1fr)_42px_30px_38px_60px] sm:grid-cols-[16px_minmax(0,1fr)_48px_36px_44px_68px] gap-1 px-1.5 py-1 text-xs font-extrabold uppercase tracking-wider text-white/30 border-b border-white/10 shrink-0">
            <span />
            <span>Titolo / Artista</span>
            <span className="text-right">BPM</span>
            <span className="text-center">Key</span>
            <span className="text-right">Durata</span>
            <span className="text-center">Deck</span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center gap-1 text-center px-3 py-2">
                <Disc3 size={16} className="text-white/20" />
                <p className="text-xs font-extrabold text-white/35 leading-snug max-w-[280px]">{emptyMessage()}</p>
              </div>
            ) : (
              filtered.map((track) => {
                const isFavorite = favorites.includes(track.id);
                return (
                  <div
                    key={track.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleRowLoad(targetDeck, track)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleRowLoad(targetDeck, track);
                      }
                    }}
                    className="grid grid-cols-[14px_minmax(0,1fr)_42px_30px_38px_60px] sm:grid-cols-[16px_minmax(0,1fr)_48px_36px_44px_68px] gap-1 px-1.5 py-1 items-center border-b border-white/5 cursor-pointer transition-colors hover:bg-spatial-cyan/[0.07] focus:outline-none focus:bg-spatial-cyan/10"
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(track.id);
                      }}
                      className={cn('transition-colors', isFavorite ? 'text-amber-400' : 'text-white/20 hover:text-white/60')}
                      aria-label={isFavorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
                    >
                      <Star size={12} fill={isFavorite ? 'currentColor' : 'none'} />
                    </button>

                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white/85 truncate leading-tight">{track.title}</p>
                      <p className="text-xs font-extrabold text-white/35 truncate leading-tight">{track.artist}</p>
                    </div>

                    <span className="text-xs font-extrabold font-mono text-white/60 text-right">{track.bpm.toFixed(2)}</span>
                    <span className="text-xs font-extrabold font-mono text-spatial-cyan text-center">{track.key}</span>
                    <span className="text-xs font-extrabold font-mono text-white/50 text-right">{formatDuration(track.duration)}</span>

                    <div className="flex items-center justify-center gap-[2px]">
                      {DECK_KEYS.map((deckKey) => (
                        <button
                          key={deckKey}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRowLoad(deckKey, track);
                          }}
                          className="w-[13px] h-[13px] rounded-[2px] text-xs font-black border border-white/15 text-white/45 hover:text-black transition-colors"
                          style={{ background: 'rgba(255,255,255,0.04)' }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = DECK_COLORS[deckKey];
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
                          }}
                          aria-label={`Carica ${track.title} su Deck ${deckKey}`}
                        >
                          {deckKey}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

    </div>
  );
}
