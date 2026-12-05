import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { GUIDE_STEPS } from '@/utils/guideSteps';

export type SettingsTab = 'hardware' | 'display' | 'language' | 'guide' | 'privacy';

interface SettingsContextValue {
  isOpen: boolean;
  activeTab: SettingsTab;
  openSettings: (tab?: SettingsTab) => void;
  closeSettings: () => void;
  setActiveTab: (tab: SettingsTab) => void;
  /** Indice del passo selezionato nella guida (sempre 0..GUIDE_STEPS.length-1). */
  guideIndex: number;
  setGuideIndex: (index: number) => void;
  /** Modalità spotlight: chiude il pannello e illumina la sezione nella consolle. */
  guideHighlighting: boolean;
  highlightGuideStep: (index: number) => void;
  stopGuide: () => void;
  nextGuideStep: () => void;
  previousGuideStep: () => void;
  openGuide: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function clampStep(index: number): number {
  return Math.min(GUIDE_STEPS.length - 1, Math.max(0, index));
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTabState] = useState<SettingsTab>('hardware');
  const [guideIndex, setGuideIndexState] = useState(0);
  const [guideHighlighting, setGuideHighlighting] = useState(false);

  const openSettings = useCallback((tab: SettingsTab = 'hardware') => {
    setActiveTabState(tab);
    setIsOpen(true);
    setGuideHighlighting(false);
  }, []);

  const closeSettings = useCallback(() => setIsOpen(false), []);

  const setActiveTab = useCallback((tab: SettingsTab) => setActiveTabState(tab), []);

  const setGuideIndex = useCallback((index: number) => setGuideIndexState(clampStep(index)), []);

  const highlightGuideStep = useCallback((index: number) => {
    setGuideIndexState(clampStep(index));
    setGuideHighlighting(true);
    setIsOpen(false);
  }, []);

  const stopGuide = useCallback(() => setGuideHighlighting(false), []);

  const nextGuideStep = useCallback(() => {
    setGuideIndexState((current) => clampStep(current + 1));
  }, []);

  const previousGuideStep = useCallback(() => {
    setGuideIndexState((current) => clampStep(current - 1));
  }, []);

  const openGuide = useCallback(() => {
    setGuideHighlighting(false);
    setActiveTabState('guide');
    setIsOpen(true);
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({
      isOpen,
      activeTab,
      openSettings,
      closeSettings,
      setActiveTab,
      guideIndex,
      setGuideIndex,
      guideHighlighting,
      highlightGuideStep,
      stopGuide,
      nextGuideStep,
      previousGuideStep,
      openGuide,
    }),
    [
      isOpen,
      activeTab,
      openSettings,
      closeSettings,
      setActiveTab,
      guideIndex,
      setGuideIndex,
      guideHighlighting,
      highlightGuideStep,
      stopGuide,
      nextGuideStep,
      previousGuideStep,
      openGuide,
    ],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings deve essere usato dentro SettingsProvider');
  }
  return context;
}
