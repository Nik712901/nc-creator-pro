import { Scale, ShieldCheck, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { EULA_VERSION, PRIVACY_POLICY_VERSION } from '@/licensing/publicKey';
import {
  CONSENT_SUMMARY,
  EULA_SECTIONS,
  PRIVACY_POLICY,
} from '@/legal/legalTexts';
import LegalDocument from './LegalDocument';
import { cn } from '@/utils/cn';

interface LegalDocumentModalProps {
  open: boolean;
  kind: 'privacy' | 'eula';
  onClose: () => void;
}

export default function LegalDocumentModal({ open, kind, onClose }: LegalDocumentModalProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open) scrollRef.current?.scrollTo({ top: 0 });
  }, [open, kind]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[220] flex items-center justify-center bg-black/80 p-2 backdrop-blur-md sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={kind === 'privacy' ? 'Informativa Privacy' : 'EULA'}
      onClick={onClose}
    >
      <div
        className="glass-panel-strong flex h-[min(88vh,820px)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 shadow-[0_24px_90px_rgba(0,0,0,0.75)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-white/10 bg-gradient-to-r from-spatial-cyan/10 via-transparent to-spatial-purple/10 px-3 py-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-spatial-cyan/35 bg-black/40 text-spatial-cyan">
            {kind === 'privacy' ? <ShieldCheck size={18} /> : <Scale size={18} />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-black uppercase tracking-wider text-white">
              {kind === 'privacy' ? 'Informativa Privacy · GDPR' : 'Termini di Licenza EULA'}
            </h2>
            <p className="truncate text-[10px] text-white/40">
              {kind === 'privacy' ? PRIVACY_POLICY_VERSION : EULA_VERSION}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/60 transition-all hover:border-rose-400/50 hover:bg-rose-500/10 hover:text-rose-200 active:scale-95"
            aria-label="Chiudi"
          >
            <X size={16} />
          </button>
        </div>
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <LegalDocument
            title={kind === 'privacy' ? 'Informativa sul trattamento dei dati personali' : 'Contratto di Licenza Utente Finale'}
            version={kind === 'privacy' ? PRIVACY_POLICY_VERSION : EULA_VERSION}
            sections={kind === 'privacy' ? PRIVACY_POLICY : EULA_SECTIONS}
          />
        </div>
        <div className="shrink-0 border-t border-white/10 bg-black/30 px-3 py-2 text-[10px] leading-snug text-white/35">
          {kind === 'privacy' ? CONSENT_SUMMARY.privacy : CONSENT_SUMMARY.eula}
        </div>
      </div>
    </div>
  );
}

interface DocumentTabsProps {
  active: 'privacy' | 'eula';
  onChange: (kind: 'privacy' | 'eula') => void;
  privacyLabel?: string;
  eulaLabel?: string;
}

export function DocumentTabs({
  active,
  onChange,
  privacyLabel = '🛡️ Privacy GDPR',
  eulaLabel = '⚖️ EULA & Diritti d’Autore',
}: DocumentTabsProps) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-black/35 p-1" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={active === 'privacy'}
        onClick={() => onChange('privacy')}
        className={cn(
          'min-h-9 rounded-lg px-2 text-[10px] font-black uppercase tracking-wider transition-all active:scale-[0.98]',
          active === 'privacy'
            ? 'bg-spatial-cyan/20 text-spatial-cyan shadow-[0_0_16px_rgba(0,243,255,0.16)]'
            : 'text-white/45 hover:bg-white/5 hover:text-white/80',
        )}
      >
        {privacyLabel}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={active === 'eula'}
        onClick={() => onChange('eula')}
        className={cn(
          'min-h-9 rounded-lg px-2 text-[10px] font-black uppercase tracking-wider transition-all active:scale-[0.98]',
          active === 'eula'
            ? 'bg-spatial-purple/20 text-fuchsia-200 shadow-[0_0_16px_rgba(188,19,254,0.16)]'
            : 'text-white/45 hover:bg-white/5 hover:text-white/80',
        )}
      >
        {eulaLabel}
      </button>
    </div>
  );
}

export function useLegalModal() {
  const [kind, setKind] = useState<'privacy' | 'eula' | null>(null);
  return {
    kind,
    openPrivacy: () => setKind('privacy'),
    openEula: () => setKind('eula'),
    close: () => setKind(null),
  };
}
