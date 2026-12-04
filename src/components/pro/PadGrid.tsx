import { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { SamplerEngine, type SamplerId } from '@/engine/Sampler';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, PadMode, ProDeckState } from '@/types';

const PAD_COLORS = ['#00f3ff', '#bc13fe', '#10b981', '#f59e0b', '#f43f5e', '#38bdf8', '#a3e635', '#fb7185'];
const LOOP_BEATS = [0.125, 0.25, 0.5, 1, 2, 4, 8, 16];
const LOOP_LABELS = ['1/8', '1/4', '1/2', '1', '2', '4', '8', '16'];

const MAGIC_CUES = [
  { label: 'INTRO', color: '#22d3ee' },
  { label: 'VERSE', color: '#60a5fa' },
  { label: 'BUILDUP', color: '#f59e0b' },
  { label: 'DROP 1', color: '#f43f5e' },
  { label: 'BREAK', color: '#a78bfa' },
  { label: 'BUILD 2', color: '#fb923c' },
  { label: 'DROP 2', color: '#ef4444' },
  { label: 'OUTRO', color: '#34d399' },
] as const;

const SMPL_PADS: { id: SamplerId; label: string }[] = [
  { id: 'airhorn', label: 'AIRHORN' },
  { id: 'vox', label: 'VOX' },
  { id: 'siren', label: 'SIREN' },
  { id: 'clap', label: 'CLAP' },
  { id: 'riser', label: 'RISER' },
  { id: 'drop', label: 'DROP' },
  { id: 'spin', label: 'SPIN' },
  { id: 'laser', label: 'LASER' },
];

const MODES: { id: PadMode; label: string }[] = [
  { id: 'cue', label: 'CUE' },
  { id: 'loop', label: 'LOOP' },
  { id: 'slicer', label: 'SLICER' },
  { id: 'smpl', label: 'SMPL' },
];

