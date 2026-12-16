import { createContext, useContext } from 'react';
import type { DJEngine } from '@/engine/DJEngine';
import type { SamplerId } from '@/engine/Sampler';
import type { ClubFxId } from '@/engine/ClubFx';
import type { WebMidiState } from '@/ui/hooks/useWebMidi';
import type {
  AutomixItem,
  AutomixState,
  CenterTab,
  ConsoleDeckState,
  ConsoleMode,
  CrossfaderFxId,
  DeckSide,
  DeckStyle,
  DeckToolTab,
  MixTransition,
  ModalId,
  SignatureColorId,
  StarterFxTab,
  StemId,
  StemState,
  ThemeId,
  ToastMessage,
  XyEffectId,
} from '@/ui/types';

export interface ConsoleContextValue {
  engine: DJEngine;

  // Aspetto / shell
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  mode: ConsoleMode;
  setMode: (mode: ConsoleMode) => void;
  menuOpen: boolean;
  toggleMenu: () => void;
  closeMenu: () => void;
  modal: ModalId;
  openModal: (modal: Exclude<ModalId, null>) => void;
  closeModal: () => void;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;

  // Firma DJ/Producer & estetica deck
  djSignature: string;
  setDjSignature: (name: string) => void;
  signatureColor: SignatureColorId;
  setSignatureColor: (color: SignatureColorId) => void;
  deckStyle: DeckStyle;
  setDeckStyle: (style: DeckStyle) => void;
  toggleDeckStyle: () => void;

  // Deck
  decks: Record<DeckSide, ConsoleDeckState>;
  loadingDeck: DeckSide | null;
  loadingDecks: Record<DeckSide, boolean>;
  loadTrack: (side: DeckSide, file: File) => Promise<void>;
  togglePlay: (side: DeckSide) => Promise<void>;
  setCue: (side: DeckSide) => void;
  jumpCue: (side: DeckSide) => void;
  syncDeck: (side: DeckSide) => void;
  setPitch: (side: DeckSide, value: number) => void;
  setVolume: (side: DeckSide, value: number) => void;
  setEqBand: (side: DeckSide, band: 'low' | 'mid' | 'high', value: number) => void;
  setFilter: (side: DeckSide, value: number) => void;
  adjustLoop: (side: DeckSide, direction: -1 | 1) => void;
  toggleLoop: (side: DeckSide) => void;
  toggleHotCue: (side: DeckSide, index: number) => void;
  clearHotCue: (side: DeckSide, index: number) => void;
  setDeckTool: (side: DeckSide, tool: DeckToolTab) => void;
  setStem: (side: DeckSide, stem: StemId, patch: Partial<StemState>) => void;
  beginScratch: (side: DeckSide) => void;
  scratchMove: (side: DeckSide, deltaBeats: number, direction: number) => void;
  endScratch: (side: DeckSide) => void;
  monitor: Record<DeckSide, boolean>;
  toggleMonitor: (side: DeckSide) => void;

  // Mixer / centro
  crossfader: number;
  setCrossfader: (value: number) => void;
  crossfaderFx: CrossfaderFxId;
  setCrossfaderFx: (fx: CrossfaderFxId) => void;
  centerTab: CenterTab;
  setCenterTab: (tab: CenterTab) => void;
  mixerEqMode: boolean;
  setMixerEqMode: (value: boolean) => void;
  masterVolume: number;
  setMasterVolume: (value: number) => void;
  recording: boolean;
  recElapsedMs: number;
  toggleRecording: () => Promise<void>;

  // Starter
  starterFxOpen: boolean;
  setStarterFxOpen: (open: boolean) => void;
  starterFxTab: StarterFxTab;
  setStarterFxTab: (tab: StarterFxTab) => void;
  starterXyEffect: XyEffectId;
  setStarterXyEffect: (effect: XyEffectId) => void;
  stemRouting: Record<StemId, boolean>;
  toggleStemRouting: (stem: StemId) => void;

  // Automix
  automix: AutomixState;
  addAutomixFiles: (files: FileList | File[]) => Promise<void>;
  removeAutomixItem: (id: string) => void;
  moveAutomixItem: (id: string, direction: -1 | 1) => void;
  clearAutomix: () => void;
  loadAutomixItem: (id: string, side: DeckSide) => Promise<void>;
  setAutomixTransition: (transition: MixTransition) => void;
  setAutomixBeats: (beats: number) => void;
  setAutomixMixPoint: (mixPoint: number) => void;
  setAutomixAuto: (auto: boolean) => void;
  mixNow: () => Promise<void>;

  // Audio extra
  playSampler: (id: SamplerId) => void;
  playClubFx: (id: ClubFxId) => void;

  // MIDI
  midi: WebMidiState;
}

export type { AutomixItem };

export const ConsoleContext = createContext<ConsoleContextValue | null>(null);

export function useConsole(): ConsoleContextValue {
  const ctx = useContext(ConsoleContext);
  if (!ctx) {
    throw new Error('useConsole deve essere usato all\'interno di ConsoleProvider');
  }
  return ctx;
}
