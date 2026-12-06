import { Album, Sparkles, LockKeyhole } from 'lucide-react';
import { useEffect } from 'react';
import TrackBrowser from './TrackBrowser';
import VocalDirectPanel from './VocalDirectPanel';
import EQ10Panel from './EQ10Panel';
import AIDJPanel from './AIDJPanel';
import ClubTranceFxPanel from './ClubTranceFxPanel';
import { useLanguage } from '@/context/LanguageContext';
import { useLicense } from '@/licensing/LicenseContext';
import type { Feature } from '@/licensing/config';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type {
  AIDjVibe,
  DeckKey,
  LibraryTrack,
  ProDeckState,
  TransitionMode,
} from '@/types';

export type DockTab = 'library' | 'vocal' | 'fx' | 'eq' | 'ai';

interface DockTabOption {
  id: DockTab;
  label: string;
  emoji: string;
  accent: string;
}

const TABS: DockTabOption[] = [
  { id: 'library', label: 'LIBRERIA & COPERTINE', emoji: '💿', accent: '#00f3ff' },
  { id: 'vocal', label: 'VOCALI 1-TOUCH', emoji: '🎙️', accent: '#f472b6' },
  { id: 'fx', label: '20 EFFETTI CLUB & TRANCE', emoji: '⚡', accent: '#f59e0b' },
  { id: 'eq', label: 'STEMS & EQ 10', emoji: '🎛️', accent: '#bc13fe' },
  { id: 'ai', label: 'AI AUTO-MIX', emoji: '✨', accent: '#10b981' },
];

/** Schede disponibili solo con piano PRO (o TRIAL). */
const TAB_FEATURE: Partial<Record<DockTab, Feature>> = {
  vocal: 'vocals.oneTouch',
  fx: 'fx.clubTrance20',
  eq: 'stems.eq10',
};

const STEMS: Array<{ id: 'vocal' | 'instr' | 'bass' | 'kick' | 'hihat'; label: string; color: string }> = [
  { id: 'vocal', label: 'VOCAL', color: '#00f3ff' },
  { id: 'instr', label: 'INSTR', color: '#bc13fe' },
  { id: 'bass', label: 'BASS', color: '#10b981' },
  { id: 'kick', label: 'KICK', color: '#f59e0b' },
  { id: 'hihat', label: 'HIHAT', color: '#f43f5e' },
];

const COVER_GRADIENTS = [
  'linear-gradient(145deg, #00f3ff, #0f172a)',
  'linear-gradient(145deg, #bc13fe, #1e1b4b)',
  'linear-gradient(145deg, #f59e0b, #3b1d08)',
  'linear-gradient(145deg, #10b981, #052e1b)',
  'linear-gradient(145deg, #f43f5e, #3f0d1a)',
  'linear-gradient(145deg, #38bdf8, #082f49)',
];

interface AIDockState {
  enabled: boolean;
  onToggle: () => void;
  vibe: AIDjVibe;
  onVibeChange: (vibe: AIDjVibe) => void;
  transitionMode: TransitionMode;
  onTransitionModeChange: (mode: TransitionMode) => void;
  transitionBeats: 8 | 16;
  onTransitionBeatsChange: (beats: 8 | 16) => void;
  progress: number;
  onMixNow: () => void;
  onTakeOver: () => void;
  advice: string;
}

interface ConsoleDockProps {
  activeTab: DockTab;
  onTabChange: (tab: DockTab) => void;
  engine: DJEngine;
  deckKeys: DeckKey[];
  activeDeck: DeckKey;
  onActiveDeckChange: (deckKey: DeckKey) => void;
  states: Record<DeckKey, ProDeckState>;
  onEQChange: (deckKey: DeckKey, gains: number[]) => void;
  onDeckChange: (deckKey: DeckKey, patch: Partial<ProDeckState>) => void;
  library: LibraryTrack[];
  targetDeck: DeckKey;
  onTargetDeckChange: (deckKey: DeckKey) => void;
  onAddFiles: (files: File[]) => void;
  onLoadTrack: (deckKey: DeckKey, track: LibraryTrack) => void;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  musicalKey: string;
  bpm: number;
  ai: AIDockState;
  className?: string;
}

