import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FolderPlus,
  ListMusic,
  SkipForward,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useConsole } from '@/ui/store/ConsoleContext';
import {
  AUTOMIX_BEATS_OPTIONS,
  CROSSFADER_FX_OPTIONS,
  MIX_TRANSITIONS,
  formatTime,
} from '@/ui/types';

/**
 * Popover compatto AutoMix / Crossfader FX (smartphone e tablet < 1024px).
 * I due giradischi restano visibili ai lati: il popover si apre solo al centro,
 * con lista transizioni + coda brani scorrevoli e riga controlli fissa in basso.
 */
export default function AutomixPopover({ onClose }: { onClose: () => void }) {
  const {
    automix,
    decks,
    addAutomixFiles,
    removeAutomixItem,
    loadAutomixItem,
    setAutomixTransition,
    setAutomixBeats,
    setAutomixAuto,
    setCrossfaderFx,
    crossfaderFx,
    mixNow,
  } = useConsole();
  const inputRef = useRef<HTMLInputElement>(null);
  const beatsIndex = Math.max(0, AUTOMIX_BEATS_OPTIONS.indexOf(automix.beats));
  const queuedCount = automix.queue.filter((item) => item.status === 'queued').length;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const nudgeBeats = (direction: -1 | 1) => {
    const next = AUTOMIX_BEATS_OPTIONS[(beatsIndex + direction + AUTOMIX_BEATS_OPTIONS.length) % AUTOMIX_BEATS_OPTIONS.length];
    setAutomixBeats(next);
  };

  const canMix = !automix.transitioning && (queuedCount > 0 || decks.A.track || decks.B.track);

  return (
    <div className="automix-pop-layer" role="dialog" aria-modal="true" aria-label="AutoMix e Crossfader FX">
      <div className="automix-pop-backdrop" onClick={onClose} aria-hidden />
      <section className="automix-pop">
        <header className="automix-pop__head">
          <span className="automix-pop__title">
            <ListMusic size={13} /> AUTOMIX
          </span>
          <button type="button" className="automix-pop__close" onClick={onClose} aria-label="Chiudi popover AutoMix">
            <X size={14} />
          </button>
        </header>

        <div className="automix-pop__scroll">
          <div className="automix-pop__label">
            <SlidersHorizontal size={11} /> CROSSFADER FX
          </div>
          <div className="automix-pop__cfxfx">
            {CROSSFADER_FX_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`automix-pop__cfx ${crossfaderFx === option.id ? 'is-active' : ''}`}
                onClick={() => setCrossfaderFx(option.id)}
                aria-pressed={crossfaderFx === option.id}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="automix-pop__label">EFFETTI TRANSIZIONE</div>
          <div className="automix-pop__transitions">
            {MIX_TRANSITIONS.map((transition) => (
              <button
                key={transition.id}
                type="button"
                className={`automix-pop__transition ${automix.transition === transition.id ? 'is-active' : ''}`}
                onClick={() => setAutomixTransition(transition.id)}
                aria-pressed={automix.transition === transition.id}
                title={transition.hint}
              >
                <strong>{transition.label}</strong>
                <small>{transition.hint}</small>
              </button>
            ))}
          </div>

          <div className="automix-pop__label automix-pop__label--row">
            <span>CODA BRANI</span>
            <input
              ref={inputRef}
              type="file"
              className="sr-only"
              multiple
              accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.opus"
              onChange={(event) => {
                if (event.target.files?.length) void addAutomixFiles(event.target.files);
                event.target.value = '';
              }}
              aria-label="Aggiungi brani alla coda AutoMix"
            />
            <button type="button" className="automix-pop__add" onClick={() => inputRef.current?.click()}>
              <FolderPlus size={12} /> Aggiungi
            </button>
          </div>
          <div className="automix-pop__queue">
            {automix.queue.length === 0 ? (
              <div className="automix-pop__empty">Nessun brano in coda: aggiungi tracce audio.</div>
            ) : (
              automix.queue.map((item) => (
                <div key={item.id} className={`automix-pop__item is-${item.status}`}>
                  <span className="automix-pop__item-dot" aria-hidden />
                  <div className="automix-pop__item-info">
                    <strong title={item.title}>{item.title}</strong>
                    <small>
                      {formatTime(item.duration)} · {item.bpm} BPM
                    </small>
                  </div>
                  <button
                    type="button"
                    className="automix-pop__item-load"
                    onClick={() => void loadAutomixItem(item.id, automix.activeDeck)}
                    title={`Carica sul Deck ${automix.activeDeck}`}
                  >
                    {automix.activeDeck}
                  </button>
                  <button
                    type="button"
                    className="automix-pop__item-x"
                    onClick={() => removeAutomixItem(item.id)}
                    aria-label={`Rimuovi ${item.title} dalla coda`}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <footer className="automix-pop__footer">
          <div className="automix-pop__tempo">
            <span>Mix tempo</span>
            <button
              type="button"
              role="switch"
              aria-checked={automix.auto}
              className={`toggle-switch automix-pop__toggle ${automix.auto ? 'is-on' : ''}`}
              onClick={() => setAutomixAuto(!automix.auto)}
              aria-label="Attiva mix automatico a tempo"
            >
              <span />
            </button>
          </div>
          <div className="automix-pop__beats">
            <button type="button" onClick={() => nudgeBeats(-1)} aria-label="Battute precedenti">
              <ChevronLeft size={14} />
            </button>
            <span>{automix.beats} bars</span>
            <button type="button" onClick={() => nudgeBeats(1)} aria-label="Battute successive">
              <ChevronRight size={14} />
            </button>
          </div>
          <button
            type="button"
            className="automix-pop__mix"
            onClick={() => {
              onClose();
              void mixNow();
            }}
            disabled={!canMix}
          >
            <SkipForward size={16} />
            <span>{automix.transitioning ? 'IN CORSO…' : 'MIX ADESSO'}</span>
          </button>
        </footer>
      </section>
    </div>
  );
}
