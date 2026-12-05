import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Bot, FolderOpen, ListMusic, Settings as SettingsIcon, Sparkles, Wand2 } from 'lucide-react';
import TouchDeck from '@/components/touch/TouchDeck';
import TouchCrossfader from '@/components/touch/TouchCrossfader';
import WaveformRow from '@/components/pro/WaveformRow';
import EQ10Panel from '@/components/pro/EQ10Panel';
import VocalDirectPanel from '@/components/pro/VocalDirectPanel';
import PianoSynthBar from '@/components/pro/PianoSynthBar';
import { FullBrowser } from '@/components/pro/BrowserContent';
import { useSettings } from '@/context/SettingsContext';
import { useLicense } from '@/licensing/LicenseContext';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, DeckTrack, LibraryTrack, ProDeckState } from '@/types';

type SmartphoneTab =
  | { kind: 'deck'; deckKey: DeckKey }
  | { kind: 'mixer' }
  | { kind: 'piano' }
  | { kind: 'library' };

interface SmartphoneHardwareViewProps {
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
  crossfaderFx: 'off' | 'filter' | 'echo' | 'riser' | 'brake';
  onCrossfaderFxChange: (mode: 'off' | 'filter' | 'echo' | 'riser' | 'brake') => void;
  aiDjEnabled: boolean;
  onAiDjToggle: () => void;
  onMixNow: () => void;
  className?: string;
}

function deckAccent(deckKey: DeckKey): string {
  if (deckKey === 'A') return '#00f3ff';
  if (deckKey === 'B') return '#bc13fe';
  if (deckKey === 'C') return '#10b981';
  if (deckKey === 'D') return '#f59e0b';
  return '#f59e0b';
}

