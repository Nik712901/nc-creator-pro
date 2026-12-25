/**
 * Rack laterale (fascia 3, colonna destra): commutatore fra SAMPLER PADS,
 * MINI-PIANO ARRANGER, KARAOKE VIDEO e SHOUTOUT DJ VOICEOVER.
 */
import { useConsole } from '@/context/ConsoleContext';
import { SamplerPads } from '@/components/rack/SamplerPads';
import { PianoRack } from '@/components/rack/PianoRack';
import { KaraokeRack } from '@/components/rack/KaraokeRack';
import { ShoutoutPanel } from '@/components/mixer/ShoutoutPanel';
import type { RackTab } from '@/types';

export interface RackPanelProps {
  className?: string;
}

const TABS: Array<{ id: RackTab; label: string; icon: 'drum' | 'piano' | 'video' | 'mic' }> = [
  { id: 'sampler', label: 'SAMPLER', icon: 'drum' },
  { id: 'piano', label: 'PIANO', icon: 'piano' },
  { id: 'karaoke', label: 'KARAOKE', icon: 'video' },
  { id: 'shoutout', label: 'SHOUT', icon: 'mic' },
];

export function RackPanel({ className }: RackPanelProps) {
  const { rackTab, setRackTab } = useConsole();

  return (
    <section className={`rack-panel panel flex min-h-0 flex-col gap-1.5 p-1.5 ${className ?? ''}`} aria-label="Rack laterale">
      {/* Tab */}
      <div className="grid shrink-0 grid-cols-4 gap-1">
        {TABS.map((tab) => {
          const active = rackTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRackTab(tab.id)}
              className={`flex items-center justify-center gap-1 rounded-md px-1 py-1 text-[8px] font-bold tracking-wider transition ${
                active ? 'bg-decka on-accent' : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white'
              }`}
            >
              <TabIcon icon={tab.icon} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Contenuto */}
      <div className="min-h-0 flex-1 overflow-y-auto nc-scroll">
        {rackTab === 'sampler' && <SamplerPads />}
        {rackTab === 'piano' && <PianoRack />}
        {rackTab === 'karaoke' && <KaraokeRack />}
        {rackTab === 'shoutout' && <ShoutoutPanel />}
      </div>
    </section>
  );
}

function TabIcon({ icon }: { icon: 'drum' | 'piano' | 'video' | 'mic' }) {
  const common = { width: 11, height: 11, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (icon === 'drum') {
    return (
      <svg {...common}>
        <ellipse cx="12" cy="8" rx="9" ry="3" />
        <path d="M3 8v8c0 1.7 4 3 9 3s9-1.3 9-3V8" />
      </svg>
    );
  }
  if (icon === 'piano') {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="14" rx="1" />
        <path d="M8 5v8M12 5v8M16 5v8" />
      </svg>
    );
  }
  if (icon === 'mic') {
    return (
      <svg {...common}>
        <rect x="9" y="2" width="6" height="12" rx="3" />
        <path d="M5 10a7 7 0 0 0 14 0" />
        <path d="M12 17v4" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m10 9 5 3-5 3z" />
    </svg>
  );
}