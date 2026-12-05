import { AlertTriangle, CheckCircle2, FileText, LockKeyhole, Scale, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useConsent } from '@/context/ConsentContext';
import {
  CONSENT_SUMMARY,
  EULA_SECTIONS,
  LEGAL_CONTACT_EMAIL,
  PRIVACY_POLICY,
} from '@/legal/legalTexts';
import { EULA_VERSION, PRIVACY_POLICY_VERSION } from '@/licensing/publicKey';
import LegalDocument from './LegalDocument';
import { DocumentTabs } from './LegalDocumentModal';
import { cn } from '@/utils/cn';

function RequiredCheck({
  checked,
  onChange,
  label,
  summary,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  summary: string;
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 transition-all',
        checked
          ? 'border-emerald-400/45 bg-emerald-500/10'
          : 'border-white/12 bg-black/35 hover:border-white/25',
      )}
    >
      <span className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="peer sr-only"
        />
        <span
          className={cn(
            'flex h-5 w-5 items-center justify-center rounded-md border-2 transition-all',
            checked
              ? 'border-emerald-400 bg-emerald-400 text-black'
              : 'border-white/30 bg-black/40 text-transparent',
          )}
          aria-hidden="true"
        >
          <CheckCircle2 size={13} strokeWidth={3} />
        </span>
      </span>
      <span className="min-w-0">
        <span className="block text-[11px] font-black uppercase tracking-wide text-white">
          {label} <span className="text-rose-300">*</span>
        </span>
        <span className="mt-0.5 block text-[10px] leading-snug text-white/45">{summary}</span>
      </span>
    </label>
  );
}

