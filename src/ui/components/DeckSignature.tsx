import { useConsole } from '@/ui/store/ConsoleContext';

interface DeckSignatureProps {
  className?: string;
}

/**
 * Firma personalizzata DJ/Producer stampata in rilievo metallico sui deck.
 * Nome e finitura sono modificabili dalle Impostazioni (persistiti in localStorage).
 */
export default function DeckSignature({ className = '' }: DeckSignatureProps) {
  const { djSignature, signatureColor } = useConsole();
  const label = djSignature.trim() || 'NC CREATOR PRO';
  return (
    <div className={`deck-signature deck-signature--${signatureColor} ${className}`.trim()} aria-label={`Firma ${label}`}>
      <span className="deck-signature__plate">
        <span className="deck-signature__name" title={label}>
          {label}
        </span>
      </span>
    </div>
  );
}
