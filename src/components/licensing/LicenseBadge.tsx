import { AlertTriangle, Crown, LockKeyhole, ShieldCheck, Timer } from 'lucide-react';
import { formatTrialCountdown, useLicense } from '@/licensing/LicenseContext';
import { cn } from '@/utils/cn';

export default function LicenseBadge() {
  const {
    status,
    plan,
    trialRemainingMs,
    openLicenseCenter,
    clockTampered,
    ready,
  } = useLicense();

  const base =
    'inline-flex min-h-7 shrink-0 items-center gap-1 rounded-lg border px-1.5 py-1 text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 lg:px-2';

  if (!ready) {
    return (
      <span className={cn(base, 'border-white/10 bg-white/5 text-white/35')} aria-label="Licenza in verifica">
        <Timer size={12} className="animate-pulse" />
        <span className="hidden sm:inline">VERIFICA…</span>
      </span>
    );
  }

  if (status === 'tampered' || clockTampered) {
    return (
      <button
        type="button"
        onClick={openLicenseCenter}
        className={cn(
          base,
          'border-rose-400/55 bg-rose-500/15 text-rose-200 shadow-[0_0_16px_rgba(244,63,94,0.22)]',
        )}
        title="Trial sospeso: orologio di sistema non valido. Apri il centro licenze."
        aria-label="Trial sospeso per orologio manomesso"
      >
        <AlertTriangle size={12} />
        <span className="font-mono">TRIAL SOSPESO</span>
      </button>
    );
  }

  if (status === 'pro') {
    return (
      <button
        type="button"
        onClick={openLicenseCenter}
        className={cn(
          base,
          'border-fuchsia-400/55 bg-gradient-to-r from-fuchsia-500/20 to-spatial-cyan/15 text-fuchsia-100 shadow-[0_0_18px_rgba(188,19,254,0.25)]',
        )}
        title="Licenza PRO attiva · apri centro licenze"
      >
        <Crown size={12} />
        <span>PRO</span>
      </button>
    );
  }

  if (status === 'basic') {
    return (
      <button
        type="button"
        onClick={openLicenseCenter}
        className={cn(
          base,
          'border-sky-400/55 bg-sky-500/15 text-sky-100 shadow-[0_0_16px_rgba(56,189,248,0.2)]',
        )}
        title="Licenza BASIC attiva · funzioni PRO bloccate"
      >
        <ShieldCheck size={12} />
        <span>BASIC</span>
        <LockKeyhole size={10} className="text-sky-200/70" />
      </button>
    );
  }

  if (status === 'expired') {
    return (
      <button
        type="button"
        onClick={openLicenseCenter}
        className={cn(
          base,
          'border-white/20 bg-white/8 text-white/55 hover:border-spatial-cyan/50 hover:text-white',
        )}
        title="Trial scaduto · attiva una licenza"
      >
        <LockKeyhole size={12} />
        <span>TRIAL SCADUTO</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={openLicenseCenter}
      className={cn(
        base,
        'border-amber-400/55 bg-gradient-to-r from-amber-500/15 to-spatial-cyan/10 text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.2)]',
      )}
      title={`Trial ${plan} · ${formatTrialCountdown(trialRemainingMs)} residui · apri centro licenze`}
      aria-label={`Trial residuo ${formatTrialCountdown(trialRemainingMs)}`}
    >
      <Timer size={12} />
      <span className="hidden sm:inline">TRIAL:</span>
      <span className="font-mono tabular-nums">{formatTrialCountdown(trialRemainingMs)}</span>
    </button>
  );
}
