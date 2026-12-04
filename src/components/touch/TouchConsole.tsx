import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import TouchDeck from '@/components/touch/TouchDeck';
import AIDJPanel from '@/components/pro/AIDJPanel';
import RightControlPanel from '@/components/pro/RightControlPanel';
import StudioSequencerPanel from '@/components/pro/StudioSequencerPanel';
import VocalDirectPanel from '@/components/pro/VocalDirectPanel';
import PianoSynthBar from '@/components/pro/PianoSynthBar';
import MechanicalFader from '@/components/common/MechanicalFader';
import AiCopilotBar from '@/components/pro/AiCopilotBar';
import { useMediaQuery } from '@/hooks/useMediaQuery';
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

interface TouchCrossfaderProps {
  value: number;
  onChange: (value: number) => void;
}

function TouchCrossfader({ value, onChange }: TouchCrossfaderProps) {
  const ref = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<number | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const [active, setActive] = useState(false);
  const hideRef = useRef<number | null>(null);
  const percent = ((value + 1) / 2) * 100;

  const showBadge = useCallback(() => {
    setActive(true);
    if (hideRef.current !== null) window.clearTimeout(hideRef.current);
    hideRef.current = window.setTimeout(() => setActive(false), 900);
  }, []);

  useEffect(() => () => { if (hideRef.current !== null) window.clearTimeout(hideRef.current); }, []);

  const apply = useCallback((clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(Math.max((clientX - rect.left) / Math.max(rect.width, 1), 0), 1);
    onChange(Math.round((ratio * 2 - 1) * 100) / 100);
  }, [onChange]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const step = e.shiftKey ? 0.005 : 0.02;
      const dir = e.deltaY < 0 ? 1 : -1;
      onChange(Math.max(-1, Math.min(1, Math.round((valueRef.current + dir * step) * 1000) / 1000)));
      showBadge();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onChange, showBadge]);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-white/45">
        <span>A</span>
        <span className="text-white/60">CROSSFADER</span>
        <span>B</span>
      </div>
      <div
        ref={ref}
        className="relative h-14 rounded-xl border border-white/15 bg-black/60 flex items-center touch-none select-none cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          if (pointerRef.current !== null) return;
          pointerRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          setActive(true);
          apply(e.clientX);
        }}
        onPointerMove={(e) => {
          if (pointerRef.current !== e.pointerId) return;
          apply(e.clientX);
        }}
        onPointerUp={(e) => {
          if (pointerRef.current !== e.pointerId) return;
          pointerRef.current = null;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
          showBadge();
        }}
        onPointerCancel={(e) => {
          if (pointerRef.current !== e.pointerId) return;
          pointerRef.current = null;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
          showBadge();
        }}
        role="slider"
        aria-label="Crossfader"
        aria-valuemin={-1}
        aria-valuemax={1}
        aria-valuenow={value}
        tabIndex={0}
      >
        <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-3 rounded-full bg-black/80 border border-white/15 shadow-inner" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-px h-8 bg-white/20" />
        <div
          className="absolute top-1/2 -translate-y-1/2 w-16 h-11 rounded-lg bg-gradient-to-b from-slate-100 via-slate-400 to-slate-700 border border-white/70 shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
          style={{ left: `calc(${percent}% - 32px)` }}
        >
          <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-px bg-black/55" />
        </div>
        {active && (
          <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-6 z-20 px-1.5 py-0.5 rounded bg-black/90 border border-spatial-cyan/50 text-[9px] font-mono font-bold text-spatial-cyan whitespace-nowrap">
            {value === 0 ? 'CENTER' : value < 0 ? `A ${Math.round(Math.abs(value) * 100)}%` : `B ${Math.round(value * 100)}%`}
          </div>
        )}
      </div>
    </div>
  );
}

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
  return (
    <div className={cn('deck-slot p-2 flex flex-col gap-2 min-w-0 min-h-0', className)}>
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] font-black uppercase tracking-widest text-white/60">🎚️ MIXER</span>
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
  const [studioOpen, setStudioOpen] = useState(false);
  const [vocalOpen, setVocalOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 768);
  const [eqDeck, setEqDeck] = useState<DeckKey>(targetDeck);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const isLandscape = useMediaQuery('(orientation: landscape) and (min-width: 760px)');
  const [crossfaderFx, setCrossfaderFx] = useState<'off' | 'filter' | 'echo' | 'riser' | 'brake'>('off');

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

  const rightPanels = (
    <div className="flex flex-col gap-2 h-full min-h-0 p-2">
      <div className="flex items-center justify-between gap-2 shrink-0">
        <span className="min-w-0 truncate text-[11px] font-black uppercase tracking-widest text-white/70">
          🎛️ Controllo &amp; Suono + Studio
        </span>
        <button
          type="button"
          onClick={() => setStudioOpen(false)}
          className="shrink-0 inline-flex items-center gap-1 min-h-8 px-2 rounded-lg border border-white/15 bg-white/5 text-[9px] font-black uppercase tracking-wider text-white/60 active:scale-95"
          aria-label="Chiudi pannello destro"
        >
          <X size={12} />
          NASCONDI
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
        <StudioSequencerPanel engine={engine} className="h-full" />
      </div>
    </div>
  );

  const leftPanel = (
    <div className="flex flex-col gap-2 h-full min-h-0 p-2">
      <div className="flex items-center justify-between gap-2 shrink-0">
        <span className="min-w-0 truncate text-[11px] font-black uppercase tracking-widest text-white/70">
          🎤 Vocali 1-Touch
        </span>
        <button
          type="button"
          onClick={() => setVocalOpen(false)}
          className="shrink-0 inline-flex items-center gap-1 min-h-8 px-2 rounded-lg border border-white/15 bg-white/5 text-[9px] font-black uppercase tracking-wider text-white/60 active:scale-95"
          aria-label="Chiudi pannello vocali"
        >
          <ChevronLeft size={12} />
          NASCONDI
        </button>
      </div>
      <div className="flex-1 min-h-0">
        <VocalDirectPanel musicalKey={vocalKey} bpm={vocalBpm} />
      </div>
    </div>
  );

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
              {aiOpen ? 'CHIUDI' : 'APRI'}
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
          aria-label="Apri pannello vocali"
          title="Apri Vocali 1-Touch"
        >
          <ChevronRight size={14} />
          <span
            className="text-[8px] font-black uppercase tracking-widest whitespace-nowrap"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            APRI VOCALI
          </span>
        </button>
      )}

      {!studioOpen && (
        <button
          type="button"
          onClick={() => setStudioOpen(true)}
          className="fixed right-0 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center justify-center gap-1 py-3 w-8 rounded-l-xl border border-r-0 border-white/15 bg-black/75 text-white/65 backdrop-blur-md active:scale-95 touch-manipulation"
          aria-label="Apri Controllo & Suono e Studio"
          title="Apri Controllo & Suono + Studio"
        >
          <ChevronLeft size={14} />
          <span
            className="text-[8px] font-black uppercase tracking-widest whitespace-nowrap"
            style={{ writingMode: 'vertical-rl' }}
          >
            APRI PANNELLI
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
          <aside className="fixed left-0 top-0 bottom-0 z-50 w-[min(94vw,320px)] max-w-full border-r border-white/15 bg-[#080a12] shadow-2xl overflow-hidden">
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
          <aside className="fixed right-0 top-0 bottom-0 z-50 w-[min(94vw,400px)] max-w-full border-l border-white/15 bg-[#080a12] shadow-2xl overflow-hidden">
            {rightPanels}
          </aside>
        </>
      )}
    </div>
  );
}
