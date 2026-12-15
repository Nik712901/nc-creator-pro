import { useRef } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FolderPlus,
  ListMusic,
  Pause,
  Play,
  Plus,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import DeckTime from '@/ui/components/DeckTime';
import { useConsole } from '@/ui/store/ConsoleContext';
import {
  AUTOMIX_BEATS_OPTIONS,
  MIX_TRANSITIONS,
  formatTime,
  type DeckSide,
} from '@/ui/types';

const STATUS_LABEL: Record<string, string> = {
  queued: 'In coda',
  'on-air': 'In onda',
  played: 'Riprodotto',
};

export default function AutomixView() {
  const {
    engine,
    decks,
    automix,
    addAutomixFiles,
    removeAutomixItem,
    moveAutomixItem,
    clearAutomix,
    loadAutomixItem,
    setAutomixTransition,
    setAutomixBeats,
    setAutomixAuto,
    mixNow,
    togglePlay,
  } = useConsole();
  const inputRef = useRef<HTMLInputElement>(null);

  const activeSide = automix.activeDeck;
  const activeDeck = decks[activeSide];
  const queuedCount = automix.queue.filter((item) => item.status === 'queued').length;
  const activeTitle = activeDeck.track?.title ?? 'Nessun brano in onda';
  const otherSide: DeckSide = activeSide === 'A' ? 'B' : 'A';

  return (
    <div className="console-view automix-view">
      <section className="automix-queue panel">
        <header className="automix-head">
          <div className="automix-head__title">
            <h2>
              <ListMusic size={17} /> CODA BRANI
            </h2>
            <p>
              {automix.queue.length === 0
                ? 'Aggiungi i tuoi brani per creare una scaletta automatica'
                : `${automix.queue.length} brani · ${queuedCount} in attesa`}
            </p>
          </div>
          <div className="automix-head__actions">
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
              aria-label="Aggiungi brani alla coda"
            />
            <button type="button" className="primary-btn" onClick={() => inputRef.current?.click()}>
              <FolderPlus size={15} /> Aggiungi brani
            </button>
            <button
              type="button"
              className="ghost-btn"
              onClick={clearAutomix}
              disabled={automix.queue.length === 0}
            >
              <Trash2 size={14} /> Svuota
            </button>
          </div>
        </header>

        <div className="automix-list">
          {automix.queue.length === 0 ? (
            <div className="automix-empty">
              <span className="automix-empty__icon">
                <Plus size={26} />
              </span>
              <strong>La coda è vuota</strong>
              <p>Carica più tracce audio: AutoMix le collegherà con la transizione scelta.</p>
              <button type="button" className="primary-btn" onClick={() => inputRef.current?.click()}>
                <FolderPlus size={15} /> Seleziona file audio
              </button>
            </div>
          ) : (
            automix.queue.map((item, index) => (
              <div key={item.id} className={`automix-item is-${item.status}`}>
                <span className="automix-index">
                  {item.status === 'on-air' ? <span className="eq-bars"><i /><i /><i /></span> : index + 1}
                </span>
                <div className="automix-item__info">
                  <span className="automix-item__title" title={item.title}>
                    {item.title}
                  </span>
                  <span className="automix-item__meta">
                    {formatTime(item.duration)} · {item.bpm} BPM · <em>{STATUS_LABEL[item.status]}</em>
                  </span>
                </div>
                <div className="automix-item__actions">
                  <button
                    type="button"
                    onClick={() => moveAutomixItem(item.id, -1)}
                    disabled={index === 0}
                    title="Sposta su"
                    aria-label="Sposta su"
                  >
                    <ChevronUp size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveAutomixItem(item.id, 1)}
                    disabled={index === automix.queue.length - 1}
                    title="Sposta giù"
                    aria-label="Sposta giù"
                  >
                    <ChevronDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="mini-deck-btn mini-deck-btn--a"
                    onClick={() => void loadAutomixItem(item.id, 'A')}
                    title="Carica sul Deck A"
                  >
                    A
                  </button>
                  <button
                    type="button"
                    className="mini-deck-btn mini-deck-btn--b"
                    onClick={() => void loadAutomixItem(item.id, 'B')}
                    title="Carica sul Deck B"
                  >
                    B
                  </button>
                  <button
                    type="button"
                    className="danger-icon"
                    onClick={() => removeAutomixItem(item.id)}
                    title="Rimuovi dalla coda"
                    aria-label="Rimuovi dalla coda"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <aside className="automix-side">
        <section className={`automix-now panel deck-${activeSide.toLowerCase()}`}>
          <div className="automix-panel-title">
            <span>ORA IN ONDA</span>
            <span className="automix-deck-chip" style={{ background: activeSide === 'A' ? 'var(--deck-a)' : 'var(--deck-b)' }}>
              DECK {activeSide}
            </span>
          </div>
          <div className="automix-now__track">
            <span className="automix-now__label">In riproduzione</span>
            <strong title={activeTitle}>{activeTitle}</strong>
            <span className="automix-now__meta">
              <DeckTime engine={engine} side={activeSide} /> · {activeDeck.bpm} BPM
            </span>
          </div>
          <div className="automix-now__next">
            <span>Prossimo</span>
            <strong>
              {automix.queue.find((item) => item.status === 'queued')?.title ?? '— fine coda —'}
            </strong>
          </div>
          <div className={`automix-progress ${automix.transitioning ? 'is-active' : ''}`}>
            <div className="automix-progress__fill" style={{ width: `${Math.round(automix.progress * 100)}%` }} />
          </div>
          <div className="automix-now__actions">
            <button
              type="button"
              className="transport-btn transport-btn--play"
              onClick={() => void togglePlay(activeSide)}
              disabled={!activeDeck.track}
            >
              {activeDeck.isPlaying ? <Pause size={15} /> : <Play size={15} />}
              <span>{activeDeck.isPlaying ? 'PAUSA' : 'PLAY'}</span>
            </button>
            <button
              type="button"
              className="ghost-btn"
              onClick={() => void loadAutomixItem(automix.queue.find((i) => i.status === 'queued')?.id ?? '', otherSide)}
              disabled={queuedCount === 0}
              title={`Precarica il prossimo brano sul Deck ${otherSide}`}
            >
              Precarica Deck {otherSide}
            </button>
          </div>
        </section>

        <section className="automix-config panel">
          <div className="automix-panel-title">
            <span>TRANSIZIONE</span>
          </div>
          <div className="automix-transitions">
            {MIX_TRANSITIONS.map((transition) => (
              <button
                key={transition.id}
                type="button"
                className={`transition-btn ${automix.transition === transition.id ? 'is-active' : ''}`}
                onClick={() => setAutomixTransition(transition.id)}
                aria-pressed={automix.transition === transition.id}
                title={transition.hint}
              >
                <strong>{transition.label}</strong>
                <small>{transition.hint}</small>
              </button>
            ))}
          </div>

          <div className="automix-panel-title automix-panel-title--spaced">
            <span>DURATA IN BATTUTE</span>
          </div>
          <div className="automix-beats">
            {AUTOMIX_BEATS_OPTIONS.map((beats) => (
              <button
                key={beats}
                type="button"
                className={`beats-btn ${automix.beats === beats ? 'is-active' : ''}`}
                onClick={() => setAutomixBeats(beats)}
                aria-pressed={automix.beats === beats}
              >
                {beats}
                <small>beat</small>
              </button>
            ))}
          </div>

          <div className="automix-auto-row">
            <div>
              <strong>AutoMix automatico</strong>
              <small>Avanza da solo in base alla durata scelta</small>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={automix.auto}
              className={`toggle-switch ${automix.auto ? 'is-on' : ''}`}
              onClick={() => setAutomixAuto(!automix.auto)}
              aria-label="Attiva AutoMix automatico"
            >
              <span />
            </button>
          </div>

          <button
            type="button"
            className="automix-mix-btn"
            onClick={() => void mixNow()}
            disabled={automix.transitioning || (queuedCount === 0 && !decks[otherSide].track && !activeDeck.track)}
          >
            <Zap size={17} />
            <span>{automix.transitioning ? 'TRANSIZIONE IN CORSO…' : 'MIX ADESSO'}</span>
          </button>
        </section>
      </aside>
    </div>
  );
}
