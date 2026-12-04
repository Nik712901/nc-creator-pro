import { Volume2 } from 'lucide-react';
import { cn } from '@/utils/cn';
import MechanicalFader from '@/components/common/MechanicalFader';

interface MasterVolumeProps {
  value: number;
  onChange: (value: number) => void;
  className?: string;
}

export default function MasterVolume({ value, onChange, className }: MasterVolumeProps) {
  return (
    <div className={cn('w-full', className)}>
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-2">
          <Volume2 size={16} className="text-white/50" />
          <span className="text-xs px-2 py-1 text-white/50 font-extrabold">MASTER</span>
        </div>
        <span className="text-xs font-extrabold text-white font-mono">{value}%</span>
      </div>

      <div className="flex justify-center">
        <MechanicalFader value={value} min={0} max={100} onChange={onChange} />
      </div>
    </div>
  );
}
