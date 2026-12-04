import { Bot, Hand, Sparkles, Wand2 } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { AIDjVibe, TransitionMode } from '@/types';

const VIBES: { id: AIDjVibe; label: string; color: string }[] = [
  { id: 'party', label: 'Party', color: '#f59e0b' },
  { id: 'chill', label: 'Chill', color: '#38bdf8' },
  { id: 'trance', label: 'Trance Euphoria', color: '#bc13fe' },
  { id: 'club', label: 'Club Peak', color: '#00f3ff' },
];

const MODES: { id: TransitionMode; label: string }[] = [
  { id: 'bass-swap', label: 'Bass Swap' },
  { id: 'filter', label: 'Filter' },
  { id: 'echo', label: 'Echo' },
];

interface AIDJPanelProps {
  enabled: boolean;
  onToggle: () => void;
  vibe: AIDjVibe;
  onVibeChange: (vibe: AIDjVibe) => void;
  fromDeck: string;
  toDeck: string;
  progress: number;
  transitionMode: TransitionMode;
  onTransitionModeChange: (mode: TransitionMode) => void;
  transitionBeats: 8 | 16;
  onTransitionBeatsChange: (beats: 8 | 16) => void;
  onMixNow: () => void;
  onTakeOver: () => void;
  touch?: boolean;
  className?: string;
}

export default function AIDJPanel({
  enabled,
  onToggle,
  vibe,
  onVibeChange,
  fromDeck,
  toDeck,
  progress,
  transitionMode,
  onTransitionModeChange,
  transitionBeats,
  onTransitionBeatsChange,
  onMixNow,
  onTakeOver,
  touch = false,
  className,
}: AIDJPanelProps) {
  const percent = Math.min(100, Math.max(0, progress * 100));

  return (
    <div
      className={cn(
        'rounded-xl border border-white/12 bg-black/45 backdrop-blur-md p-2 flex flex-col gap-1.5 min-w-0',
        enabled && 'border-spatial-purple/45 shadow-[0_0_26px_rgba(188,19,254,0.16)]',
        className,
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onToggle}
          className={cn(
            'inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap rounded-lg border font-black uppercase tracking-widest transition-all active:scale-95',
            touch ? 'min-h-11 px-3 text-[11px]' : 'min-h-7 px-2 text-xs font-extrabold',
            enabled
              ? 'bg-spatial-purple/25 text-fuchsia-200 border-spatial-purple/60 shadow-[0_0_16px_rgba(188,19,254,0.45)] active-hardware-blink'
              : 'bg-white/5 text-white/55 border-white/10 hover:text-white/85',
          )}
          style={enabled ? ({ ['--blink-color' as string]: 'rgba(188,19,254,0.95)' } as React.CSSProperties) : undefined}
          aria-pressed={enabled}
        >
          <Bot size={touch ? 15 : 11} />
          AI DJ {enabled ? 'ON' : 'OFF'}
        </button>

        <div className="flex items-center gap-1 min-w-0 overflow-x-auto">
          {VIBES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onVibeChange(item.id)}
              className={cn(
                'shrink-0 whitespace-nowrap rounded-md border font-extrabold uppercase tracking-wide transition-all active:scale-95',
                touch ? 'min-h-10 px-2.5 text-xs font-extrabold' : 'px-1.5 py-0.5 text-xs font-extrabold',
                vibe === item.id
                  ? 'text-black border-transparent'
                  : 'text-white/50 border-white/10 bg-white/5 hover:text-white/85',
              )}
              style={
                vibe === item.id
                  ? { background: item.color, boxShadow: `0 0 12px ${item.color}88` }
                  : undefined
              }
              aria-pressed={vibe === item.id}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onTakeOver}
          className={cn(
            'inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-lg border font-black uppercase tracking-widest text-white/80 border-white/20 bg-white/5 hover:text-white hover:bg-white/10 active:scale-95 transition-all ml-auto',
            touch ? 'min-h-11 px-3 text-xs font-extrabold' : 'min-h-7 px-2 text-xs font-extrabold',
          )}
          aria-label="Take over manuale"
        >
          <Hand size={touch ? 14 : 10} />
          TAKE OVER
        </button>
      </div>

      {/* Barra transizione live */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="shrink-0 whitespace-nowrap font-mono font-black text-xs text-spatial-cyan">
          {fromDeck} → {toDeck}
        </span>
        <div className="flex-1 min-w-0 h-3 rounded-full border border-white/15 bg-black/70 overflow-hidden relative">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-spatial-cyan via-spatial-purple to-fuchsia-400 transition-[width] duration-100"
            style={{ width: `${percent}%`, boxShadow: '0 0 14px rgba(188,19,254,0.65)' }}
          />
          <span className="absolute inset-0 flex items-center justify-center text-xs font-black uppercase tracking-[0.2em] text-white/80">
            {percent > 0 && percent < 100 ? `MIX ${Math.round(percent)}%` : enabled ? 'AI READY' : 'MANUAL'}
          </span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onTransitionModeChange(mode.id)}
              className={cn(
                'rounded border font-extrabold uppercase tracking-wide transition-all active:scale-95',
                touch ? 'min-h-10 px-2 text-xs font-extrabold' : 'px-1 py-0.5 text-xs font-extrabold',
                transitionMode === mode.id
                  ? 'bg-amber-400/20 text-amber-200 border-amber-400/50'
                  : 'text-white/40 border-white/10 bg-white/5 hover:text-white/75',
              )}
              aria-pressed={transitionMode === mode.id}
            >
              {mode.label}
            </button>
          ))}
          {[8, 16].map((beats) => (
            <button
              key={beats}
              type="button"
              onClick={() => onTransitionBeatsChange(beats as 8 | 16)}
              className={cn(
                'rounded border font-mono font-black transition-all active:scale-95',
                touch ? 'min-h-10 px-2 text-xs font-extrabold' : 'px-1 py-0.5 text-xs font-extrabold',
                transitionBeats === beats
                  ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50'
                  : 'text-white/40 border-white/10 bg-white/5 hover:text-white/75',
              )}
              aria-pressed={transitionBeats === beats}
            >
              {beats}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onMixNow}
          className={cn(
            'shrink-0 inline-flex items-center gap-1 rounded-lg border font-black uppercase tracking-widest text-spatial-cyan border-spatial-cyan/45 bg-spatial-cyan/10 hover:bg-spatial-cyan/20 active:scale-95 transition-all whitespace-nowrap',
            touch ? 'min-h-11 px-3 text-xs font-extrabold' : 'min-h-7 px-2 text-xs font-extrabold',
          )}
          aria-label="Avvia transizione AI"
        >
          <Wand2 size={touch ? 14 : 10} />
          MIX
        </button>
      </div>

      {enabled && (
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-300/80 uppercase tracking-wider truncate">
          <Sparkles size={12} className="shrink-0" />
          <span className="truncate">
            AI DJ attivo • Vibe {VIBES.find((v) => v.id === vibe)?.label} • transizione {transitionBeats} beat
          </span>
        </div>
      )}
    </div>
  );
}
