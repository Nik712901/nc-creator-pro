/**
 * Pannello deck per smartphone (layout "unica schermata" 100% fit).
 *
 * Solo su smartphone (isPhone, gestito da StudioShell/MobileLayout):
 *  - ORIZZONTALE: a sinistra il piatto SL-1200 / jog CDJ (aspect-square,
 *    max-h-full), a destra Display BPM/Pitch, Hot Cues 1-4 e tasti grandi
 *    CUE / PLAY / SYNC.
 *  - VERTICALE: piatto compatto sopra, controlli grandi sotto (stessi
 *    elementi), tutto visibile senza tagli né scrollbar.
 *
 * Tablet / iPad / PC non usano questo componente (restano su DeckPanel).
 */
import { useRef } from 'react';
import { useIsLandscape } from '@/hooks/useMediaQuery';
import { useConsole } from '@/context/ConsoleContext';
import { usePlatterMode } from '@/context/PlatterModeContext';
import { usePolledValue } from '@/hooks/usePolledValue';
import { formatDuration } from '@/utils/library';
import { DeckDisplay } from '@/components/deck/DeckDisplay';
import { Platter } from '@/components/deck/Platter';
import { ModernJog } from '@/components/deck/ModernJog';
import { DECK_ACCENTS, DECK4_ACCENTS, type DeckPanelProps } from '@/components/deck/DeckPanel';
import type { DeckId } from '@/types';

