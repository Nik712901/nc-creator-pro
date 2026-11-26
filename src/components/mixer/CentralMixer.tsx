import { useState } from 'react';
import Crossfader from './Crossfader';
import MasterVolume from './MasterVolume';
import EQControls from './EQControls';
import { SlidersHorizontal } from 'lucide-react';
import { cn } from '@/utils/cn';

interface CentralMixerProps {
  className?: string;
}

export default function CentralMixer({ className }: CentralMixerProps) {
  const [crossfader, setCrossfader] = useState(0); // -1 A, 1 B
  const [masterVolume, setMasterVolume] = useState(85);
  const [eq, setEq] = useState({ low: 12, mid: 12, high: 12 });

  return (
    <div className={cn('deck-slot flex flex-col h-full', className)}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={20} className="text-spatial-cyan" />
          <span className="text-xs font-bold text-white/80 uppercase tracking-wider">Mixer Centrale</span>
        </div>
        <div className="text-[10px] text-white/50 font-mono">{masterVolume}% MASTER</div>
      </div>

      <div className="mb-6">
        <Crossfader value={crossfader} onChange={setCrossfader} />
      </div>

      <div className="mb-6">
        <MasterVolume value={masterVolume} onChange={setMasterVolume} />
      </div>

      <EQControls eq={eq} onChange={setEq} />
    </div>
  );
}
