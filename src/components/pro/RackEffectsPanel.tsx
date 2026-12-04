import { useState } from 'react';
import { AudioWaveform, Waves, Radio, Filter } from 'lucide-react';
import TouchLevel from '@/components/pro/TouchLevel';
import { useDJEngine } from '@/context/DJEngineContext';
import { cn } from '@/utils/cn';
import type { DeckKey } from '@/types';

const DECK_KEYS: DeckKey[] = ['A', 'B', 'C', 'D'];

const ECHO_LENGTHS = [
  { label: '1/4', beats: 0.25 },
  { label: '1/2', beats: 0.5 },
  { label: '3/4', beats: 0.75 },
];

type EchoFilterType = 'lowpass' | 'highpass';
type RackTab = 'echo' | 'reverb' | 'noise' | 'filter';

const RACK_TABS: { id: RackTab; label: string }[] = [
  { id: 'echo', label: 'ECHO' },
  { id: 'reverb', label: 'REVERB' },
  { id: 'noise', label: 'NOISE' },
  { id: 'filter', label: 'FILTER' },
];

interface RackEffectsPanelProps {
  deckKey: DeckKey;
  onDeckChange: (deckKey: DeckKey) => void;
  className?: string;
}

/** Rack Effetti Avanzati con tab compatti: ECHO | REVERB | NOISE | FILTER. */
export default function RackEffectsPanel({ deckKey, onDeckChange, className }: RackEffectsPanelProps) {
  const engine = useDJEngine();
  const [tab, setTab] = useState<RackTab>('echo');
  const [echoStrength, setEchoStrength] = useState(0);
  const [echoLength, setEchoLength] = useState(0.5);
  const [echoFilterType, setEchoFilterType] = useState<EchoFilterType>('lowpass');
  const [echoFilterFreq, setEchoFilterFreq] = useState(8000);
  const [reverbRoom, setReverbRoom] = useState(40);
  const [reverbBrightness, setReverbBrightness] = useState(70);
  const [reverbWetOnly, setReverbWetOnly] = useState(false);
  const [noiseEnabled, setNoiseEnabled] = useState(false);
  const [noiseLevel, setNoiseLevel] = useState(50);
  const [noiseFilterType] = useState<EchoFilterType>('highpass');
  const [noiseFilterFreq] = useState(4000);
  const [lowpass, setLowpass] = useState(0);
  const [highpass, setHighpass] = useState(0);

  const activeSection = (
    <>
      {tab === 'echo' && (
        <div className="rounded-md border border-white/10 bg-black/30 p-1.5 flex flex-col gap-1.5">
          <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-white/50">
            <AudioWaveform size={12} className="text-spatial-purple" />
            Echo
          </span>
          <div className="flex items-center gap-1.5">
            <TouchLevel
              label="Strength"
              value={echoStrength}
              min={0}
              max={100}
              size={22}
              accent="#bc13fe"
              onChange={(value) => {
                setEchoStrength(value);
                engine.setEchoStrength(deckKey, value);
              }}
              format={(value) => `${Math.round(value)}`}
            />
          </div>
          <div className="flex items-center gap-1">
            {ECHO_LENGTHS.map((option) => (
              <button
                key={option.label}
                type="button"
                onClick={() => {
                  setEchoLength(option.beats);
                  engine.setEchoLength(deckKey, option.beats);
                }}
                className={cn(
                  'flex-1 h-5 rounded text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
                  echoLength === option.beats
                    ? 'bg-spatial-purple/20 text-spatial-purple border-spatial-purple/50'
                    : 'text-white/50 border-white/10 bg-white/5 hover:text-white/80',
                )}
                aria-pressed={echoLength === option.beats}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEchoFilterType('lowpass')}
              className={cn(
                'flex-1 h-5 rounded text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
                echoFilterType === 'lowpass' ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50' : 'text-white/50 border-white/10 bg-white/5',
              )}
              aria-pressed={echoFilterType === 'lowpass'}
            >
              Lowpass
            </button>
            <button
              type="button"
              onClick={() => setEchoFilterType('highpass')}
              className={cn(
                'flex-1 h-5 rounded text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
                echoFilterType === 'highpass' ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50' : 'text-white/50 border-white/10 bg-white/5',
              )}
              aria-pressed={echoFilterType === 'highpass'}
            >
              Highpass
            </button>
            <button
              type="button"
              onClick={() => {
                setEchoFilterFreq(4000);
                engine.setEchoFilter(deckKey, echoFilterType, echoFilterFreq);
              }}
              className="flex-1 h-5 rounded text-xs font-extrabold uppercase tracking-wider text-white/50 border border-white/10 bg-white/5 hover:text-white/80 active:scale-95 transition-all"
            >
              Filtro
            </button>
          </div>
          <button
            type="button"
            onClick={() => engine.setEchoTrailingStop(deckKey, 0.8)}
            className="h-6 rounded-md text-xs font-extrabold uppercase tracking-wider text-amber-300 border border-amber-400/40 bg-amber-500/10 hover:bg-amber-500/20 active:scale-95 transition-all"
          >
            Trailing Stop · fade eco
          </button>
        </div>
      )}

      {tab === 'reverb' && (
        <div className="rounded-md border border-white/10 bg-black/30 p-1.5 flex flex-col gap-1.5">
          <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-white/50">
            <Waves size={12} className="text-spatial-cyan" />
            Reverb
          </span>
          <div className="flex items-center gap-1.5">
            <TouchLevel
              label="Room Size"
              value={reverbRoom}
              min={0}
              max={100}
              size={22}
              accent="#00f3ff"
              onChange={(value) => {
                setReverbRoom(value);
                engine.setReverb(deckKey, value, reverbBrightness, reverbWetOnly);
              }}
              format={(value) => `${Math.round(value)}`}
            />
            <TouchLevel
              label="Bright"
              value={reverbBrightness}
              min={0}
              max={100}
              size={22}
              accent="#10b981"
              onChange={(value) => {
                setReverbBrightness(value);
                engine.setReverb(deckKey, reverbRoom, value, reverbWetOnly);
              }}
              format={(value) => `${Math.round(value)}`}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !reverbWetOnly;
              setReverbWetOnly(next);
              engine.setReverb(deckKey, reverbRoom, reverbBrightness, next);
            }}
            className={cn(
              'h-6 rounded-md text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
              reverbWetOnly ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50' : 'text-white/60 border-white/15 bg-white/5 hover:text-white/90',
            )}
            aria-pressed={reverbWetOnly}
          >
            Wet Only · {reverbWetOnly ? 'ON' : 'OFF'}
          </button>
        </div>
      )}

      {tab === 'noise' && (
        <div className="rounded-md border border-white/10 bg-black/30 p-1.5 flex flex-col gap-1.5">
          <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-white/50">
            <Radio size={12} className="text-red-400" />
            Noise Generator
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNoiseEnabled(!noiseEnabled)}
              className={cn(
                'px-2 h-6 rounded text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
                noiseEnabled ? 'bg-red-500/20 text-red-300 border-red-400/50' : 'text-white/60 border-white/15 bg-white/5',
              )}
              aria-pressed={noiseEnabled}
            >
              {noiseEnabled ? 'ON AIR' : 'OFF'}
            </button>
            <TouchLevel
              label="Level"
              value={noiseLevel}
              min={0}
              max={100}
              size={22}
              accent="#ef4444"
              onChange={(value) => setNoiseLevel(value)}
              format={(value) => `${Math.round(value)}`}
            />
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => engine.startNoise(deckKey, 0.5, (Math.max(0, Math.min(100, noiseLevel)) / 100) * 0.5, noiseFilterType, noiseFilterFreq)}
              className="flex-1 h-6 rounded text-xs font-extrabold uppercase tracking-wider text-red-300 border border-red-400/40 bg-red-500/10 hover:bg-red-500/20 active:scale-95 transition-all"
            >
              Trigger Burst
            </button>
            <button
              type="button"
              onClick={() => engine.stopNoise(deckKey)}
              className="flex-1 h-6 rounded text-xs font-extrabold uppercase tracking-wider text-white/60 border border-white/15 bg-white/5 hover:text-white/90 active:scale-95 transition-all"
            >
              Stop
            </button>
          </div>
        </div>
      )}

      {tab === 'filter' && (
        <div className="rounded-md border border-white/10 bg-black/30 p-1.5 flex flex-col gap-1.5">
          <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-white/50">
            <Filter size={12} className="text-spatial-cyan" />
            Filter HP / LP
          </span>
          <TouchLevel
            label="Lowpass"
            value={lowpass}
            min={0}
            max={100}
            size={22}
            accent="#00f3ff"
            onChange={(value) => {
              setLowpass(value);
              engine.setLowPass(deckKey, value);
            }}
            format={(value) => `${Math.round(value)}`}
          />
          <TouchLevel
            label="Highpass"
            value={highpass}
            min={0}
            max={100}
            size={22}
            accent="#ef4444"
            onChange={(value) => {
              setHighpass(value);
              engine.setHighPass(deckKey, value);
            }}
            format={(value) => `${Math.round(value)}`}
          />
        </div>
      )}
    </>
  );

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {/* Selettore deck */}
      <div className="flex items-center gap-1 shrink-0">
        <span className="text-xs font-extrabold uppercase tracking-wider text-white/40">Deck</span>
        <div className="flex gap-1">
          {DECK_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => onDeckChange(key)}
              className={cn(
                'w-5 h-5 rounded text-xs font-black border transition-all active:scale-95',
                deckKey === key
                  ? 'text-black border-transparent'
                  : 'text-white/50 border-white/15 hover:text-white/80',
              )}
              style={
                deckKey === key
                  ? { background: key === 'A' ? '#00f3ff' : key === 'B' ? '#bc13fe' : key === 'C' ? '#10b981' : '#f59e0b' }
                  : undefined
              }
              aria-label={`Seleziona deck ${key} per il rack effetti`}
              aria-pressed={deckKey === key}
            >
              {key}
            </button>
          ))}
        </div>
      </div>

      {/* Tab compatte affiancati */}
      <div className="flex items-center gap-1 shrink-0" role="tablist" aria-label="Rack Effetti sezioni">
        {RACK_TABS.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={tab === option.id}
            onClick={() => setTab(option.id)}
            className={cn(
              'flex-1 h-6 rounded-md text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
              tab === option.id
                ? 'bg-spatial-purple/20 text-spatial-purple border-spatial-purple/50'
                : 'text-white/50 border-white/10 bg-white/5 hover:text-white/80',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {activeSection}
    </div>
  );
}
