import { useEffect, useRef, useState } from 'react';
import { Bot, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import TouchDeck from '@/components/touch/TouchDeck';
import TouchCrossfader from '@/components/touch/TouchCrossfader';
import SmartphoneHardwareView from '@/components/touch/SmartphoneHardwareView';
import AIDJPanel from '@/components/pro/AIDJPanel';
import ConsoleDock, { type DockTab } from '@/components/pro/ConsoleDock';
import RightControlPanel from '@/components/pro/RightControlPanel';
import StudioSequencerPanel from '@/components/pro/StudioSequencerPanel';
import VocalDirectPanel from '@/components/pro/VocalDirectPanel';
import PianoSynthBar from '@/components/pro/PianoSynthBar';
import MechanicalFader from '@/components/common/MechanicalFader';
import AiCopilotBar from '@/components/pro/AiCopilotBar';
import { useLicense } from '@/licensing/LicenseContext';
import { FeatureLock } from '@/components/licensing/ProFeatureGate';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useInterfaceMode } from '@/context/InterfaceModeContext';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type {
  AIDjVibe,
  DeckKey,
  DeckTrack,
  LibraryTrack,
  ProDeckState,
  TransitionMode,
} from '@/types';

interface TouchMixerProps {
  crossfader: number;
  onCrossfaderChange: (value: number) => void;
  crossfaderFx: 'off' | 'filter' | 'echo' | 'riser' | 'brake';
  onCrossfaderFxChange: (mode: 'off' | 'filter' | 'echo' | 'riser' | 'brake') => void;
  masterVolume: number;
  onMasterVolumeChange: (value: number) => void;
  className?: string;
}

function TouchMixer({
  crossfader,
  onCrossfaderChange,
  crossfaderFx,
  onCrossfaderFxChange,
  masterVolume,
  onMasterVolumeChange,
  className,
}: TouchMixerProps) {
  const { t } = useLanguage();
  return (
    <div className={cn('deck-slot p-2 flex flex-col gap-2 min-w-0 min-h-0', className)}>
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] font-black uppercase tracking-widest text-white/60">🎚️ {t('touch.mixer')}</span>
        <span className="shrink-0 text-[9px] font-mono text-white/35">2 CH</span>
      </div>
      <div className="flex items-center gap-1">
        <span className="text-[8px] font-black uppercase tracking-wider text-white/35 shrink-0 mr-0.5">XFX</span>
        {(['off', 'filter', 'echo', 'riser', 'brake'] as const).map((mode) => {
          const active = crossfaderFx === mode;
          const label = mode === 'off' ? 'OFF' : mode.toUpperCase();
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onCrossfaderFxChange(mode)}
              className={cn(
                'min-h-8 px-2 rounded text-[8px] font-extrabold uppercase tracking-wide border transition-all active:scale-95',
                active
                  ? 'text-black border-amber-300 bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.55)]'
                  : 'text-white/55 border-white/10 bg-white/5',
              )}
              aria-pressed={active}
              aria-label={`Crossfader FX ${label}`}
              title={`Crossfader FX: ${label}`}
            >
              {label}
            </button>
          );
        })}
      </div>
      <TouchCrossfader value={crossfader} onChange={onCrossfaderChange} />
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9px] font-bold uppercase tracking-widest text-white/45">Master</span>
        <MechanicalFader
          value={masterVolume}
          min={0}
          max={100}
          onChange={onMasterVolumeChange}
          className="w-9 h-20"
        />
        <span className="min-w-8 text-right text-xs font-mono text-spatial-cyan">{Math.round(masterVolume)}</span>
      </div>
    </div>
  );
}

