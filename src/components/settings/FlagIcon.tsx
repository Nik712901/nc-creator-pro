import type { LanguageCode } from '@/context/LanguageContext';
import { cn } from '@/utils/cn';

interface FlagIconProps {
  code: LanguageCode;
  className?: string;
}

/**
 * Bandiere disegnate in SVG: su Windows i caratteri emoji delle bandiere
 * (coppie di regional indicator) vengono mostrati come sigle "IT/GB/…".
 */
export default function FlagIcon({ code, className }: FlagIconProps) {
  const shared = cn('overflow-hidden rounded-[3px] shadow-sm ring-1 ring-black/30', className);

  if (code === 'it') {
    return (
      <svg viewBox="0 0 60 40" className={shared} role="img" aria-label="Italia">
        <rect width="60" height="40" fill="#009246" />
        <rect x="20" width="20" height="40" fill="#ffffff" />
        <rect x="40" width="20" height="40" fill="#ce2b37" />
      </svg>
    );
  }

  if (code === 'en') {
    return (
      <svg viewBox="0 0 60 40" className={shared} role="img" aria-label="United Kingdom">
        <rect width="60" height="40" fill="#012169" />
        <path d="M0 0 60 40M60 0 0 40" stroke="#ffffff" strokeWidth="8" />
        <path d="M0 0 60 40M60 0 0 40" stroke="#c8102e" strokeWidth="4" />
        <path d="M30 0V40M0 20H60" stroke="#ffffff" strokeWidth="13" />
        <path d="M30 0V40M0 20H60" stroke="#c8102e" strokeWidth="7" />
      </svg>
    );
  }

  if (code === 'es') {
    return (
      <svg viewBox="0 0 60 40" className={shared} role="img" aria-label="España">
        <rect width="60" height="40" fill="#aa151b" />
        <rect y="10" width="60" height="20" fill="#f1bf00" />
        <rect x="12" y="15" width="7" height="10" rx="1" fill="#aa151b" opacity="0.85" />
      </svg>
    );
  }

  if (code === 'fr') {
    return (
      <svg viewBox="0 0 60 40" className={shared} role="img" aria-label="France">
        <rect width="60" height="40" fill="#0055a4" />
        <rect x="20" width="20" height="40" fill="#ffffff" />
        <rect x="40" width="20" height="40" fill="#ef4135" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 60 40" className={shared} role="img" aria-label="Deutschland">
      <rect width="60" height="40" fill="#000000" />
      <rect y="13.33" width="60" height="13.34" fill="#dd0000" />
      <rect y="26.67" width="60" height="13.33" fill="#ffce00" />
    </svg>
  );
}
