import {
  AlertTriangle,
  Check,
  Clock3,
  Copy,
  Crown,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatTrialCountdown, useLicense } from '@/licensing/LicenseContext';
import type { PaidPlanId } from '@/licensing/config';
import { LEGAL_CONTACT_EMAIL } from '@/legal/legalTexts';
import { cn } from '@/utils/cn';

const PLAN_CARDS: Array<{
  id: PaidPlanId | 'TRIAL';
  name: string;
  subtitle: string;
  items: string[];
  accent: string;
}> = [
  {
    id: 'TRIAL',
    name: 'TRIAL · 7 GIORNI',
    subtitle: 'Prova completa, senza carta',
    items: ['Tutte le funzioni PRO', 'Countdown live', 'Anti-rollback orologio'],
    accent: '#f59e0b',
  },
  {
    id: 'BASIC',
    name: 'BASIC',
    subtitle: 'Consolle essenziale',
    items: [
      '2 Deck + forme d’onda',
      'Mixer, Magic Cue, AI Auto-Mix',
      'Libreria locale + REC',
      'Temi Pro Club 3D / White Platinum',
    ],
    accent: '#38bdf8',
  },
  {
    id: 'PRO',
    name: 'PRO',
    subtitle: 'Studio completo',
    items: [
      '4 Deck + Video/Karaoke HD & HDMI',
      'Piano/Synth 2 ottave',
      'Stems & EQ-10 + Vocali 1-Touch',
      '20 FX Club/Trance + Wi-Fi/BT/MIDI',
      'Temi Neon Nightclub / Acid Rave',
    ],
    accent: '#bc13fe',
  },
];

function statusLabel(status: string): string {
  switch (status) {
    case 'trial':
      return 'TRIAL ATTIVO';
    case 'basic':
      return 'LICENZA BASIC';
    case 'pro':
      return 'LICENZA PRO';
    case 'expired':
      return 'TRIAL SCADUTO';
    case 'tampered':
      return 'TRIAL SOSPESO';
    case 'loading':
      return 'VERIFICA…';
    default:
      return 'NON ATTIVO';
  }
}

function statusColor(status: string): string {
  switch (status) {
    case 'trial':
      return '#f59e0b';
    case 'basic':
      return '#38bdf8';
    case 'pro':
      return '#bc13fe';
    case 'tampered':
      return '#f43f5e';
    default:
      return '#94a3b8';
  }
}

