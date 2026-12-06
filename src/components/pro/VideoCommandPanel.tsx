import { Play, Pause, Square, CircleDot, Rewind, FastForward, SkipBack, SkipForward, Mic, Sparkles } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { DeckKey } from '@/types';

export type VideoCommandAction =
  | 'play'
  | 'pause'
  | 'stop'
  | 'cue'
  | 'sync'
  | 'back4'
  | 'back2'
  | 'back1'
  | 'fwd1'
  | 'fwd2'
  | 'fwd4'
  | 'autoMix';

interface VideoCommandPanelProps {
  deckKey: DeckKey;
  isPlaying: boolean;
  isCue: boolean;
  vocalMuted: boolean;
  micLevel: number;
  vocalDelay: number;
  vocalReverb: number;
  harmonizer: boolean;
  onCommand: (deckKey: DeckKey, action: VideoCommandAction) => void;
  onKeyShift: (deckKey: DeckKey, semitones: number) => void;
  onSpeedChange: (deckKey: DeckKey, direction: 'up' | 'down') => void;
  onVocalMute: (deckKey: DeckKey) => void;
  onMicChange: (deckKey: DeckKey, value: number) => void;
  onVocalDelayChange: (deckKey: DeckKey, value: number) => void;
  onVocalReverbChange: (deckKey: DeckKey, value: number) => void;
  onHarmonizerChange: (deckKey: DeckKey, value: boolean) => void;
  onOpenVideoOut: () => void;
  onAutoMix?: () => void;
  onCuePad?: (deckKey: DeckKey, index: number) => void;
}

const CUE_COLORS = ['#00f3ff', '#bc13fe', '#10b981', '#f59e0b'];

/**
 * Plancia comandi karaoke compatta (2 righe) sotto agli schermi video.
 * Riga 1: trasporto completo. Riga 2: KEY/SPEED + MUTE VOCAL/HARMONIZER + CUE 1..4.
 */
