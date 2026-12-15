import { useEffect, useRef, useState } from 'react';
import { Layers, Plus, Sparkles, X, Zap } from 'lucide-react';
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
  type StemId,
} from '@/ui/types';

function StarterCenterFx() {
  const {
    engine,
    decks,
    starterXyEffect,
    setStarterXyEffect,
    stemRouting,
    toggleStemRouting,
    setStarterFxOpen,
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

  return (
    <div className="starter-fx-stage">
      <header className="starter-fx-head">
        <div>
          <h2>
            <Sparkles size={15} /> PAD X/Y CENTRALE
          </h2>
          <p>Effetto multi-deck con instradamento Stems · {effect.hint}</p>
        </div>
        <button type="button" className="ghost-btn" onClick={() => setStarterFxOpen(false)}>
          <X size={14} /> Torna ai piatti
        </button>
      </header>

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

export default function StarterView() {
  const {
    decks,
    setPitch,
    starterFxOpen,
    setStarterFxOpen,
    playClubFx,
    playSampler,
  } = useConsole();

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
                  title="Apri il Pad X/Y Centrale al posto dei piatti"
                  aria-label="Apri tasto centrale FX Pad X/Y"
                >
                  <span className="starter-fx-btn__icon">
                    <Zap size={20} />
                  </span>
                  <span className="starter-fx-btn__title">FX</span>
                  <span className="starter-fx-btn__sub">PAD X/Y</span>
                </button>
                <button
                  type="button"
                  className="starter-fx-side"
                  onClick={() => setStarterFxOpen(true)}
                  title="Apri Pad X/Y Centrale"
                  aria-label="Apri Pad X/Y Centrale"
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
