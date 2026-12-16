import { useEffect, useRef, useState } from 'react';
import { Grid3X3 } from 'lucide-react';
import { useConsole } from '@/ui/store/ConsoleContext';
import { CHOIR_PADS, SAMPLER_PADS, VOCAL_CLUB_PADS, type SamplerPadDef } from '@/ui/types';

type SamplerBank = 'classic' | 'vocal' | 'choir';

const BANKS: Array<{ id: SamplerBank; label: string; shortLabel: string; pads: SamplerPadDef[] }> = [
  { id: 'classic', label: 'Club Classic', shortLabel: 'Classic', pads: SAMPLER_PADS },
  { id: 'vocal', label: 'Vocalist & Club FX', shortLabel: 'Vocal FX', pads: VOCAL_CLUB_PADS },
  { id: 'choir', label: 'Coriste Trance', shortLabel: 'Coriste', pads: CHOIR_PADS },
];

export default function SamplerTab() {
  const { playSampler } = useConsole();
  const [bank, setBank] = useState<SamplerBank>('classic');
  const [hitId, setHitId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const activeBank = BANKS.find((entry) => entry.id === bank) ?? BANKS[0];

  const trigger = (pad: SamplerPadDef) => {
    playSampler(pad.id);
    setHitId(pad.id);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setHitId(null), 220);
  };

  return (
    <div className="sampler-tab">
      <div className="center-panel-title">
        <span>
          <Grid3X3 size={13} /> SAMPLER / LOOPER
        </span>
        <small>{activeBank.pads.length} pad · trigger sul master</small>
      </div>

      <div className="sampler-banks" role="tablist" aria-label="Banco sampler">
        {BANKS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={bank === entry.id}
            className={`sampler-bank-btn ${bank === entry.id ? 'is-active' : ''}`}
            onClick={() => setBank(entry.id)}
          >
            <span className="sampler-bank-btn__long">{entry.label}</span>
            <span className="sampler-bank-btn__short">{entry.shortLabel}</span>
          </button>
        ))}
      </div>

      <div className={`sampler-grid ${bank === 'choir' ? 'sampler-grid--choir' : ''}`}>
        {activeBank.pads.map((pad, index) => {
          const scrolling = bank === 'choir';
          return (
            <button
              key={pad.id}
              type="button"
              className={`sampler-pad ${bank === 'choir' ? 'sampler-pad--choir' : ''} ${
                hitId === pad.id ? 'is-hit' : ''
              }`}
              style={{ ['--pad-color' as string]: pad.color }}
              onClick={() => trigger(pad)}
              aria-label={`Pad sampler ${pad.label}`}
              title={pad.label}
            >
              <span className="sampler-pad__num">{index + 1}</span>
              <span className={`sampler-pad__marquee ${scrolling ? 'is-scrolling' : ''}`}>
                <span className="sampler-pad__label">{pad.label}</span>
                {scrolling && (
                  <span className="sampler-pad__label sampler-pad__label--dup" aria-hidden="true">
                    {pad.label}
                  </span>
                )}
              </span>
              <span className="sampler-pad__dot" />
            </button>
          );
        })}
      </div>
      <div className="sampler-foot">
        <span className="sampler-foot__led" /> {activeBank.label} · campioni sintetizzati Web Audio
      </div>
    </div>
  );
}
