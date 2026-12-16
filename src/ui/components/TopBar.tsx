import { useEffect, useRef, useState } from 'react';
import { Disc2, Disc3, Maximize, Mic, Minimize, Music2 } from 'lucide-react';
import { useConsole } from '@/ui/store/ConsoleContext';
import { formatRecTime, type DeckSide } from '@/ui/types';
import { openKaraokeWindow } from '@/utils/detachedWindows';
import { toggleAppFullscreen } from '@/utils/fullscreen';

interface KaraokeLiveState {
  title: string | null;
  singer: string;
  key: number;
  playing: boolean;
  position: number;
  duration: number;
  lyric: string;
  ext: string;
}

function useKaraokeLive(): KaraokeLiveState | null {
  const [live, setLive] = useState<KaraokeLiveState | null>(null);
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('nc-creator-pro-karaoke-pro');
    let timer = 0;
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as { type?: string } & Partial<KaraokeLiveState> | null;
      if (!data || data.type !== 'state') return;
      if (!data.title && !data.playing) {
        setLive(null);
        return;
      }
      setLive({
        title: data.title ?? null,
        singer: data.singer ?? '',
        key: data.key ?? 0,
        playing: Boolean(data.playing),
        position: data.position ?? 0,
        duration: data.duration ?? 0,
        lyric: data.lyric ?? '',
        ext: data.ext ?? '',
      });
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setLive(null), 5500);
    };
    return () => {
      window.clearTimeout(timer);
      channel.close();
    };
  }, []);
  return live;
}

function KaraokeLiveChip({ live }: { live: KaraokeLiveState }) {
  const title = live.title ?? 'Karaoke Pro';
  const keyLabel = live.key > 0 ? `+${live.key}` : String(live.key);
  const awaitLabel = live.playing ? `${live.singer || 'Live'} · KEY ${keyLabel}` : 'In pausa';
  return (
    <button
      type="button"
      className="karaoke-live-chip"
      onClick={() => {
        if (!openKaraokeWindow()) {
          const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('nc-creator-pro-karaoke-pro') : null;
          channel?.postMessage({ type: 'command', action: 'focus' });
          channel?.close();
        }
      }}
      title={`Karaoke Pro in onda: ${title}${live.lyric ? ` — ${live.lyric}` : ''}`}
    >
      <i aria-hidden />
      <Mic size={11} />
      <span>
        {title} · {awaitLabel}
      </span>
    </button>
  );
}

function LoadButton({ side }: { side: DeckSide }) {
  const { decks, loadingDecks, loadTrack, crossfader } = useConsole();
  const inputRef = useRef<HTMLInputElement>(null);
  const deck = decks[side];
  const hasTrack = Boolean(deck.track);
  const isLoading = loadingDecks[side];
  // Il lato più "aperto" dal crossfader evidenzia il deck corrispondente
  const sideOpen = side === 'A' ? crossfader <= 0.05 : crossfader >= -0.05;

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    void loadTrack(side, file);
  };

  return (
    <div className={`topbar-side topbar-side--${side.toLowerCase()}`}>
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.opus"
        onChange={(event) => {
          handleFile(event.target.files?.[0]);
          event.target.value = '';
        }}
        aria-label={`Carica traccia Deck ${side}`}
      />
      <button
        type="button"
        className={`load-btn load-btn--${side.toLowerCase()} ${hasTrack ? 'has-track' : ''} ${
          isLoading ? 'is-loading' : ''
        } ${sideOpen ? 'is-open' : ''}`}
        onClick={() => inputRef.current?.click()}
        title={hasTrack ? `Deck ${side}: ${deck.track?.title} — clic per sostituire` : `Carica traccia sul Deck ${side}`}
      >
        <span className="load-btn__badge">DECK {side}</span>
        <span className="load-btn__icon">
          {isLoading ? <Disc2 size={17} className="spin-slow" /> : <Music2 size={17} />}
        </span>
        <span className="load-btn__text">
          <span className="load-btn__title">{hasTrack ? deck.track?.title : 'Tap to load'}</span>
          <span className="load-btn__sub">
            {isLoading ? 'Decodifica in corso…' : hasTrack ? 'Clic per sostituire il brano' : 'MP3 · WAV · OGG · M4A'}
          </span>
        </span>
      </button>
    </div>
  );
}

export default function TopBar() {
  const { menuOpen, toggleMenu, recording, recElapsedMs, mode, deckStyle, toggleDeckStyle } = useConsole();
  const [fullscreen, setFullscreen] = useState(false);
  const karaokeLive = useKaraokeLive();

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const onToggleFullscreen = async () => {
    const next = await toggleAppFullscreen();
    setFullscreen(next);
  };
  const modeLabel =
    mode === 'classic'
      ? 'CLASSIC PRO'
      : mode === 'studio'
        ? 'STUDIO REGIA'
        : mode === 'starter'
          ? 'STARTER'
          : 'AUTOMIX';

  return (
    <header className="topbar">
      <LoadButton side="A" />

      <div className="topbar-center">
        <div className="topbar-brand">
          <button
            type="button"
            className={`logo-btn ${menuOpen ? 'is-open' : ''} ${recording ? 'is-recording' : ''}`}
            onClick={toggleMenu}
            aria-expanded={menuOpen}
            aria-haspopup="dialog"
            aria-label="Apri menu NC PRO"
          >
            <span className="logo-btn__ring" aria-hidden />
            <span className="logo-btn__text">
              <strong>NC</strong>
              <small>PRO</small>
            </span>
          </button>
          <div className="topbar-brand__labels">
            <span className={`topbar-mode ${recording ? 'is-recording' : ''}`}>
              {recording ? (
                <>
                  <i className="rec-dot" /> REC {formatRecTime(recElapsedMs)}
                </>
              ) : (
                modeLabel
              )}
            </span>
            <div className="topbar-tools">
              <button
                type="button"
                className={`topbar-tool-btn topbar-tool-btn--style ${deckStyle === 'cdj' ? 'is-cdj' : ''}`}
                onClick={toggleDeckStyle}
                title={deckStyle === 'cdj' ? 'Passa al giradischi Vinile Classico' : 'Passa al jog CDJ Club Pro'}
                aria-label="Cambia stile deck"
              >
                <Disc3 size={10} />
                <span>{deckStyle === 'cdj' ? 'CDJ PRO' : 'VINILE'}</span>
              </button>
              <button
                type="button"
                className={`topbar-tool-btn ${fullscreen ? 'is-active' : ''}`}
                onClick={() => void onToggleFullscreen()}
                title="Schermo intero (F11)"
                aria-label="Attiva o disattiva schermo intero"
              >
                {fullscreen ? <Minimize size={10} /> : <Maximize size={10} />}
                <span>SCHERMO INTERO</span>
              </button>
            </div>
          </div>
        </div>
        {karaokeLive && <KaraokeLiveChip live={karaokeLive} />}
      </div>

      <LoadButton side="B" />
    </header>
  );
}
