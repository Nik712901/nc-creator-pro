import { AlertTriangle, CheckCircle2, FileText, LockKeyhole, Scale, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useConsent } from '@/context/ConsentContext';
import { useLanguage } from '@/context/LanguageContext';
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
        'flex cursor-pointer items-start gap-2 rounded-xl border p-2 transition-all sm:gap-2.5 sm:p-2.5',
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
        <span className="block text-[10px] font-black uppercase tracking-wide text-white sm:text-[11px]">
          {label} <span className="text-rose-300">*</span>
        </span>
        <span className="mt-0.5 block text-[9px] leading-snug text-white/45 sm:text-[10px]">{summary}</span>
      </span>
    </label>
  );
}

export default function ConsentGate() {
  const { needsConsent, acceptConsents } = useConsent();
  const { t } = useLanguage();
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
    const confirmed = window.confirm(t('consent.rejectConfirm'));
    if (!confirmed) return;
    window.alert(t('consent.rejectAlert'));
    try {
      window.close();
    } catch {
      // i browser possono impedire la chiusura: la schermata resta bloccante
    }
  };

  return (
    <div
      className="fixed inset-0 z-[300] flex items-start justify-center overflow-y-auto bg-[radial-gradient(circle_at_50%_-10%,rgba(0,243,255,0.15),transparent_55%),radial-gradient(circle_at_90%_110%,rgba(188,19,254,0.14),transparent_55%),rgba(2,4,10,0.97)] p-3 backdrop-blur-xl sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('consent.dialogLabel')}
    >
      <div className="glass-panel-strong my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-spatial-cyan/25 shadow-[0_30px_120px_rgba(0,0,0,0.85)] sm:max-h-[min(96vh,940px)]">
        <div className="relative flex shrink-0 items-center gap-2 border-b border-white/10 bg-gradient-to-r from-spatial-cyan/15 via-transparent to-spatial-purple/15 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-spatial-cyan/40 bg-black/45 text-xl shadow-[0_0_24px_rgba(0,243,255,0.18)] sm:h-11 sm:w-11 sm:text-2xl">
            ⚖️
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm font-black uppercase leading-tight tracking-wider text-white sm:text-lg">
              {t('consent.title')}
            </h1>
            <p className="mt-0.5 text-[9px] leading-snug text-white/45 sm:text-[11px]">
              {t('consent.subtitle')}
            </p>
          </div>
          <span className="hidden shrink-0 items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-[9px] font-black uppercase tracking-widest text-amber-200 sm:inline-flex">
            <LockKeyhole size={11} />
            {t('consent.mandatory')}
          </span>
        </div>

        <div className="shrink-0 px-2.5 pt-2 sm:px-4">
          <DocumentTabs
            active={tab}
            onChange={setTab}
            privacyLabel={t('consent.privacyTab')}
            eulaLabel={t('consent.eulaTab')}
          />
        </div>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-2.5 py-2 sm:px-4 sm:py-2.5">
          <div className="mb-2 flex items-start gap-2 rounded-xl border border-spatial-cyan/20 bg-spatial-cyan/[0.06] px-2.5 py-1.5 sm:px-3 sm:py-2">
            {tab === 'privacy' ? (
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-spatial-cyan" />
            ) : (
              <Scale size={15} className="mt-0.5 shrink-0 text-fuchsia-300" />
            )}
            <p className="text-[10px] leading-relaxed text-white/55">
              {tab === 'privacy' ? t('consent.privacyNotice') : t('consent.eulaNotice')}
            </p>
          </div>
          <LegalDocument
            title={
              tab === 'privacy'
                ? t('consent.docTitlePrivacy')
                : t('consent.docTitleEula')
            }
            version={tab === 'privacy' ? PRIVACY_POLICY_VERSION : EULA_VERSION}
            sections={tab === 'privacy' ? PRIVACY_POLICY : EULA_SECTIONS}
          />
          <div className="mt-3 rounded-xl border border-white/10 bg-black/30 p-2.5 sm:p-3">
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/50">
              <FileText size={12} />
              {t('consent.summary')}
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-white/40">
              {t('consent.summaryText')}
            </p>
          </div>
        </div>

        <div className="shrink-0 space-y-2 border-t border-white/10 bg-black/35 px-2.5 py-2 sm:px-4 sm:py-2.5">
          <div className="grid gap-1.5 sm:grid-cols-2 sm:gap-2">
            <RequiredCheck
              checked={privacyChecked}
              onChange={setPrivacyChecked}
              label={t('consent.acceptPrivacy')}
              summary={CONSENT_SUMMARY.privacy}
            />
            <RequiredCheck
              checked={eulaChecked}
              onChange={setEulaChecked}
              label={t('consent.acceptEula')}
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
              {t('consent.reject')}
            </button>
            <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
              <span className="hidden text-right text-[9px] leading-tight text-white/30 md:block">
                {t('consent.mustBoth')}
                <br />
                {t('consent.support')}: {LEGAL_CONTACT_EMAIL}
              </span>
              <button
                type="button"
                disabled={!canContinue}
                onClick={acceptConsents}
                className={cn(
                  'inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-[10px] font-black uppercase tracking-wider transition-all active:scale-[0.98] sm:px-4 sm:text-[11px]',
                  canContinue
                    ? 'border-emerald-300/60 bg-gradient-to-r from-emerald-400 to-spatial-cyan text-black shadow-[0_0_26px_rgba(52,211,153,0.35)] hover:brightness-110'
                    : 'cursor-not-allowed border-white/10 bg-white/5 text-white/25',
                )}
              >
                <CheckCircle2 size={15} />
                {t('consent.accept')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
