import { useState } from 'react';
import { Disc3, Grid3X3, Layers, Mic, Move, SlidersHorizontal } from 'lucide-react';
import XyPad from '@/ui/components/XyPad';
import HotCuesPanel from './HotCuesPanel';
import EqFilterPanel from './EqFilterPanel';
import StemsPanel from './StemsPanel';
import VocalFxPanel from './VocalFxPanel';
import { useConsole } from '@/ui/store/ConsoleContext';
import { applyEngineEq } from '@/ui/audio/stems';
import { applyXyEffect, resetXyDeckFx } from '@/ui/audio/fx';
import { XY_EFFECTS, type DeckSide, type DeckToolTab, type XyEffectId } from '@/ui/types';

const TABS: Array<{ id: DeckToolTab; label: string; shortLabel: string; Icon: typeof Disc3 }> = [
  { id: 'turntable', label: 'Giradischi', shortLabel: 'Vinile', Icon: Disc3 },
  { id: 'cues', label: 'Hot Cues', shortLabel: 'Cues', Icon: Grid3X3 },
  { id: 'xy', label: 'Pad X/Y FX', shortLabel: 'X/Y', Icon: Move },
  { id: 'eq', label: 'EQ & Filter', shortLabel: 'EQ', Icon: SlidersHorizontal },
  { id: 'stems', label: 'Stems', shortLabel: 'Stems', Icon: Layers },
  { id: 'vocal', label: 'Vocal & FX', shortLabel: 'Vocal', Icon: Mic },
];

export default function DeckToolPanel({ side }: { side: DeckSide }) {
  const { engine, decks, setDeckTool } = useConsole();
  const deck = decks[side];
  const [xyEffect, setXyEffect] = useState<XyEffectId>('filtro');
  const selectedEffect = XY_EFFECTS.find((effect) => effect.id === xyEffect) ?? XY_EFFECTS[2];

  const handleXyApply = (x: number, y: number) => {
    applyXyEffect(engine, [side], xyEffect, x, y);
  };

  const handleXyReset = () => {
    resetXyDeckFx(engine, side, decks[side]);
    applyEngineEq(engine, side, decks[side]);
  };

  return (
    <div className="deck-tool-panel">
      <div className="deck-tool-tabs" role="tablist" aria-label={`Strumenti Deck ${side}`}>
        {TABS.map(({ id, label, shortLabel, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={deck.tool === id}
            className={`deck-tool-tab ${deck.tool === id ? 'is-active' : ''}`}
            onClick={() => {
              if (deck.tool === 'xy') handleXyReset();
              setDeckTool(side, id);
            }}
            title={label}
          >
            <Icon size={14} />
            <span className="deck-tool-tab__long">{label}</span>
            <span className="deck-tool-tab__short">{shortLabel}</span>
          </button>
        ))}
      </div>

      <div className="deck-tool-body">
        {deck.tool === 'cues' && <HotCuesPanel side={side} />}
        {deck.tool === 'eq' && <EqFilterPanel side={side} />}
        {deck.tool === 'stems' && <StemsPanel side={side} />}
        {deck.tool === 'vocal' && <VocalFxPanel side={side} />}
        {deck.tool === 'xy' && (
          <div className="xy-panel">
            <div className="xy-effects">
              {XY_EFFECTS.map((effect) => (
                <button
                  key={effect.id}
                  type="button"
                  className={`xy-effect-chip ${xyEffect === effect.id ? 'is-active' : ''}`}
                  style={{ ['--chip-color' as string]: effect.color }}
                  onClick={() => setXyEffect(effect.id)}
                  aria-pressed={xyEffect === effect.id}
                  title={effect.hint}
                >
                  {effect.label}
                </button>
              ))}
            </div>
            <XyPad
              color={selectedEffect.color}
              onApply={handleXyApply}
              onReset={handleXyReset}
              ariaLabel={`Pad X/Y FX Deck ${side}`}
            />
          </div>
        )}
      </div>
    </div>
  );
}
