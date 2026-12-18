import { useRef, useState } from 'react';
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
import Deck from '@/ui/components/Deck';
import DeckTime from '@/ui/components/DeckTime';
import CrossfaderDock from '@/ui/components/center/CrossfaderDock';
import AutomixPopover from '@/ui/components/center/AutomixPopover';
import useMediaQuery, { MOBILE_POPOVER_QUERY } from '@/ui/hooks/useMediaQuery';
import { useConsole } from '@/ui/store/ConsoleContext';
import {
  AUTOMIX_BEATS_OPTIONS,
  AUTOMIX_MIX_POINT_OPTIONS,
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
    setAutomixMixPoint,
    setAutomixAuto,
    mixNow,
    togglePlay,
  } = useConsole();
  const inputRef = useRef<HTMLInputElement>(null);
  const isMobile = useMediaQuery(MOBILE_POPOVER_QUERY);
  const [popoverOpen, setPopoverOpen] = useState(false);

  const activeSide = automix.activeDeck;
  const activeDeck = decks[activeSide];
  const queuedCount = automix.queue.filter((item) => item.status === 'queued').length;
  const activeTitle = activeDeck.track?.title ?? 'Nessun brano in onda';
  const otherSide: DeckSide = activeSide === 'A' ? 'B' : 'A';
  const nextQueued = automix.queue.find((item) => item.status === 'queued');

  // Smartphone/tablet: 2 piatti sempre visibili ai lati + popover compatto al centro.
  if (isMobile) {
    return (
      <div className="console-view automix-view automix-view--compact">
        <div className="automix-compact-stage">
          <Deck side="A" variant="automix" showPitch={false} large />
          <div className="automix-compact-rail">
            <button
              type="button"
              className={`automix-compact-btn ${automix.transitioning ? 'is-transitioning' : ''}`}
              onClick={() => setPopoverOpen(true)}
              title="Apri AutoMix: transizioni, coda brani e Mix adesso"
              aria-label="Apri popover AutoMix"
            >
              <ListMusic size={16} />
              <span>AutoMix</span>
              <small>⌄</small>
            </button>
            <div className="automix-compact-xfade">
              <CrossfaderDock compact arrows />
            </div>
          </div>
          <Deck side="B" variant="automix" showPitch={false} large />
        </div>
        {popoverOpen && <AutomixPopover onClose={() => setPopoverOpen(false)} />}
      </div>
    );
  }

  return (
    <div className="console-view automix-view">
      <section className="automix-decks" aria-label="Due giradischi AutoMix">
        <Deck side="A" variant="automix" showPitch={false} large />

        <aside className="automix-now panel">
          <div className="automix-panel-title">
            <span>ORA IN ONDA</span>
            <span
              className="automix-deck-chip"
              style={{ background: activeSide === 'A' ? 'var(--deck-a)' : 'var(--deck-b)' }}
            >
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
            <strong title={nextQueued?.title}>{nextQueued?.title ?? '— fine coda —'}</strong>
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
              onClick={() => void loadAutomixItem(nextQueued?.id ?? '', otherSide)}
              disabled={queuedCount === 0}
              title={`Precarica il prossimo brano sul Deck ${otherSide}`}
            >
              Precarica {otherSide}
            </button>
          </div>
        </aside>

        <Deck side="B" variant="automix" showPitch={false} large />
      </section>

      <section className="automix-module panel" aria-label="Modulo AutoMix">
        <div className="automix-queue automix-queue--compact">
          <header className="automix-head">
            <div className="automix-head__title">
              <h2>
                <ListMusic size={16} /> CODA BRANI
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
              <div className="automix-empty automix-empty--compact">
                <span className="automix-empty__icon">
                  <Plus size={22} />
                </span>
                <strong>La coda è vuota</strong>
                <p>Carica tracce audio: AutoMix le collegherà con la transizione scelta.</p>
                <button type="button" className="primary-btn" onClick={() => inputRef.current?.click()}>
                  <FolderPlus size={15} /> Seleziona file audio
                </button>
              </div>
            ) : (
              automix.queue.map((item, index) => (
                <div key={item.id} className={`automix-item is-${item.status}`}>
                  <span className="automix-index">
                    {item.status === 'on-air' ? (
                      <span className="eq-bars">
                        <i />
                        <i />
                        <i />
                      </span>
                    ) : (
                      index + 1
                    )}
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
        </div>

        <div className="automix-config automix-config--module">
          <div className="automix-panel-title">
            <span>TRANSIZIONE</span>
            <small>{MIX_TRANSITIONS.find((item) => item.id === automix.transition)?.hint}</small>
          </div>
          <div className="automix-transitions automix-transitions--six">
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

          <div className="automix-inline-groups">
            <div className="automix-inline-group">
              <div className="automix-panel-title">
                <span>DURATA (BATTUTE)</span>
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
                    <small>battute</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="automix-inline-group">
              <div className="automix-panel-title">
                <span>PUNTO DI MIX</span>
              </div>
              <div className="automix-beats automix-beats--point">
                {AUTOMIX_MIX_POINT_OPTIONS.map((point) => (
                  <button
                    key={point}
                    type="button"
                    className={`beats-btn ${automix.mixPoint === point ? 'is-active' : ''}`}
                    onClick={() => setAutomixMixPoint(point)}
                    aria-pressed={automix.mixPoint === point}
                    title={`Avvia la transizione al ${point}% del brano`}
                  >
                    {point}%
                    <small>mix</small>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="automix-auto-row">
            <div>
              <strong>AutoMix automatico</strong>
              <small>Avanza da solo al punto di mix scelto</small>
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
            <button
              type="button"
              className="automix-mix-btn"
              onClick={() => void mixNow()}
              disabled={
                automix.transitioning ||
                (queuedCount === 0 && !decks[otherSide].track && !activeDeck.track)
              }
            >
              <Zap size={17} />
              <span>{automix.transitioning ? 'TRANSIZIONE IN CORSO…' : 'MIX ADESSO'}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
