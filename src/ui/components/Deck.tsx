import {
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Headphones,
  Pause,
  Play,
  Repeat,
  SlidersHorizontal,
  Undo2,
} from 'lucide-react';
import Turntable from './Turntable';
import DeckTime from './DeckTime';
import DeckToolPanel from './deckPanels/DeckToolPanel';
import VerticalFader from './controls/VerticalFader';
import { useConsole } from '@/ui/store/ConsoleContext';
import { formatLoopBeats, type ConsoleMode, type DeckSide } from '@/ui/types';

interface DeckProps {
  side: DeckSide;
  variant: ConsoleMode;
  showPitch?: boolean;
  large?: boolean;
}

export default function Deck({ side, variant, showPitch = true, large = false }: DeckProps) {
  const {
    engine,
    decks,
    monitor,
    togglePlay,
    setCue,
    jumpCue,
    syncDeck,
    setPitch,
    adjustLoop,
    toggleLoop,
    setDeckTool,
    beginScratch,
    scratchMove,
    endScratch,
    toggleMonitor,
  } = useConsole();

  const deck = decks[side];
  const hasTrack = Boolean(deck.track);
  const title = deck.track?.title ?? '';
  const accent = side === 'A' ? 'var(--deck-a)' : 'var(--deck-b)';

  return (
    <section
      className={`deck deck-${side.toLowerCase()} deck--${variant} ${large ? 'deck--large' : ''} ${
        hasTrack ? 'has-track' : 'is-empty'
      } ${showPitch && side === 'A' ? 'deck--pitch-left' : ''}`}
      aria-label={`Deck ${side}`}
    >
      <header className="deck-head">
        <div className="deck-head__id">
          <span className="deck-badge">{side}</span>
          <div className="deck-meta">
            <span className="deck-title" title={title || undefined}>
              {hasTrack ? title : 'Nessuna traccia caricata'}
            </span>
            <DeckTime engine={engine} side={side} />
          </div>
        </div>
        <button
          type="button"
          className={`deck-monitor ${monitor[side] ? 'is-active' : ''}`}
          onClick={() => toggleMonitor(side)}
          aria-pressed={monitor[side]}
          title="Monitor cuffia (pre-fader)"
          aria-label={`Monitor cuffia Deck ${side}`}
        >
          <Headphones size={14} />
          <span className="deck-monitor__label">CUE</span>
        </button>
      </header>

      <div className="deck-stage">
        <div className="platter-area">
          {deck.tool === 'turntable' ? (
            <>
              <Turntable
                side={side}
                title={title}
                hasTrack={hasTrack}
                bpm={deck.bpm}
                isPlaying={deck.isPlaying}
                rate={1 + deck.pitch / 100}
                loopActive={deck.loopActive}
                onTogglePlay={() => void togglePlay(side)}
                onScratchStart={() => beginScratch(side)}
                onScratchMove={(deltaSeconds, direction) => scratchMove(side, deltaSeconds, direction)}
                onScratchEnd={() => endScratch(side)}
              />
              <button
                type="button"
                className="deck-functions-btn"
                onClick={() => setDeckTool(side, 'cues')}
                title="Apri gli strumenti del piatto"
              >
                <SlidersHorizontal size={13} />
                <span>Funzioni</span>
              </button>
            </>
          ) : (
            <DeckToolPanel side={side} />
          )}
        </div>

        {showPitch && (
          <div className="deck-pitch">
            <VerticalFader
              label="PITCH"
              sublabel="TEMPO"
              value={deck.pitch}
              min={-16}
              max={16}
              step={0.1}
              defaultValue={0}
              bipolar
              color={accent}
              onChange={(value) => setPitch(side, value)}
              format={(value) => `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`}
            />
          </div>
        )}
      </div>

      <div className="deck-midrow">
        <button type="button" className="deck-sync-btn" onClick={() => syncDeck(side)} title="Sincronizza BPM">
          SYNC
        </button>
        <div className="deck-loop" aria-label="Controllo loop">
          <button
            type="button"
            className="deck-loop__arrow"
            onClick={() => adjustLoop(side, -1)}
            aria-label="Riduci durata loop"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            className={`deck-loop__value ${deck.loopActive ? 'is-active' : ''}`}
            onClick={() => toggleLoop(side)}
            aria-pressed={deck.loopActive}
            title="Attiva / disattiva loop"
          >
            <Repeat size={12} />
            <span>{formatLoopBeats(deck.loopBeats)}</span>
          </button>
          <button
            type="button"
            className="deck-loop__arrow"
            onClick={() => adjustLoop(side, 1)}
            aria-label="Aumenta durata loop"
          >
            <ChevronRight size={15} />
          </button>
        </div>
        <span className="deck-bpm-tag" style={{ color: accent }}>
          {deck.bpm} <small>BPM</small>
        </span>
      </div>

      <div className="deck-transport">
        <button
          type="button"
          className={`transport-btn transport-btn--play ${deck.isPlaying ? 'is-playing' : ''}`}
          onClick={() => void togglePlay(side)}
          aria-label={deck.isPlaying ? `Pausa Deck ${side}` : `Riproduci Deck ${side}`}
        >
          {deck.isPlaying ? <Pause size={17} /> : <Play size={17} />}
          <span>PLAY/PAUSA</span>
        </button>
        <button
          type="button"
          className="transport-btn transport-btn--set"
          onClick={() => setCue(side)}
          title="Imposta punto CUE alla posizione attuale"
        >
          <CircleDot size={15} />
          <span>SET</span>
        </button>
        <button
          type="button"
          className="transport-btn transport-btn--cue"
          onClick={() => jumpCue(side)}
          title="Torna al punto CUE e riproduci"
        >
          <Undo2 size={15} />
          <span>CUE</span>
        </button>
      </div>
    </section>
  );
}
