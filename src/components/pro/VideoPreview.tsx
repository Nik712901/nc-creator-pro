import { MonitorPlay, Disc3 } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { DeckKey } from '@/types';

export const CUE_PAD_COLORS = [
  '#00f3ff',
  '#bc13fe',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#06b6d4',
  '#ec4899',
  '#a3e635',
];

export const CUE_PAD_LABELS = ['Cue 1', 'Cue 2', 'Cue 3', 'Cue 4', 'Cue 5', 'Cue 6', 'Cue 7', 'Cue 8'];

interface VideoPreviewProps {
  deckKey: DeckKey;
  accent: string;
  title: string | null;
  bpm: number;
  onCuePad: (index: number) => void;
  className?: string;
}

/** Schermo di anteprima video / karaoke sincronizzato con i deck + Cue Pad 1..8. */
export default function VideoPreview({ deckKey, accent, title, bpm, onCuePad, className }: VideoPreviewProps) {
  return (
    <div className={cn('flex min-h-0 flex-col gap-1.5', className)}>
      <div className="flex items-center justify-between shrink-0">
        <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-widest text-white/60">
          <MonitorPlay size={12} className="text-spatial-cyan" />
          Video / Karaoke
        </span>
        <span className="flex items-center gap-1 text-xs font-extrabold font-mono text-white/40">
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ background: accent, boxShadow: `0 0 6px ${accent}` }}
          />
          DECK {deckKey}
        </span>
      </div>

      {/* Schermo */}
      <div
        className="relative flex-1 min-h-0 rounded-md border border-white/10 bg-black overflow-hidden"
        style={{
          background: `radial-gradient(circle at 30% 20%, ${accent}33, transparent 55%), radial-gradient(circle at 75% 80%, rgba(188, 19, 254, 0.30), transparent 55%)`,
        }}
      >
        <div
          className="absolute inset-0 opacity-25"
          style={{
            background: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 1px, transparent 1px, transparent 3px)',
          }}
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-3 text-center">
          <Disc3 size={22} className="text-white/30" />
          <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-white/60">KARAOKE</span>
          <span className="text-sm font-bold text-white leading-tight line-clamp-2">{title ?? 'Nessun video caricato'}</span>
          <span className="text-xs font-extrabold font-mono text-white/40">SYNCED • {bpm.toFixed(2)} BPM</span>
        </div>
        <span className="absolute left-1.5 top-1.5 text-xs font-extrabold font-mono text-white/40">1080p</span>
        <span className="absolute right-1.5 bottom-1.5 text-xs font-extrabold font-mono text-white/40">KARAOKE OUT</span>
      </div>

      {/* Cue Pad 1..8 */}
      <div className="grid grid-cols-4 gap-1 shrink-0">
        {CUE_PAD_COLORS.map((color, index) => (
          <button
            key={index}
            type="button"
            onClick={() => onCuePad(index)}
            className="rounded-md border min-h-[46px] h-11 flex flex-col items-center justify-center transition-all duration-150 active:scale-95"
            style={{
              borderColor: `${color}66`,
              background: `linear-gradient(160deg, ${color}22, rgba(0,0,0,0.45))`,
            }}
            aria-label={`Cue Pad ${CUE_PAD_LABELS[index]}`}
          >
            <span className="w-1 h-1 rounded-full" style={{ background: color, boxShadow: `0 0 5px ${color}` }} />
            <span className="text-[9px] font-bold uppercase tracking-wide leading-none" style={{ color }}>
              {CUE_PAD_LABELS[index]}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