/** Fader orizzontale largo, 100% real multi-touch (pointer events + touch-action none). */
function WideFader({
  value,
  min = 0,
  max = 100,
  onChange,
  accent = '#00f3ff',
}: {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  accent?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<number | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  const apply = (clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(Math.max((clientX - rect.left) / Math.max(rect.width, 1), 0), 1);
    const next = min + ratio * (max - min);
    onChange(Math.round(next * 100) / 100);
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== null) return;
    pointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    apply(e.clientX);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    apply(e.clientX);
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    pointerRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const fraction = max > min ? Math.min(Math.max((value - min) / (max - min), 0), 1) : 0;

  return (
    <div
      ref={ref}
      role="slider"
      aria-label="Fader"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      tabIndex={0}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
      className="relative w-full h-12 rounded-xl border border-white/15 bg-black/60 overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing"
      style={{ touchAction: 'none' }}
    >
      <div
        className="absolute inset-0"
        style={{ background: `linear-gradient(90deg, ${accent}55, ${accent}22)` }}
      />
      <div
        className="absolute left-0 top-0 bottom-0"
        style={{ width: `${fraction * 100}%`, background: `linear-gradient(90deg, ${accent}, ${accent}bb)` }}
      />
      <div
        className="absolute top-1/2 -translate-y-1/2 w-4 h-6 rounded bg-white/90 border border-white/60 shadow-[0_2px_6px_rgba(0,0,0,0.6)]"
        style={{ left: `calc(${fraction * 100}% - 8px)` }}
      />
    </div>
  );
}

export default function SmartphoneHardwareView({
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
  crossfaderFx,
  onCrossfaderFxChange,
  aiDjEnabled,
  onMixNow,
  className,
}: SmartphoneHardwareViewProps) {
  const { hasFeature } = useLicense();
  const { openSettings } = useSettings();
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<SmartphoneTab>({ kind: 'deck', deckKey: deckKeys.includes('A') ? 'A' : deckKeys[0] });
  const [aiOpen, setAiOpen] = useState(false);

  const vocalSourceDeck: DeckKey =
    deckKeys.find((deckKey) => states[deckKey].isPlaying && tracks[deckKey] !== null) ??
    deckKeys.find((deckKey) => tracks[deckKey] !== null) ??
    deckKeys[0];
  const vocalKey = tracks[vocalSourceDeck]?.key ?? '08A';
  const vocalBpm = bpmFor(vocalSourceDeck);

  const renderDeckTab = (deckKey: DeckKey) => (
    <div className="flex flex-col gap-2 min-h-0">
      {/* AI DJ rapido */}
      <button
        type="button"
        onClick={() => setAiOpen((open) => !open)}
        className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[48px] rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-100 text-[10px] font-black uppercase tracking-wider active:scale-95 transition-all"
        aria-expanded={aiOpen}
      >
        <Bot size={13} />
        AI DJ {aiDjEnabled ? 'ON' : 'OFF'} · {deckKey}
      </button>
      {aiOpen && (
        <div className="shrink-0 rounded-xl border border-white/12 bg-black/45 p-2 flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles size={12} className="text-fuchsia-300 shrink-0" />
            <span className="flex-1 min-w-0 truncate text-[10px] font-extrabold text-white/80">
              AI Live · consiglio armonico in corso
            </span>
          </div>
          <button
            type="button"
            onClick={onMixNow}
            className="inline-flex items-center justify-center gap-1.5 min-h-[48px] rounded-xl border border-spatial-cyan/45 bg-spatial-cyan/10 text-spatial-cyan text-[10px] font-black uppercase tracking-wider active:scale-95 transition-all"
          >
            <Wand2 size={13} />
            AI AUTO-MIX
          </button>
        </div>
      )}

      <TouchDeck
        deckKey={deckKey}
        accent={deckAccent(deckKey)}
        engine={engine}
        state={states[deckKey]}
        track={tracks[deckKey]}
        bpm={bpmFor(deckKey)}
        loading={loadingDecks[deckKey]}
        compact={false}
        onStateChange={onDeckChange}
        onSync={onSync}
        onPhraseSync={onPhraseSync}
        onLoadFile={(file) => onLoadFile(deckKey, file)}
        className="min-h-0"
      />
    </div>
  );

  const renderMixerTab = () => {
    const crossfaderFxModes: Array<'off' | 'filter' | 'echo' | 'riser' | 'brake'> = ['off', 'filter', 'echo', 'riser', 'brake'];
    const toggleStem = (deckKey: DeckKey, stemId: 'vocal' | 'instr' | 'bass' | 'kick' | 'hihat') => {
      if (stemId === 'vocal') {
        const next = !engine.isVocalIsolation(deckKey);
        engine.setVocalIsolation(deckKey, next);
        onDeckChange(deckKey, { stems: { ...states[deckKey].stems, vocal: next } });
        return;
      }
      onDeckChange(deckKey, { stems: { ...states[deckKey].stems, [stemId]: !states[deckKey].stems[stemId] } });
    };

    return (
      <div className="flex flex-col gap-2 min-h-0">
        <div className="flex items-center justify-between shrink-0">
          <span className="text-[11px] font-black uppercase tracking-widest text-white/70">🎚️ MIXER &amp; STEMS</span>
          <span className="text-[9px] font-mono text-white/35">{deckKeys.length} CH</span>
        </div>

        {/* Crossfader FX + Crossfader */}
        <div className="shrink-0 flex flex-col gap-1.5 rounded-xl border border-white/10 bg-black/45 px-2 py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {crossfaderFxModes.map((mode) => {
              const active = crossfaderFx === mode;
              const label = mode === 'off' ? 'OFF' : mode === 'echo' ? 'ECHO' : mode.toUpperCase();
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onCrossfaderFxChange(mode)}
                  className={cn(
                    'shrink-0 min-h-[48px] px-2 rounded-lg border text-[9px] font-extrabold uppercase tracking-wide transition-all active:scale-95',
                    active
                      ? 'text-black border-amber-300 bg-amber-300 shadow-[0_0_10px_rgba(252,211,77,0.55)]'
                      : 'text-white/55 border-white/10 bg-white/5 hover:text-white/85',
                  )}
                  aria-pressed={active}
                  aria-label={`Crossfader FX ${label}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <TouchCrossfader value={crossfader} onChange={onCrossfaderChange} />
        </div>

        {/* 2 wide deck faders + master */}
        <div className="shrink-0 flex flex-col gap-1.5">
          {deckKeys.slice(0, 2).map((deckKey) => (
            <div key={deckKey} className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/45 px-2 py-1.5">
              <span
                className="w-6 h-6 shrink-0 rounded flex items-center justify-center text-[10px] font-black text-black"
                style={{ background: deckAccent(deckKey), boxShadow: `0 0 8px ${deckAccent(deckKey)}66` }}
              >
                {deckKey}
              </span>
              <WideFader
                value={states[deckKey].volume}
                onChange={(value) => onDeckChange(deckKey, { volume: value })}
                accent={deckAccent(deckKey)}
              />
              <span className="w-8 shrink-0 text-right text-xs font-mono font-extrabold text-spatial-cyan">{Math.round(states[deckKey].volume)}</span>
            </div>
          ))}
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/45 px-2 py-1.5">
            <span className="w-10 shrink-0 text-[9px] font-black uppercase tracking-widest text-white/45">MASTER</span>
            <WideFader value={masterVolume} onChange={onMasterVolumeChange} accent="#00f3ff" />
            <span className="w-8 shrink-0 text-right text-xs font-mono font-extrabold text-spatial-cyan">{Math.round(masterVolume)}</span>
          </div>
        </div>

        {/* Stems */}
        <div className="shrink-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <span className="shrink-0 text-[9px] font-black uppercase tracking-widest text-white/45">STEMS</span>
          {deckKeys.map((deckKey) => (
            <div key={deckKey} className="flex items-center gap-1 shrink-0">
              {deckKeys.length > 1 && (
                <button
                  type="button"
                  onClick={() => onTargetDeckChange(deckKey)}
                  className={cn(
                    'w-9 h-9 rounded-lg border text-[10px] font-black transition-all active:scale-95',
                    targetDeck === deckKey
                      ? 'text-black border-white/40'
                      : 'text-white/45 border-white/10 bg-white/5 hover:text-white/85',
                  )}
                  style={targetDeck === deckKey ? { background: deckAccent(deckKey) } : undefined}
                  aria-pressed={targetDeck === deckKey}
                  aria-label={`Cambio EQ su Deck ${deckKey}`}
                >
                  {deckKey}
                </button>
              )}
              {(
                [
                  { id: 'vocal', label: 'VOCAL' },
                  { id: 'instr', label: 'INSTR' },
                  { id: 'bass', label: 'BASS' },
                  { id: 'kick', label: 'KICK' },
                  { id: 'hihat', label: 'HIHAT' },
                ] as const
              ).map((stem) => {
                const active = stem.id === 'vocal' ? engine.isVocalIsolation(deckKey) : Boolean(states[deckKey].stems[stem.id]);
                return (
                  <button
                    key={`${deckKey}-${stem.id}`}
                    type="button"
                    onClick={() => toggleStem(deckKey, stem.id)}
                    className={cn(
                      'shrink-0 min-h-[48px] px-2 rounded-lg border text-[9px] font-black uppercase tracking-wider transition-all active:scale-95',
                      active
                        ? 'text-black border-transparent'
                        : 'text-white/60 border-white/10 bg-white/10 hover:text-white',
                    )}
                    style={active ? { background: stem.id === 'vocal' ? '#00f3ff' : '#f59e0b' } : undefined}
                    aria-pressed={active}
                  >
                    {stem.label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* EQ 10 band */}
        <div className="flex-1 min-h-0 min-w-0">
          {hasFeature('stems.eq10') ? (
            <EQ10Panel
              deckKeys={deckKeys}
              activeDeck={targetDeck}
              onActiveDeckChange={onTargetDeckChange}
              states={states}
              onEQChange={onEQChange}
              touch
              className="h-full"
            />
          ) : (
            <div className="h-full min-h-0 flex items-center justify-center rounded-xl border border-white/10 bg-black/45 p-4 text-center">
              <span className="text-[10px] font-black uppercase tracking-widest text-white/45">STEMS &amp; EQ 10 · PRO</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderPianoTab = () => {
    const showPiano = hasFeature('piano.synth');
    return (
      <div className="flex flex-col gap-2 min-h-0">
        {showPiano ? (
          <PianoSynthBar className="h-[62px] w-full shrink-0" />
        ) : (
          <div className="shrink-0 h-[62px] rounded-xl border border-white/12 bg-black/45 flex items-center justify-center">
            <span className="text-[10px] font-black uppercase tracking-widest text-white/45">PIANO &amp; SYNTH · PRO</span>
          </div>
        )}
        <VocalDirectPanel musicalKey={vocalKey} bpm={vocalBpm} className="flex-1 min-h-0" />
      </div>
    );
  };

  const renderLibraryTab = () => (
    <div className="flex flex-col gap-2 min-h-0 h-full">
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('nc:open-video-out'))}
          className="shrink-0 inline-flex items-center justify-center gap-1 min-h-[48px] rounded-xl border border-spatial-cyan/40 bg-spatial-cyan/10 px-3 text-[10px] font-black uppercase tracking-wider text-spatial-cyan active:scale-95 transition-all"
        >
          <ListMusic size={13} />
          VIDEO / KARAOKE
        </button>
        <button
          type="button"
          onClick={() => openSettings()}
          className="shrink-0 inline-flex items-center justify-center gap-1 min-h-[48px] rounded-xl border border-white/15 bg-white/5 px-3 text-[10px] font-black uppercase tracking-wider text-white/70 active:scale-95 transition-all"
        >
          <SettingsIcon size={13} />
          IMPOSTAZIONI
        </button>
        <button
          type="button"
          onClick={() => folderInputRef.current?.click()}
          className="shrink-0 inline-flex items-center justify-center gap-1 min-h-[48px] rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 text-[10px] font-black uppercase tracking-wider text-emerald-200 active:scale-95 transition-all"
        >
          <FolderOpen size={13} />
          AGGIUNGI TRACCIA
        </button>
      </div>
      <div className="flex-1 min-h-0 overflow-hidden rounded-xl border border-white/10 bg-black/45">
        <FullBrowser
          open
          onClose={() => undefined}
          initialTab="brani"
          tracks={library}
          deckKeys={deckKeys}
          targetDeck={targetDeck}
          onTargetDeckChange={onTargetDeckChange}
          onLoadTrack={onLoadTrack}
          favorites={favorites}
          onToggleFavorite={onToggleFavorite}
          onAddFiles={onAddFiles}
        />
      </div>
    </div>
  );

  const content = (() => {
    switch (tab.kind) {
      case 'deck':
        return renderDeckTab(tab.deckKey);
      case 'mixer':
        return renderMixerTab();
      case 'piano':
        return renderPianoTab();
      case 'library':
        return renderLibraryTab();
    }
  })();

  const tabs: Array<{ id: string; label: string; emoji: string }> = [
    { id: 'deck-a', label: 'DECK A', emoji: '💿' },
    { id: 'deck-b', label: 'DECK B', emoji: '💿' },
    { id: 'mixer', label: 'MIXER & STEMS', emoji: '🎚️' },
    { id: 'piano', label: 'PIANO & VOCI', emoji: '🎹' },
    { id: 'library', label: 'BRANI & VIDEO', emoji: '📁' },
  ];

  const activeTabId =
    tab.kind === 'deck'
      ? tab.deckKey === 'A'
        ? 'deck-a'
        : 'deck-b'
      : tab.kind === 'mixer'
        ? 'mixer'
        : tab.kind === 'piano'
          ? 'piano'
          : 'library';

  return (
    <div
      className={cn(
        'touch-console relative flex h-full w-full min-h-0 flex-col overflow-hidden touch-manipulation',
        className,
      )}
      data-smartphone-hardware-view
    >
      {/* TOP: barre compatte waveform DECK A / DECK B + azioni rapide */}
      <div className="shrink-0 px-2 pt-2 pb-1.5 border-b border-white/10 bg-black/25">
        <div className="grid gap-2" style={{ gridTemplateColumns: deckKeys.length > 2 ? '1fr 1fr' : '1fr' }}>
          {deckKeys.slice(0, 2).map((deckKey) => (
            <div key={deckKey} className="rounded-lg border border-white/10 bg-black/45 px-1 py-1">
              <WaveformRow
                deckKey={deckKey}
                accent={deckAccent(deckKey)}
                engine={engine}
                track={tracks[deckKey]}
                bpm={bpmFor(deckKey)}
                isPlaying={states[deckKey].isPlaying}
                loading={loadingDecks[deckKey]}
                loopIn={states[deckKey].loopIn}
                loopOut={states[deckKey].loopOut}
                isLooping={states[deckKey].isLooping}
                onStateChange={onDeckChange}
                className="h-10"
              />
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 min-h-[48px] rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-2 text-[10px] font-black uppercase tracking-wider text-emerald-200 active:scale-95 transition-all"
          >
            <FolderOpen size={13} />
            AGGIUNGI TRACCIA
          </button>
          <button
            type="button"
            onClick={() => openSettings()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 min-h-[48px] rounded-xl border border-spatial-cyan/45 bg-spatial-cyan/10 px-2 text-[10px] font-black uppercase tracking-wider text-spatial-cyan active:scale-95 transition-all"
          >
            <SettingsIcon size={13} />
            IMPOSTAZIONI
          </button>
        </div>
      </div>

      {/* CENTER: vista focalizzata per scheda */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden touch-manipulation px-2 py-2">{content}</div>

      {/* BOTTOM: tab bar a 5 schede larghe */}
      <div className="shrink-0 border-t border-white/10 bg-black/35 px-2 pt-2 pb-2">
        <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="Hardware View">
          {tabs.map((item) => {
            const isActive = activeTabId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  if (item.id === 'deck-a') setTab({ kind: 'deck', deckKey: 'A' });
                  else if (item.id === 'deck-b') setTab({ kind: 'deck', deckKey: 'B' });
                  else if (item.id === 'mixer') setTab({ kind: 'mixer' });
                  else if (item.id === 'piano') setTab({ kind: 'piano' });
                  else setTab({ kind: 'library' });
                }}
                className={cn(
                  'min-h-[48px] rounded-xl border flex flex-col items-center justify-center gap-0.5 px-0.5 transition-all active:scale-95',
                  isActive
                    ? 'bg-spatial-cyan/15 border-spatial-cyan/50 text-spatial-cyan'
                    : 'bg-white/[0.04] border-white/10 text-white/55 hover:text-white/85',
                )}
              >
                <span className="text-[15px] leading-none" aria-hidden="true">{item.emoji}</span>
                <span className="text-[7px] font-black uppercase tracking-wide leading-none text-center w-full truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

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
  );
}
