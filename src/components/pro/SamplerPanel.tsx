import { useEffect, useRef, useState } from 'react';
import { Drum, Sparkles, Pencil } from 'lucide-react';
import { useDJEngine } from '@/context/DJEngineContext';
import { SamplerEngine, type SamplerId } from '@/engine/Sampler';
import RackEffectsPanel from '@/components/pro/RackEffectsPanel';
import SampleEditor from '@/components/pro/SampleEditor';
import { cn } from '@/utils/cn';
import type { DeckKey, SamplePadConfig } from '@/types';

interface PadConfig {
  id: SamplerId;
  label: string;
  group: 'drums' | 'hihats' | 'synths';
}

const PADS: PadConfig[] = [
  { id: 'kick', label: 'Kick', group: 'drums' },
  { id: 'kickHard', label: 'Kick Hard', group: 'drums' },
  { id: 'kickSnare', label: 'Kick Snare', group: 'drums' },
  { id: 'kickClap', label: 'Kick Clap', group: 'drums' },
  { id: 'hihat1', label: 'HiHat 1', group: 'hihats' },
  { id: 'hihat2', label: 'HiHat 2', group: 'hihats' },
  { id: 'hihat3', label: 'HiHat 3', group: 'hihats' },
  { id: 'hihat4', label: 'HiHat 4', group: 'hihats' },
  { id: 'synth1', label: 'Synth 1', group: 'synths' },
  { id: 'synth2', label: 'Synth 2', group: 'synths' },
  { id: 'synth3', label: 'Synth 3', group: 'synths' },
  { id: 'synthMelo', label: 'Synth Melo', group: 'synths' },
];

const GROUP_COLORS: Record<PadConfig['group'], string> = {
  drums: '#ef4444',
  hihats: '#38bdf8',
  synths: '#fbbf24',
};

const INITIAL_PAD_CONFIGS: Record<string, SamplePadConfig> = {
  kick: { mode: 'drop', sync: 'flat', trigger: 'on' },
};

type SamplerTab = 'sampler' | 'rack';

interface SamplerPanelProps {
  className?: string;
}