function formatStamp(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '-';
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function computeMagicCuePoints(peaks: Float32Array, duration: number): number[] {
  const safeDuration = Math.max(0, duration);
  if (safeDuration <= 0) return [0, 0, 0, 0, 0, 0, 0, 0];

  const n = peaks.length;
  const windowAvg = (startR: number, endR: number): number => {
    if (n <= 0) return 0;
    const a = Math.min(n - 1, Math.max(0, Math.floor(startR * n)));
    const b = Math.min(n, Math.max(a + 1, Math.floor(endR * n)));
    let sum = 0;
    for (let i = a; i < b; i++) sum += peaks[i] ?? 0;
    return sum / Math.max(1, b - a);
  };
  const snapMax = (centerR: number, radiusR: number): number => {
    if (n <= 0) return centerR;
    const a = Math.min(n - 1, Math.max(0, Math.floor((centerR - radiusR) * n)));
    const b = Math.min(n - 1, Math.max(a, Math.floor((centerR + radiusR) * n)));
    let bestI = Math.min(n - 1, Math.max(0, Math.floor(centerR * n)));
    let bestV = -1;
    for (let i = a; i <= b; i++) {
      const v = peaks[i] ?? 0;
      if (v > bestV) { bestV = v; bestI = i; }
    }
    return bestI / n;
  };
  const snapMin = (centerR: number, radiusR: number): number => {
    if (n <= 0) return centerR;
    const a = Math.min(n - 1, Math.max(0, Math.floor((centerR - radiusR) * n)));
    const b = Math.min(n - 1, Math.max(a, Math.floor((centerR + radiusR) * n)));
    let bestI = Math.min(n - 1, Math.max(0, Math.floor(centerR * n)));
    let bestV = Number.POSITIVE_INFINITY;
    for (let i = a; i <= b; i++) {
      const v = peaks[i] ?? 0;
      if (v < bestV) { bestV = v; bestI = i; }
    }
    return bestI / n;
  };
  const snapRising = (centerR: number, radiusR: number): number => {
    // pick point with strongest positive slope (start of buildup)
    if (n <= 4) return centerR;
    const a = Math.min(n - 2, Math.max(1, Math.floor((centerR - radiusR) * n)));
    const b = Math.min(n - 2, Math.max(a + 1, Math.floor((centerR + radiusR) * n)));
    let bestI = Math.min(n - 2, Math.max(1, Math.floor(centerR * n)));
    let bestSlope = -Infinity;
    const step = Math.max(1, Math.floor(n * 0.01));
    for (let i = a; i <= b; i++) {
      const before = windowAvg(Math.max(0, (i - step) / n), i / n);
      const after = windowAvg(i / n, Math.min(1, (i + step) / n));
      const slope = after - before;
      if (slope > bestSlope) { bestSlope = slope; bestI = i; }
    }
    return bestI / n;
  };

  // Base structural ratios, then refine using energy envelope.
  let intro = 0;
  // find first meaningful energy for intro if track starts silent
  if (n > 0) {
    const threshold = Math.max(0.02, windowAvg(0, 1) * 0.15);
    for (let i = 0; i < n; i++) {
      if ((peaks[i] ?? 0) > threshold) { intro = i / n; break; }
    }
    intro = Math.min(intro, 0.05);
  }

  const drop1 = snapMax(0.35, 0.12);
  const drop2 = snapMax(0.75, 0.12);
  const breakR = snapMin((drop1 + drop2) / 2, 0.10);
  const buildup = snapRising(drop1 - 0.08, 0.07);
  const verse = snapMax((intro + buildup) / 2, 0.06);
  const build2 = snapRising(drop2 - 0.07, 0.06);
  let outro = snapMin(0.92, 0.06);
  // ensure outro is after drop2 and near end
  if (outro <= drop2 + 0.04) outro = Math.max(drop2 + 0.05, 0.9);
  outro = Math.min(outro, 0.98);

  const points = [intro, verse, buildup, drop1, breakR, build2, drop2, outro]
    .map((r) => Math.max(0, Math.min(safeDuration, r * safeDuration)));

  // enforce monotonic order with small minimum gaps
  const minGap = Math.min(4, safeDuration / 20);
  for (let i = 1; i < points.length; i++) {
    if (points[i] < points[i - 1] + minGap) points[i] = Math.min(safeDuration, points[i - 1] + minGap);
  }
  // if we pushed past end, relax from the end
  if (points[points.length - 1] > safeDuration) {
    points[points.length - 1] = safeDuration;
    for (let i = points.length - 2; i >= 0; i--) {
      if (points[i] > points[i + 1] - minGap) points[i] = Math.max(0, points[i + 1] - minGap);
    }
  }

  return points;
}

interface PadGridProps {
  engine: DJEngine;
  deckKey: DeckKey;
  bpm: number;
  state: ProDeckState;
  onStateChange: (deckKey: DeckKey, patch: Partial<ProDeckState>) => void;
  touch?: boolean;
  /** Numero di colonne della griglia pad (default 2). */
  columns?: 2 | 4 | 8;
  /** Mostra solo gli HOT CUES, senza selettore modalità. */
  hotCuesOnly?: boolean;
  /** Quanti hot cue mostrare (default 8). */
  cueCount?: 4 | 8;
  /** Pad più bassi per la consolle desktop compatta. */
  dense?: boolean;
  className?: string;
}

export default function PadGrid({
  engine,
  deckKey,
  bpm,
  state,
  onStateChange,
  touch = false,
  columns = 2,
  hotCuesOnly = false,
  cueCount = 8,
  dense = false,
  className,
}: PadGridProps) {
  const samplerRef = useRef<SamplerEngine | null>(null);
  if (!samplerRef.current) samplerRef.current = new SamplerEngine(engine);
  const sampler = samplerRef.current;

  const [flash, setFlash] = useState<number | null>(null);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const pulse = (index: number) => {
    setFlash(index);
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => setFlash(null), 150);
  };

  const cues = state.hotCues.length === 8 ? state.hotCues : Array.from({ length: 8 }, (_, i) => state.hotCues[i] ?? null);
  const mode = hotCuesOnly ? 'cue' : state.padMode;

  const setCue = async (index: number) => {
    pulse(index);
    const position = engine.getPosition(deckKey);
    const existing = cues[index];
    if (existing === null) {
      const next = [...cues];
      next[index] = position;
      onStateChange(deckKey, { hotCues: next });
      return;
    }
    engine.seek(deckKey, existing);
    if (!state.isPlaying) {
      const started = await engine.play(deckKey);
      if (started) onStateChange(deckKey, { isPlaying: true });
    }
  };

  const clearCues = () => {
    onStateChange(deckKey, { hotCues: Array.from({ length: 8 }, () => null) });
  };

  const applyMagicCues = () => {
    const duration = engine.getDuration(deckKey);
    if (duration <= 0) return;
    const peaks = engine.getPeaks(deckKey);
    const points = computeMagicCuePoints(peaks, duration);
    const next = Array.from({ length: 8 }, (_, i) => points[i] ?? null);
    onStateChange(deckKey, { hotCues: next });
    pulse(0);
  };

  const triggerBeatLoop = (beats: number, index: number) => {
    pulse(index);
    const position = engine.getPosition(deckKey);
    const beatSeconds = 60 / Math.max(1, bpm);
    const outPoint = position + beats * beatSeconds;
    engine.setLoop(deckKey, position, outPoint, true);
    onStateChange(deckKey, {
      loopIn: position,
      loopOut: outPoint,
      isLooping: true,
      loopBeats: beats,
    });
  };

  const triggerSlice = async (index: number, sliceCount: number) => {
    pulse(index);
    const duration = engine.getDuration(deckKey);
    if (duration <= 0) return;
    const slice = duration / sliceCount;
    const start = index * slice;
    engine.seek(deckKey, start);
    if (!state.isPlaying) {
      const started = await engine.play(deckKey);
      if (started) onStateChange(deckKey, { isPlaying: true });
    }
  };

  const triggerSample = (id: SamplerId, index: number) => {
    pulse(index);
    sampler.play(id);
  };

  const padHeight = touch
    ? 'min-h-[clamp(70px,11vh,120px)]'
    : mode === 'cue'
      ? dense
        ? 'min-h-[clamp(30px,4.2vh,50px)]'
        : // HOT CUES CUE 1..8: pad piatti ingranditi per la consolle desktop.
          'min-h-[clamp(40px,6.5vh,72px)]'
      : 'min-h-[clamp(26px,4.4vh,44px)]';

  return (
    <div className={cn('flex flex-col gap-1 min-h-0', className)}>
      <div className="flex items-center gap-1 shrink-0">
        {hotCuesOnly ? (
          <span className="flex-1 min-w-0 text-[10px] font-black uppercase tracking-widest text-spatial-cyan/80 truncate">
            HOT CUES 1–8
          </span>
        ) : (
          <div className="grid grid-cols-4 gap-0.5 flex-1 min-w-0">
            {MODES.map((item) => {
              const active = state.padMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onStateChange(deckKey, { padMode: item.id })}
                  className={cn(
                    'rounded border font-black uppercase tracking-wider transition-all active:scale-95',
                    touch ? 'min-h-9 text-xs font-extrabold' : 'min-h-5 text-xs font-extrabold',
                    active
                      ? 'bg-spatial-cyan/20 text-spatial-cyan border-spatial-cyan/50 shadow-[0_0_10px_rgba(0,243,255,0.25)]'
                      : 'text-white/45 border-white/10 bg-white/[0.04] hover:text-white/80',
                  )}
                  aria-pressed={active}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        )}
        {mode === 'cue' && (
          <>
            <button
              type="button"
              onClick={applyMagicCues}
              className={cn(
                'shrink-0 inline-flex items-center justify-center gap-1 rounded border border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-200 font-extrabold uppercase hover:bg-fuchsia-500/20 active:scale-95 transition-all whitespace-nowrap',
                touch ? 'min-h-9 px-2 text-xs font-extrabold' : 'min-h-5 px-1 text-xs font-extrabold',
              )}
              aria-label="Imposta automaticamente gli 8 hot cue"
              title="MAGIC CUE: posiziona automaticamente gli 8 hot cue"
            >
              <span aria-hidden="true">✨</span>
              MAGIC CUE
            </button>
            <button
              type="button"
              onClick={clearCues}
              className={cn(
                'shrink-0 inline-flex items-center justify-center gap-1 rounded border border-rose-400/35 bg-rose-500/10 text-rose-300 font-extrabold uppercase hover:bg-rose-500/20 active:scale-95 transition-all',
                touch ? 'min-h-9 px-2 text-xs font-extrabold' : 'min-h-5 px-1 text-xs font-extrabold',
              )}
              aria-label="Pulisci hot cue"
            >
              <Trash2 size={touch ? 12 : 9} />
              CLEAR
            </button>
          </>
        )}
      </div>

      <div className={cn('grid gap-1', columns === 8 ? 'grid-cols-8' : columns === 4 ? 'grid-cols-4' : 'grid-cols-2', touch ? 'gap-1.5' : 'gap-0.5')}>
        {Array.from({ length: hotCuesOnly ? cueCount : 8 }, (_, index) => {
          const magic = mode === 'cue' ? MAGIC_CUES[index] : null;
          const color = magic?.color ?? PAD_COLORS[index];
          const active = flash === index;

          let label = '';
          let sub = '';
          if (mode === 'cue') {
            label = magic?.label ?? `CUE ${index + 1}`;
            sub = formatStamp(cues[index]);
          } else if (mode === 'loop') {
            label = `${LOOP_LABELS[index]} LOOP`;
            sub = `${LOOP_BEATS[index]} beat`;
          } else if (mode === 'slicer') {
            label = `SLICE ${index + 1}`;
            sub = 'seek';
          } else {
            label = SMPL_PADS[index].label;
            sub = 'sample';
          }

          const onClick = () => {
            if (mode === 'cue') void setCue(index);
            else if (mode === 'loop') triggerBeatLoop(LOOP_BEATS[index], index);
            else if (mode === 'slicer') void triggerSlice(index, 8);
            else triggerSample(SMPL_PADS[index].id, index);
          };

          return (
            <button
              key={`${mode}-${index}`}
              type="button"
              onPointerDown={onClick}
              className={cn(
                'hw-press relative rounded-md border flex flex-col items-center justify-center gap-0.5 select-none transition-all duration-75 touch-manipulation overflow-hidden',
                padHeight,
                active ? 'text-black' : 'text-white/75 hover:text-white',
              )}
              style={{
                borderColor: active ? color : `${color}66`,
                background: active
                  ? `linear-gradient(160deg, ${color}, ${color}cc)`
                  : `linear-gradient(160deg, ${color}20, rgba(0,0,0,0.55))`,
                boxShadow: active
                  ? `0 0 18px ${color}aa, inset 0 0 10px rgba(255,255,255,0.4)`
                  : `inset 0 1px 0 rgba(255,255,255,0.08), 0 2px 6px rgba(0,0,0,0.35)`,
              }}
              aria-label={`${label} ${sub}`}
            >
              <span
                className={cn('w-1.5 h-1.5 rounded-full shrink-0', touch && 'w-2 h-2')}
                style={{
                  background: active ? 'rgba(0,0,0,0.55)' : color,
                  boxShadow: active ? 'none' : `0 0 7px ${color}`,
                }}
              />
              <span className={cn('leading-none font-extrabold max-w-full px-0.5 text-center', touch ? 'text-[11px]' : dense ? 'text-[9px] whitespace-nowrap' : 'text-xs whitespace-normal break-words')}>
                {label}
              </span>
              <span
                className={cn('leading-none font-mono truncate max-w-full px-0.5 opacity-70', touch ? 'text-xs font-extrabold' : 'text-[6px]')}
                style={{ color: active ? 'rgba(0,0,0,0.75)' : color }}
              >
                {sub}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
