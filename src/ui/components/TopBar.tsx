import { useRef } from 'react';
import { Disc2, Music2 } from 'lucide-react';
import { useConsole } from '@/ui/store/ConsoleContext';
import { formatRecTime, type DeckSide } from '@/ui/types';

function LoadButton({ side }: { side: DeckSide }) {
  const { decks, loadingDeck, loadTrack, crossfader } = useConsole();
  const inputRef = useRef<HTMLInputElement>(null);
  const deck = decks[side];
  const hasTrack = Boolean(deck.track);
  const isLoading = loadingDeck === side;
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
  const { menuOpen, toggleMenu, recording, recElapsedMs, mode } = useConsole();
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
        <span className={`topbar-mode ${recording ? 'is-recording' : ''}`}>
          {recording ? (
            <>
              <i className="rec-dot" /> REC {formatRecTime(recElapsedMs)}
            </>
          ) : (
            modeLabel
          )}
        </span>
      </div>

      <LoadButton side="B" />
    </header>
  );
}
