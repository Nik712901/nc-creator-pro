import { Headphones, SlidersHorizontal } from 'lucide-react';
import VuMeter from '@/ui/components/VuMeter';
import VerticalFader from '@/ui/components/controls/VerticalFader';
import Knob from '@/ui/components/controls/Knob';
import HorizontalSlider from '@/ui/components/controls/HorizontalSlider';
import { useConsole } from '@/ui/store/ConsoleContext';
import { formatRecTime, type DeckSide } from '@/ui/types';

function ChannelStrip({ side, eqMode }: { side: DeckSide; eqMode: boolean }) {
  const { decks, setVolume, setEqBand } = useConsole();
  const deck = decks[side];
  const color = side === 'A' ? 'var(--deck-a)' : 'var(--deck-b)';

  return (
    <div className={`mix-strip deck-${side.toLowerCase()}`}>
      <div className="mix-strip__head">
        <span className="mix-strip__badge" style={{ background: color }}>
          {side}
        </span>
        <span className="mix-strip__vol">{deck.volume}%</span>
      </div>
      <div className="mix-strip__body">
        {eqMode ? (
          <div className="mix-knobs">
            <Knob
              label="HIGH"
              value={deck.eq.high}
              min={0}
              max={24}
              defaultValue={12}
              onChange={(value) => setEqBand(side, 'high', value)}
              color="#22d3ee"
              size={32}
              format={(value) => `${value - 12 >= 0 ? '+' : ''}${(value - 12).toFixed(0)}`}
            />
            <Knob
              label="MID"
              value={deck.eq.mid}
              min={0}
              max={24}
              defaultValue={12}
              onChange={(value) => setEqBand(side, 'mid', value)}
              color="#a78bfa"
              size={32}
              format={(value) => `${value - 12 >= 0 ? '+' : ''}${(value - 12).toFixed(0)}`}
            />
            <Knob
              label="LOW"
              value={deck.eq.low}
              min={0}
              max={24}
              defaultValue={12}
              onChange={(value) => setEqBand(side, 'low', value)}
              color="#f59e0b"
              size={32}
              format={(value) => `${value - 12 >= 0 ? '+' : ''}${(value - 12).toFixed(0)}`}
            />
          </div>
        ) : (
          <VerticalFader
            value={deck.volume}
            min={0}
            max={100}
            defaultValue={85}
            onChange={(value) => setVolume(side, value)}
            label="VOL"
            color={color}
            format={(value) => `${Math.round(value)}`}
            className="mix-fader"
          />
        )}
      </div>
    </div>
  );
}

export default function MixerTab({ studio }: { studio: boolean }) {
  const {
    engine,
    decks,
    mixerEqMode,
    setMixerEqMode,
    setFilter,
    masterVolume,
    setMasterVolume,
    monitor,
    toggleMonitor,
    recording,
    recElapsedMs,
  } = useConsole();

  return (
    <div className="mixer-tab">
      <div className="mixer-toolbar">
        <span className="mixer-toolbar__title">
          <SlidersHorizontal size={13} /> MIXER
        </span>
        <span className="mixer-filter-tag">FILTER</span>
        <button
          type="button"
          className={`mixer-eq-toggle ${mixerEqMode ? 'is-active' : ''}`}
          onClick={() => setMixerEqMode(!mixerEqMode)}
          aria-pressed={mixerEqMode}
          title="Alterna fader volume / manopole HIGH-MID-LOW"
        >
          EQ
        </button>
      </div>

      {/* Compact (mobile/tablet): manopole FILTER sopra i due fader */}
      <div className="mixer-compact-filters">
        <div className="mcf-item deck-a">
          <Knob
            label="FILTER"
            value={decks.A.filter}
            min={0}
            max={100}
            onChange={(value) => setFilter('A', value)}
            color="var(--deck-a)"
            size={30}
            format={(value) => `${Math.round(value)}`}
          />
        </div>
        <span className="mcf-sep" aria-hidden />
        <div className="mcf-item deck-b">
          <Knob
            label="FILTER"
            value={decks.B.filter}
            min={0}
            max={100}
            onChange={(value) => setFilter('B', value)}
            color="var(--deck-b)"
            size={30}
            format={(value) => `${Math.round(value)}`}
          />
        </div>
      </div>

      <div className="mixer-channels">
        <ChannelStrip side="A" eqMode={mixerEqMode} />
        <div className="mix-vu-wrap">
          <VuMeter engine={engine} />
        </div>
        <ChannelStrip side="B" eqMode={mixerEqMode} />
      </div>

      <div className="mixer-filters">
        <div className="mix-filter-row deck-a">
          <span className="mix-filter-tag">A</span>
          <HorizontalSlider
            value={decks.A.filter}
            min={0}
            max={100}
            onChange={(value) => setFilter('A', value)}
            color="var(--deck-a)"
            ariaLabel="Filtro passa-basso Deck A"
            className="mix-filter-slider"
          />
          <span className="mix-filter-value">{Math.round(decks.A.filter)}</span>
        </div>
        <div className="mix-filter-row deck-b">
          <span className="mix-filter-tag">B</span>
          <HorizontalSlider
            value={decks.B.filter}
            min={0}
            max={100}
            onChange={(value) => setFilter('B', value)}
            color="var(--deck-b)"
            ariaLabel="Filtro passa-basso Deck B"
            className="mix-filter-slider"
          />
          <span className="mix-filter-value">{Math.round(decks.B.filter)}</span>
        </div>
      </div>

      {studio && (
        <div className="regia-strip">
          <div className="regia-monitor">
            {(['A', 'B'] as DeckSide[]).map((side) => (
              <button
                key={side}
                type="button"
                className={`regia-mon-btn ${monitor[side] ? 'is-active' : ''}`}
                onClick={() => toggleMonitor(side)}
                aria-pressed={monitor[side]}
                title={`Monitor cuffia Deck ${side}`}
              >
                <Headphones size={12} /> {side}
              </button>
            ))}
            <span className={`regia-rec ${recording ? 'is-recording' : ''}`}>
              <i className="rec-dot" /> {recording ? formatRecTime(recElapsedMs) : 'REC'}
            </span>
          </div>
          <div className="regia-master">
            <span>MASTER</span>
            <HorizontalSlider
              value={masterVolume}
              min={0}
              max={100}
              onChange={setMasterVolume}
              color="var(--accent)"
              ariaLabel="Volume master"
            />
            <span className="value-tag">{Math.round(masterVolume)}%</span>
          </div>
        </div>
      )}
    </div>
  );
}
