import { useRef, useState, useCallback } from 'react';
import { useBreakpoint } from '@/hooks/useMediaQuery';
import Deck from '@/components/dj/Deck';
import CentralMixer from '@/components/mixer/CentralMixer';
import { DJEngine } from '@/engine/DJEngine';
import type { TrackMeta } from '@/engine/DJEngine';
import type { DeckState, EQBand } from '@/types';

const NEUTRAL_EQ: EQBand = { low: 12, mid: 12, high: 12 };

const INITIAL_DECK_STATE: DeckState = {
  isPlaying: false,
  isCue: false,
  pitch: 0,
  bpm: 128,
  volume: 100,
  eq: { ...NEUTRAL_EQ },
  crossfaderPosition: 0,
  cueOffset: 0,
};

const INITIAL_DECKS_STATE: Record<'A' | 'B', DeckState> = {
  A: { ...INITIAL_DECK_STATE },
  B: { ...INITIAL_DECK_STATE },
};

const INITIAL_EQ_BY_DECK: Record<'A' | 'B', EQBand> = {
  A: { ...NEUTRAL_EQ },
  B: { ...NEUTRAL_EQ },
};

export default function DJStemsView() {
  const { isMobile, isLandscape } = useBreakpoint();
  const engineRef = useRef<DJEngine>(new DJEngine());
  const engine = engineRef.current;

  const [activeStems, setActiveStems] = useState<Record<string, boolean>>({});
  const [decks, setDecks] = useState<Record<'A' | 'B', DeckState>>(INITIAL_DECKS_STATE);
  const [crossfader, setCrossfader] = useState(0); // -1 A, 1 B
  const [masterVolume, setMasterVolume] = useState(85);
  const [eqByDeck, setEqByDeck] = useState<Record<'A' | 'B', EQBand>>(INITIAL_EQ_BY_DECK);

  const onStemToggle = useCallback(
    (deckId: 'A' | 'B', stemId: string) => {
      setActiveStems((prev) => ({
        ...prev,
        [`${deckId}-${stemId}`]: !(prev[`${deckId}-${stemId}`] || false),
      }));
    },
    [],
  );

  const updateDeck = useCallback((deckId: 'A' | 'B', patch: Partial<DeckState>) => {
    setDecks((prev) => ({
      ...prev,
      [deckId]: { ...prev[deckId], ...patch },
    }));
  }, []);

  const handleTrackLoaded = useCallback((_deckId: 'A' | 'B', _meta: TrackMeta) => {
    // La metadata del brano caricato viene gestita a livello di deck
  }, []);

  const handleCrossfaderChange = useCallback((value: number) => {
    setCrossfader(value);
    engine.setCrossfader(value);
  }, [engine]);

  const handleMasterVolumeChange = useCallback((value: number) => {
    setMasterVolume(value);
    engine.setMasterVolume(value);
  }, [engine]);

  const handleEqChange = useCallback((deckId: 'A' | 'B', eq: EQBand) => {
    setEqByDeck((prev) => ({ ...prev, [deckId]: eq }));
    engine.setEQ(deckId, eq);
  }, [engine]);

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
            engine={engine}
            state={decks.A}
            onStateChange={updateDeck}
            onTrackLoaded={handleTrackLoaded}
            {...deckProps}
            className="flex-shrink-0 w-[340px] h-full"
          />
          <CentralMixer
            crossfader={crossfader}
            onCrossfaderChange={handleCrossfaderChange}
            masterVolume={masterVolume}
            onMasterVolumeChange={handleMasterVolumeChange}
            eqByDeck={eqByDeck}
            onEqChange={handleEqChange}
          />
          <Deck
            id="B"
            label="Deck B"
            accentColor="purple"
            engine={engine}
            state={decks.B}
            onStateChange={updateDeck}
            onTrackLoaded={handleTrackLoaded}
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
            engine={engine}
            state={decks.A}
            onStateChange={updateDeck}
            onTrackLoaded={handleTrackLoaded}
            {...deckProps}
            className="w-full h-auto min-h-[620px]"
          />
          <Deck
            id="B"
            label="Deck B"
            accentColor="purple"
            engine={engine}
            state={decks.B}
            onStateChange={updateDeck}
            onTrackLoaded={handleTrackLoaded}
            {...deckProps}
            className="w-full h-auto min-h-[620px]"
          />
          <CentralMixer
            crossfader={crossfader}
            onCrossfaderChange={handleCrossfaderChange}
            masterVolume={masterVolume}
            onMasterVolumeChange={handleMasterVolumeChange}
            eqByDeck={eqByDeck}
            onEqChange={handleEqChange}
          />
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
