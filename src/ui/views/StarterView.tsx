import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Grid3X3,
  Layers,
  Move,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import Deck from '@/ui/components/Deck';
import VerticalFader from '@/ui/components/controls/VerticalFader';
import CrossfaderDock from '@/ui/components/center/CrossfaderDock';
import XyPad from '@/ui/components/XyPad';
import { useConsole } from '@/ui/store/ConsoleContext';
import { applyEngineEq, routeStems } from '@/ui/audio/stems';
import { applyXyEffect, resetXyDeckFx } from '@/ui/audio/fx';
import {
  CLUB_FX_PADS,
  SAMPLER_PADS,
  XY_EFFECTS,
  type DeckSide,
  type StarterFxTab,
  type StemId,
} from '@/ui/types';

const STARTER_TABS: Array<{ id: StarterFxTab; label: string; shortLabel: string; Icon: typeof Move }> = [
  { id: 'xy', label: 'Pad X/Y', shortLabel: 'X/Y', Icon: Move },
  { id: 'pads', label: '8 Pad FX', shortLabel: 'Pad FX', Icon: Zap },
  { id: 'sampler', label: '8 Pad Sampler', shortLabel: 'Sampler', Icon: Grid3X3 },
];

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia(query).matches;
  });
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

function StarterPadGrid<T extends { id: string; label: string; color: string }>({
  pads,
  onTrigger,
}: {
  pads: T[];
  onTrigger: (pad: T) => void;
}) {
  const [hitId, setHitId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const trigger = (pad: T) => {
    onTrigger(pad);
    setHitId(pad.id);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setHitId(null), 220);
  };

  return (
    <div className="starter-fx-pad-grid">
      {pads.map((pad, index) => (
        <button
          key={pad.id}
          type="button"
          className={`starter-fx-pad ${hitId === pad.id ? 'is-hit' : ''}`}
          style={{ ['--pad-color' as string]: pad.color }}
          onClick={() => trigger(pad)}
          aria-label={`Pad ${pad.label}`}
        >
          <span className="starter-fx-pad__num">{index + 1}</span>
          <span className="starter-fx-pad__label">{pad.label}</span>
        </button>
      ))}
    </div>
  );
}

