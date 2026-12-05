import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Copy,
  Crown,
  DatabaseZap,
  Fingerprint,
  KeyRound,
  RefreshCw,
  Scale,
  ShieldCheck,
  ShieldOff,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import {
  formatConsentDate,
  useConsent,
} from '@/context/ConsentContext';
import { formatTrialCountdown, useLicense } from '@/licensing/LicenseContext';
import {
  EULA_VERSION,
  PRIVACY_POLICY_VERSION,
} from '@/licensing/publicKey';
import {
  LEGAL_CONTACT_EMAIL,
  LEGAL_CONTROLLER,
  LEGAL_SITE,
} from '@/legal/legalTexts';
import LegalDocumentModal, { useLegalModal } from '@/components/legal/LegalDocumentModal';
import { cn } from '@/utils/cn';

function ConsentRow({
  kind,
  accepted,
  version,
  acceptedAt,
  revokedAt,
  onReview,
  onRevoke,
}: {
  kind: 'privacy' | 'eula';
  accepted: boolean;
  version: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  onReview: () => void;
  onRevoke: () => void;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border p-3',
        accepted
          ? 'border-emerald-400/30 bg-emerald-500/[0.07]'
          : 'border-rose-400/30 bg-rose-500/[0.07]',
      )}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={cn(
            'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
            accepted
              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
              : 'border-rose-400/40 bg-rose-500/15 text-rose-300',
          )}
        >
          {kind === 'privacy' ? <ShieldCheck size={17} /> : <Scale size={17} />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h4 className="text-[11px] font-black uppercase tracking-wider text-white">
              {kind === 'privacy' ? 'Informativa Privacy GDPR' : 'Termini EULA & Diritti d’Autore'}
            </h4>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider',
                accepted
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-rose-400/40 bg-rose-500/15 text-rose-200',
              )}
            >
              {accepted ? <CheckCircle2 size={9} /> : <XCircle size={9} />}
              {accepted ? 'Accettato' : 'Revocato / non accettato'}
            </span>
          </div>
          <p className="mt-0.5 font-mono text-[9px] text-white/35">Versione {version}</p>
          <p className="mt-1 text-[10px] leading-snug text-white/45">
            Accettato il: <span className="text-white/65">{formatConsentDate(acceptedAt)}</span>
            {revokedAt && (
              <>
                {' · '}Revocato il:{' '}
                <span className="text-rose-200/80">{formatConsentDate(revokedAt)}</span>
              </>
            )}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={onReview}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-spatial-cyan/40 bg-spatial-cyan/10 px-2.5 text-[9px] font-black uppercase tracking-wider text-spatial-cyan transition-all hover:bg-spatial-cyan/20 active:scale-95"
            >
              <Scale size={11} />
              Rivedi documento
            </button>
            {accepted && (
              <button
                type="button"
                onClick={onRevoke}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/10 px-2.5 text-[9px] font-black uppercase tracking-wider text-rose-200 transition-all hover:bg-rose-500/20 active:scale-95"
              >
                <ShieldOff size={11} />
                Revoca consenso
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PrivacyTab() {
  const { record, revokePrivacy, revokeEula, revokeAll, eraseLocalData } = useConsent();
  const {
    deviceId,
    status,
    plan,
    license,
    trialRemainingMs,
    clockTampered,
    timeSource,
    refreshingTime,
    licenseError,
    openLicenseCenter,
    deactivateLicense,
    refreshTrustedTime,
  } = useLicense();
  const legal = useLegalModal();
  const [copied, setCopied] = useState(false);

  const copyDeviceId = async () => {
    try {
      await navigator.clipboard.writeText(deviceId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleRevoke = (kind: 'privacy' | 'eula' | 'all') => {
    const message =
      kind === 'all'
        ? 'Revocare entrambi i consensi? L’app verrà bloccata e sarà necessario riaccettare le condizioni per continuare.'
        : kind === 'privacy'
          ? 'Revocare il consenso alla Privacy? L’app verrà bloccata fino a nuova accettazione.'
          : 'Revocare il consenso all’EULA? L’app verrà bloccata fino a nuova accettazione.';
    if (!window.confirm(message)) return;
    if (kind === 'privacy') revokePrivacy();
    else if (kind === 'eula') revokeEula();
    else revokeAll();
  };

  const handleErase = () => {
    const first = window.confirm(
      'Cancellare tutti i dati locali di NC CREATOR PRO? Verranno rimossi consensi, Device ID, trial e licenza attivata su questo dispositivo. L’operazione è irreversibile.',
    );
    if (!first) return;
    const second = window.confirm(
      'Conferma definitiva: i dati locali saranno cancellati e l’app si riavvierà. Continuare?',
    );
    if (second) eraseLocalData();
  };

  const statusText =
    status === 'pro'
      ? 'PRO attivo'
      : status === 'basic'
        ? 'BASIC attivo'
        : status === 'trial'
          ? `Trial: ${formatTrialCountdown(trialRemainingMs)}`
          : status === 'tampered'
            ? 'Trial sospeso (orologio)'
            : status === 'expired'
              ? 'Trial scaduto'
              : 'Verifica…';

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-spatial-purple/25 bg-gradient-to-r from-spatial-purple/10 via-transparent to-spatial-cyan/10 p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-spatial-purple/35 bg-black/35 text-fuchsia-300">
            <Scale size={19} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-black uppercase tracking-wider text-white">
              ⚖️ Privacy & Note Legali
            </h3>
            <p className="mt-0.5 text-[11px] leading-snug text-white/45">
              Gestisci i consensi GDPR/EULA, consulta le note su copyright e SIAE, verifica la
              licenza e il Device ID. La revoca dei consensi blocca l’uso dell’app.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-2.5 lg:grid-cols-2">
        <ConsentRow
          kind="privacy"
          accepted={
            record.privacy.accepted && record.privacy.version === PRIVACY_POLICY_VERSION
          }
          version={record.privacy.version || PRIVACY_POLICY_VERSION}
          acceptedAt={record.privacy.acceptedAt}
          revokedAt={record.privacy.revokedAt}
          onReview={legal.openPrivacy}
          onRevoke={() => handleRevoke('privacy')}
        />
        <ConsentRow
          kind="eula"
          accepted={record.eula.accepted && record.eula.version === EULA_VERSION}
          version={record.eula.version || EULA_VERSION}
          acceptedAt={record.eula.acceptedAt}
          revokedAt={record.eula.revokedAt}
          onReview={legal.openEula}
          onRevoke={() => handleRevoke('eula')}
        />
      </div>

      <section className="rounded-2xl border border-spatial-cyan/25 bg-gradient-to-br from-spatial-cyan/[0.07] via-black/35 to-spatial-purple/[0.07] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-spatial-cyan/35 bg-black/40 text-spatial-cyan">
              <KeyRound size={15} />
            </span>
            <div>
              <h3 className="text-[11px] font-black uppercase tracking-wider text-white">
                Licenza & Hardware Binding
              </h3>
              <p className="text-[9px] text-white/35">
                Firma ECDSA P-256 · Device ID SHA-256 · trial anti-rollback
              </p>
            </div>
          </div>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[9px] font-black uppercase tracking-wider',
              status === 'pro'
                ? 'border-fuchsia-400/45 bg-fuchsia-500/15 text-fuchsia-200'
                : status === 'basic'
                  ? 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                  : status === 'trial'
                    ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                    : 'border-rose-400/45 bg-rose-500/15 text-rose-200',
            )}
          >
            {status === 'pro' ? <Crown size={11} /> : <ShieldCheck size={11} />}
            {statusText}
          </span>
        </div>

        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-black/35 p-2.5">
            <span className="flex items-center gap-1 text-[8px] font-black uppercase tracking-widest text-white/30">
              <Fingerprint size={10} />
              Device ID
            </span>
            <div className="mt-1 flex items-start gap-1">
              <code className="min-w-0 flex-1 break-all font-mono text-[9px] leading-snug text-spatial-cyan">
                {deviceId || 'calcolo in corso…'}
              </code>
              <button
                type="button"
                onClick={() => void copyDeviceId()}
                className="shrink-0 rounded border border-white/10 bg-white/5 p-1 text-white/50 hover:text-white"
                title="Copia Device ID"
              >
                {copied ? <CheckCircle2 size={11} /> : <Copy size={11} />}
              </button>
            </div>
            <p className="mt-1 text-[9px] leading-snug text-white/30">
              Comunica questo ID per ricevere una licenza legata al tuo dispositivo.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/35 p-2.5">
            <span className="flex items-center gap-1 text-[8px] font-black uppercase tracking-widest text-white/30">
              <Clock3 size={10} />
              Ora verificata
            </span>
            <p className="mt-1 text-[10px] text-white/55">
              {refreshingTime
                ? 'Sincronizzazione…'
                : timeSource === 'server'
                  ? 'Timestamp firmato dal server'
                  : 'Ora locale protetta (server non raggiungibile)'}
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              <button
                type="button"
                disabled={refreshingTime}
                onClick={() => void refreshTrustedTime()}
                className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2 text-[8px] font-black uppercase tracking-wider text-white/55 hover:text-white disabled:opacity-40"
              >
                <RefreshCw size={9} className={refreshingTime ? 'animate-spin' : ''} />
                Sincronizza
              </button>
              <button
                type="button"
                onClick={openLicenseCenter}
                className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-2 text-[8px] font-black uppercase tracking-wider text-emerald-200 hover:bg-emerald-500/20"
              >
                <KeyRound size={9} />
                Attiva licenza
              </button>
              {license && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Rimuovere la licenza da questo dispositivo?')) {
                      deactivateLicense();
                    }
                  }}
                  className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/10 px-2 text-[8px] font-black uppercase tracking-wider text-rose-200 hover:bg-rose-500/20"
                >
                  Rimuovi
                </button>
              )}
            </div>
          </div>
        </div>

        {license && (
          <div className="mt-2 grid gap-1.5 sm:grid-cols-3">
            <div className="rounded-lg border border-white/10 bg-black/30 px-2 py-1.5">
              <span className="block text-[8px] font-black uppercase tracking-widest text-white/30">
                Piano
              </span>
              <span className="text-[10px] font-black text-white/75">{plan}</span>
            </div>
            <div className="rounded-lg border border-white/10 bg-black/30 px-2 py-1.5">
              <span className="block text-[8px] font-black uppercase tracking-widest text-white/30">
                Cliente
              </span>
              <span className="block truncate text-[10px] text-white/65">{license.customer}</span>
            </div>
            <div className="rounded-lg border border-white/10 bg-black/30 px-2 py-1.5">
              <span className="block text-[8px] font-black uppercase tracking-widest text-white/30">
                Scadenza
              </span>
              <span className="text-[10px] text-white/65">
                {license.expiresAt
                  ? new Date(license.expiresAt).toLocaleDateString('it-IT')
                  : 'Licenza permanente'}
              </span>
            </div>
          </div>
        )}

        {(clockTampered || status === 'tampered') && (
          <div className="mt-2 flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/12 px-2.5 py-2">
            <AlertTriangle size={14} className="mt-0.5 shrink-0 text-rose-300" />
            <p className="text-[10px] leading-snug text-rose-100/85">
              Rilevata manomissione dell’orologio di sistema o rollback temporale. Il trial resta
              sospeso finché non viene verificato un timestamp server valido.
            </p>
          </div>
        )}
        {licenseError && (
          <p className="mt-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1.5 text-[10px] text-amber-100/80">
            {licenseError}
          </p>
        )}
      </section>

      <div className="grid gap-2.5 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-black/35 p-3">
          <h3 className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-white/60">
            <Scale size={12} className="text-fuchsia-300" />
            Note su copyright e SIAE
          </h3>
          <div className="mt-1.5 space-y-1.5 text-[10px] leading-relaxed text-white/45">
            <p>
              I file audio/video caricati restano sul dispositivo. L’utente è l’unico responsabile
              dei contenuti e delle relative autorizzazioni.
            </p>
            <p>
              L’uso pubblico di musica può richiedere licenze SIAE, SCF, IMAIE o degli aventi
              diritto. NC CREATOR PRO non fornisce brani né licenze di pubblico spettacolo.
            </p>
            <p>
              È vietato usare vocali/AI per impersonare persone reali senza consenso o diffondere
              contenuti illeciti.
            </p>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={legal.openPrivacy}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 text-[9px] font-black uppercase tracking-wider text-white/60 hover:text-white"
            >
              <ShieldCheck size={11} />
              Privacy completa
            </button>
            <button
              type="button"
              onClick={legal.openEula}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 text-[9px] font-black uppercase tracking-wider text-white/60 hover:text-white"
            >
              <Scale size={11} />
              EULA completo
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-black/35 p-3">
          <h3 className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-white/60">
            <DatabaseZap size={12} className="text-cyan-300" />
            Diritti GDPR e gestione dati
          </h3>
          <p className="mt-1.5 text-[10px] leading-relaxed text-white/45">
            Puoi revocare i consensi, richiedere accesso/rettifica/cancellazione scrivendo a{' '}
            <span className="text-spatial-cyan">{LEGAL_CONTACT_EMAIL}</span>, oppure cancellare
            subito tutti i dati locali. Titolare: {LEGAL_CONTROLLER} · {LEGAL_SITE}.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => handleRevoke('all')}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 text-[9px] font-black uppercase tracking-wider text-amber-200 hover:bg-amber-500/20"
            >
              <ShieldOff size={11} />
              Revoca tutti i consensi
            </button>
            <button
              type="button"
              onClick={handleErase}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/10 px-2.5 text-[9px] font-black uppercase tracking-wider text-rose-200 hover:bg-rose-500/20"
            >
              <Trash2 size={11} />
              Cancella dati locali
            </button>
          </div>
          <p className="mt-2 text-[9px] leading-snug text-white/25">
            La cancellazione locale rimuove consensi, Device ID, trial e licenza da questo
            dispositivo. Non cancella eventuali dati di fatturazione presso il Titolare.
          </p>
        </section>
      </div>

      <p className="text-center font-mono text-[9px] uppercase tracking-widest text-white/25">
        Privacy {PRIVACY_POLICY_VERSION} · EULA {EULA_VERSION} · GDPR Reg. UE 2016/679
      </p>

      <LegalDocumentModal
        open={legal.kind !== null}
        kind={legal.kind ?? 'privacy'}
        onClose={legal.close}
      />
    </div>
  );
}
