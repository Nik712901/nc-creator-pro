import VerticalFader from '@/ui/components/controls/VerticalFader';
import { useConsole } from '@/ui/store/ConsoleContext';
import type { DeckSide } from '@/ui/types';

export default function EqFilterPanel({ side }: { side: DeckSide }) {
  const { decks, setEqBand, setFilter } = useConsole();
  const deck = decks[side];

  return (
    <div className="eq-panel">
      <VerticalFader
        label="LOW"
        value={deck.eq.low}
        min={0}
        max={24}
        defaultValue={12}
        onChange={(value) => setEqBand(side, 'low', value)}
        color="#f59e0b"
        step={0.5}
        bipolar
        format={(value) => `${value - 12 >= 0 ? '+' : ''}${(value - 12).toFixed(1)}`}
      />
      <VerticalFader
        label="MID"
        value={deck.eq.mid}
        min={0}
        max={24}
        defaultValue={12}
        onChange={(value) => setEqBand(side, 'mid', value)}
        color="#a78bfa"
        step={0.5}
        bipolar
        format={(value) => `${value - 12 >= 0 ? '+' : ''}${(value - 12).toFixed(1)}`}
      />
      <VerticalFader
        label="HIGH"
        value={deck.eq.high}
        min={0}
        max={24}
        defaultValue={12}
        onChange={(value) => setEqBand(side, 'high', value)}
        color="#22d3ee"
        step={0.5}
        bipolar
        format={(value) => `${value - 12 >= 0 ? '+' : ''}${(value - 12).toFixed(1)}`}
      />
      <VerticalFader
        label="FILTER"
        value={deck.filter}
        min={0}
        max={100}
        defaultValue={0}
        onChange={(value) => setFilter(side, value)}
        color="#f472b6"
        format={(value) => `${Math.round(value)}%`}
      />
    </div>
  );
}