function CoversStrip({
  library,
  targetDeck,
  onLoadTrack,
}: {
  library: LibraryTrack[];
  targetDeck: DeckKey;
  onLoadTrack: (deckKey: DeckKey, track: LibraryTrack) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="hidden lg:flex w-[118px] shrink-0 flex-col gap-1 min-h-0">
      <span className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-white/45 shrink-0">
        <Album size={11} className="text-spatial-cyan" />
        {t('dock.covers')}
      </span>
      <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-2 gap-1 content-start pr-0.5">
        {library.length === 0 ? (
          <div className="col-span-2 rounded-md border border-dashed border-white/15 bg-black/30 p-2 text-center text-[9px] font-extrabold text-white/30 leading-tight">
            {t('dock.loadCovers')}
          </div>
        ) : (
          library.slice(0, 10).map((track, index) => (
            <button
              key={track.id}
              type="button"
              onClick={() => onLoadTrack(targetDeck, track)}
              className="group relative aspect-square rounded-md border border-white/15 overflow-hidden active:scale-95 transition-all"
              style={{ background: COVER_GRADIENTS[index % COVER_GRADIENTS.length] }}
              title={`${t('dock.load')} ${track.title} ${t('dock.onDeck')} ${targetDeck}`}
              aria-label={`${t('dock.load')} ${track.title} ${t('dock.onDeck')} ${targetDeck}`}
            >
              <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black uppercase text-black/70">
                {track.title.slice(0, 2).toUpperCase()}
              </span>
              <span className="absolute inset-x-0 bottom-0 bg-black/65 px-0.5 py-0.5 text-[7px] font-extrabold text-white/85 truncate text-left">
                {track.title}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

export default function ConsoleDock({
  activeTab,
  onTabChange,
  engine,
  deckKeys,
  activeDeck,
  onActiveDeckChange,
  states,
  onEQChange,
  onDeckChange,
  library,
  targetDeck,
  onTargetDeckChange,
  onAddFiles,
  onLoadTrack,
  favorites,
  onToggleFavorite,
  musicalKey,
  bpm,
  ai,
  className,
}: ConsoleDockProps) {
  const { t } = useLanguage();
  const { hasFeature, openUpgrade, plan } = useLicense();
  const activeState = states[activeDeck];
  const fromDeck = deckKeys[0] ?? 'A';
  const toDeck = deckKeys[1] ?? 'B';
  const isTabAllowed = (tab: DockTab) => {
    const feature = TAB_FEATURE[tab];
    return !feature || hasFeature(feature);
  };

  useEffect(() => {
    if (!isTabAllowed(activeTab)) onTabChange('library');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, plan]);

  const toggleStem = (stemId: 'vocal' | 'instr' | 'bass' | 'kick' | 'hihat') => {
    if (stemId === 'vocal') {
      const next = !engine.isVocalIsolation(activeDeck);
      engine.setVocalIsolation(activeDeck, next);
      onDeckChange(activeDeck, { stems: { ...activeState.stems, vocal: next } });
      return;
    }
    onDeckChange(activeDeck, { stems: { ...activeState.stems, [stemId]: !activeState.stems[stemId] } });
  };

  return (
    <div className={cn('deck-slot flex flex-col gap-1 p-1.5 min-h-0 overflow-hidden', className)}>
      {/* Dock a schede grandi: ogni scheda è un bersaglio touch ampio. */}
      <div className="grid grid-cols-5 gap-1 shrink-0" role="tablist" aria-label={t('dock.title')}>
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          const label = t(`dock.${tab.id}`);
          const feature = TAB_FEATURE[tab.id];
          const allowed = !feature || hasFeature(feature);
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-disabled={!allowed}
              onClick={() => {
                if (!allowed) {
                  openUpgrade(feature, label);
                  return;
                }
                onTabChange(tab.id);
              }}
              className={cn(
                'min-h-8 px-1 py-0.5 rounded-lg border flex items-center justify-center gap-1 text-[9px] font-black uppercase tracking-wide leading-[1.05] transition-all active:scale-[0.98]',
                active
                  ? 'text-black border-transparent shadow-[0_0_16px_rgba(0,243,255,0.18)]'
                  : allowed
                    ? 'text-white/55 border-white/10 bg-black/35 hover:text-white hover:bg-white/5'
                    : 'text-amber-100/40 border-amber-400/20 bg-amber-500/[0.04] hover:border-amber-300/40 hover:text-amber-100/75',
              )}
              style={
                active
                  ? { background: `linear-gradient(160deg, ${tab.accent}, ${tab.accent}bb)` }
                  : undefined
              }
              title={allowed ? label : `${label} · ${t('dock.proOnly')}`}
            >
              <span aria-hidden="true" className="text-[12px] leading-none shrink-0">
                {allowed ? tab.emoji : <LockKeyhole size={11} className="text-amber-300" />}
              </span>
              <span className="min-w-0 truncate text-center">{label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === 'library' && (
          <div className="h-full min-h-0 flex gap-1">
            <CoversStrip library={library} targetDeck={targetDeck} onLoadTrack={onLoadTrack} />
            <TrackBrowser
              tracks={library}
              targetDeck={targetDeck}
              onTargetDeckChange={onTargetDeckChange}
              onAddFiles={onAddFiles}
              onLoadTrack={onLoadTrack}
              favorites={favorites}
              onToggleFavorite={onToggleFavorite}
              className="flex-1 min-w-0 h-full"
            />
          </div>
        )}

        {activeTab === 'vocal' && isTabAllowed('vocal') && (
          <VocalDirectPanel musicalKey={musicalKey} bpm={bpm} className="h-full" />
        )}

        {activeTab === 'fx' && isTabAllowed('fx') && (
          <ClubTranceFxPanel engine={engine} className="h-full" />
        )}

        {activeTab === 'eq' && isTabAllowed('eq') && (
          <div className="h-full min-h-0 flex flex-col gap-1 min-h-0">
            {/* Stems: 5 pulsanti orizzontali sopra l'EQ 10 band, niente tagli. */}
            <div className="flex items-center gap-1 shrink-0 overflow-x-auto pr-0.5">
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[10px] font-black uppercase tracking-widest text-white/45">
                  {t('dock.stems')}
                </span>
                <div className="flex items-center gap-0.5">
                  {deckKeys.map((deckKey) => (
                    <button
                      key={deckKey}
                      type="button"
                      onClick={() => onActiveDeckChange(deckKey)}
                      className={cn(
                        'w-5 h-5 rounded text-[9px] font-black border transition-all',
                        activeDeck === deckKey
                          ? 'text-black border-white/40'
                          : 'text-white/45 border-white/10 bg-white/5 hover:text-white/80',
                      )}
                      style={activeDeck === deckKey ? { background: '#bc13fe' } : undefined}
                      aria-pressed={activeDeck === deckKey}
                    >
                      {deckKey}
                    </button>
                  ))}
                </div>
              </div>
              {STEMS.map((stem) => {
                const active = stem.id === 'vocal'
                  ? engine.isVocalIsolation(activeDeck)
                  : Boolean(activeState.stems[stem.id]);
                return (
                  <button
                    key={stem.id}
                    type="button"
                    onClick={() => toggleStem(stem.id)}
                    className={cn(
                      'min-h-7 rounded border text-[10px] font-black uppercase tracking-wider transition-all active:scale-95',
                      active ? 'text-black border-transparent' : 'text-white/60 border-white/15 bg-white/10 hover:text-white',
                    )}
                    style={active ? { background: stem.color, boxShadow: `0 0 10px ${stem.color}77` } : undefined}
                    aria-pressed={active}
                  >
                    {stem.label}
                  </button>
                );
              })}
            </div>
            <EQ10Panel
              deckKeys={deckKeys}
              activeDeck={activeDeck}
              onActiveDeckChange={onActiveDeckChange}
              states={states}
              onEQChange={onEQChange}
              className="flex-1 min-w-0 min-h-0 overflow-y-auto pr-0.5"
            />
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="h-full min-h-0 flex flex-col gap-1 overflow-y-auto pr-0.5">
            <AIDJPanel
              enabled={ai.enabled}
              onToggle={ai.onToggle}
              vibe={ai.vibe}
              onVibeChange={ai.onVibeChange}
              fromDeck={fromDeck}
              toDeck={toDeck}
              progress={ai.progress}
              transitionMode={ai.transitionMode}
              onTransitionModeChange={ai.onTransitionModeChange}
              transitionBeats={ai.transitionBeats}
              onTransitionBeatsChange={ai.onTransitionBeatsChange}
              onMixNow={ai.onMixNow}
              onTakeOver={ai.onTakeOver}
            />
            <div className="flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-gradient-to-r from-emerald-500/15 via-emerald-400/5 to-transparent px-2 py-1.5 min-w-0">
              <Sparkles size={12} className="text-emerald-300 shrink-0" />
              <span className="flex-1 min-w-0 truncate text-[10px] font-extrabold text-emerald-100/90" title={ai.advice}>
                {ai.advice}
              </span>
              <span className="shrink-0 text-[9px] font-mono text-white/35">
                {library.length} {t('dock.tracks')} · {favorites.length} {t('dock.favorites')}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
