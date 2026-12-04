import { useState } from 'react';
import Crossfader from './Crossfader';
import MasterVolume from './MasterVolume';
import EQControls from './EQControls';
import { SlidersHorizontal } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { EQBand } from '@/types';

interface CentralMixerProps {
  crossfader: number;
  onCrossfaderChange: (value: number) => void;
  masterVolume: number;
  onMasterVolumeChange: (value: number) => void;
  eqByDeck: Record<'A' | 'B', EQBand>;
  onEqChange: (deckId: 'A' | 'B', eq: EQBand) => void;
  className?: string;
}

export default function CentralMixer({
  crossfader,
  onCrossfaderChange,
  masterVolume,
  onMasterVolumeChange,
  eqByDeck,
  onEqChange,
  className,
}: CentralMixerProps) {
  const [eqDeck, setEqDeck] = useState<'A' | 'B'>('A');

  return (
    <div data-console-part="mixer" className={cn('deck-slot flex flex-col h-full', className)}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={20} className="text-spatial-cyan" />
          <span className="text-xs font-extrabold text-white/80 uppercase tracking-wider">Mixer Centrale</span>
        </div>
        <div className="text-xs font-extrabold text-white/50 font-mono px-2 py-1">{masterVolume}% MASTER</div>
      </div>

      <div className="mb-6">
        <Crossfader value={crossfader} onChange={onCrossfaderChange} />
      </div>

      <div className="mb-6">
        <MasterVolume value={masterVolume} onChange={onMasterVolumeChange} />
      </div>

      <div className="pt-2 border-t border-white/10">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-white/60 font-extrabold uppercase tracking-wider">
            EQ {eqDeck}
          </span>
          <div className="flex gap-1">
            {(['A', 'B'] as const).map((deckId) => (
              <button
                key={deckId}
                type="button"
                onClick={() => setEqDeck(deckId)}
                className={cn(
                  'px-2 py-0.5 rounded text-xs font-extrabold uppercase',
                  eqDeck === deckId
                    ? 'bg-spatial-cyan/20 text-spatial-cyan border border-spatial-cyan/40'
                    : 'text-white/50 border border-white/10 hover:text-white/80',
                )}
              >
                {deckId}
              </button>
            ))}
          </div>
        </div>
        <EQControls eq={eqByDeck[eqDeck]} onChange={(eq) => onEqChange(eqDeck, eq)} />
      </div>
    </div>
  );
}
