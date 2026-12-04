import { cn } from '@/utils/cn';
import type { DeckKey } from '@/types';

interface DeckSourceSelectorProps {
  label: string;
  options: DeckKey[];
  value: DeckKey;
  onChange: (deckKey: DeckKey) => void;
}

/** Selettore del deck sorgente sinistro (Deck A / Deck C) o destro (Deck B / Deck D). */
export default function DeckSourceSelector({ label, options, value, onChange }: DeckSourceSelectorProps) {
  return (
    <div className="flex items-center gap-1.5" aria-label={`Selettore deck ${label}`}>
      <span className="text-xs font-extrabold uppercase tracking-wider text-white/40">{label}</span>
      <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-black/40 border border-white/10">
        {options.map((option) => {
          const isActive = option === value;
          const optionAccent = option === 'A' || option === 'C' ? '#00f3ff' : '#bc13fe';
          return (
            <button
              key={option}
              type="button"
              onClick={() => onChange(option)}
              className={cn(
                'px-2 py-0.5 rounded-md text-xs font-black tracking-wider transition-all duration-150 active:scale-95',
                isActive ? 'text-black' : 'text-white/50 hover:text-white/90',
              )}
              style={
                isActive
                  ? { background: optionAccent, boxShadow: `0 0 8px ${optionAccent}66` }
                  : undefined
              }
              aria-pressed={isActive}
              aria-label={`Sorgente ${label}: Deck ${option}`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}
