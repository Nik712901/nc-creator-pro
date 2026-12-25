/**
 * Modale IMPOSTAZIONI: volume master, stato motore audio (sample rate,
 * limiter anti-clipping) e informazioni app.
 */
import { useConsole } from '@/context/ConsoleContext';

export interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { engine, masterVolume, setMasterVolume } = useConsole();

  if (!open) return null;

  const contextRunning = engine.isContextRunning();
  const sampleRate = contextRunning ? engine.getContext().sampleRate : 0;

  return (
    <div
      className="fullscreen-scrim fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Impostazioni"
    >
      <div
        className="panel w-full max-w-md overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <span className="font-display text-[13px] font-bold tracking-wide text-white">IMPOSTAZIONI</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-white/50 transition hover:bg-white/10 hover:text-white"
            aria-label="Chiudi"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Corpo */}
        <div className="flex flex-col gap-4 p-4">
          {/* Volume master */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="label-micro">VOLUME MASTER</span>
              <span className="readout text-[11px] text-white/70">{Math.round(masterVolume)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(masterVolume)}
              onChange={(event) => setMasterVolume(Number(event.target.value))}
              className="h-1.5 w-full cursor-pointer accent-decka"
              aria-label="Volume master"
            />
          </div>

          {/* Stato motore audio */}
          <div className="panel-inset flex flex-col gap-2 p-3">
            <div className="flex items-center justify-between">
              <span className="label-micro">STATO MOTORE</span>
              <span className={`flex items-center gap-1.5 text-[10px] font-bold ${contextRunning ? 'text-neon-green' : 'text-neon-amber'}`}>
                <span className={`h-2 w-2 rounded-full ${contextRunning ? 'bg-neon-green' : 'bg-neon-amber'}`} />
                {contextRunning ? 'IN ESECUZIONE' : 'IN ATTESA (tocca per avviare)'}
              </span>
            </div>
            {contextRunning && (
              <div className="flex items-center justify-between">
                <span className="label-micro">SAMPLE RATE</span>
                <span className="readout text-[11px] text-white/70">{sampleRate} Hz</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="label-micro">LIMITER ANTI-CLIPPING</span>
              <span className="flex items-center gap-1.5 text-[10px] font-bold text-neon-green">
                <span className="h-2 w-2 rounded-full bg-neon-green" />
                ATTIVO (headroom + brickwall)
              </span>
            </div>
          </div>

          {/* Info app */}
          <div className="flex items-center justify-between text-[10px] text-white/40">
            <span>NC CREATOR PRO · SpatialDJ Studio</span>
            <span className="readout">v1.0.0</span>
          </div>
        </div>
      </div>
    </div>
  );
}