export function PhoneDeckPanel({ deckId, className, compact = false }: DeckPanelProps) {
  const isLandscape = useIsLandscape();
  const { loadingDeck, deckLayout } = useConsole();
  const { mode: platterMode } = usePlatterMode();

  const fourDeck = deckLayout === '4';
  const accent = fourDeck ? DECK4_ACCENTS[deckId] : DECK_ACCENTS[deckId];
  const loading = loadingDeck === deckId;
  const platter = platterMode === 'moderno' ? (
    <ModernJog deckId={deckId} accent={accent} compact={compact} />
  ) : (
    <Platter deckId={deckId} accent={accent} compact={compact} />
  );

  return (
    <section
      className={`hw-chassis hw-inset relative flex min-h-0 min-w-0 overflow-hidden ${
        isLandscape ? 'flex-row gap-1 p-1' : 'flex-col gap-1 p-1'
      } ${compact ? '' : `deck-${deckId.toLowerCase()}-border`} ${className ?? ''}`}
      style={
        compact
          ? {
              borderColor: `color-mix(in srgb, ${accent} 55%, transparent)`,
              boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${accent} 16%, transparent), inset 0 0 26px -18px ${accent}`,
            }
          : undefined
      }
      aria-label={`Deck ${deckId}`}
    >
      {/* Viti torx agli angoli */}
      <div className="hw-corner tl" />
      <div className="hw-corner tr" />
      <div className="hw-corner bl" />
      <div className="hw-corner br" />

      {/* Piatto SL-1200 / CDJ */}
      {isLandscape ? (
        <div className="flex min-h-0 min-w-0 flex-[1.05] items-center justify-center overflow-hidden">
          <div className="flex h-full max-h-full max-w-full aspect-square items-center justify-center overflow-hidden">
            {platter}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden">
          {platter}
        </div>
      )}

      {/* Display BPM/Pitch + Hot Cues 1-4 + tasti grandi CUE / PLAY / SYNC */}
      <div
        className={`flex min-h-0 min-w-0 flex-col overflow-hidden ${
          isLandscape ? 'flex-1 justify-between gap-1' : 'shrink-0 gap-1'
        }`}
      >
        <div className="min-h-0 min-w-0 shrink-0">
          <DeckDisplay deckId={deckId} accent={accent} loading={loading} compact />
        </div>
        <PhoneHotCues deckId={deckId} accent={accent} />
        <PhoneDeckTransport deckId={deckId} accent={accent} />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Hot Cues 1-4 (tap = richiama/imposta, tieni premuto/context = reset) */
/* ------------------------------------------------------------------ */

function PhoneHotCues({ deckId, accent }: { deckId: DeckId; accent: string }) {
  const { decks, triggerHotCue, clearHotCue } = useConsole();
  const hotCues = decks[deckId].hotCues;

  return (
    <div className="grid min-h-0 min-w-0 shrink-0 grid-cols-4 gap-1">
      {[0, 1, 2, 3].map((index) => {
        const cue = hotCues[index];
        const active = cue !== null;
        return (
          <button
            key={index}
            type="button"
            onClick={() => triggerHotCue(deckId, index)}
            onContextMenu={(event) => {
              event.preventDefault();
              clearHotCue(deckId, index);
            }}
            title={`Hot Cue ${index + 1}${active ? ' — tasto destro per cancellare' : ''}`}
            aria-label={`Hot Cue ${index + 1}`}
            className={`hw-pad3d flex h-11 min-w-0 flex-col items-center justify-center gap-0.5 overflow-hidden ${active ? 'lit' : ''}`}
            style={
              active
                ? { color: accent, boxShadow: `0 0 18px -3px ${accent}` }
                : { color: 'color-mix(in srgb, var(--text) 72%, transparent)' }
            }
          >
            <div className="hw-pad-light" style={{ background: active ? accent : 'transparent' }} />
            <span className="text-[11px] font-extrabold leading-none tracking-wider">HOT {index + 1}</span>
            <span className="readout text-[7.5px] leading-none opacity-75">
              {cue ? formatDuration(cue.at) : '—'}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Trasporto grande: CUE / PLAY / SYNC                                 */
/* ------------------------------------------------------------------ */

function PhoneDeckTransport({ deckId, accent }: { deckId: DeckId; accent: string }) {
  const {
    engine,
    decks,
    togglePlay,
    stutterStart,
    stutterEnd,
    fireCue,
    cueHoldStart,
    cueHoldEnd,
    syncDeck,
  } = useConsole();
  const deck = decks[deckId];
  const playing = usePolledValue(() => engine.isDeckPlaying(deckId), 150);
  const hasTrack = deck.track !== null;
  const cueHoldRef = useRef(false);

  const otherIds = (['A', 'B', 'C', 'D'] as DeckId[]).filter((id) => id !== deckId);
  const myBpm = deck.track ? deck.track.bpm * (1 + deck.pitch / 100) : 0;
  const synced =
    myBpm > 0 &&
    otherIds.some((id) => {
      const other = decks[id];
      const otherBpm = other.track ? other.track.bpm * (1 + other.pitch / 100) : 0;
      return otherBpm > 0 && Math.abs(myBpm - otherBpm) < 0.15;
    });

  const handlePlayPointerDown = () => {
    if (!hasTrack) return;
    if (deck.playMode === 'stutter') stutterStart(deckId);
  };
  const handlePlayPointerUp = () => {
    if (!hasTrack) return;
    if (deck.playMode === 'stutter') stutterEnd(deckId);
    else togglePlay(deckId);
  };

  const handleCuePointerDown = () => {
    if (!hasTrack) return;
    if (deck.cueMode === 'standard') {
      fireCue(deckId);
      return;
    }
    cueHoldRef.current = true;
    cueHoldStart(deckId);
  };
  const handleCuePointerUp = () => {
    if (!hasTrack || !cueHoldRef.current) return;
    cueHoldRef.current = false;
    cueHoldEnd(deckId);
  };

  return (
    <div className="grid min-h-0 min-w-0 shrink-0 grid-cols-3 gap-1.5">
      <button
        type="button"
        onPointerDown={handleCuePointerDown}
        onPointerUp={handleCuePointerUp}
        onPointerLeave={handleCuePointerUp}
        disabled={!hasTrack}
        title={`CUE (${deck.cueMode === 'standard' ? 'Standard' : deck.cueMode === 'hold' ? 'Hold-To-Play' : 'CUP'})`}
        className={`hw-pad3d flex h-12 min-w-0 flex-col items-center justify-center leading-none ${!hasTrack ? 'opacity-45' : ''}`}
      >
        <span className="text-[12px] font-extrabold tracking-wider">CUE</span>
        <span className="mt-0.5 text-[6.5px] font-semibold leading-none text-white/55">
          {deck.cueMode === 'standard' ? 'STD' : deck.cueMode === 'hold' ? 'HOLD' : 'CUP'}
        </span>
      </button>

      <button
        type="button"
        onPointerDown={handlePlayPointerDown}
        onPointerUp={handlePlayPointerUp}
        disabled={!hasTrack}
        aria-label={playing ? 'Pausa' : 'Play'}
        title={`PLAY (${deck.playMode === 'playPause' ? 'Play/Pause' : 'Stutter'})`}
        className={`hw-pad3d flex h-12 min-w-0 items-center justify-center gap-1.5 rounded-full ${!hasTrack ? 'opacity-45' : ''}`}
        style={
          playing
            ? {
                color: accent,
                boxShadow: `0 0 20px -2px ${accent}`,
              }
            : undefined
        }
      >
        {playing ? (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <rect x="3" y="2" width="4" height="12" rx="1" />
            <rect x="9" y="2" width="4" height="12" rx="1" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <path d="M4 2.5v11a1 1 0 0 0 1.5.87l9-5.5a1 1 0 0 0 0-1.74l-9-5.5A1 1 0 0 0 4 2.5z" />
          </svg>
        )}
        <span className="text-[11px] font-extrabold tracking-wider">{playing ? 'PAUSE' : 'PLAY'}</span>
      </button>

      <button
        type="button"
        onClick={() => syncDeck(deckId)}
        disabled={!hasTrack || !otherIds.some((id) => decks[id].track)}
        title="SYNC: allineati al BPM del deck attivo"
        aria-pressed={synced}
        className={`hw-pad3d flex h-12 min-w-0 flex-col items-center justify-center leading-none ${!hasTrack ? 'opacity-45' : ''}`}
        style={
          synced
            ? {
                color: accent,
                boxShadow: `0 0 18px -3px ${accent}`,
              }
            : undefined
        }
      >
        <span className="text-[12px] font-extrabold tracking-wider">SYNC</span>
        <span className="mt-0.5 text-[6.5px] font-semibold leading-none text-white/55">BPM</span>
      </button>
    </div>
  );
}
