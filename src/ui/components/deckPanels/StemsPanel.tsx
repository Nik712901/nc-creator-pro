import { Ear, Volume2, VolumeX } from 'lucide-react';
import VerticalFader from '@/ui/components/controls/VerticalFader';
import { useConsole } from '@/ui/store/ConsoleContext';
import type { DeckSide, StemId } from '@/ui/types';
import { STEM_IDS } from '@/ui/types';

const STEM_META: Record<StemId, { label: string; color: string }> = {
  drums: { label: 'DRUMS', color: '#38bdf8' },
  harmonic: { label: 'HARMONIC', color: '#a78bfa' },
  vocals: { label: 'VOCALS', color: '#f472b6' },
};

export default function StemsPanel({ side }: { side: DeckSide }) {
  const { decks, setStem } = useConsole();
  const stems = decks[side].stems;

  return (
    <div className="stems-panel">
      <div className="stems-head">
        <span className="stems-brand">
          <Ear size={13} /> NEURAL MIX
        </span>
        <span className="stems-sub">Separazione stems simulata</span>
      </div>
      <div className="stems-faders">
        {STEM_IDS.map((stem) => {
          const state = stems[stem];
          const meta = STEM_META[stem];
          const muted = state.muted;
          return (
            <div key={stem} className={`stem-col ${muted ? 'is-muted' : ''}`}>
              <VerticalFader
                value={muted ? 0 : state.level}
                min={0}
                max={100}
                defaultValue={100}
                onChange={(value) => setStem(side, stem, { level: Math.round(value), muted: false })}
                color={meta.color}
                format={(value) => `${Math.round(value)}`}
                className="stem-fader"
              />
              <span className="stem-label" style={{ color: meta.color }}>
                {meta.label}
              </span>
              <button
                type="button"
                className={`stem-mute ${muted ? 'is-muted' : ''}`}
                style={{ ['--stem-color' as string]: meta.color }}
                onClick={() => setStem(side, stem, { muted: !muted })}
                aria-pressed={muted}
                aria-label={`Mute ${meta.label}`}
                title={muted ? 'Riattiva stem' : 'Muta stem'}
              >
                {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                <span>{muted ? 'MUTO' : 'MUTE'}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