export default function VideoCommandPanel({
  deckKey,
  isPlaying,
  isCue,
  vocalMuted,
  harmonizer,
  onCommand,
  onKeyShift,
  onSpeedChange,
  onVocalMute,
  onHarmonizerChange,
  onCuePad,
}: VideoCommandPanelProps) {
  const btn =
    'inline-flex items-center justify-center gap-1 rounded-md border px-2 h-9 text-[10px] font-extrabold uppercase tracking-wide transition-all active:scale-95 select-none whitespace-nowrap';

  return (
    <div className="deck-slot rounded-lg border border-white/10 bg-black/45 px-2 py-1.5 shrink-0">
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-white/55">
          Plancia Comandi Karaoke — Deck {deckKey}
        </span>
        <span className="text-[9px] font-mono font-bold text-white/40">
          {isPlaying ? 'PLAYING' : 'STOPPED'} · VOC {vocalMuted ? 'MUTED' : 'ON'}
        </span>
      </div>

      {/* RIGA 1: Trasporto completo */}
      <div className="grid grid-cols-9 gap-1.5">
        <button type="button" onClick={() => onCommand(deckKey, 'back4')} className={cn(btn, 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10')} aria-label="Indietro 4x">
          <SkipBack size={12} />
          <span>-4x</span>
        </button>
        <button type="button" onClick={() => onCommand(deckKey, 'back2')} className={cn(btn, 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10')} aria-label="Indietro 2x">
          <Rewind size={12} />
          <span>-2x</span>
        </button>
        <button type="button" onClick={() => onCommand(deckKey, 'back1')} className={cn(btn, 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10')} aria-label="Indietro">
          <Rewind size={12} />
          <span>IND</span>
        </button>
        <button type="button" onClick={() => onCommand(deckKey, 'play')} className={cn(btn, 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25')} aria-label="Play">
          <Play size={13} />
          <span>PLAY</span>
        </button>
        <button type="button" onClick={() => onCommand(deckKey, 'pause')} className={cn(btn, 'border-amber-400/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25')} aria-label="Pausa">
          <Pause size={13} />
          <span>PAUSA</span>
        </button>
        <button type="button" onClick={() => onCommand(deckKey, 'stop')} className={cn(btn, 'border-rose-400/50 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25')} aria-label="Stop">
          <Square size={12} />
          <span>STOP</span>
        </button>
        <button type="button" onClick={() => onCommand(deckKey, 'fwd1')} className={cn(btn, 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10')} aria-label="Avanti">
          <FastForward size={12} />
          <span>AVA</span>
        </button>
        <button type="button" onClick={() => onCommand(deckKey, 'fwd2')} className={cn(btn, 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10')} aria-label="Avanti 2x">
          <FastForward size={12} />
          <span>+2x</span>
        </button>
        <button type="button" onClick={() => onCommand(deckKey, 'fwd4')} className={cn(btn, 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10')} aria-label="Avanti 4x">
          <SkipForward size={12} />
          <span>+4x</span>
        </button>
      </div>

      {/* RIGA 2: gruppi KEY/SPEED + MUTE VOCAL/HARMONIZER + CUE 1..4.
          Su telefono i gruppi si dispongono in 2 colonne: MUTE VOCAL e
          HARMONIZER restano affiancati in una griglia 2 colonne senza overlap. */}
      <div className="mt-1.5 grid grid-cols-2 gap-1.5 lg:grid-cols-12">
        <div className="grid grid-cols-2 gap-1.5 lg:col-span-4">
          <button type="button" onClick={() => onKeyShift(deckKey, -1)} className={cn(btn, 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10')} aria-label="Key meno">
            <span>- KEY</span>
          </button>
          <button type="button" onClick={() => onKeyShift(deckKey, 1)} className={cn(btn, 'border-spatial-cyan/40 bg-spatial-cyan/10 text-spatial-cyan hover:bg-spatial-cyan/20')} aria-label="Key più">
            <span>KEY +</span>
          </button>
          <button type="button" onClick={() => onSpeedChange(deckKey, 'down')} className={cn(btn, 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10')} aria-label="Speed meno">
            <span>- SPEED</span>
          </button>
          <button type="button" onClick={() => onSpeedChange(deckKey, 'up')} className={cn(btn, 'border-spatial-cyan/40 bg-spatial-cyan/10 text-spatial-cyan hover:bg-spatial-cyan/20')} aria-label="Speed più">
            <span>SPEED +</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 lg:col-span-2">
          <button
            type="button"
            onClick={() => onVocalMute(deckKey)}
            className={cn(btn, vocalMuted ? 'border-rose-400/60 bg-rose-500/20 text-rose-300' : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10')}
            aria-pressed={vocalMuted}
            aria-label="Mute Vocal"
          >
            <Mic size={12} />
            <span>MUTE VOCAL</span>
          </button>
          <button
            type="button"
            onClick={() => onHarmonizerChange(deckKey, !harmonizer)}
            className={cn(btn, harmonizer ? 'border-spatial-cyan/60 bg-spatial-cyan/15 text-spatial-cyan' : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10')}
            aria-pressed={harmonizer}
            aria-label="Harmonizer"
          >
            <Sparkles size={12} />
            <span>HARMONIZER</span>
          </button>
        </div>

        {/* 4 Hot Cue CUE 1..4 con numeri centrati */}
        <div className="grid grid-cols-4 gap-1.5 lg:col-span-4">
          {CUE_COLORS.map((color, i) => (
            <button
              key={i}
              type="button"
              onClick={() => (onCuePad ? onCuePad(deckKey, i) : onCommand(deckKey, 'cue'))}
              className="h-9 rounded-md border flex flex-col items-center justify-center leading-none transition-all active:scale-95"
              style={{
                borderColor: `${color}88`,
                background: `linear-gradient(160deg, ${color}22, rgba(0,0,0,0.45))`,
                color,
                boxShadow: `inset 0 0 0 1px ${color}22`,
              }}
              aria-label={`Cue ${i + 1}`}
              title={`CUE ${i + 1}`}
            >
              <span className="text-[8px] font-bold uppercase tracking-wider opacity-80">CUE</span>
              <span className="text-sm font-black leading-none">{i + 1}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-1.5 lg:col-span-2">
          <button
            type="button"
            onClick={() => onCommand(deckKey, 'cue')}
            className={cn(btn, isCue ? 'border-amber-400/60 bg-amber-500/20 text-amber-300' : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10')}
            aria-label="Cue"
            aria-pressed={isCue}
          >
            <CircleDot size={12} />
            <span>CUE</span>
          </button>
          <button type="button" onClick={() => onCommand(deckKey, 'sync')} className={cn(btn, 'border-spatial-cyan/40 bg-spatial-cyan/10 text-spatial-cyan hover:bg-spatial-cyan/20')} aria-label="Sync">
            <span>SYNC</span>
          </button>
        </div>
      </div>
    </div>
  );
}
