import { useEffect, useRef, useState } from 'react';
import { AudioWaveform } from 'lucide-react';
import Modal from '@/components/common/Modal';
import { cn } from '@/utils/cn';
import type { SamplePadConfig } from '@/types';

interface SampleEditorProps {
  open: boolean;
  padId: string;
  padLabel: string;
  onClose: () => void;
  onSave: (config: SamplePadConfig) => void;
}

const MODES = [
  { id: 'drop', label: 'Drop' },
  { id: 'loop', label: 'Loop' },
] as const;

const SYNC_MODES = [
  { id: 'flat', label: 'Flat' },
  { id: 'pitched', label: 'Pitched' },
  { id: 'sync-start', label: 'Sync-Start' },
  { id: 'sync-lock', label: 'Sync-Lock' },
] as const;

const TRIGGERS = [
  { id: 'on', label: 'On' },
  { id: 'off', label: 'Off' },
  { id: 'hold', label: 'Hold' },
  { id: 'stutter', label: 'Stutter' },
] as const;

function seededValue(seed: string, index: number): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 9973;
  }
  const v = Math.abs(Math.sin(index * 127.1 + hash * 12.9898) * 43758.5453) % 1;
  return 0.2 + v * 0.8;
}

/** Forma d'onda del campione + modalità Drop/Loop, sync e trigger. */
export default function SampleEditor({ open, padId, padLabel, onClose, onSave }: SampleEditorProps) {
  const [mode, setMode] = useState<SamplePadConfig['mode']>('drop');
  const [sync, setSync] = useState<SamplePadConfig['sync']>('flat');
  const [trigger, setTrigger] = useState<SamplePadConfig['trigger']>('on');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!open) return;
    setMode('drop');
    setSync('flat');
    setTrigger('on');
  }, [open, padId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const container = canvas.parentElement;
    const width = container?.clientWidth ?? 300;
    const height = 64;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const bars = 48;
    const step = width / bars;
    for (let i = 0; i < bars; i += 1) {
      const value = seededValue(padId, i);
      const barHeight = Math.max(2, value * height * 0.8);
      const x = i * step;
      const isLast = i === bars - 1;
      ctx.fillStyle = isLast ? 'rgba(0,243,255,0.9)' : 'rgba(188,19,254,0.7)';
      ctx.fillRect(x, height / 2 - barHeight / 2, Math.max(1, step - 1), barHeight);
    }
  }, [open, padId]);

  const handleSave = () => {
    onSave({ mode, sync, trigger });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Sample Editor · ${padLabel}`}>
      <div className="flex flex-col gap-3">
        {/* Waveform */}
        <div className="rounded-md border border-white/10 bg-black/40 p-2">
          <div className="flex items-center justify-between mb-1">
            <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-white/50">
              <AudioWaveform size={12} className="text-spatial-cyan" />
              Waveform
            </span>
            <span className="text-xs font-extrabold font-mono text-white/35">{padId.toUpperCase()}</span>
          </div>
          <canvas ref={canvasRef} className="w-full h-16 rounded bg-black/60" />
        </div>

        {/* Modalità Drop / Loop */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-extrabold uppercase tracking-wider text-white/50">Modalità</span>
          <div className="grid grid-cols-2 gap-1">
            {MODES.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setMode(option.id)}
                className={cn(
                  'h-8 rounded-md text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
                  mode === option.id
                    ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50'
                    : 'text-white/50 border-white/10 bg-white/5 hover:text-white/90',
                )}
                aria-pressed={mode === option.id}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sincronizzazione */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-extrabold uppercase tracking-wider text-white/50">Sincronizzazione</span>
          <div className="grid grid-cols-2 gap-1">
            {SYNC_MODES.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setSync(option.id)}
                className={cn(
                  'h-8 rounded-md text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
                  sync === option.id
                    ? 'bg-spatial-purple/20 text-spatial-purple border-spatial-purple/50'
                    : 'text-white/50 border-white/10 bg-white/5 hover:text-white/90',
                )}
                aria-pressed={sync === option.id}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Trigger */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-extrabold uppercase tracking-wider text-white/50">Trigger</span>
          <div className="grid grid-cols-4 gap-1">
            {TRIGGERS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setTrigger(option.id)}
                className={cn(
                  'h-8 rounded-md text-xs font-extrabold uppercase tracking-wider border transition-all active:scale-95',
                  trigger === option.id
                    ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                    : 'text-white/50 border-white/10 bg-white/5 hover:text-white/90',
                )}
                aria-pressed={trigger === option.id}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md text-xs font-extrabold uppercase tracking-wider text-white/60 border border-white/15 bg-white/5 hover:text-white/90 active:scale-95 transition-all"
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-3 py-1.5 rounded-md text-xs font-extrabold uppercase tracking-wider text-black bg-spatial-cyan hover:bg-spatial-cyan/90 active:scale-95 transition-all"
          >
            Salva Pad
          </button>
        </div>
      </div>
    </Modal>
  );
}
