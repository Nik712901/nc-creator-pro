import { useEffect, useRef } from 'react';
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
import CdjJog from './CdjJog';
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
    deckStyle,
  } = useConsole();

  const deck = decks[side];
  const hasTrack = Boolean(deck.track);
  const title = deck.track?.title ?? '';
  const accent = side === 'A' ? 'var(--deck-a)' : 'var(--deck-b)';
  const deckRef = useRef<HTMLElement>(null);
  const platterRef = useRef<HTMLDivElement>(null);

  // Reattività audio -> CSS custom properties sul deck (senza re-render React).
  useEffect(() => {
    let raf = 0;
    let level = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const active = engine.isContextRunning() && engine.isDeckPlaying(side);
      const data = active ? engine.getDeckReactivity(side) : { level: 0, bass: 0, beat: 0 };
      level = data.level > level ? data.level : Math.max(data.level, level - dt * 2.4);
      const el = deckRef.current;
      if (el) {
        el.style.setProperty('--deck-level', level.toFixed(3));
        el.style.setProperty('--deck-bass', data.bass.toFixed(3));
        el.style.setProperty('--deck-beat', data.beat.toFixed(3));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine, side]);

  // MATHEMATICAL RESPONSIVE ENGINE: ResizeObserver per diametro esatto del disco
  // Formula: diametro = floor(min(boxWidth, boxHeight) - 16px)
  // Il disco è sempre centrato via flexbox (align-items: center; justify-content: center)
  useEffect(() => {
    const el = platterRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        const diameter = Math.floor(Math.min(width, height) - 16);
        const clamped = Math.max(120, Math.min(390, diameter)); // clamp tra min/max
        el.style.setProperty('--platter-w', `${clamped}px`);
        el.style.setProperty('--platter-h', `${clamped}px`);
        // Passa anche al deck parent per eventuali calcoli derivati
        deckRef.current?.style.setProperty('--deck-platter-size', `${clamped}px`);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <section
      ref={deckRef}
      className={`deck deck-${side.toLowerCase()} deck--${variant} deck--style-${deckStyle} ${
        large ? 'deck--large' : ''
      } ${hasTrack ? 'has-track' : 'is-empty'} ${deck.isPlaying ? 'is-playing' : ''} ${
        deck.tool !== 'turntable' ? 'deck--tool-open' : ''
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
        <div className="platter-area" ref={platterRef}>
          {deck.tool === 'turntable' ? (
            <>
              {deckStyle === 'cdj' ? (
                <CdjJog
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
              ) : (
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
              )}
              <button
                type="button"
                className="deck-functions-btn"
                onClick={() => setDeckTool(side, 'stems')}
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
