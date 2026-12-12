import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

/** Deck key type: A, B, C, D */
export type DeckKey = 'A' | 'B' | 'C' | 'D';

/** Global UI state for deck count and 3D view */
interface GlobalDeckContextValue {
  /** Current active deck keys (2 or 4 decks) */
  activeDecks: DeckKey[];
  /** Toggle between 2 and 4 deck mode */
  setDeckCount: (count: 2 | 4) => void;
  /** Current deck count */
  deckCount: 2 | 4;
  /** Global 3D view enabled */
  is3dView: boolean;
  /** Toggle global 3D view */
  setIs3dView: (enabled: boolean) => void;
  /** Toggle 3D view (for buttons) */
  toggle3dView: () => void;
}

const GlobalDeckContext = createContext<GlobalDeckContextValue | null>(null);

export function GlobalDeckProvider({ children }: { children: ReactNode }) {
  const [deckCount, setDeckCountState] = useState<2 | 4>(2);
  const [is3dView, setIs3dViewState] = useState(false);

  const activeDecks = useMemo<DeckKey[]>(() => {
    return deckCount === 4 ? ['A', 'B', 'C', 'D'] : ['A', 'B'];
  }, [deckCount]);

  const setDeckCount = useCallback((count: 2 | 4) => {
    setDeckCountState(count);
  }, []);

  const setIs3dView = useCallback((enabled: boolean) => {
    setIs3dViewState(enabled);
  }, []);

  const toggle3dView = useCallback(() => {
    setIs3dViewState((prev) => !prev);
  }, []);

  const value = useMemo<GlobalDeckContextValue>(
    () => ({
      activeDecks,
      setDeckCount,
      deckCount,
      is3dView,
      setIs3dView,
      toggle3dView,
    }),
    [activeDecks, deckCount, is3dView, setDeckCount, setIs3dView, toggle3dView],
  );

  return (
    <GlobalDeckContext.Provider value={value}>
      {children}
    </GlobalDeckContext.Provider>
  );
}

export function useGlobalDeck(): GlobalDeckContextValue {
  const context = useContext(GlobalDeckContext);
  if (!context) {
    throw new Error('useGlobalDeck deve essere usato dentro GlobalDeckProvider');
  }
  return context;
}