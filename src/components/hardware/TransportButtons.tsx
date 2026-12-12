import { cn } from '@/utils/cn';

interface TransportButtonsProps {
  /** Deck key per identificazione */
  deckKey: 'A' | 'B';
  /** Colore accento deck */
  accent: string;
  /** Stato riproduzione */
  isPlaying: boolean;
  /** Stato cue */
  isCue: boolean;
  /** Callback indieto (back) */
  onBack?: () => void;
  /** Callback play/pausa */
  onPlayPause?: () => void;
  /** Callback avanti (forward) */
  onForward?: () => void;
  /** Callback cues */
  onCues?: () => void;
  /** Callback reset */
  onReset?: () => void;
  /** Callback sync */
  onSync?: () => void;
  /** Dimensione compatta */
  compact?: boolean;
  /** Disabilitato */
  disabled?: boolean;
}

const TRANSPORT_BUTTONS = [
  { key: 'back', label: '⏮', ariaLabel: 'Indietro (4 beat)', title: 'INDIETRO -4 beat' },
  { key: 'play', label: '▶', ariaLabel: 'Play/Pausa', title: 'PLAY/PAUSA' },
  { key: 'forward', label: '⏭', ariaLabel: 'Avanti (4 beat)', title: 'AVANTI +4 beat' },
  { key: 'cues', label: 'CUE', ariaLabel: 'Hot Cues', title: 'HOT CUES' },
  { key: 'reset', label: 'RST', ariaLabel: 'Reset pitch', title: 'RESET PITCH (0%)' },
  { key: 'sync', label: 'SYNC', ariaLabel: 'Sync BPM', title: 'SYNC BPM' },
] as const;

export default function TransportButtons({
  deckKey,
  accent,
  isPlaying,
  isCue,
  onBack,
  onPlayPause,
  onForward,
  onCues,
  onReset,
  onSync,
  compact = false,
  disabled = false,
}: TransportButtonsProps) {
  const btnSize = compact ? 36 : 44;
  const gap = compact ? 4 : 6;
  const fontSize = compact ? '10px' : '11px';
  const labelSize = compact ? '7px' : '8px';

  return (
    <div
      className={cn('hw-transport flex items-center gap-1', compact && 'compact')}
      style={{ gap, width: btnSize * 6 + gap * 5 }}
      role="group"
      aria-label={`Trasporto Deck ${deckKey}`}
    >
      {TRANSPORT_BUTTONS.map((btn) => {
        const isActive = (btn.key === 'play' && isPlaying) || (btn.key === 'cues' && isCue);
        const handler = {
          back: onBack,
          play: onPlayPause,
          forward: onForward,
          cues: onCues,
          reset: onReset,
          sync: onSync,
        }[btn.key];

        return (
          <button
            key={btn.key}
            type="button"
            onClick={handler}
            disabled={disabled || !handler}
            className={cn(
              'hw-transport-btn relative flex-shrink-0 flex flex-col items-center justify-center rounded-lg transition-all duration-150 active:scale-95',
              disabled && 'opacity-50 cursor-not-allowed'
            )}
            style={{
              width: btnSize,
              height: btnSize + 18,
              background: isActive
                ? `linear-gradient(135deg, ${accent} 0%, ${accent}cc 100%)`
                : 'linear-gradient(135deg, #2a2a3a 0%, #1a1a2a 100%)',
              border: `1px solid ${isActive ? accent : '#3a3a4a'}`,
              boxShadow: isActive
                ? `0 0 12px ${accent}88, inset 0 1px 0 rgba(255,255,255,0.15)`
                : 'inset 0 1px 0 rgba(255,255,255,0.05), inset 0 -1px 0 rgba(0,0,0,0.3)',
              color: isActive ? '#0a0a0a' : 'rgba(255,255,255,0.8)',
            }}
            aria-label={btn.ariaLabel}
            title={btn.title}
          >
            <span className="text-[14px] leading-none" style={{ fontSize }}>{btn.label}</span>
            <span className="font-black uppercase tracking-wider leading-none mt-0.5" style={{ fontSize: labelSize }}>
              {btn.key.toUpperCase()}
            </span>
            {/* LED stato */}
            {(btn.key === 'play' || btn.key === 'cues') && (
              <span className="absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rounded-full" style={{
                background: isActive ? (btn.key === 'play' ? '#ef4444' : '#fbbf24') : 'rgba(255,255,255,0.1)',
                boxShadow: isActive ? `0 0 6px ${btn.key === 'play' ? '#ef4444' : '#fbbf24'}` : 'none',
              }} />
            )}
          </button>
        );
      })}
    </div>
  );
}