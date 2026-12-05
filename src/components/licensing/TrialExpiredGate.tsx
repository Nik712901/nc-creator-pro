import { LockKeyhole } from 'lucide-react';
import { useLicense } from '@/licensing/LicenseContext';
import { FeatureLock } from '@/components/licensing/ProFeatureGate';

/**
 * Blocco totale quando il trial è scaduto o l'orologio è stato manomesso e non
 * esiste una licenza BASIC/PRO valida. Impedisce di continuare a usare la
 * consolle dopo la scadenza.
 */
export default function TrialExpiredGate() {
  const { status, license, openLicenseCenter, plan, deviceId } = useLicense();
  if (license) return null;
  if (status !== 'expired' && status !== 'tampered') return null;

  return (
    <div
      className="fixed inset-0 z-[250] flex items-center justify-center bg-[radial-gradient(circle_at_50%_-10%,rgba(244,63,94,0.16),transparent_55%),rgba(2,4,10,0.94)] p-3 backdrop-blur-xl"
      role="dialog"
      aria-modal="true"
      aria-label="Trial scaduto o sospeso"
    >
      <div className="glass-panel-strong w-full max-w-lg overflow-hidden rounded-2xl border border-rose-400/30 p-4 text-center shadow-[0_30px_120px_rgba(0,0,0,0.85)]">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300/40 bg-black/45 text-amber-200 shadow-[0_0_30px_rgba(245,158,11,0.2)]">
          <LockKeyhole size={26} />
        </span>
        <h2 className="mt-3 text-lg font-black uppercase tracking-wider text-white">
          {status === 'tampered' ? 'Trial sospeso' : 'Trial scaduto'}
        </h2>
        <p className="mx-auto mt-1 max-w-md text-[11px] leading-relaxed text-white/50">
          {status === 'tampered'
            ? 'È stata rilevata una manomissione dell’orologio di sistema o un rollback temporale. Ripristina un’ora corretta e sincronizza, oppure attiva una licenza BASIC/PRO per continuare.'
            : 'Il periodo di prova di 7 giorni è terminato. Attiva una licenza BASIC o PRO legata al tuo Device ID per continuare a usare NC CREATOR PRO.'}
        </p>
        <p className="mt-2 break-all rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 font-mono text-[9px] text-spatial-cyan">
          {deviceId || 'Device ID in calcolo…'}
        </p>
        <button
          type="button"
          onClick={openLicenseCenter}
          className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-emerald-300/55 bg-gradient-to-r from-emerald-400 to-spatial-cyan px-4 text-[11px] font-black uppercase tracking-wider text-black shadow-[0_0_24px_rgba(52,211,153,0.25)] transition-all hover:brightness-110 active:scale-[0.98]"
        >
          <LockKeyhole size={14} />
          Attiva licenza {plan === 'TRIAL' ? 'BASIC o PRO' : plan}
        </button>
        <div className="mt-3 text-left">
          <FeatureLock
            feature="layout.2deck"
            title="Funzioni bloccate fino all’attivazione"
            description="La verifica della licenza avviene offline tramite firma ECDSA P-256 e Device ID SHA-256."
            compact
          />
        </div>
      </div>
    </div>
  );
}
