import { useState, useCallback } from 'react';
import { useBreakpoint } from '@/hooks/useMediaQuery';
import Deck from '@/components/dj/Deck';
import CentralMixer from '@/components/mixer/CentralMixer';

export default function DJStemsView() {
  const { isMobile, isLandscape } = useBreakpoint();
  const [activeStems, setActiveStems] = useState<Record<string, boolean>>({});

  const onStemToggle = useCallback(
    (deckId: 'A' | 'B', stemId: string) => {
      setActiveStems((prev) => ({
        ...prev,
        [`${deckId}-${stemId}`]: !(prev[`${deckId}-${stemId}`] || false),
      }));
    },
    [],
  );

  const deckProps = {
    onStemToggle,
    activeStems,
  };

  return (
    <div className="flex flex-col h-full overflow-hidden p-2 md:p-4 gap-4">
      {/* Desktop: deck A | mixer | deck B */}
      {!isMobile && (
        <div className="flex-1 flex items-start gap-4 overflow-x-auto pb-4">
          <Deck
            id="A"
            label="Deck A"
            accentColor="cyan"
            {...deckProps}
            className="flex-shrink-0 w-[340px] h-full"
          />
          <CentralMixer className="flex-shrink-0 w-[320px] h-full" />
          <Deck
            id="B"
            label="Deck B"
            accentColor="purple"
            {...deckProps}
            className="flex-shrink-0 w-[340px] h-full"
          />
        </div>
      )}

      {/* Mobile: stacked decks + mixer below */}
      {isMobile && (
        <div className="flex-1 flex flex-col gap-3 overflow-y-auto pb-6">
          <Deck
            id="A"
            label="Deck A"
            accentColor="cyan"
            {...deckProps}
            className="w-full h-auto min-h-[620px]"
          />
          <Deck
            id="B"
            label="Deck B"
            accentColor="purple"
            {...deckProps}
            className="w-full h-auto min-h-[620px]"
          />
          <CentralMixer className="w-full h-auto min-h-[420px]" />
        </div>
      )}

      {/* Mobile hint for landscape */}
      {isMobile && isLandscape && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 glass-panel px-4 py-2 rounded-full z-50 text-[11px]">
          Ruota il dispositivo in verticale per il controllo completo dei deck
        </div>
      )}
    </div>
  );
}
