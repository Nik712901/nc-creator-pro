import { LockKeyhole, Sparkles, Crown } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCallback } from 'react';
import { useLicense } from '@/licensing/LicenseContext';
import type { Feature } from '@/licensing/config';
import { cn } from '@/utils/cn';

interface FeatureLockProps {
  title: string;
  description?: string;
  className?: string;
  compact?: boolean;
  feature?: Feature;
}

export function FeatureLock({
  title,
  description,
  className,
  compact = false,
  feature,
}: FeatureLockProps) {
  const { openUpgrade, plan } = useLicense();
  return (
    <div
      className={cn(
        'relative flex items-center justify-center overflow-hidden rounded-xl border border-amber-400/25 bg-[linear-gradient(135deg,rgba(245,158,11,0.10),rgba(0,0,0,0.55)_45%,rgba(188,19,254,0.12))]',
        compact ? 'min-h-8 px-2 py-1' : 'min-h-[120px] p-3',
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:repeating-linear-gradient(135deg,rgba(255,255,255,0.04)_0_8px,transparent_8px_16px)]" />
      <div
        className={cn(
          'relative flex min-w-0 items-center gap-2',
          compact ? 'w-full justify-between' : 'flex-col text-center',
        )}
      >
        <span
          className={cn(
            'flex shrink-0 items-center justify-center rounded-lg border border-amber-300/35 bg-black/40 text-amber-200',
            compact ? 'h-7 w-7' : 'h-10 w-10',
          )}
          aria-hidden="true"
        >
          <LockKeyhole size={compact ? 13 : 18} />
        </span>
        <div className={cn('min-w-0', compact ? 'flex-1 text-left' : '')}>
          <p
            className={cn(
              'font-black uppercase tracking-wider text-amber-100',
              compact ? 'truncate text-[9px]' : 'text-[11px]',
            )}
          >
            {title}
          </p>
          {!compact && (
            <p className="mt-0.5 text-[10px] leading-snug text-white/45">
              {description ?? 'Questa funzione è inclusa nel piano PRO.'}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => openUpgrade(feature, title)}
          className={cn(
            'inline-flex shrink-0 items-center justify-center gap-1 rounded-lg border border-amber-300/50 bg-gradient-to-r from-amber-400/25 to-fuchsia-500/20 font-black uppercase tracking-wider text-amber-100 transition-all hover:brightness-125 active:scale-95',
            compact ? 'min-h-6 px-1.5 text-[8px]' : 'mt-2 min-h-8 px-3 text-[9px]',
          )}
          title={`Passa a PRO per sbloccare ${title}`}
        >
          {plan === 'BASIC' ? <Crown size={10} /> : <Sparkles size={10} />}
          {compact ? 'UPGRADE PRO' : 'UPGRADE A PRO'}
        </button>
      </div>
    </div>
  );
}

interface ProFeatureGateProps extends FeatureLockProps {
  feature: Feature;
  children: ReactNode;
}

/** Mostra i children se il piano include la feature, altrimenti il lock elegante. */
export default function ProFeatureGate({
  feature,
  children,
  ...lockProps
}: ProFeatureGateProps) {
  const { hasFeature } = useLicense();
  if (hasFeature(feature)) return <>{children}</>;
  return <FeatureLock feature={feature} {...lockProps} />;
}

export function useFeatureGate() {
  const { hasFeature, openUpgrade } = useLicense();
  return useCallback(
    (feature: Feature, title?: string, action?: () => void): boolean => {
      if (hasFeature(feature)) {
        action?.();
        return true;
      }
      openUpgrade(feature, title);
      return false;
    },
    [hasFeature, openUpgrade],
  );
}
