import { useState } from 'react';
import {
  AudioLines,
  FolderSearch,
  Maximize2,
  SlidersHorizontal,
} from 'lucide-react';
import FxXYPad from '@/components/touch/FxXYPad';
import EQ10Panel from './EQ10Panel';
import TrackBrowser from './TrackBrowser';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, LibraryTrack, ProDeckState } from '@/types';

type RightTab = 'fx' | 'eq' | 'browser';

const TABS: Array<{ id: RightTab; label: string; icon: typeof SlidersHorizontal; accent: string }> = [
  { id: 'fx', label: 'FX X/Y', icon: SlidersHorizontal, accent: '#00f3ff' },
  { id: 'eq', label: 'EQ 10', icon: AudioLines, accent: '#bc13fe' },
  { id: 'browser', label: 'BROWSER', icon: FolderSearch, accent: '#38bdf8' },
];

interface RightControlPanelProps {
  engine: DJEngine;
  deckKeys: DeckKey[];
  activeDeck: DeckKey;
  onActiveDeckChange: (deckKey: DeckKey) => void;
  states: Record<DeckKey, ProDeckState>;
  onEQChange: (deckKey: DeckKey, gains: number[]) => void;
  library: LibraryTrack[];
  targetDeck: DeckKey;
  onTargetDeckChange: (deckKey: DeckKey) => void;
  onLoadTrack: (deckKey: DeckKey, track: LibraryTrack) => void;
  onAddFiles: (files: File[]) => void;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onOpenFullBrowser?: () => void;
  touch?: boolean;
  className?: string;
}

/**
 * Pannello CONTROLLO & SUONO della colonna destra:
 * FX X/Y Pad, EQ 10-Band e Browser Rapido, in una colonna compatta.
 */
export default function RightControlPanel({
  engine,
  deckKeys,
  activeDeck,
  onActiveDeckChange,
  states,
  onEQChange,
  library,
  targetDeck,
  onTargetDeckChange,
  onLoadTrack,
  onAddFiles,
  favorites,
  onToggleFavorite,
  onOpenFullBrowser,
  touch = false,
  className,
}: RightControlPanelProps) {
  const [tab, setTab] = useState<RightTab>('fx');

  return (
    <div className={cn('flex flex-col gap-1.5 h-full min-h-0', className)}>
      <div className="grid grid-cols-3 gap-1 shrink-0" role="tablist" aria-label="Controllo e suono">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                'min-h-8 rounded-lg border px-1 font-black uppercase tracking-wider inline-flex items-center justify-center gap-1 transition-all active:scale-95',
                touch ? 'min-h-10 text-xs font-extrabold' : 'text-xs font-extrabold',
                active ? 'text-black border-transparent' : 'text-white/55 border-white/12 bg-black/40 hover:text-white/85',
              )}
              style={active ? { background: item.accent, boxShadow: `0 0 12px ${item.accent}77` } : undefined}
            >
              <Icon size={touch ? 12 : 11} className="shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab !== 'browser' && (
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-xs font-black uppercase tracking-widest text-white/40 shrink-0">DECK</span>
          {deckKeys.map((deckKey) => (
            <button
              key={deckKey}
              type="button"
              onClick={() => onActiveDeckChange(deckKey)}
              className={cn(
                'flex-1 min-h-6 rounded-md border text-xs font-black uppercase tracking-wider transition-all active:scale-95',
                activeDeck === deckKey
                  ? 'border-cyan-300 bg-cyan-400/25 text-white'
                  : 'border-white/12 bg-black/40 text-white/50 hover:text-white/85',
              )}
              aria-pressed={activeDeck === deckKey}
            >
              {deckKey}
            </button>
          ))}
        </div>
      )}

      <div
        className={cn(
          'flex-1 min-h-0',
          tab === 'fx' ? 'overflow-hidden' : 'overflow-y-auto overflow-x-hidden',
        )}
      >
        {tab === 'fx' && <FxXYPad engine={engine} deckKey={activeDeck} className="h-full" />}
        {tab === 'eq' && (
          <EQ10Panel
            deckKeys={deckKeys}
            activeDeck={activeDeck}
            onActiveDeckChange={onActiveDeckChange}
            states={states}
            onEQChange={onEQChange}
            touch={touch}
            className="h-full"
          />
        )}
        {tab === 'browser' && (
          <div className="flex flex-col gap-1.5 h-full min-h-0">
            {onOpenFullBrowser && (
              <button
                type="button"
                onClick={onOpenFullBrowser}
                className="shrink-0 min-h-8 rounded-lg border border-emerald-400/40 bg-emerald-500/10 text-xs font-black uppercase tracking-widest text-emerald-200 inline-flex items-center justify-center gap-1 active:scale-95"
              >
                <Maximize2 size={12} />
                APRI BROWSER COMPLETO
              </button>
            )}
            <TrackBrowser
              tracks={library}
              targetDeck={targetDeck}
              onTargetDeckChange={onTargetDeckChange}
              onAddFiles={onAddFiles}
              onLoadTrack={onLoadTrack}
              favorites={favorites}
              onToggleFavorite={onToggleFavorite}
              className="flex-1 min-h-0"
            />
          </div>
        )}
      </div>
    </div>
  );
}
