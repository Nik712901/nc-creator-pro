/**
 * Controlli per aggiungere brani karaoke: file locali universali
 * (MP4, MKV, WEBM, MOV, AVI, M4V, MP3, WAV, FLAC, OGG, MID/MIDI/KAR),
 * testi sincronizzati (.LRC/.SRT/.TXT) e link YouTube (youtube.com,
 * youtu.be, Shorts). Usati nel rack compatto e nella vista fullscreen.
 */
import { useRef, useState } from 'react';
import { useKaraoke, classifyKaraokeFile, isLyricsFile } from '@/context/KaraokeContext';

export interface KaraokeControlsProps {
  compact?: boolean;
  /** Layout ultra-compatto su una sola riga (solo smartphone). */
  phone?: boolean;
}

const FILE_ACCEPT =
  '.mp4,.mkv,.webm,.mov,.avi,.m4v,.mp3,.wav,.flac,.ogg,.m4a,.mid,.midi,.kar,video/*,audio/*';

export function KaraokeControls({ compact = false, phone = false }: KaraokeControlsProps) {
  const { addLocalFile, addYouTube, attachLyrics, current } = useKaraoke();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lyricsInputRef = useRef<HTMLInputElement>(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setLoading(true);
    try {
      let added = 0;
      for (const file of Array.from(files)) {
        if (!classifyKaraokeFile(file)) continue;
        const ok = await addLocalFile(file);
        if (ok) added += 1;
      }
      setError(added === 0 ? 'Formato non supportato.' : null);
      setInfo(added > 0 ? `${added} brano${added === 1 ? '' : 'i'} aggiunto${added === 1 ? '' : 'i'}.` : null);
    } finally {
      setLoading(false);
    }
  };

  const handleLyrics = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const valid = Array.from(files).filter(isLyricsFile);
    if (valid.length === 0) {
      setError('Testo non valido: usa .LRC, .SRT o .TXT.');
      return;
    }
    const count = await attachLyrics(valid);
    if (count > 0) {
      setError(null);
      setInfo(`Testi allegati (${valid[0].name}).`);
    } else {
      setError('Impossibile leggere il file testi.');
    }
  };

  const handleYouTube = () => {
    if (!youtubeUrl.trim()) return;
    const ok = addYouTube(youtubeUrl);
    setError(ok ? null : 'Link YouTube non valido (youtube.com, youtu.be, Shorts).');
    if (ok) {
      setYoutubeUrl('');
      setInfo('Video YouTube aggiunto.');
    }
  };

  return (
    <div className={`flex flex-col ${phone ? 'min-w-0 gap-0.5' : 'gap-1.5'}`}>
      {phone ? (
        /* Smartphone: una sola riga, niente wrap, input elastico */
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
            className="flex shrink-0 items-center gap-1 rounded border border-deckb/30 bg-deckb/10 px-1.5 py-1 text-[8.5px] font-bold tracking-wider text-deckb transition active:bg-deckb/20 disabled:opacity-50"
            title="MP4, MKV, WEBM, MOV, AVI, M4V, MP3, WAV, FLAC, OGG, MID/KAR"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            {loading ? 'CARICO…' : 'FILE'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept={FILE_ACCEPT}
            multiple
            className="hidden"
            onChange={(event) => {
              void handleFiles(event.target.files);
              event.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => lyricsInputRef.current?.click()}
            disabled={!current || current.mediaKind === 'youtube'}
            className="flex shrink-0 items-center gap-1 rounded border border-white/10 bg-white/5 px-1.5 py-1 text-[8.5px] font-bold tracking-wider text-white/70 transition active:bg-white/10 disabled:opacity-35"
            title={current ? 'Allega testi sincronizzati .LRC / .SRT / .TXT al brano corrente' : 'Seleziona prima un brano'}
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 6h16M4 12h10M4 18h7" />
              <path d="M17 14v6M14 17h6" />
            </svg>
            TESTI
          </button>
          <input
            ref={lyricsInputRef}
            type="file"
            accept=".lrc,.srt,.txt"
            multiple
            className="hidden"
            onChange={(event) => {
              void handleLyrics(event.target.files);
              event.target.value = '';
            }}
          />
          <div className="flex min-w-0 flex-1 items-center gap-1">
            <input
              type="text"
              value={youtubeUrl}
              onChange={(event) => setYoutubeUrl(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') handleYouTube();
              }}
              placeholder="Link YouTube / Shorts…"
              className="min-w-0 flex-1 rounded border border-white/10 bg-black/30 px-1.5 py-1 text-[9.5px] text-white placeholder:text-white/30 focus:border-deckb/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleYouTube}
              className="on-accent shrink-0 rounded bg-deckb px-1.5 py-1 text-[8.5px] font-bold tracking-wider transition active:brightness-110"
            >
              ADD
            </button>
          </div>
        </div>
      ) : (
        <div className={`flex gap-1.5 ${compact ? 'flex-wrap' : 'flex-wrap items-center'}`}>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-md border border-deckb/30 bg-deckb/10 px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-deckb transition hover:bg-deckb/20 disabled:opacity-50"
            title="MP4, MKV, WEBM, MOV, AVI, M4V, MP3, WAV, FLAC, OGG, MID/KAR"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            {loading ? 'CARICO…' : 'FILE'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept={FILE_ACCEPT}
            multiple
            className="hidden"
            onChange={(event) => {
              void handleFiles(event.target.files);
              event.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => lyricsInputRef.current?.click()}
            disabled={!current || current.mediaKind === 'youtube'}
            className="flex items-center gap-1.5 rounded-md bg-white/5 px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-white/70 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
            title={current ? 'Allega testi sincronizzati .LRC / .SRT / .TXT al brano corrente' : 'Seleziona prima un brano'}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 6h16M4 12h10M4 18h7" />
              <path d="M17 14v6M14 17h6" />
            </svg>
            TESTI
          </button>
          <input
            ref={lyricsInputRef}
            type="file"
            accept=".lrc,.srt,.txt"
            multiple
            className="hidden"
            onChange={(event) => {
              void handleLyrics(event.target.files);
              event.target.value = '';
            }}
          />

          <div className={`flex min-w-0 gap-1.5 ${compact ? 'w-full' : 'flex-1 basis-56'}`}>
            <input
              type="text"
              value={youtubeUrl}
              onChange={(event) => setYoutubeUrl(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') handleYouTube();
              }}
              placeholder="Link YouTube / youtu.be / Shorts…"
              className="min-w-0 flex-1 rounded-md border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/30 focus:border-deckb/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleYouTube}
              className="on-accent shrink-0 rounded-md bg-deckb px-2.5 py-1.5 text-[10px] font-bold tracking-wider transition hover:brightness-110"
            >
              ADD
            </button>
          </div>
        </div>
      )}
      {!compact && !phone && (
        <p className="text-[9px] leading-tight text-white/30">
          Formati: MP4 · MKV · WEBM · MOV · AVI · M4V · MP3 · WAV · FLAC · OGG · MID/KAR · YouTube · testi LRC/SRT/TXT
        </p>
      )}
      {error && <span className={`${phone ? 'text-[8.5px]' : 'text-[10px]'} text-neon-red`}>{error}</span>}
      {info && !error && <span className={`${phone ? 'text-[8.5px]' : 'text-[10px]'} text-deckb`}>{info}</span>}
    </div>
  );
}
