import { useEffect, useRef, useState } from 'react';
import { Grid3X3, Layers, Mic, Move, Sparkles, X, Zap } from 'lucide-react';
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
  VOCAL_CLUB_PADS,
  XY_EFFECTS,
  type DeckSide,
  type StarterFxTab,
  type StemId,
} from '@/ui/types';

const STARTER_TABS: Array<{ id: StarterFxTab; label: string; shortLabel: string; Icon: typeof Move }> = [
  { id: 'xy', label: 'Pad X/Y', shortLabel: 'X/Y', Icon: Move },
  { id: 'pads', label: '8 Pad FX', shortLabel: 'Pad FX', Icon: Zap },
  { id: 'sampler', label: '8 Pad Sampler', shortLabel: 'Sampler', Icon: Grid3X3 },
  { id: 'vocal', label: 'Vocal & Club', shortLabel: 'Vocal', Icon: Mic },
];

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
  const activeTab = STARTER_TABS.find((tab) => tab.id === starterFxTab) ?? STARTER_TABS[0];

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
      ? `Effetto multi-deck con instradamento Stems · ${effect.hint}`
      : starterFxTab === 'pads'
        ? 'Effetti club istantanei sul master'
        : starterFxTab === 'sampler'
          ? 'One shot sampler e vocal chops'
          : 'Vocal chops, sirene, drop e riser club';

  return (
    <div className="starter-fx-stage">
      <header className="starter-fx-head">
        <div>
          <h2>
            <Sparkles size={15} /> PANNELLO FX CENTRALE
          </h2>
          <p>{subtitle}</p>
        </div>
        <button type="button" className="ghost-btn" onClick={() => setStarterFxOpen(false)}>
          <X size={14} /> Torna ai piatti
        </button>
      </header>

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
          >
            <Icon size={14} />
            <span className="starter-fx-tab__long">{label}</span>
            <span className="starter-fx-tab__short">{shortLabel}</span>
          </button>
        ))}
      </div>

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
        {starterFxTab === 'vocal' && (
          <StarterPadGrid pads={VOCAL_CLUB_PADS} onTrigger={(pad) => playSampler(pad.id)} />
        )}
      </div>

      {starterFxTab === 'xy' ? (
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
      ) : (
        <footer className="starter-fx-hint">
          <span className="starter-fx-tab__live" /> {activeTab.label} · trigger istantaneo sul master
        </footer>
      )}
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

export default function StarterView() {
  const {
    decks,
    setPitch,
    setDeckTool,
    starterFxOpen,
    setStarterFxOpen,
    playClubFx,
    playSampler,
  } = useConsole();

  // Su smartphone Starter mostra sempre i due piatti nudi: eventuali pannelli
  // strumento rimasti aperti da Classic vengono richiusi all'ingresso.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.matchMedia('(max-width: 767px), (max-height: 539px)').matches) return;
    setDeckTool('A', 'turntable');
    setDeckTool('B', 'turntable');
  }, [setDeckTool]);

  return (
    <div className={`console-view starter-view ${starterFxOpen ? 'is-fx-open' : ''}`}>
      <div className="starter-main">
        <aside className="starter-pitch starter-pitch--a">
          <span className="starter-pitch__tag">PITCH A</span>
          <VerticalFader
            value={decks.A.pitch}
            min={-16}
            max={16}
            step={0.1}
            defaultValue={0}
            bipolar
            color="var(--deck-a)"
            onChange={(value) => setPitch('A', value)}
            format={(value) => `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`}
          />
        </aside>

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

        <aside className="starter-pitch starter-pitch--b">
          <span className="starter-pitch__tag">PITCH B</span>
          <VerticalFader
            value={decks.B.pitch}
            min={-16}
            max={16}
            step={0.1}
            defaultValue={0}
            bipolar
            color="var(--deck-b)"
            onChange={(value) => setPitch('B', value)}
            format={(value) => `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`}
          />
        </aside>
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
