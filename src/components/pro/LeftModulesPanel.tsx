import { useState } from 'react';
import { Drum, Mic2, Sparkles } from 'lucide-react';
import VocalPanel from './VocalPanel';
import SamplerPanel from './SamplerPanel';
import { cn } from '@/utils/cn';

type LeftTab = 'vocal' | 'epic' | 'sampler';

const TABS: Array<{ id: LeftTab; label: string; icon: typeof Mic2; accent: string }> = [
  { id: 'vocal', label: 'VOCAL', icon: Mic2, accent: '#f472b6' },
  { id: 'epic', label: 'EPIC', icon: Sparkles, accent: '#fbbf24' },
  { id: 'sampler', label: 'SAMPLER', icon: Drum, accent: '#00f3ff' },
];

interface LeftModulesPanelProps {
  musicalKey: string;
  bpm: number;
  touch?: boolean;
}

/**
 * Pannello Sinistro (Moduli Creativi): Vocal & Coriste, Epic Repertoire e
 * Sampler 3x3 affiancati ai piatti, in schede sempre accessibili.
 */
export default function LeftModulesPanel({ musicalKey, bpm, touch = false }: LeftModulesPanelProps) {
  const [tab, setTab] = useState<LeftTab>('vocal');

  return (
    <div className="flex flex-col gap-1.5 h-full min-h-0">
      <div className="grid grid-cols-3 gap-1 shrink-0" role="tablist" aria-label="Moduli creativi">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                'min-h-7 rounded-lg border px-1 text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-1 transition-all active:scale-95',
                active ? 'text-black border-transparent' : 'text-white/55 border-white/12 bg-black/40 hover:text-white/85',
              )}
              style={active ? { background: item.accent, boxShadow: `0 0 12px ${item.accent}77` } : undefined}
            >
              <Icon size={12} className="shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 min-h-0">
        {tab === 'vocal' && (
          <VocalPanel musicalKey={musicalKey} bpm={bpm} touch={touch} tabOverride="vocal" />
        )}
        {tab === 'epic' && (
          <VocalPanel musicalKey={musicalKey} bpm={bpm} touch={touch} tabOverride="epic" />
        )}
        {tab === 'sampler' && <SamplerPanel className="min-h-[420px]" />}
      </div>
    </div>
  );
}