export interface TouchConsoleProps {
  engine: DJEngine;
  deckKeys: DeckKey[];
  states: Record<DeckKey, ProDeckState>;
  tracks: Record<DeckKey, DeckTrack | null>;
  loadingDecks: Record<DeckKey, boolean>;
  bpmFor: (deckKey: DeckKey) => number;
  library: LibraryTrack[];
  targetDeck: DeckKey;
  onTargetDeckChange: (deckKey: DeckKey) => void;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onDeckChange: (deckKey: DeckKey, patch: Partial<ProDeckState>) => void;
  onSync: (deckKey: DeckKey) => void;
  onPhraseSync?: (deckKey: DeckKey) => void;
  onLoadTrack: (deckKey: DeckKey, track: LibraryTrack) => void;
  onAddFiles: (files: File[]) => void;
  onLoadFile: (deckKey: DeckKey, file: File) => void;
  onEQChange: (deckKey: DeckKey, gains: number[]) => void;
  crossfader: number;
  onCrossfaderChange: (value: number) => void;
  masterVolume: number;
  onMasterVolumeChange: (value: number) => void;
  aiDjEnabled: boolean;
  onAiDjToggle: () => void;
  vibe: AIDjVibe;
  onVibeChange: (vibe: AIDjVibe) => void;
  transitionMode: TransitionMode;
  onTransitionModeChange: (mode: TransitionMode) => void;
  transitionBeats: 8 | 16;
  onTransitionBeatsChange: (beats: 8 | 16) => void;
  transitionProgress: number;
  onMixNow: () => void;
  onTakeOver: () => void;
  className?: string;
}

