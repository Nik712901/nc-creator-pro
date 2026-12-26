/**
 * Browser libreria (fascia 3): albero cartelle a sinistra (Musica Locale,
 * Cartelle, Playlist, Demo Loops) e lista brani tabellare al centro con
 * pulsanti rapidi LOAD A / LOAD B.
 *
 * In alto il prompt AI (Set Builder): descrivi il set in linguaggio naturale
 * ("Dance anni 90", "House 125 BPM", "Warm-up"…) e la libreria genera una
 * scaletta mix-ready ordinata per BPM/armonia e la apre nella sezione Playlist.
 */
import { useEffect, useMemo, useState } from 'react';
import { useConsole, ALL_DECK_IDS } from '@/context/ConsoleContext';
import { formatDuration } from '@/utils/library';
import { AI_PROMPT_SUGGESTIONS, buildAiSet, type AiPromptResult } from '@/utils/aiPrompt';
import { DECK_ACCENTS, DECK4_ACCENTS } from '@/components/deck/DeckPanel';
import { useIsPhone } from '@/hooks/useMediaQuery';
import type { DeckId, LibrarySection, LibraryTrack } from '@/types';

export interface LibraryPanelProps {
  className?: string;
}

const SECTIONS: Array<{ id: LibrarySection; label: string; icon: 'local' | 'folder' | 'playlist' | 'demo' }> = [
  { id: 'local', label: 'Musica Locale', icon: 'local' },
  { id: 'folders', label: 'Cartelle', icon: 'folder' },
  { id: 'playlist', label: 'Playlist', icon: 'playlist' },
  { id: 'demo', label: 'Demo Loops', icon: 'demo' },
];

