import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Disc3, Music2, Plus, Search, Upload, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { formatDuration } from '@/utils/library';
import { cn } from '@/utils/cn';
import type { DeckKey, LibraryTrack } from '@/types';

interface QuickLoadSheetProps {
  open: boolean;
  deckKey: DeckKey;
  tracks: LibraryTrack[];
  loading?: boolean;
  onClose: () => void;
  onDeckChange?: (deck: DeckKey) => void;
  onLoad: (deck: DeckKey, track: LibraryTrack) => void;
  onAddFiles: (files: File[]) => void | Promise<void>;
  onLoadFile: (deck: DeckKey, file: File) => void | Promise<void>;
}

const ACCEPT =
  'audio/*,video/*,.mp3,.wav,.flac,.m4a,.ogg,.mp4';

/**
 * Caricamento musica immediato, ispirato alla libreria di djay Pro:
 * pannello opaco, pulsante grande +, caricamento dal dispositivo sempre
 * visibile (Android APK, iPad/Web, PC) e lista brani pronta da mandare
 * direttamente sul deck A o B.
 */
export default function QuickLoadSheet({
  open,
  deckKey,
  tracks,
  loading = false,
  onClose,
  onDeckChange,
  onLoad,
  onAddFiles,
  onLoadFile,
}: QuickLoadSheetProps) {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<DeckKey>(deckKey);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) setTarget(deckKey);
  }, [open, deckKey]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return tracks;
    return tracks.filter(
      (track) =>
        track.title.toLowerCase().includes(needle) ||
        track.artist.toLowerCase().includes(needle),
    );
  }, [tracks, query]);

  if (!open) return null;

  const chooseDeck = (deck: DeckKey) => {
    setTarget(deck);
    onDeckChange?.(deck);
  };

  const handleFiles = (files: FileList | null) => {
    const list = Array.from(files ?? []);
    if (list.length === 0) return;
    void onLoadFile(target, list[0]);
    if (list.length > 1) void onAddFiles(list.slice(1));
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[300] flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('quick.title')}
      data-testid="quick-load-sheet"
      onClick={onClose}
    >
      <div
        className="flex h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border-2 border-spatial-cyan/30 bg-[#0a0f1d] text-white shadow-[0_30px_120px_rgba(0,0,0,0.9)] sm:h-[min(86vh,760px)] sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          handleFiles(event.dataTransfer.files);
        }}
      >
        <header className="flex shrink-0 items-center gap-2 border-b border-white/10 px-3 py-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-spatial-cyan to-spatial-purple text-black">
            <Music2 size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-black uppercase tracking-widest text-white">
              {t('quick.title')}
            </h2>
            <p className="truncate text-[10px] font-bold uppercase tracking-widest text-white/40">
              {t('quick.subtitle')}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1" role="group" aria-label={t('quick.target')}>
            {(['A', 'B'] as DeckKey[]).map((deck) => (
              <button
                key={deck}
                type="button"
                onClick={() => chooseDeck(deck)}
                aria-pressed={target === deck}
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-black transition-all active:scale-95',
                  target === deck
                    ? deck === 'A'
                      ? 'border-spatial-cyan bg-spatial-cyan/20 text-spatial-cyan'
                      : 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-200'
                    : 'border-white/12 bg-white/5 text-white/45',
                )}
              >
                {deck}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-white/60 active:scale-95"
            aria-label={t('quick.close')}
          >
            <X size={17} />
          </button>
        </header>

        <div className="shrink-0 border-b border-white/10 p-2.5">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className={cn(
              'flex w-full items-center gap-3 rounded-2xl border-2 border-dashed px-3 py-3 text-left transition-all active:scale-[0.99]',
              dragging
                ? 'border-spatial-cyan bg-spatial-cyan/15'
                : 'border-spatial-cyan/45 bg-spatial-cyan/[0.07] hover:bg-spatial-cyan/10',
            )}
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-spatial-cyan to-spatial-purple text-black shadow-[0_0_24px_rgba(0,243,255,0.35)]">
              <Plus size={26} strokeWidth={3} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] font-black uppercase tracking-wider text-white">
                {t('quick.loadFromDevice')}
              </span>
              <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-wide text-white/45">
                {t('quick.formats')}
              </span>
            </span>
            <Upload size={18} className="shrink-0 text-spatial-cyan" />
          </button>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            multiple
            className="hidden"
            data-testid="quick-load-file-input"
            onChange={(event) => {
              handleFiles(event.target.files);
              event.target.value = '';
            }}
          />

          <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-2.5">
            <Search size={14} className="shrink-0 text-white/35" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('quick.search')}
              className="min-h-9 w-full bg-transparent text-xs font-semibold text-white placeholder:text-white/30 focus:outline-none"
              aria-label={t('quick.search')}
            />
            {loading && (
              <span className="shrink-0 animate-pulse text-[9px] font-black uppercase tracking-widest text-spatial-cyan">
                {t('quick.loading')}
              </span>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
          {filtered.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
              <Disc3 size={38} className="text-white/20" />
              <p className="text-xs font-black uppercase tracking-widest text-white/40">
                {t('quick.empty')}
              </p>
              <p className="text-[11px] leading-snug text-white/30">{t('quick.emptyHint')}</p>
            </div>
          ) : (
            <ul className="space-y-1">
              {filtered.map((track) => (
                <li key={track.id}>
                  <button
                    type="button"
                    onClick={() => onLoad(target, track)}
                    className="flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2 text-left transition-all hover:border-spatial-cyan/40 hover:bg-spatial-cyan/[0.07] active:scale-[0.99]"
                  >
                    <span
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-black',
                        target === 'A'
                          ? 'bg-spatial-cyan/20 text-spatial-cyan'
                          : 'bg-fuchsia-500/20 text-fuchsia-200',
                      )}
                    >
                      {target}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-extrabold text-white">
                        {track.title}
                      </span>
                      <span className="block truncate text-[10px] text-white/40">
                        {track.artist} · {track.bpm.toFixed(0)} BPM · {track.key} ·{' '}
                        {formatDuration(track.duration)}
                      </span>
                    </span>
                    <Plus size={16} className="shrink-0 text-spatial-cyan" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