export default function ConsentGate() {
  const { needsConsent, acceptConsents } = useConsent();
  const [tab, setTab] = useState<'privacy' | 'eula'>('privacy');
  const [privacyChecked, setPrivacyChecked] = useState(false);
  const [eulaChecked, setEulaChecked] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!needsConsent) {
      setPrivacyChecked(false);
      setEulaChecked(false);
      setTab('privacy');
    }
  }, [needsConsent]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [tab]);

  if (!needsConsent) return null;

  const canContinue = privacyChecked && eulaChecked;

  const handleReject = () => {
    const confirmed = window.confirm(
      'Senza l’accettazione dell’Informativa Privacy e dell’EULA non è possibile utilizzare NC CREATOR PRO. Vuoi rifiutare e chiudere?',
    );
    if (!confirmed) return;
    window.alert(
      'Consensi non accettati. L’applicazione resterà bloccata. Potrai riaprirla e accettare in qualsiasi momento.',
    );
    try {
      window.close();
    } catch {
      // i browser possono impedire la chiusura: la schermata resta bloccante
    }
  };

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-[radial-gradient(circle_at_50%_-10%,rgba(0,243,255,0.15),transparent_55%),radial-gradient(circle_at_90%_110%,rgba(188,19,254,0.14),transparent_55%),rgba(2,4,10,0.97)] p-2 backdrop-blur-xl sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Consensi obbligatori Privacy e EULA"
    >
      <div className="glass-panel-strong flex h-[min(96vh,940px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-spatial-cyan/25 shadow-[0_30px_120px_rgba(0,0,0,0.85)]">
        <div className="relative flex shrink-0 items-center gap-3 border-b border-white/10 bg-gradient-to-r from-spatial-cyan/15 via-transparent to-spatial-purple/15 px-3 py-3 sm:px-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-spatial-cyan/40 bg-black/45 text-2xl shadow-[0_0_24px_rgba(0,243,255,0.18)]">
            ⚖️
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-black uppercase tracking-wider text-white sm:text-lg">
              Conformità Legale · Primo Avvio
            </h1>
            <p className="mt-0.5 text-[10px] leading-snug text-white/45 sm:text-[11px]">
              NC CREATOR PRO · GDPR Reg. UE 2016/679 · EULA e responsabilità diritti d’autore / SIAE
            </p>
          </div>
          <span className="hidden items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-[9px] font-black uppercase tracking-widest text-amber-200 sm:inline-flex">
            <LockKeyhole size={11} />
            Obbligatorio
          </span>
        </div>

        <div className="shrink-0 px-3 pt-2.5 sm:px-4">
          <DocumentTabs active={tab} onChange={setTab} />
        </div>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5 sm:px-4">
          <div className="mb-2 flex items-start gap-2 rounded-xl border border-spatial-cyan/20 bg-spatial-cyan/[0.06] px-3 py-2">
            {tab === 'privacy' ? (
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-spatial-cyan" />
            ) : (
              <Scale size={15} className="mt-0.5 shrink-0 text-fuchsia-300" />
            )}
            <p className="text-[10px] leading-relaxed text-white/55">
              {tab === 'privacy'
                ? 'I tuoi file audio e video locali restano esclusivamente sul tuo dispositivo. NC CREATOR PRO non li carica e non vi accede. Leggi l’informativa completa prima di accettare.'
                : 'Sei l’unico responsabile dei contenuti che carichi, riproduci o diffondi. Per l’uso pubblico di musica possono essere necessarie licenze SIAE, SCF o degli aventi diritto.'}
            </p>
          </div>
          <LegalDocument
            title={
              tab === 'privacy'
                ? 'Informativa sul trattamento dei dati personali'
                : 'Contratto di Licenza Utente Finale'
            }
            version={tab === 'privacy' ? PRIVACY_POLICY_VERSION : EULA_VERSION}
            sections={tab === 'privacy' ? PRIVACY_POLICY : EULA_SECTIONS}
          />
          <div className="mt-3 rounded-xl border border-white/10 bg-black/30 p-3">
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/50">
              <FileText size={12} />
              Riepilogo consensi
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-white/40">
              Accettando confermi di aver letto e compreso entrambi i documenti e di prestare il
              consenso al trattamento dei dati tecnici necessari alla licenza. Puoi revocare i
              consensi in qualsiasi momento da ⚙️ Impostazioni → ⚖️ Privacy & Note Legali.
            </p>
          </div>
        </div>

        <div className="shrink-0 space-y-2 border-t border-white/10 bg-black/35 px-3 py-2.5 sm:px-4">
          <div className="grid gap-2 sm:grid-cols-2">
            <RequiredCheck
              checked={privacyChecked}
              onChange={setPrivacyChecked}
              label="Accetto l’Informativa Privacy GDPR"
              summary={CONSENT_SUMMARY.privacy}
            />
            <RequiredCheck
              checked={eulaChecked}
              onChange={setEulaChecked}
              label="Accetto i Termini EULA e la responsabilità SIAE"
              summary={CONSENT_SUMMARY.eula}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleReject}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 text-[10px] font-black uppercase tracking-wider text-white/50 transition-all hover:border-rose-400/40 hover:text-rose-200 active:scale-95"
            >
              <AlertTriangle size={12} />
              Rifiuta
            </button>
            <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
              <span className="hidden text-right text-[9px] leading-tight text-white/30 md:block">
                Entrambe le caselle sono obbligatorie.
                <br />
                Assistenza: {LEGAL_CONTACT_EMAIL}
              </span>
              <button
                type="button"
                disabled={!canContinue}
                onClick={acceptConsents}
                className={cn(
                  'inline-flex min-h-10 items-center gap-2 rounded-xl border px-4 text-[11px] font-black uppercase tracking-wider transition-all active:scale-[0.98]',
                  canContinue
                    ? 'border-emerald-300/60 bg-gradient-to-r from-emerald-400 to-spatial-cyan text-black shadow-[0_0_26px_rgba(52,211,153,0.35)] hover:brightness-110'
                    : 'cursor-not-allowed border-white/10 bg-white/5 text-white/25',
                )}
              >
                <CheckCircle2 size={15} />
                Accetta e continua
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