export default function SamplerPanel({ className }: SamplerPanelProps) {
  const engine = useDJEngine();
  const samplerRef = useRef<SamplerEngine | null>(null);
  if (!samplerRef.current) samplerRef.current = new SamplerEngine(engine);
  const sampler = samplerRef.current;

  const [activePad, setActivePad] = useState<SamplerId | null>(null);
  const [lastTriggeredPad, setLastTriggeredPad] = useState<SamplerId | null>(null);
  const [editingPad, setEditingPad] = useState<SamplerId | null>(null);
  const [tab, setTab] = useState<SamplerTab>('sampler');
  const [, setPadConfigs] = useState<Record<string, SamplePadConfig>>(INITIAL_PAD_CONFIGS);
  const [rackDeck, setRackDeck] = useState<DeckKey>('A');
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const trigger = (id: SamplerId) => {
    sampler.play(id);
    setActivePad(id);
    setLastTriggeredPad(id);
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => setActivePad(null), 140);
  };

  return (
    <div className={cn('sampler-panel deck-slot flex flex-col gap-1.5 p-2 min-h-0', className)}>
      {/* Header con tab */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="sampler-title flex items-center gap-1 text-xs font-extrabold uppercase tracking-widest text-white/60 truncate">
            <Drum size={12} className="text-spatial-cyan shrink-0" />
            <span className="truncate">Sampler &amp; Instruments</span>
          </span>
          <div
            className="sampler-tabs flex items-center gap-0.5 p-0.5 rounded-lg bg-black/40 border border-white/10 shrink-0"
            role="tablist"
            aria-label="Pannello sampler"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'sampler'}
              onClick={() => setTab('sampler')}
              className={cn(
                'hw-press px-1.5 py-0.5 rounded-md text-xs font-extrabold uppercase tracking-wider transition-all',
                tab === 'sampler' ? 'bg-spatial-cyan/20 text-spatial-cyan border border-spatial-cyan/40' : 'text-white/50 border border-transparent',
              )}
            >
              Sampler
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'rack'}
              onClick={() => setTab('rack')}
              className={cn(
                'hw-press px-1.5 py-0.5 rounded-md text-xs font-extrabold uppercase tracking-wider transition-all',
                tab === 'rack' ? 'bg-spatial-purple/20 text-spatial-purple border border-spatial-purple/40' : 'text-white/50 border border-transparent',
              )}
            >
              Rack Effetti
            </button>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {tab === 'sampler' && (
            <button
              type="button"
              onClick={() => setEditingPad(lastTriggeredPad ?? 'kick')}
              className="hw-press flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs font-extrabold uppercase tracking-wider text-spatial-cyan border border-spatial-cyan/40 bg-spatial-cyan/10 hover:bg-spatial-cyan/20 transition-all"
              aria-label="Modifica pad sampler"
            >
              <Pencil size={12} />
              Modifica
            </button>
          )}
          <span className="sampler-meta flex items-center gap-1 text-xs font-extrabold font-mono text-white/30">
            <Sparkles size={12} className="text-emerald-300/70" />
            {tab === 'sampler' ? '12 PAD' : 'RACK FX'}
          </span>
        </div>
      </div>

      {/* Contenuto tabellato */}
      {tab === 'sampler' ? (
        <>
          <div className="flex-1 min-h-0 grid grid-cols-4 grid-rows-3 gap-1">
            {PADS.map((pad) => {
              const color = GROUP_COLORS[pad.group];
              const active = activePad === pad.id;
              return (
              <div key={pad.id} className="relative rounded-md overflow-hidden">
                <button
                  type="button"
                  onPointerDown={() => trigger(pad.id)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setEditingPad(pad.id);
                  }}
                  className={cn(
                    'hw-press absolute inset-0 rounded-md border text-xs font-extrabold uppercase tracking-wide flex flex-col items-center justify-center gap-0.5 select-none touch-manipulation transition-all duration-75',
                    active ? 'text-black' : 'text-white/70 hover:text-white',
                  )}
                  style={{
                    borderColor: active ? color : `${color}55`,
                    background: active
                      ? color
                      : `linear-gradient(160deg, ${color}22, rgba(0,0,0,0.45))`,
                    boxShadow: active
                      ? `0 0 14px ${color}aa, inset 0 0 8px rgba(255,255,255,0.35)`
                      : `inset 0 1px 0 rgba(255,255,255,0.08), 0 2px 6px rgba(0,0,0,0.4)`,
                  }}
                  aria-label={`Pad ${pad.label}`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{
                      background: active ? 'rgba(0,0,0,0.55)' : color,
                      boxShadow: active ? 'none' : `0 0 6px ${color}`,
                    }}
                  />
                  <span className="leading-none truncate max-w-full px-0.5">{pad.label}</span>
                  {active && (
                    <span
                      className="absolute inset-0 rounded-md pointer-events-none"
                      style={{ boxShadow: `inset 0 0 0 1px ${color}`, opacity: 0.6 }}
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingPad(pad.id)}
                  className="sampler-pad-edit absolute top-0.5 right-0.5 z-10 p-1 rounded text-black/70 hover:text-black bg-black/30 hover:bg-black/50 transition-colors"
                  aria-label={`Modifica pad ${pad.label}`}
                  title={`Modifica ${pad.label}`}
                >
                  <Pencil size={12} />
                </button>
              </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-xs font-extrabold font-mono text-white/25 shrink-0">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500" /> Drums
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400" /> HiHat
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" /> Synth
            </span>
          </div>
        </>
      ) : (
        <RackEffectsPanel deckKey={rackDeck} onDeckChange={setRackDeck} className="flex-1 min-h-0 overflow-y-auto" />
      )}

      <SampleEditor
        open={editingPad !== null}
        padId={editingPad ?? 'kick'}
        padLabel={editingPad ? PADS.find((pad) => pad.id === editingPad)?.label ?? editingPad : 'Kick'}
        onClose={() => setEditingPad(null)}
        onSave={(config) => {
          if (editingPad) setPadConfigs((prev) => ({ ...prev, [editingPad]: config }));
        }}
      />
    </div>
  );
}