export function LibraryPanel({ className }: LibraryPanelProps) {
  const {
    library,
    librarySection,
    setLibrarySection,
    playlistIds,
    playlistOrder,
    togglePlaylist,
    setPlaylist,
    loadTrackToDeck,
    addDemoTracks,
    decks,
    analyzingCount,
  } = useConsole();

  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [foldersExpanded, setFoldersExpanded] = useState(true);
  const [search, setSearch] = useState('');
  const [demoLoading, setDemoLoading] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiResult, setAiResult] = useState<AiPromptResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const deckLayout = useConsole().deckLayout;
  const isPhone = useIsPhone();
  // Su smartphone mostra solo i deck realmente raggiungibili dalle schede.
  const listDeckIds: DeckId[] = isPhone && deckLayout !== '4' ? ['A', 'B'] : ALL_DECK_IDS;
  const accentFor = (id: DeckId): string => (deckLayout === '4' ? DECK4_ACCENTS[id] : DECK_ACCENTS[id]);
  const selectedTrack = useMemo(
    () => library.find((t) => t.id === selectedId) ?? null,
    [library, selectedId],
  );

  // Genera le demo la prima volta che si apre la sezione.
  useEffect(() => {
    if (librarySection === 'demo' && !library.some((t) => t.section === 'demo') && !demoLoading) {
      setDemoLoading(true);
      void addDemoTracks().finally(() => setDemoLoading(false));
    }
  }, [librarySection, library, addDemoTracks, demoLoading]);

  // Cartelle disponibili (per la sezione "Cartelle").
  const folders = useMemo(() => {
    const set = new Set<string>();
    for (const track of library) {
      if (track.section === 'folders' && track.folder) set.add(track.folder);
    }
    return Array.from(set).sort();
  }, [library]);

  // Brani filtrati per sezione / cartella / ricerca.
  // La Playlist rispetta l'ordine mix-ready (playlistOrder).
  const tracks = useMemo(() => {
    let list: LibraryTrack[];
    if (librarySection === 'local') list = library.filter((t) => t.section === 'local');
    else if (librarySection === 'folders') {
      list = library.filter((t) => t.section === 'folders');
      if (selectedFolder) list = list.filter((t) => t.folder === selectedFolder);
    } else if (librarySection === 'playlist') {
      const byId = new Map(library.map((t) => [t.id, t]));
      const ordered: LibraryTrack[] = [];
      for (const id of playlistOrder) {
        const track = byId.get(id);
        if (track) ordered.push(track);
      }
      // Eventuali voci presenti in playlistIds ma non ancora ordinate.
      for (const track of library) {
        if (playlistIds.has(track.id) && !playlistOrder.includes(track.id)) ordered.push(track);
      }
      list = ordered;
    } else list = library.filter((t) => t.section === 'demo');

    const query = search.trim().toLowerCase();
    if (query) {
      list = list.filter(
        (t) => t.title.toLowerCase().includes(query) || t.artist.toLowerCase().includes(query),
      );
    }
    return list;
  }, [library, librarySection, selectedFolder, playlistIds, playlistOrder, search]);

  const sectionCounts = useMemo(() => {
    const counts: Record<LibrarySection, number> = { local: 0, folders: 0, playlist: 0, demo: 0 };
    for (const track of library) counts[track.section] += 1;
    counts.playlist = playlistIds.size;
    return counts;
  }, [library, playlistIds]);

  const loadedOn = (track: LibraryTrack): DeckId | null => {
    for (const id of ALL_DECK_IDS) {
      if (decks[id].track && decks[id].track?.file === track.file) return id;
    }
    return null;
  };

  /** Genera il set con l'AI Prompt Set Builder e lo apre nella Playlist. */
  const generateAiSet = (rawPrompt?: string) => {
    const prompt = (rawPrompt ?? aiPrompt).trim();
    if (!prompt) {
      setAiError('Scrivi un prompt: es. «Dance anni 90», «House 125 BPM» o «Warm-up».');
      setAiResult(null);
      return;
    }
    const libraryPool = library.filter((t) => t.section !== 'demo');
    if (libraryPool.length === 0) {
      setAiError('Libreria vuota: carica prima dei brani audio.');
      setAiResult(null);
      return;
    }
    const result = buildAiSet(prompt, libraryPool);
    setAiError(null);
    setAiResult(result);
    if (rawPrompt !== undefined) setAiPrompt(prompt);
    if (result.tracks.length > 0) {
      setPlaylist(result.tracks.map((t) => t.id));
      setLibrarySection('playlist');
      setSelectedFolder(null);
      setSearch('');
    }
  };

  return (
    <div className={`library-panel panel flex min-h-0 min-w-0 overflow-hidden ${className ?? ''}`}>
      {/* Albero cartelle */}
      {isPhone ? (
        /* Smartphone: selettore sezioni orizzontale compatto, nessuno scroll */
        <div className="library-tree library-tree-phone shrink-0 border-b border-white/10 px-1.5 py-1">
          <div className="grid grid-cols-4 gap-1">
            {SECTIONS.map((section) => {
              const active = librarySection === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => {
                    setLibrarySection(section.id);
                    setSelectedFolder(null);
                    if (section.id === 'folders') setFoldersExpanded(true);
                  }}
                  className={`flex min-w-0 items-center justify-center gap-1 rounded-md border px-1 py-1 text-[9px] font-bold transition ${
                    active
                      ? 'border-decka/50 bg-decka/15 text-decka'
                      : 'border-white/10 bg-white/[0.03] text-white/60'
                  }`}
                >
                  <SectionIcon icon={section.icon} />
                  <span className="truncate">
                    {section.id === 'local'
                      ? 'Locale'
                      : section.id === 'demo'
                        ? 'Demo'
                        : section.label}
                  </span>
                  <span className="readout text-[7px] opacity-60">{sectionCounts[section.id]}</span>
                </button>
              );
            })}
          </div>
          {librarySection === 'folders' && folders.length > 0 && (
            <select
              value={selectedFolder ?? ''}
              onChange={(event) => setSelectedFolder(event.target.value || null)}
              aria-label="Filtra cartella"
              className="mt-1 w-full rounded border border-white/10 bg-black/40 px-1.5 py-1 text-[9px] text-white/80 outline-none"
            >
              <option value="">Tutte le cartelle ({folders.length})</option>
              {folders.map((folder) => (
                <option key={folder} value={folder}>
                  {folder.split('/').pop() || folder}
                </option>
              ))}
            </select>
          )}
        </div>
      ) : (
      <div className="library-tree nc-scroll w-44 shrink-0 overflow-y-auto border-r border-white/10 p-2 xl:w-48">
        <div className="label-micro mb-2 px-1">LIBRERIA</div>
        <div className="flex flex-col gap-0.5">
          {SECTIONS.map((section) => {
            const active = librarySection === section.id;
            return (
              <div key={section.id}>
                <button
                  type="button"
                  onClick={() => {
                    setLibrarySection(section.id);
                    setSelectedFolder(null);
                    if (section.id === 'folders') setFoldersExpanded(true);
                  }}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11px] transition ${
                    active ? 'bg-decka/15 text-decka' : 'text-white/65 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <SectionIcon icon={section.icon} />
                  <span className="flex-1 truncate font-medium">{section.label}</span>
                  <span className="readout text-[9px] text-white/35">{sectionCounts[section.id]}</span>
                </button>

                {/* sottogruppo cartelle */}
                {section.id === 'folders' && foldersExpanded && folders.length > 0 && (
                  <div className="ml-3 mt-0.5 flex flex-col gap-0.5 border-l border-white/10 pl-2">
                    {folders.map((folder) => {
                      const folderActive = selectedFolder === folder;
                      return (
                        <button
                          key={folder}
                          type="button"
                          onClick={() => setSelectedFolder(folderActive ? null : folder)}
                          className={`truncate rounded px-2 py-1 text-left text-[10px] transition ${
                            folderActive ? 'bg-decka/15 text-decka' : 'text-white/50 hover:bg-white/5'
                          }`}
                          title={folder}
                        >
                          {folder.split('/').pop() || folder}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* Lista brani */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Toolbar ricerca + AI Prompt */}
        <div className="library-toolbar flex shrink-0 items-center gap-2 border-b border-white/10 px-3 py-1.5">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cerca brano o artista…"
            className="w-36 rounded-md border border-white/10 bg-black/30 px-2.5 py-1 text-[11px] text-white placeholder:text-white/30 focus:border-decka/50 focus:outline-none xl:w-44"
          />
          <span className="readout hidden text-[10px] text-white/40 2xl:inline">{tracks.length} brani</span>
          {analyzingCount > 0 && (
            <span className="hidden items-center gap-1.5 rounded bg-decka/10 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-decka lg:flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-decka" />
              ANALISI {analyzingCount}
            </span>
          )}
          {demoLoading && (
            <span className="flex items-center gap-1.5 text-[10px] text-decka">
              <span className="h-2 w-2 animate-ping rounded-full bg-decka" />
              Genero le demo…
            </span>
          )}

          {/* AI Prompt Set Builder */}
          <div className="ml-auto flex min-w-0 flex-1 items-center gap-1.5 lg:max-w-md xl:max-w-lg">
            <div className="relative flex min-w-0 flex-1 items-center">
              <svg
                className="pointer-events-none absolute left-2 text-decka"
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden
              >
                <path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9z" />
                <path d="M19 14l.9 2.6 2.6.9-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9z" opacity="0.7" />
              </svg>
              <input
                type="text"
                value={aiPrompt}
                onChange={(event) => {
                  setAiPrompt(event.target.value);
                  if (aiError) setAiError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') generateAiSet();
                }}
                placeholder="AI Prompt: «Dance anni 90» · «House 125 BPM» · «Warm-up»…"
                aria-label="AI Prompt Set Builder"
                className="min-w-0 flex-1 rounded-md border border-decka/30 bg-decka/[0.06] py-1 pl-7 pr-2 text-[11px] text-white placeholder:text-white/35 focus:border-decka/70 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => generateAiSet()}
              className="shrink-0 rounded-md bg-decka px-2.5 py-1 text-[10px] font-extrabold tracking-wider on-accent transition hover:brightness-110"
              title="Genera una scaletta mix-ready dal prompt"
            >
              CREA SET
            </button>
          </div>
        </div>

        {/* Barra suggerimenti / risultato AI */}
        <div className="flex shrink-0 items-center gap-1.5 overflow-hidden border-b border-white/10 bg-black/20 px-3 py-1">
          {aiResult ? (
            <>
              <span className="flex min-w-0 items-center gap-1.5 truncate text-[10px] text-decka">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9z" />
                </svg>
                <span className="truncate font-bold">{aiResult.title}</span>
                <span className="hidden truncate text-white/45 sm:inline">· {aiResult.description}</span>
              </span>
              <div className="ml-auto flex shrink-0 items-center gap-1">
                {aiResult.tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="hidden rounded border border-white/10 bg-white/5 px-1.5 py-[1px] text-[8px] font-bold tracking-wider text-white/55 xl:inline"
                  >
                    {tag}
                  </span>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    if (aiResult.tracks.length > 0) {
                      setPlaylist(aiResult.tracks.map((t) => t.id));
                      setLibrarySection('playlist');
                      setSelectedFolder(null);
                      setSearch('');
                    }
                  }}
                  className="rounded border border-decka/40 bg-decka/10 px-1.5 py-[2px] text-[9px] font-bold tracking-wider text-decka transition hover:bg-decka/20"
                  title="Riapri il set generato nella sezione Playlist"
                >
                  SET
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAiResult(null);
                    setAiError(null);
                  }}
                  className="rounded border border-white/10 px-1.5 py-[2px] text-[9px] font-bold text-white/45 transition hover:text-white"
                  title="Chiudi risultato AI"
                >
                  ✕
                </button>
              </div>
            </>
          ) : (
            <>
              <span className="label-micro shrink-0 text-white/35">AI SET</span>
              <div className="library-ai-suggestions nc-scroll-x flex min-w-0 items-center gap-1 overflow-x-auto">
                {AI_PROMPT_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => generateAiSet(suggestion)}
                    className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-2 py-[2px] text-[9px] font-semibold text-white/55 transition hover:border-decka/50 hover:bg-decka/10 hover:text-decka"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
              {aiError && (
                <span className="ml-auto shrink-0 truncate pl-2 text-[9px] font-semibold text-neon-amber" title={aiError}>
                  {aiError}
                </span>
              )}
            </>
          )}
        </div>

        {/* Intestazione tabellare */}
        {isPhone ? (
          <div
            className="grid shrink-0 items-center gap-1 border-b border-white/10 px-2 py-1"
            style={{ gridTemplateColumns: `minmax(0,1fr) 2.4rem 1.7rem 1.3rem repeat(${listDeckIds.length}, 1.5rem)` }}
          >
            <span className="label-micro">Titolo / Artista</span>
            <span className="label-micro text-right">BPM</span>
            <span className="label-micro text-center">Key</span>
            <span />
            {listDeckIds.map((id) => (
              <span key={id} className="label-micro text-center" style={{ color: accentFor(id) }}>
                {id}
              </span>
            ))}
          </div>
        ) : (
          <div className="grid shrink-0 grid-cols-[2rem_1fr_7rem_3.5rem_3rem_3.5rem_2rem_repeat(4,2.6rem)] items-center gap-1 border-b border-white/10 px-3 py-1">
            <span className="label-micro">#</span>
            <span className="label-micro">Titolo</span>
            <span className="label-micro">Artista</span>
            <span className="label-micro text-right">BPM</span>
            <span className="label-micro text-center">Key</span>
            <span className="label-micro text-right">Durata</span>
            <span />
            {ALL_DECK_IDS.map((id) => (
              <span key={id} className="label-micro text-center" style={{ color: accentFor(id) }}>
                Load
              </span>
            ))}
          </div>
        )}

        {/* Righe */}
        <div className="nc-scroll min-h-0 flex-1 overflow-y-auto">
          {tracks.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
              <p className="text-[12px] text-white/40">
                {librarySection === 'demo'
                  ? 'Nessuna demo generata.'
                  : librarySection === 'playlist'
                    ? 'Playlist vuota: aggiungi brani con ★ o crea un set con AI Prompt.'
                    : 'Nessun brano in questa sezione.'}
              </p>
              {librarySection !== 'demo' && librarySection !== 'playlist' && (
                <p className="text-[11px] text-white/30">
                  Usa «CARICA» in alto per aggiungere brani o cartelle.
                </p>
              )}
            </div>
          ) : (
            tracks.map((track, index) => {
              const on = loadedOn(track);
              const inPlaylist = playlistIds.has(track.id);
              if (isPhone) {
                return (
                  <div
                    key={track.id}
                    onClick={() => setSelectedId(track.id)}
                    className={`grid cursor-pointer items-center gap-1 border-b border-white/5 px-2 py-1 transition active:bg-white/5 ${
                      selectedId === track.id ? 'bg-white/[0.07]' : ''
                    }`}
                    style={{ gridTemplateColumns: `minmax(0,1fr) 2.4rem 1.7rem 1.3rem repeat(${listDeckIds.length}, 1.5rem)` }}
                  >
                    <div className="flex min-w-0 flex-col leading-tight">
                      <span className="truncate text-[11px] font-semibold text-white/90" title={track.title}>
                        {track.title}
                        {on && (
                          <span
                            className="on-accent ml-1 rounded px-0.5 text-[7px] font-bold"
                            style={{ background: DECK_ACCENTS[on] }}
                          >
                            {on}
                          </span>
                        )}
                      </span>
                      <span className="truncate text-[9px] text-white/45" title={track.artist}>
                        {track.artist || '—'}
                        {track.duration > 0 ? ` · ${formatDuration(track.duration)}` : ''}
                      </span>
                    </div>
                    <span className="readout text-right text-[9px] text-white/70">
                      {track.bpm > 0 ? track.bpm.toFixed(0) : '—'}
                    </span>
                    <span className="readout text-center text-[9px] text-white/70">
                      {track.key !== '--' ? track.key : '—'}
                    </span>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        togglePlaylist(track.id);
                      }}
                      title={inPlaylist ? 'Rimuovi dalla playlist' : 'Aggiungi alla playlist'}
                      className={`flex items-center justify-center transition ${
                        inPlaylist ? 'text-neon-amber' : 'text-white/25'
                      }`}
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill={inPlaylist ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />
                      </svg>
                    </button>
                    {listDeckIds.map((id) => (
                      <LoadButton key={id} deck={id} accent={accentFor(id)} compact onClick={() => void loadTrackToDeck(id, track)} />
                    ))}
                  </div>
                );
              }
              return (
                <div
                  key={track.id}
                  onClick={() => setSelectedId(track.id)}
                  className={`group grid cursor-pointer grid-cols-[2rem_1fr_7rem_3.5rem_3rem_3.5rem_2rem_repeat(4,2.6rem)] items-center gap-1 border-b border-white/5 px-3 py-1.5 transition hover:bg-white/5 ${
                    selectedId === track.id ? 'bg-white/[0.07]' : ''
                  }`}
                >
                  <span className="readout text-[10px] text-white/30">{index + 1}</span>
                  <span className="truncate text-[12px] text-white/90" title={track.title}>
                    {track.title}
                    {on && (
                      <span
                        className="on-accent ml-1.5 rounded px-1 text-[8px] font-bold"
                        style={{ background: DECK_ACCENTS[on] }}
                      >
                        {on}
                      </span>
                    )}
                  </span>
                  <span className="truncate text-[11px] text-white/45" title={track.artist}>
                    {track.artist || '—'}
                  </span>
                  <span className="readout text-right text-[11px] text-white/70">
                    {track.bpm > 0 ? track.bpm.toFixed(1) : '—'}
                  </span>
                  <span className="readout text-center text-[11px] text-white/70">
                    {track.key !== '--' ? track.key : '—'}
                  </span>
                  <span className="readout text-right text-[11px] text-white/50">
                    {track.duration > 0 ? formatDuration(track.duration) : '—'}
                  </span>
                  <button
                    type="button"
                    onClick={() => togglePlaylist(track.id)}
                    title={inPlaylist ? 'Rimuovi dalla playlist' : 'Aggiungi alla playlist'}
                    className={`flex items-center justify-center transition ${
                      inPlaylist ? 'text-neon-amber' : 'text-white/20 hover:text-white/60'
                    }`}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill={inPlaylist ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />
                    </svg>
                  </button>
                  {ALL_DECK_IDS.map((id) => (
                    <LoadButton key={id} deck={id} accent={accentFor(id)} onClick={() => void loadTrackToDeck(id, track)} />
                  ))}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Scheda Dettagli & Cover Art del brano selezionato */}
      <aside className="hidden w-56 shrink-0 flex-col gap-2 border-l border-white/10 p-2.5 xl:flex" aria-label="Dettagli brano">
        <div className="label-micro">DETTAGLI & COVER ART</div>
        {selectedTrack ? (
          <>
            {/* Cover art generata */}
            <div
              className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border border-white/10"
              style={{
                background: `linear-gradient(135deg, color-mix(in srgb, ${accentFor('A')} 30%, #0a0f06), color-mix(in srgb, ${accentFor('B')} 22%, #06070a))`,
              }}
            >
              <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18V5l12-2v13" />
                <circle cx="6" cy="18" r="3" />
                <circle cx="18" cy="16" r="3" />
              </svg>
              <span className="absolute bottom-1.5 left-2 right-2 truncate font-display text-[11px] font-bold text-white/90">
                {selectedTrack.title}
              </span>
            </div>

            <div className="flex flex-col gap-1 text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-white/40">Artista</span>
                <span className="truncate text-white/85">{selectedTrack.artist || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-white/40">BPM</span>
                <span className="readout text-white/85">{selectedTrack.bpm > 0 ? selectedTrack.bpm.toFixed(1) : '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-white/40">Key</span>
                <span className="readout text-white/85">{selectedTrack.key !== '--' ? selectedTrack.key : '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-white/40">Durata</span>
                <span className="readout text-white/85">{selectedTrack.duration > 0 ? formatDuration(selectedTrack.duration) : '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-white/40">Sezione</span>
                <span className="text-white/85">{selectedTrack.section}</span>
              </div>
              {loadedOn(selectedTrack) && (
                <div className="flex justify-between gap-2">
                  <span className="text-white/40">In consolle</span>
                  <span className="on-accent rounded px-1 text-[9px] font-bold" style={{ background: accentFor(loadedOn(selectedTrack)!) }}>
                    DECK {loadedOn(selectedTrack)}
                  </span>
                </div>
              )}
            </div>

            {/* Load rapido su tutti i deck */}
            <div className="mt-auto grid grid-cols-4 gap-1">
              {ALL_DECK_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => void loadTrackToDeck(id, selectedTrack)}
                  className="tbtn py-1.5 text-[10px] font-extrabold"
                  style={{ color: accentFor(id) }}
                  title={`Carica su Deck ${id}`}
                >
                  {id}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1.6">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="9" cy="9" r="2" />
              <path d="m21 15-3.9-3.9a2 2 0 0 0-2.8 0L6 20" />
            </svg>
            <p className="text-[10px] leading-relaxed text-white/30">
              Seleziona un brano dalla libreria per vedere dettagli e cover art.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}

function LoadButton({
  deck,
  accent,
  onClick,
  compact = false,
}: {
  deck: DeckId;
  accent: string;
  onClick: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded border border-white/10 text-center font-bold transition hover:brightness-125 ${
        compact ? 'py-1 text-[9px] leading-none' : 'py-0.5 text-[9px]'
      }`}
      style={{
        color: accent,
        background: `color-mix(in srgb, ${accent} 7%, transparent)`,
        borderColor: `color-mix(in srgb, ${accent} 25%, transparent)`,
      }}
      title={`Carica su Deck ${deck}`}
    >
      {deck}
    </button>
  );
}

function SectionIcon({ icon }: { icon: 'local' | 'folder' | 'playlist' | 'demo' }) {
  const common = { width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (icon === 'local') {
    return (
      <svg {...common}>
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
    );
  }
  if (icon === 'folder') {
    return (
      <svg {...common}>
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
      </svg>
    );
  }
  if (icon === 'playlist') {
    return (
      <svg {...common}>
        <line x1="8" y1="6" x2="21" y2="6" />
        <line x1="8" y1="12" x2="21" y2="12" />
        <line x1="8" y1="18" x2="21" y2="18" />
        <line x1="3" y1="6" x2="3.01" y2="6" />
        <line x1="3" y1="12" x2="3.01" y2="12" />
        <line x1="3" y1="18" x2="3.01" y2="18" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}
