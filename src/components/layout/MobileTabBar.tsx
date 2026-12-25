/**
 * Barra inferiore a schede per smartphone: DECK A/B (+ C/D in 4-DECK PRO),
 * MIXER, LIBRERIA, PIANO / KARAOKE. Ogni modulo viene mostrato a schermo
 * intero.
 */
import { useConsole } from '@/context/ConsoleContext';

export type MobileTab = 'deckA' | 'deckB' | 'deckC' | 'deckD' | 'mixer' | 'library' | 'rack';

export interface MobileTabBarProps {
  active: MobileTab;
  onChange: (tab: MobileTab) => void;
  appTarget?: 'phone' | 'tablet' | 'desktop';
}

const BASE_TABS: Array<{ id: MobileTab; label: string; icon: 'deck' | 'mixer' | 'library' | 'rack' }> = [
  { id: 'deckA', label: 'DECK A', icon: 'deck' },
  { id: 'deckB', label: 'DECK B', icon: 'deck' },
];

const TAIL_TABS: Array<{ id: MobileTab; label: string; icon: 'deck' | 'mixer' | 'library' | 'rack' }> = [
  { id: 'mixer', label: 'MIXER', icon: 'mixer' },
  { id: 'library', label: 'LIBRERIA', icon: 'library' },
  { id: 'rack', label: 'PIANO / KARAOKE', icon: 'rack' },
];

export function MobileTabBar({ active, onChange, appTarget }: MobileTabBarProps) {
  const { deckLayout } = useConsole();
  const tabs: Array<{ id: MobileTab; label: string; icon: 'deck' | 'mixer' | 'library' | 'rack' }> =
    deckLayout === '4'
      ? [
          ...BASE_TABS,
          { id: 'deckC', label: 'DECK C', icon: 'deck' },
          { id: 'deckD', label: 'DECK D', icon: 'deck' },
          ...TAIL_TABS,
        ]
      : [...BASE_TABS, ...TAIL_TABS];

  return (
    <nav
      className="grid shrink-0 border-t border-white/10 bg-ink-900"
      style={{
        gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`,
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
      aria-label="Navigazione"
    >
      {tabs.map((tab) => {
        const isActive = active === tab.id;
        const accent =
          tab.id === 'deckA'
            ? 'var(--deck4-1)'
            : tab.id === 'deckB'
              ? 'var(--deck4-2)'
              : tab.id === 'deckC'
                ? 'var(--deck4-3)'
                : tab.id === 'deckD'
                  ? 'var(--deck4-4)'
                  : 'var(--deck-a)';
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`flex flex-col items-center justify-center gap-1 py-2.5 transition ${appTarget === 'phone' ? 'hw-touch-xl' : 'min-h-[44px] min-w-[44px]'}`}
            style={
              isActive
                ? { color: accent, boxShadow: `inset 0 2px 0 ${accent}` }
                : { color: 'color-mix(in srgb, var(--text) 45%, transparent)' }
            }
            aria-current={isActive ? 'page' : undefined}
          >
            <TabIcon icon={tab.icon} />
            <span className={`text-[8.5px] font-bold tracking-wider ${appTarget === 'phone' ? 'text-[11px]' : ''}`}>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

function TabIcon({ icon }: { icon: 'deck' | 'mixer' | 'library' | 'rack' }) {
  const common = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (icon === 'deck') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );
  }
  if (icon === 'mixer') {
    return (
      <svg {...common}>
        <line x1="6" y1="4" x2="6" y2="20" />
        <line x1="12" y1="4" x2="12" y2="20" />
        <line x1="18" y1="4" x2="18" y2="20" />
        <circle cx="6" cy="9" r="2" fill="currentColor" />
        <circle cx="12" cy="15" r="2" fill="currentColor" />
        <circle cx="18" cy="7" r="2" fill="currentColor" />
      </svg>
    );
  }
  if (icon === 'library') {
    return (
      <svg {...common}>
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="3" y="5" width="18" height="14" rx="1" />
      <path d="M8 5v8M12 5v8M16 5v8" />
    </svg>
  );
}