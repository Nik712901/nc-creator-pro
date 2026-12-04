import TouchLevel from './TouchLevel';
import MechanicalFader from '@/components/common/MechanicalFader';
import VuMeter from './VuMeter';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, ProDeckState } from '@/types';

type ChannelStripSection = 'all' | 'knobs' | 'fader';

interface ChannelStripProps {
  deckKey: DeckKey;
  accent: string;
  state: ProDeckState;
  compact?: boolean;
  dense?: boolean;
  /** Sezione da mostrare: manopole, fader o entrambi. */
  section?: ChannelStripSection;
  onChange: (deckKey: DeckKey, patch: Partial<ProDeckState>) => void;
  getLevel?: () => number;
  engine?: DJEngine;
  video?: boolean;
  className?: string;
}

export default function ChannelStrip({
  deckKey,
  accent,
  state,
  compact = false,
  dense = false,
  section = 'all',
  onChange,
  getLevel,
  engine,
  video = false,
  className,
}: ChannelStripProps) {
  const showKnobs = section !== 'fader';
  const showFader = section !== 'knobs';
  const controlSize = dense ? 26 : compact ? 30 : 34;
  const faderHeightClass = video ? 'h-40' : 'h-64';
  const eqFormat = (value: number) => (value === 12 ? '0' : `${value > 12 ? '+' : ''}${Math.round(value - 12)}`);

  const deckBadge = (
    <span
      className={cn(
        'rounded flex items-center justify-center font-black text-black shrink-0',
        compact ? 'w-4 h-4 text-xs font-extrabold' : 'w-5 h-5 text-xs font-extrabold',
      )}
      style={{ background: accent, boxShadow: `0 0 8px ${accent}55` }}
    >
      {deckKey}
    </span>
  );

  const eqControls = (
    <>
      <TouchLevel
        label={dense ? 'HI' : 'High'}
        value={state.eq.high}
        min={0}
        max={24}
        size={controlSize}
        accent="#f59e0b"
        dense={compact || dense}
        defaultValue={12}
        onChange={(value) => onChange(deckKey, { eq: { ...state.eq, high: value } })}
        format={eqFormat}
      />
      <TouchLevel
        label="MID"
        value={state.eq.mid}
        min={0}
        max={24}
        size={controlSize}
        accent="#00f3ff"
        dense={compact || dense}
        defaultValue={12}
        onChange={(value) => onChange(deckKey, { eq: { ...state.eq, mid: value } })}
        format={eqFormat}
      />
      <TouchLevel
        label={dense ? 'LO' : 'Low'}
        value={state.eq.low}
        min={0}
        max={24}
        size={controlSize}
        accent="#bc13fe"
        dense={compact || dense}
        defaultValue={12}
        onChange={(value) => onChange(deckKey, { eq: { ...state.eq, low: value } })}
        format={eqFormat}
      />
    </>
  );

  return (
    <div
      className={cn(
        'flex flex-col items-center rounded-lg border border-white/10 bg-black/30 min-h-0',
        dense ? 'min-w-0' : 'min-w-[58px]',
        compact ? 'gap-1 px-1 py-1' : 'gap-1.5 px-1 py-1.5',
        section !== 'all' && 'justify-start',
        className,
      )}
    >
      {showKnobs && (
        <>
          {deckBadge}

          <TouchLevel
            label="Gain"
            value={state.gain}
            size={controlSize}
            accent={accent}
            dense={compact || dense}
            defaultValue={50}
            onChange={(value) => onChange(deckKey, { gain: value })}
            format={(value) => `${Math.round(value)}`}
          />

          <div className="flex flex-col items-center justify-center gap-0.5 py-1 rounded-md bg-black/40 border border-white/5 w-full">
            {eqControls}
          </div>

          <TouchLevel
            label="Filter"
            value={state.filter}
            size={controlSize}
            accent="#10b981"
            dense={compact || dense}
            onChange={(value) => onChange(deckKey, { filter: value })}
            format={(value) => `${Math.round(value)}`}
          />
        </>
      )}

      {showFader && (
        <>
          {section === 'fader' && deckBadge}

          <div className="flex items-end justify-center gap-1 w-full">
            {getLevel && (
              <VuMeter
                getLevel={() => getLevel() * (state.volume / 100)}
                segments={14}
                active={state.isPlaying}
                engine={engine}
                className={cn(faderHeightClass, 'pb-1')}
              />
            )}
            <MechanicalFader
              value={state.volume}
              min={0}
              max={100}
              onChange={(value) => onChange(deckKey, { volume: value })}
              className={cn('w-9', faderHeightClass)}
            />
          </div>
          <span className="text-xs font-extrabold font-mono text-white/45 leading-none">{Math.round(state.volume)}</span>
        </>
      )}
    </div>
  );
}