export default function TouchConsole({
  engine,
  deckKeys,
  states,
  tracks,
  loadingDecks,
  bpmFor,
  library,
  targetDeck,
  onTargetDeckChange,
  favorites,
  onToggleFavorite,
  onDeckChange,
  onSync,
  onPhraseSync,
  onLoadTrack,
  onAddFiles,
  onLoadFile,
  onEQChange,
  crossfader,
  onCrossfaderChange,
  masterVolume,
  onMasterVolumeChange,
  aiDjEnabled,
  onAiDjToggle,
  vibe,
  onVibeChange,
  transitionMode,
  onTransitionModeChange,
  transitionBeats,
  onTransitionBeatsChange,
  transitionProgress,
  onMixNow,
  onTakeOver,
  className,
}: TouchConsoleProps) {
  const { hasFeature } = useLicense();
  const { t } = useLanguage();
  const [studioOpen, setStudioOpen] = useState(false);
  const [vocalOpen, setVocalOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 768);
  const [eqDeck, setEqDeck] = useState<DeckKey>(targetDeck);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const isLandscape = useMediaQuery('(orientation: landscape) and (min-width: 760px)');
  const [crossfaderFx, setCrossfaderFx] = useState<'off' | 'filter' | 'echo' | 'riser' | 'brake'>('off');
  const [dockTab, setDockTab] = useState<DockTab>('library');

  // Crossfader FX (touch): stesso comportamento del mixer desktop.
  useEffect(() => {
    if (!engine) return;
    const mode = crossfaderFx;
    const x = crossfader;
    const outA = Math.max(0, x);
    const outB = Math.max(0, -x);
    const apply = (deck: DeckKey, outAmount: number) => {
      if (mode === 'off') return;
      if (mode === 'filter') {
        engine.setFilter(deck, Math.round(outAmount * 85));
        engine.setEchoStrength(deck, 0);
      } else if (mode === 'echo') {
        engine.setEchoStrength(deck, Math.round(outAmount * 75));
        engine.setFilter(deck, Math.round(outAmount * 20));
      } else if (mode === 'riser') {
        engine.setFilter(deck, Math.round(outAmount * 55));
        engine.setEchoStrength(deck, Math.round(outAmount * 55));
        engine.setFX(deck, 2, Math.round(outAmount * 35));
      } else if (mode === 'brake') {
        engine.setFilter(deck, Math.round(outAmount * 95));
        engine.setEchoStrength(deck, Math.round(outAmount * 45));
      }
    };
    const deckA = (deckKeys[0] ?? 'A') as DeckKey;
    const deckB = (deckKeys[1] ?? 'B') as DeckKey;
    apply(deckA, outA);
    apply(deckB, outB);
  }, [crossfader, crossfaderFx, deckKeys, engine]);

  useEffect(() => {
    if (!engine) return;
    if (crossfaderFx !== 'off') return;
    const deckA = (deckKeys[0] ?? 'A') as DeckKey;
    const deckB = (deckKeys[1] ?? 'B') as DeckKey;
    [deckA, deckB].forEach((deck) => {
      engine.setFilter(deck, 0);
      engine.setEchoStrength(deck, 0);
    });
  }, [crossfaderFx, deckKeys, engine]);
  const isShortScreen = useMediaQuery('(max-height: 820px)');
  const compactDecks = deckKeys.length >= 4 || (isLandscape && isShortScreen);
  const deckList = deckKeys;
  const activeDeck = deckList.includes(targetDeck) ? targetDeck : deckList[0];
  const fromDeck = activeDeck === 'A' ? 'B' : 'A';
  const toDeck = activeDeck;
  const vocalDeck =
    deckList.find((deckKey) => states[deckKey].isPlaying && tracks[deckKey] !== null) ??
    deckList.find((deckKey) => tracks[deckKey] !== null) ??
    activeDeck;
  const vocalKey = tracks[vocalDeck]?.key ?? '08A';
  const vocalBpm = bpmFor(vocalDeck);

  const { deviceClass } = useInterfaceMode();
  const isSmartphoneLayout = deviceClass === 'smartphone';

  const rightPanels = (
    <div className="flex flex-col gap-2 h-full min-h-0 p-2">
      <div className="flex items-center justify-between gap-2 shrink-0">
        <span className="min-w-0 truncate text-[11px] font-black uppercase tracking-widest text-white/70">
          🎛️ {t('touch.controls')}
        </span>
        <button
          type="button"
          onClick={() => setStudioOpen(false)}
          className="shrink-0 inline-flex items-center gap-1 min-h-8 px-2 rounded-lg border border-white/15 bg-white/5 text-[9px] font-black uppercase tracking-wider text-white/60 active:scale-95"
          aria-label={t('touch.close')}
        >
          <X size={12} />
          {t('touch.hide')}
        </button>
      </div>
      <div className="flex-1 min-h-0">
        <RightControlPanel
          engine={engine}
          deckKeys={deckKeys}
          activeDeck={eqDeck}
          onActiveDeckChange={setEqDeck}
          states={states}
          onEQChange={onEQChange}
          library={library}
          targetDeck={targetDeck}
          onTargetDeckChange={onTargetDeckChange}
          onLoadTrack={onLoadTrack}
          onAddFiles={onAddFiles}
          favorites={favorites}
          onToggleFavorite={onToggleFavorite}
          touch
          className="h-full"
        />
      </div>
      <div className="flex-1 min-h-0">
        {hasFeature('layout.studio') ? (
          <StudioSequencerPanel engine={engine} className="h-full" />
        ) : (
          <FeatureLock
            feature="layout.studio"
            title="Studio & Sequencer · PRO"
            description="Sequencer, piano roll e loop live sono inclusi nei piani TRIAL e PRO."
          />
        )}
      </div>
    </div>
  );

  const leftPanel = (
    <div className="flex flex-col gap-2 h-full min-h-0 p-2">
      <div className="flex items-center justify-between gap-2 shrink-0">
        <span className="min-w-0 truncate text-[11px] font-black uppercase tracking-widest text-white/70">
          🎤 {t('touch.vocals')}
        </span>
        <button
          type="button"
          onClick={() => setVocalOpen(false)}
          className="shrink-0 inline-flex items-center gap-1 min-h-8 px-2 rounded-lg border border-white/15 bg-white/5 text-[9px] font-black uppercase tracking-wider text-white/60 active:scale-95"
          aria-label={t('touch.close')}
        >
          <ChevronLeft size={12} />
          {t('touch.hide')}
        </button>
      </div>
      <div className="flex-1 min-h-0">
        {hasFeature('vocals.oneTouch') ? (
          <VocalDirectPanel musicalKey={vocalKey} bpm={vocalBpm} />
        ) : (
          <FeatureLock
            feature="vocals.oneTouch"
            title="Vocali 1-Touch · PRO"
            description="Vocali, harmonizer e coriste sono inclusi nei piani TRIAL e PRO."
          />
        )}
      </div>
    </div>
  );

  // Hardware View nativo smartphone: layout dedicato a una sola mano.
  if (isSmartphoneLayout) {
    return (
      <SmartphoneHardwareView
        engine={engine}
        deckKeys={deckKeys}
        states={states}
        tracks={tracks}
        loadingDecks={loadingDecks}
        bpmFor={bpmFor}
        library={library}
        targetDeck={targetDeck}
        onTargetDeckChange={onTargetDeckChange}
        favorites={favorites}
        onToggleFavorite={onToggleFavorite}
        onDeckChange={onDeckChange}
        onSync={onSync}
        onPhraseSync={onPhraseSync}
        onLoadTrack={onLoadTrack}
        onAddFiles={onAddFiles}
        onLoadFile={onLoadFile}
        onEQChange={onEQChange}
        crossfader={crossfader}
        onCrossfaderChange={onCrossfaderChange}
        masterVolume={masterVolume}
        onMasterVolumeChange={onMasterVolumeChange}
        crossfaderFx={crossfaderFx}
        onCrossfaderFxChange={setCrossfaderFx}
        aiDjEnabled={aiDjEnabled}
        onAiDjToggle={onAiDjToggle}
        onMixNow={onMixNow}
        className={className}
      />
    );
  }

  return (
    <div
      className={cn('touch-console relative h-full w-full overflow-y-auto overflow-x-hidden touch-manipulation', className)}
      style={{ touchAction: 'manipulation', WebkitOverflowScrolling: 'touch' }}
    >
      <div className="min-h-full flex flex-col gap-2 p-2 pb-8">
        {/* AI DJ richiudibile a tendina (chiusa di default su smartphone) */}
        <div className="shrink-0 rounded-xl border border-white/12 bg-black/45 overflow-hidden">
          <button
            type="button"
            onClick={() => setAiOpen((open) => !open)}
            className="w-full min-h-10 px-3 flex items-center gap-2 text-left"
            aria-expanded={aiOpen}
          >
            <Bot size={14} className={aiDjEnabled ? 'text-fuchsia-300' : 'text-white/50'} />
            <span className="min-w-0 flex-1 truncate text-[10px] font-black uppercase tracking-widest text-white/65">
              AI DJ {aiDjEnabled ? 'ON' : 'OFF'} · {fromDeck} → {toDeck}
            </span>
            <span className="shrink-0 text-[9px] font-mono text-white/35">
              {aiOpen ? t('touch.close') : t('touch.open')}
            </span>
            <ChevronDown
              size={14}
              className={cn('shrink-0 text-white/45 transition-transform', aiOpen && 'rotate-180')}
            />
          </button>
          {aiOpen && (
            <div className="p-1 pt-0">
              <AIDJPanel
                enabled={aiDjEnabled}
                onToggle={onAiDjToggle}
                vibe={vibe}
                onVibeChange={onVibeChange}
                fromDeck={fromDeck}
                toDeck={toDeck}
                progress={transitionProgress}
                transitionMode={transitionMode}
                onTransitionModeChange={onTransitionModeChange}
                transitionBeats={transitionBeats}
                onTransitionBeatsChange={onTransitionBeatsChange}
                onMixNow={onMixNow}
                onTakeOver={onTakeOver}
                touch
              />
            </div>
          )}
        </div>

        {/* Piatti protagonisti */}
        <div className="min-w-0 overflow-x-auto rounded-xl">
          <PianoSynthBar className="shrink-0 min-w-[720px]" />
        </div>

        <div className={cn('grid gap-2 min-w-0', isLandscape ? 'grid-cols-2' : 'grid-cols-1')}>
          {deckList.map((deckKey) => (
            <TouchDeck
              key={deckKey}
              deckKey={deckKey}
              accent={deckKey === 'A' ? '#00f3ff' : deckKey === 'B' ? '#bc13fe' : deckKey === 'C' ? '#10b981' : '#f59e0b'}
              engine={engine}
              state={states[deckKey]}
              track={tracks[deckKey]}
              bpm={bpmFor(deckKey)}
              loading={loadingDecks[deckKey]}
              compact={compactDecks}
              onStateChange={onDeckChange}
              onSync={onSync}
              onPhraseSync={onPhraseSync}
              onLoadFile={(file) => onLoadFile(deckKey, file)}
            />
          ))}
        </div>

        {/* Mixer centrale sempre visibile: piatti + mixer entrano nello schermo. */}
        <TouchMixer
          crossfader={crossfader}
          onCrossfaderChange={onCrossfaderChange}
          crossfaderFx={crossfaderFx}
          onCrossfaderFxChange={setCrossfaderFx}
          masterVolume={masterVolume}
          onMasterVolumeChange={onMasterVolumeChange}
          className="shrink-0"
        />

        {deviceClass === 'tablet' ? (
          <ConsoleDock
            activeTab={dockTab}
            onTabChange={setDockTab}
            engine={engine}
            deckKeys={deckList}
            activeDeck={activeDeck}
            onActiveDeckChange={onTargetDeckChange}
            states={states}
            onEQChange={onEQChange}
            onDeckChange={onDeckChange}
            library={library}
            targetDeck={targetDeck}
            onTargetDeckChange={onTargetDeckChange}
            onAddFiles={onAddFiles}
            onLoadTrack={onLoadTrack}
            favorites={favorites}
            onToggleFavorite={onToggleFavorite}
            musicalKey={vocalKey}
            bpm={vocalBpm}
            ai={{
              enabled: aiDjEnabled,
              onToggle: onAiDjToggle,
              vibe,
              onVibeChange,
              transitionMode,
              onTransitionModeChange,
              transitionBeats,
              onTransitionBeatsChange,
              progress: transitionProgress,
              onMixNow,
              onTakeOver,
              advice: `Suggerimento AI: mantieni energia ${vibe.toUpperCase()} su ${fromDeck}→${toDeck}, mix in armonia.`,
            }}
            className="shrink-0 mt-1 min-h-[228px] h-[clamp(220px,32vh,300px)]"
          />
        ) : (
          <AiCopilotBar
            libraryCount={library.length}
            favoritesCount={favorites.length}
            advice={`Suggerimento AI: mantieni energia ${vibe.toUpperCase()} su ${fromDeck}→${toDeck}, mix in armonia.`}
            onLibrary={() => setStudioOpen(true)}
            onFavorites={() => setStudioOpen(true)}
            onFolder={() => folderInputRef.current?.click()}
            onSuggest={() => setAiOpen(true)}
            className="shrink-0"
          />
        )}
        <input
          ref={folderInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.ogg,.flac,.aac"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            if (files.length > 0) onAddFiles(files);
            e.target.value = '';
          }}
        />
      </div>

      {/* Maniglie laterali: pannelli chiusi di default su mobile/tablet. */}
      {!vocalOpen && (
        <button
          type="button"
          onClick={() => setVocalOpen(true)}
          className="fixed left-0 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center justify-center gap-1 py-3 w-8 rounded-r-xl border border-l-0 border-white/15 bg-black/75 text-white/65 backdrop-blur-md active:scale-95 touch-manipulation"
          aria-label={t('touch.openVocals')}
          title={t('touch.vocals')}
        >
          <ChevronRight size={14} />
          <span
            className="text-[8px] font-black uppercase tracking-widest whitespace-nowrap"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            {t('touch.open')} {t('touch.vocals').toUpperCase()}
          </span>
        </button>
      )}

      {!studioOpen && (
        <button
          type="button"
          onClick={() => setStudioOpen(true)}
          className="fixed right-0 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center justify-center gap-1 py-3 w-8 rounded-l-xl border border-r-0 border-white/15 bg-black/75 text-white/65 backdrop-blur-md active:scale-95 touch-manipulation"
          aria-label={t('touch.openPanels')}
          title={t('touch.controls')}
        >
          <ChevronLeft size={14} />
          <span
            className="text-[8px] font-black uppercase tracking-widest whitespace-nowrap"
            style={{ writingMode: 'vertical-rl' }}
          >
            {t('touch.open')} {t('touch.controls').toUpperCase()}
          </span>
        </button>
      )}

      {vocalOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm"
            onClick={() => setVocalOpen(false)}
            aria-hidden
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-full max-w-full overflow-y-auto overflow-x-hidden border-r border-white/15 bg-[#0a0f1d] shadow-2xl">
            {leftPanel}
          </aside>
        </>
      )}

      {studioOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm"
            onClick={() => setStudioOpen(false)}
            aria-hidden
          />
          <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-full overflow-y-auto overflow-x-hidden border-l border-white/15 bg-[#0a0f1d] shadow-2xl">
            {rightPanels}
          </aside>
        </>
      )}
    </div>
  );
}