export default function LicenseCenter() {
  const {
    licenseCenterOpen,
    closeLicenseCenter,
    upgradePrompt,
    deviceId,
    status,
    plan,
    license,
    licenseError,
    trialRemainingMs,
    clockTampered,
    timeSource,
    refreshingTime,
    activationError,
    activationSuccess,
    activateLicense,
    deactivateLicense,
    refreshTrustedTime,
    openUpgrade,
  } = useLicense();
  const [token, setToken] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!licenseCenterOpen) {
      setToken('');
      setCopied(false);
      setSubmitting(false);
    }
  }, [licenseCenterOpen]);

  useEffect(() => {
    if (!licenseCenterOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeLicenseCenter();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [licenseCenterOpen, closeLicenseCenter]);

  if (!licenseCenterOpen) return null;

  const copyDeviceId = async () => {
    try {
      await navigator.clipboard.writeText(deviceId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleActivate = async () => {
    setSubmitting(true);
    try {
      await activateLicense(token);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center bg-black/80 p-2 backdrop-blur-md sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Centro licenze NC CREATOR PRO"
      onClick={closeLicenseCenter}
    >
      <div
        className="glass-panel-strong flex max-h-[min(94vh,920px)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 shadow-[0_28px_100px_rgba(0,0,0,0.8)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-white/10 bg-gradient-to-r from-spatial-cyan/10 via-transparent to-spatial-purple/10 px-3 py-2.5 sm:px-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-spatial-cyan/35 bg-black/40 text-spatial-cyan">
            <KeyRound size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-black uppercase tracking-wider text-white sm:text-base">
              Centro Licenze & Protezione Anti-Crack
            </h2>
            <p className="truncate text-[10px] text-white/40">
              Firma ECDSA P-256 · Hardware Binding SHA-256 · Trial anti-rollback
            </p>
          </div>
          <button
            type="button"
            onClick={closeLicenseCenter}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/60 transition-all hover:border-rose-400/50 hover:bg-rose-500/10 hover:text-rose-200 active:scale-95"
            aria-label="Chiudi centro licenze"
          >
            <X size={16} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          {upgradePrompt && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-400/35 bg-gradient-to-r from-amber-500/15 via-amber-400/5 to-transparent px-3 py-2.5">
              <LockKeyhole size={16} className="mt-0.5 shrink-0 text-amber-300" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-black uppercase tracking-widest text-amber-200">
                  Funzione PRO bloccata
                </p>
                <p className="text-[11px] text-white/60">
                  <strong className="text-white">{upgradePrompt.title}</strong> è disponibile con
                  licenza PRO. Attiva il codice per sbloccarla subito.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openUpgrade(upgradePrompt.feature, upgradePrompt.title)}
                className="hidden shrink-0 rounded-lg border border-amber-300/40 bg-amber-400/15 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-amber-100 sm:inline-flex"
              >
                Dettagli
              </button>
            </div>
          )}

          <div className="grid gap-3 lg:grid-cols-[1.15fr_1fr]">
            <div className="space-y-3">
              <section className="rounded-2xl border border-white/10 bg-black/35 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/45">
                    <ShieldCheck size={13} />
                    Stato licenza
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[9px] font-black uppercase tracking-wider"
                    style={{
                      color: statusColor(status),
                      borderColor: `${statusColor(status)}66`,
                      background: `${statusColor(status)}18`,
                    }}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: statusColor(status) }}
                    />
                    {statusLabel(status)}
                  </span>
                </div>

                <div className="mt-2 flex items-end justify-between gap-2">
                  <div>
                    <p className="text-2xl font-black uppercase tracking-tight text-white">
                      {plan}
                    </p>
                    <p className="text-[10px] text-white/40">
                      {status === 'trial'
                        ? `Tempo residuo: ${formatTrialCountdown(trialRemainingMs)}`
                        : status === 'basic'
                          ? 'Consolle 2 Deck · funzioni PRO bloccate'
                          : status === 'pro'
                            ? 'Tutte le funzioni sbloccate'
                            : status === 'tampered'
                              ? 'Rilevata manomissione dell’orologio'
                              : 'Attiva una licenza per continuare'}
                    </p>
                  </div>
                  {license?.customer && (
                    <span className="max-w-[45%] truncate rounded-lg border border-white/10 bg-black/30 px-2 py-1 text-right text-[10px] text-white/55">
                      {license.customer}
                    </span>
                  )}
                </div>

                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-white/10 bg-black/30 px-2 py-1.5">
                    <span className="block text-[8px] font-black uppercase tracking-widest text-white/30">
                      Device ID (SHA-256)
                    </span>
                    <div className="flex items-center gap-1">
                      <code className="min-w-0 flex-1 break-all font-mono text-[9px] text-spatial-cyan">
                        {deviceId || 'calcolo in corso…'}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyDeviceId()}
                        className="shrink-0 rounded border border-white/10 bg-white/5 p-1 text-white/50 hover:text-white"
                        title="Copia Device ID"
                      >
                        {copied ? <Check size={11} /> : <Copy size={11} />}
                      </button>
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-black/30 px-2 py-1.5">
                    <span className="block text-[8px] font-black uppercase tracking-widest text-white/30">
                      Sincronizzazione oraria
                    </span>
                    <div className="mt-0.5 flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-white/60">
                        <Clock3 size={10} />
                        {refreshingTime
                          ? 'Verifica…'
                          : timeSource === 'server'
                            ? 'Timestamp server firmato'
                            : 'Ora locale protetta'}
                      </span>
                      <button
                        type="button"
                        disabled={refreshingTime}
                        onClick={() => void refreshTrustedTime()}
                        className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider text-white/50 hover:text-white disabled:opacity-40"
                      >
                        <RefreshCw size={9} className={refreshingTime ? 'animate-spin' : ''} />
                        Sync
                      </button>
                    </div>
                  </div>
                </div>

                {(clockTampered || status === 'tampered') && (
                  <div className="mt-2 flex items-start gap-2 rounded-lg border border-rose-400/35 bg-rose-500/12 px-2 py-1.5">
                    <AlertTriangle size={13} className="mt-0.5 shrink-0 text-rose-300" />
                    <p className="text-[10px] leading-snug text-rose-100/85">
                      Orologio di sistema retrodatato o manomesso. Il trial è sospeso finché non
                      viene ripristinata un’ora valida e verificata dal server.
                    </p>
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-spatial-cyan/25 bg-gradient-to-br from-spatial-cyan/[0.07] via-black/30 to-spatial-purple/[0.07] p-3">
                <div className="flex items-center gap-2">
                  <Fingerprint size={14} className="text-spatial-cyan" />
                  <h3 className="text-[10px] font-black uppercase tracking-widest text-white/70">
                    Attiva licenza BASIC o PRO
                  </h3>
                </div>
                <p className="mt-1 text-[10px] leading-snug text-white/40">
                  Incolla il codice firmato ricevuto. La licenza è legata al Device ID qui sopra e
                  non può essere usata su altri dispositivi.
                </p>
                <textarea
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  placeholder="NCPRO1.eyJ2IjoxLCJwbGFuIjoiUFJPIn0.…"
                  spellCheck={false}
                  rows={4}
                  className="mt-2 w-full resize-none rounded-xl border border-white/15 bg-black/55 px-2.5 py-2 font-mono text-[10px] text-white/80 outline-none transition-all placeholder:text-white/20 focus:border-spatial-cyan/60 focus:shadow-[0_0_0_2px_rgba(0,243,255,0.12)]"
                />
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleActivate()}
                    disabled={submitting || !token.trim()}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-emerald-300/50 bg-gradient-to-r from-emerald-400 to-spatial-cyan px-3 text-[10px] font-black uppercase tracking-wider text-black shadow-[0_0_20px_rgba(52,211,153,0.22)] transition-all hover:brightness-110 active:scale-95 disabled:pointer-events-none disabled:opacity-40"
                  >
                    <KeyRound size={12} />
                    {submitting ? 'Verifica firma…' : 'Attiva licenza'}
                  </button>
                  {license && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Rimuovere la licenza da questo dispositivo?')) {
                          deactivateLicense();
                        }
                      }}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 text-[10px] font-black uppercase tracking-wider text-white/50 transition-all hover:border-rose-400/40 hover:text-rose-200 active:scale-95"
                    >
                      Rimuovi licenza
                    </button>
                  )}
                  <span className="ml-auto text-[9px] text-white/25">
                    Assistenza: {LEGAL_CONTACT_EMAIL}
                  </span>
                </div>
                {activationError && (
                  <p className="mt-2 rounded-lg border border-rose-400/35 bg-rose-500/12 px-2 py-1.5 text-[10px] leading-snug text-rose-100">
                    {activationError}
                  </p>
                )}
                {activationSuccess && (
                  <p className="mt-2 rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-2 py-1.5 text-[10px] leading-snug text-emerald-100">
                    {activationSuccess}
                  </p>
                )}
                {licenseError && !activationError && (
                  <p className="mt-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1.5 text-[10px] leading-snug text-amber-100/80">
                    {licenseError}
                  </p>
                )}
              </section>
            </div>

            <div className="space-y-2">
              <div className="grid gap-2">
                {PLAN_CARDS.map((card) => {
                  const active =
                    (card.id === 'TRIAL' && status === 'trial') ||
                    (card.id === 'BASIC' && plan === 'BASIC') ||
                    (card.id === 'PRO' && plan === 'PRO');
                  return (
                    <div
                      key={card.id}
                      className={cn(
                        'relative overflow-hidden rounded-xl border p-2.5',
                        active ? 'bg-white/[0.06]' : 'bg-black/30',
                      )}
                      style={{
                        borderColor: active ? `${card.accent}88` : 'rgba(255,255,255,0.10)',
                        boxShadow: active ? `0 0 22px ${card.accent}22` : undefined,
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {card.id === 'PRO' ? (
                              <Crown size={12} style={{ color: card.accent }} />
                            ) : card.id === 'BASIC' ? (
                              <ShieldCheck size={12} style={{ color: card.accent }} />
                            ) : (
                              <Sparkles size={12} style={{ color: card.accent }} />
                            )}
                            <span
                              className="text-[10px] font-black uppercase tracking-wider"
                              style={{ color: card.accent }}
                            >
                              {card.name}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[9px] text-white/35">{card.subtitle}</p>
                        </div>
                        {active && (
                          <span className="shrink-0 rounded border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider text-emerald-200">
                            Attivo
                          </span>
                        )}
                      </div>
                      <ul className="mt-1.5 grid gap-0.5">
                        {card.items.map((item) => (
                          <li key={item} className="flex items-start gap-1 text-[9px] text-white/55">
                            <Check size={9} className="mt-0.5 shrink-0 text-emerald-300" />
                            <span className="min-w-0">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
              <p className="rounded-xl border border-white/10 bg-black/25 px-2.5 py-2 text-[9px] leading-relaxed text-white/30">
                La chiave privata ECDSA non è presente nell’app. I token sono verificati solo con la
                chiave pubblica incorporata: keygen e crack offline sono matematicamente impossibili.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