function StarterCenterFx() {
  const {
    engine,
    decks,
    starterXyEffect,
    setStarterXyEffect,
    starterFxTab,
    setStarterFxTab,
    stemRouting,
    toggleStemRouting,
    setStarterFxOpen,
    playClubFx,
    playSampler,
  } = useConsole();
  const effect = XY_EFFECTS.find((item) => item.id === starterXyEffect) ?? XY_EFFECTS[0];

  const targetSides = (): DeckSide[] => {
    const loaded = (['A', 'B'] as DeckSide[]).filter((side) => decks[side].track);
    return loaded.length > 0 ? loaded : ['A', 'B'];
  };

  const handleApply = (x: number, y: number) => {
    targetSides().forEach((side) => {
      applyXyEffect(engine, [side], starterXyEffect, x, y);
      const routedStems = routeStems(decks[side].stems, stemRouting);
      applyEngineEq(engine, side, { ...decks[side], stems: routedStems });
    });
  };

  const handleReset = () => {
    (['A', 'B'] as DeckSide[]).forEach((side) => {
      resetXyDeckFx(engine, side, decks[side]);
      applyEngineEq(engine, side, decks[side]);
    });
  };

  const routingButtons: Array<{ id: StemId; label: string }> = [
    { id: 'drums', label: 'Batteria' },
    { id: 'harmonic', label: 'Strumenti' },
    { id: 'vocals', label: 'Voce' },
  ];

  const subtitle =
    starterFxTab === 'xy'
      ? `Effetto multi-deck con instradamento Stems — ${effect.hint}`
      : starterFxTab === 'pads'
        ? 'Effetti club istantanei sul master'
        : 'One shot sampler e vocal chops';

  return (
    <div className="starter-fx-stage">
      <header className="starter-fx-head">
        <div className="starter-fx-tabs" role="tablist" aria-label="Schede pannello FX">
          {STARTER_TABS.map(({ id, label, shortLabel, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={starterFxTab === id}
              className={`starter-fx-tab ${starterFxTab === id ? 'is-active' : ''}`}
              onClick={() => setStarterFxTab(id)}
              title={label}
              aria-label={label}
            >
              <Icon size={15} />
              <span className="starter-fx-tab__long">{label}</span>
              <span className="starter-fx-tab__short">{shortLabel}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          className="starter-fx-close"
          onClick={() => setStarterFxOpen(false)}
          title="Torna ai piatti"
          aria-label="Chiudi pannello FX e torna ai piatti"
        >
          <X size={15} />
        </button>
        <div className="starter-fx-heading" aria-hidden>
          <h2>
            <Sparkles size={14} /> {starterFxTab === 'xy' ? 'PAD X/Y CENTRALE' : 'PANNELLO FX CENTRALE'}
          </h2>
          <p>{subtitle}</p>
        </div>
      </header>

      <div className="starter-fx-content">
        {starterFxTab === 'xy' && (
          <div className="starter-fx-body">
            <div className="starter-fx-list" role="group" aria-label="Selettore effetti">
              {XY_EFFECTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`fx-list-btn ${starterXyEffect === item.id ? 'is-active' : ''}`}
                  style={{ ['--fx-color' as string]: item.color }}
                  onClick={() => setStarterXyEffect(item.id)}
                  aria-pressed={starterXyEffect === item.id}
                  title={item.hint}
                >
                  <span className="fx-list-btn__dot" />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
            <XyPad
              color={effect.color}
              onApply={handleApply}
              onReset={handleReset}
              ariaLabel="Pad X/Y centrale"
              className="starter-xy-pad"
            />
          </div>
        )}
        {starterFxTab === 'pads' && (
          <StarterPadGrid pads={CLUB_FX_PADS} onTrigger={(pad) => playClubFx(pad.id)} />
        )}
        {starterFxTab === 'sampler' && (
          <StarterPadGrid pads={SAMPLER_PADS} onTrigger={(pad) => playSampler(pad.id)} />
        )}
      </div>

      <footer className="starter-routing">
        <span className="starter-routing__label">
          <Layers size={13} /> INSTRADAMENTO STEMS
        </span>
        {routingButtons.map((stem) => {
          const active = stemRouting[stem.id];
          return (
            <button
              key={stem.id}
              type="button"
              className={`routing-btn ${active ? 'is-active' : ''}`}
              onClick={() => toggleStemRouting(stem.id)}
              aria-pressed={active}
            >
              {stem.label}
            </button>
          );
        })}
      </footer>
    </div>
  );
}

function StarterPadCard<T extends { id: string; label: string; color: string }>({
  title,
  subtitle,
  pads,
  onTrigger,
  renderKey,
}: {
  title: string;
  subtitle: string;
  pads: T[];
  onTrigger: (pad: T) => void;
  renderKey?: (pad: T) => string;
}) {
  const [hitId, setHitId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const trigger = (pad: T) => {
    onTrigger(pad);
    const key = renderKey ? renderKey(pad) : pad.id;
    setHitId(key);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setHitId(null), 200);
  };

  return (
    <section className="starter-pad-card">
      <header className="starter-pad-card__head">
        <span>{title}</span>
        <small>{subtitle}</small>
      </header>
      <div className="starter-pad-grid">
        {pads.map((pad, index) => {
          const key = renderKey ? renderKey(pad) : pad.id;
          return (
            <button
              key={key}
              type="button"
              className={`starter-pad ${hitId === key ? 'is-hit' : ''}`}
              style={{ ['--pad-color' as string]: pad.color }}
              onClick={() => trigger(pad)}
              aria-label={`${title} ${pad.label}`}
            >
              <span className="starter-pad__num">{index + 1}</span>
              <span className="starter-pad__label">{pad.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function PitchRail({ side }: { side: DeckSide }) {
  const { decks, setPitch } = useConsole();
  return (
    <aside className={`starter-pitch starter-pitch--${side.toLowerCase()}`}>
      <span className="starter-pitch__tag">PITCH {side}</span>
      <VerticalFader
        value={decks[side].pitch}
        min={-16}
        max={16}
        step={0.1}
        defaultValue={0}
        bipolar
        color={side === 'A' ? 'var(--deck-a)' : 'var(--deck-b)'}
        onChange={(value) => setPitch(side, value)}
        format={(value) => `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`}
      />
    </aside>
  );
}

function CrossfaderArrows() {
  const { crossfader, setCrossfader } = useConsole();
  const nudge = (delta: number) => setCrossfader(Math.max(-1, Math.min(1, Math.round((crossfader + delta) * 100) / 100)));
  return (
    <>
      <button
        type="button"
        className="xfader-arrow xfader-arrow--left"
        onClick={() => setCrossfader(-1)}
        onDoubleClick={() => nudge(-0.2)}
        title="Sposta crossfader su Deck A"
        aria-label="Crossfader verso Deck A"
      >
        <ChevronLeft size={15} />
      </button>
      <button
        type="button"
        className="xfader-arrow xfader-arrow--right"
        onClick={() => setCrossfader(1)}
        title="Sposta crossfader su Deck B"
        aria-label="Crossfader verso Deck B"
      >
        <ChevronRight size={15} />
      </button>
    </>
  );
}

export default function StarterView() {
  const {
    decks,
    setDeckTool,
    starterFxOpen,
    setStarterFxOpen,
    playClubFx,
    playSampler,
    togglePlay,
    syncDeck,
    jumpCue,
  } = useConsole();

  const isPortrait = useMediaQuery('(max-width: 767px) and (orientation: portrait)');
  const isCompact = useMediaQuery('(max-height: 539px), (min-width: 768px) and (max-width: 1024px)');

  // Su smartphone/tablet Starter mostra sempre i due piatti nudi: eventuali pannelli
  // strumento rimasti aperti da Classic vengono richiusi all'ingresso.
  useEffect(() => {
    if (!isCompact) return;
    setDeckTool('A', 'turntable');
    setDeckTool('B', 'turntable');
  }, [isCompact, setDeckTool]);

  if (isPortrait) {
    return (
      <div className={`console-view starter-view starter-view--portrait ${starterFxOpen ? 'is-fx-open' : ''}`}>
        {!starterFxOpen && (
          <div className="starter-pt-fxrow">
            <button
              type="button"
              className="starter-fx-oval"
              onClick={() => setStarterFxOpen(true)}
              title="Apri il pannello FX centrale al posto dei piatti"
              aria-label="Apri pannello FX centrale"
            >
              <Zap size={13} />
              <span>FX</span>
            </button>
          </div>
        )}

        <div className="starter-pt-main">
          {starterFxOpen ? (
            <StarterCenterFx />
          ) : (
            <div className="starter-decks starter-decks--portrait">
              <Deck side="A" variant="starter" showPitch={false} large />
              <Deck side="B" variant="starter" showPitch={false} large />
            </div>
          )}
        </div>

        <div className="starter-pt-bar">
          <button
            type="button"
            className={`starter-pt-play deck-a ${decks.A.isPlaying ? 'is-playing' : ''}`}
            onClick={() => void togglePlay('A')}
            aria-label={decks.A.isPlaying ? 'Pausa Deck A' : 'Riproduci Deck A'}
          >
            {decks.A.isPlaying ? <Pause size={18} /> : <Play size={18} />}
          </button>

          <div className="starter-pt-xfade">
            <CrossfaderArrows />
            <CrossfaderDock compact />
          </div>

          <button
            type="button"
            className={`starter-pt-play deck-b ${decks.B.isPlaying ? 'is-playing' : ''}`}
            onClick={() => void togglePlay('B')}
            aria-label={decks.B.isPlaying ? 'Pausa Deck B' : 'Riproduci Deck B'}
          >
            {decks.B.isPlaying ? <Pause size={18} /> : <Play size={18} />}
          </button>
        </div>
      </div>
    );
  }

  if (isCompact) {
    return (
      <div className={`console-view starter-view starter-view--landscape ${starterFxOpen ? 'is-fx-open' : ''}`}>
        <div className="starter-ls-main">
          <PitchRail side="A" />
          <div className="starter-ls-center">
            {!starterFxOpen && (
              <div className="starter-ls-fxrow">
                <button
                  type="button"
                  className="starter-fx-oval"
                  onClick={() => setStarterFxOpen(true)}
                  title="Apri il pannello FX centrale al posto dei piatti"
                  aria-label="Apri pannello FX centrale"
                >
                  <Zap size={12} />
                  <span>FX</span>
                </button>
              </div>
            )}
            <div className="starter-ls-stage">
              {starterFxOpen ? (
                <StarterCenterFx />
              ) : (
                <div className="starter-decks starter-decks--landscape">
                  <Deck side="A" variant="starter" showPitch={false} large />
                  <Deck side="B" variant="starter" showPitch={false} large />
                </div>
              )}
            </div>
          </div>
          <PitchRail side="B" />
        </div>

        <div className="starter-ls-bar">
          <div className="starter-ls-controls starter-ls-controls--a">
            <button
              type="button"
              className={`starter-ls-play deck-a ${decks.A.isPlaying ? 'is-playing' : ''}`}
              onClick={() => void togglePlay('A')}
              aria-label={decks.A.isPlaying ? 'Pausa Deck A' : 'Riproduci Deck A'}
            >
              {decks.A.isPlaying ? <Pause size={15} /> : <Play size={15} />}
            </button>
            <button type="button" className="starter-ls-mini" onClick={() => syncDeck('A')} title="Sincronizza Deck A">
              SYNC
            </button>
            <button type="button" className="starter-ls-mini" onClick={() => jumpCue('A')} title="CUE Deck A">
              CUE
            </button>
          </div>

          <div className="starter-ls-xfade">
            <CrossfaderDock compact arrows />
          </div>

          <div className="starter-ls-controls starter-ls-controls--b">
            <button type="button" className="starter-ls-mini" onClick={() => jumpCue('B')} title="CUE Deck B">
              CUE
            </button>
            <button type="button" className="starter-ls-mini" onClick={() => syncDeck('B')} title="Sincronizza Deck B">
              SYNC
            </button>
            <button
              type="button"
              className={`starter-ls-play deck-b ${decks.B.isPlaying ? 'is-playing' : ''}`}
              onClick={() => void togglePlay('B')}
              aria-label={decks.B.isPlaying ? 'Pausa Deck B' : 'Riproduci Deck B'}
            >
              {decks.B.isPlaying ? <Pause size={15} /> : <Play size={15} />}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Desktop / viewport ampi: layout Starter classico
  return (
    <div className={`console-view starter-view ${starterFxOpen ? 'is-fx-open' : ''}`}>
      <div className="starter-main">
        <PitchRail side="A" />

        <div className="starter-stage">
          {starterFxOpen ? (
            <StarterCenterFx />
          ) : (
            <div className="starter-decks">
              <Deck side="A" variant="starter" showPitch={false} large />
              <div className="starter-center-rail">
                <button
                  type="button"
                  className="starter-fx-btn"
                  onClick={() => setStarterFxOpen(true)}
                  title="Apri il pannello FX Centrale al posto dei piatti"
                  aria-label="Apri pannello FX centrale"
                >
                  <span className="starter-fx-btn__icon">
                    <Zap size={20} />
                  </span>
                  <span className="starter-fx-btn__title">FX</span>
                  <span className="starter-fx-btn__sub">CENTRO</span>
                </button>
                <button
                  type="button"
                  className="starter-fx-side"
                  onClick={() => setStarterFxOpen(true)}
                  title="Apri pannello FX Centrale"
                  aria-label="Apri pannello FX Centrale"
                >
                  <Sparkles size={14} />
                </button>
              </div>
              <Deck side="B" variant="starter" showPitch={false} large />
            </div>
          )}
        </div>

        <PitchRail side="B" />
      </div>

      <div className="starter-xfader-row">
        <CrossfaderDock compact />
      </div>

      <div className="starter-bottom">
        <StarterPadCard
          title="8 PAD FX ISTANTANEI"
          subtitle="Club FX"
          pads={CLUB_FX_PADS}
          onTrigger={(pad) => playClubFx(pad.id)}
        />
        <StarterPadCard
          title="8 PAD SAMPLER"
          subtitle="One shot"
          pads={SAMPLER_PADS}
          onTrigger={(pad) => playSampler(pad.id)}
          renderKey={(pad) => pad.id}
        />
      </div>
    </div>
  );
}
