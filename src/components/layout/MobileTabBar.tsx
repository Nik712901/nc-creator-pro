/**
 * Barra inferiore a schede per smartphone: DECK A / DECK B (+ C/D in 4-DECK
 * PRO), MIXER, LIBRERIA, PIANO e KARAOKE. Ogni modulo viene mostrato a
 * schermo intero (100vw x 100dvh) senza colonne laterali contemporanee.
 */
import { useConsole } from '@/context/ConsoleContext';

export type MobileTab =
  | 'deckA'
  | 'deckB'
  | 'deckC'
  | 'deckD'
  | 'mixer'
  | 'library'
  | 'piano'
  | 'karaoke';

type TabIconName = 'deck' | 'mixer' | 'library' | 'piano' | 'karaoke';

export interface MobileTabBarProps {
  active: MobileTab;
  onChange: (tab: MobileTab) => void;
  appTarget?: 'phone' | 'tablet' | 'desktop';
}

const BASE_TABS: Array<{ id: MobileTab; label: string; icon: TabIconName }> = [
  { id: 'deckA', label: 'DECK A', icon: 'deck' },
  { id: 'deckB', label: 'DECK B', icon: 'deck' },
];

const TAIL_TABS: Array<{ id: MobileTab; label: string; icon: TabIconName }> = [
  { id: 'mixer', label: 'MIXER', icon: 'mixer' },
  { id: 'library', label: 'LIBRERIA', icon: 'library' },
  { id: 'piano', label: 'PIANO', icon: 'piano' },
  { id: 'karaoke', label: 'KARAOKE', icon: 'karaoke' },
];

export function MobileTabBar({ active, onChange, appTarget }: MobileTabBarProps) {
  const { deckLayout } = useConsole();
  const tabs: Array<{ id: MobileTab; label: string; icon: TabIconName }> =
    deckLayout === '4'
      ? [
          ...BASE_TABS,
          { id: 'deckC', label: 'DECK C', icon: 'deck' },
          { id: 'deckD', label: 'DECK D', icon: 'deck' },
          ...TAIL_TABS,
        ]
      : [...BASE_TABS, ...TAIL_TABS];

  const largeTouch = appTarget === 'phone';

  return (
    <nav
      className="grid min-h-0 min-w-0 shrink-0 border-t border-white/10 bg-ink-900"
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
                  : tab.id === 'piano'
                    ? 'var(--deck-a)'
                    : tab.id === 'karaoke'
                      ? 'var(--deck-b)'
                      : 'var(--deck-a)';
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`flex min-h-0 min-w-0 flex-col items-center justify-center gap-0.5 py-1.5 transition ${
              largeTouch ? 'hw-touch-bar-phone' : 'min-h-[44px] min-w-[44px]'
            }`}
            style={
              isActive
                ? { color: accent, boxShadow: `inset 0 2px 0 ${accent}` }
                : { color: 'color-mix(in srgb, var(--text) 45%, transparent)' }
            }
            aria-current={isActive ? 'page' : undefined}
          >
            <span className={largeTouch ? 'scale-90' : undefined}>
              <TabIcon icon={tab.icon} />
            </span>
            <span
              className={`max-w-full truncate text-[8.5px] font-bold tracking-wider ${
                largeTouch ? 'text-[8.5px]' : ''
              }`}
            >
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

function TabIcon({ icon }: { icon: TabIconName }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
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
  if (icon === 'piano') {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="14" rx="1" />
        <path d="M8 5v8M12 5v8M16 5v8" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
    </svg>
  );
}
