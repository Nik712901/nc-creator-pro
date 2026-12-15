import { useEffect, useRef, useState } from 'react';
import { Grid3X3 } from 'lucide-react';
import { useConsole } from '@/ui/store/ConsoleContext';
import { SAMPLER_PADS, type SamplerPadDef } from '@/ui/types';

export default function SamplerTab() {
  const { playSampler } = useConsole();
  const [hitId, setHitId] = useState<SamplerPadDef['id'] | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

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
        <small>8 pad · trigger sul master</small>
      </div>
      <div className="sampler-grid">
        {SAMPLER_PADS.map((pad, index) => (
          <button
            key={pad.id}
            type="button"
            className={`sampler-pad ${hitId === pad.id ? 'is-hit' : ''}`}
            style={{ ['--pad-color' as string]: pad.color }}
            onClick={() => trigger(pad)}
            aria-label={`Pad sampler ${pad.label}`}
          >
            <span className="sampler-pad__num">{index + 1}</span>
            <span className="sampler-pad__label">{pad.label}</span>
            <span className="sampler-pad__dot" />
          </button>
        ))}
      </div>
      <div className="sampler-foot">
        <span className="sampler-foot__led" /> Pronto · campioni sintetizzati Web Audio
      </div>
    </div>
  );
}
