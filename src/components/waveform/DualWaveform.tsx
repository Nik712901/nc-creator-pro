/**
 * Waveform parallele a tutta larghezza (stile VirtualDJ Pro 2026): Deck A/B
 * (2-DECK PRO) oppure A/B/C/D (4-DECK PRO). Finestra temporale centrata sul
 * playhead con ZOOM orizzontale regolabile e pulsanti S (salva) / D (default)
 * / R (richiama), griglia di battiti con BEATGRID ANCHOR, FLUID GRID
 * adattiva e cursore centrale sincronizzato che pulsa sul colpo di cassa.
 *
 * Modalita colore: FULL 3-BAND (rosso bassi / verde medi / blu alti),
 * 2-COLOR (accento deck), ULTRABLUE, INFRARED.
 *
 * Sopra le waveform scorre la barra LYRICS-ASSISTED: testo sincronizzato
 * (LRC/SRT/TXT allegato oppure auto-generato) del deck attivo.
 */
import { useRef } from 'react';
import { useConsole, ALL_DECK_IDS } from '@/context/ConsoleContext';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { usePolledValue } from '@/hooks/usePolledValue';
import { findLyricIndex } from '@/utils/lyrics';
import type { DeckId, WaveColorMode } from '@/types';

interface WaveColor {
  main: string;
  glow: string;
  dim: string;
}

interface WaveTheme {
  a: WaveColor;
  b: WaveColor;
  bg1: string;
  bg2: string;
  fg: string;
  separator: string;
  grid: string;
  gridBar: string;
  emptyText: string;
}

const FALLBACK_THEME: WaveTheme = {
  a: { main: '#ccff00', glow: 'rgba(204,255,0,0.55)', dim: 'rgba(204,255,0,0.18)' },
  b: { main: '#00f5ff', glow: 'rgba(0,245,255,0.55)', dim: 'rgba(0,245,255,0.18)' },
  bg1: '#091003',
  bg2: '#040602',
  fg: '#f6ffd9',
  separator: 'rgba(255,255,255,0.10)',
  grid: 'rgba(255,255,255,0.05)',
  gridBar: 'rgba(255,255,255,0.14)',
  emptyText: 'rgba(255,255,255,0.22)',
};

let cachedThemeKey = '';
let cachedTheme: WaveTheme = FALLBACK_THEME;

function parseColor(color: string): [number, number, number] | null {
  const value = color.trim();
  const hex6 = value.match(/^#([0-9a-f]{6})$/i);
  if (hex6) {
    const n = parseInt(hex6[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const hex3 = value.match(/^#([0-9a-f]{3})$/i);
  if (hex3) {
    const chars = hex3[1];
    return [
      parseInt(chars[0] + chars[0], 16),
      parseInt(chars[1] + chars[1], 16),
      parseInt(chars[2] + chars[2], 16),
    ];
  }
  const rgb = value.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  return null;
}

function withAlpha(color: string, alpha: number): string {
  const parsed = parseColor(color);
  if (!parsed) return color;
  return `rgba(${parsed[0]},${parsed[1]},${parsed[2]},${alpha})`;
}

function makeWaveColor(raw: string, fallback: string): WaveColor {
  const main = raw || fallback;
  return {
    main,
    glow: withAlpha(main, 0.5),
    dim: withAlpha(main, 0.16),
  };
}

function readWaveTheme(): WaveTheme {
  if (typeof document === 'undefined') return FALLBACK_THEME;
  const key = document.documentElement.dataset.theme || 'neon';
  if (key === cachedThemeKey) return cachedTheme;
  const style = getComputedStyle(document.documentElement);
  const get = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  const fg = get('--wave-fg', '#f6ffd9');
  cachedTheme = {
    a: makeWaveColor(get('--deck-a', '#ccff00'), '#ccff00'),
    b: makeWaveColor(get('--deck-b', '#00f5ff'), '#00f5ff'),
    bg1: get('--wave-bg', '#091003'),
    bg2: get('--wave-bg-2', '#040602'),
    fg,
    separator: withAlpha(fg, 0.12),
    grid: withAlpha(fg, 0.06),
    gridBar: withAlpha(fg, 0.16),
    emptyText: withAlpha(fg, 0.32),
  };
  cachedThemeKey = key;
  return cachedTheme;
}

/* ---- Palette modalita colore ---- */

/** FULL 3-BAND: rosso bassi, verde medi, blu alti. */
const BAND_COLORS = { bass: '#ff3b30', mid: '#32d74b', high: '#0a84ff' };
/** ULTRABLUE: scala di blu. */
const ULTRABLUE = { main: '#00f5ff', deep: '#0077b6', dark: '#023e8a' };
/** INFRARED: calore rosso/arancio/giallo. */
const INFRARED = { low: '#7f1d1d', mid: '#ff4500', high: '#ffd60a' };

/** Fattori di banda deterministici e smooth per indice di picco. */
function bandFactors(i: number): [number, number, number] {
  const bass = 0.55 + 0.45 * Math.sin(i * 0.013);
  const mid = 0.55 + 0.45 * Math.sin(i * 0.021 + 2.1);
  const high = 0.55 + 0.45 * Math.sin(i * 0.033 + 4.2);
  return [bass, mid, high];
}

const COLOR_MODES: Array<{ id: WaveColorMode; label: string; title: string }> = [
  { id: 'full', label: 'FULL', title: 'FULL 3-BAND: rosso bassi / verde medi / blu alti' },
  { id: 'twocolor', label: '2-COLOR', title: '2-COLOR: accento del deck' },
  { id: 'ultrablue', label: 'ULTRABLUE', title: 'ULTRABLUE: scala di blu fluorescenti' },
  { id: 'infrared', label: 'INFRARED', title: 'INFRARED: mappa termica rosso/giallo' },
];

export function DualWaveform({ mini = false }: { mini?: boolean }) {
  const {
    engine,
    decks,
    deckLayout,
    setTrackLyrics,
    clearLyrics,
    waveColorMode,
    setWaveColorMode,
    waveZoom,
    setWaveZoom,
    saveWaveZoom,
    resetWaveZoom,
    recallWaveZoom,
  } = useConsole();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const decksRef = useRef(decks);
  decksRef.current = decks;
  const zoomRef = useRef(waveZoom);
  zoomRef.current = waveZoom;
  const colorModeRef = useRef(waveColorMode);
  colorModeRef.current = waveColorMode;
  const layoutRef = useRef(deckLayout);
  layoutRef.current = deckLayout;
  const lyricsInputRef = useRef<HTMLInputElement>(null);
  const lyricsTargetRef = useRef<DeckId>('A');

  const deckIds: DeckId[] = deckLayout === '4' ? ALL_DECK_IDS : ['A', 'B'];

  /* ---- Riga lyrics attiva (polling leggero, stringa per evitare re-render inutili) ---- */
  const lyricSnapshot = usePolledValue(() => {
    const current = decksRef.current;
    const ids = layoutRef.current === '4' ? ALL_DECK_IDS : (['A', 'B'] as DeckId[]);
    const candidates: DeckId[] = [];
    ids.forEach((id) => {
      if (engine.isDeckPlaying(id) && current[id].lyrics.length > 0) candidates.push(id);
    });
    if (candidates.length === 0) {
      const first = ids.find((id) => current[id].lyrics.length > 0);
      if (first) candidates.push(first);
    }
    if (candidates.length === 0) return '|||';
    const deckId = candidates[0];
    const deck = current[deckId];
    const time = engine.getPosition(deckId);
    const index = findLyricIndex(deck.lyrics, time);
    const active = index >= 0 ? deck.lyrics[index].text : '';
    const next = index + 1 < deck.lyrics.length ? deck.lyrics[index + 1].text : '';
    const title = index >= 0 ? '' : deck.track?.title ?? '';
    return `${deckId}|${index}|${deck.lyricsSource ?? ''}|${active}|${next}|${deck.lyricsName ?? ''}|${title}`;
  }, 120);

  const [lyricDeckRaw, lyricIndexRaw, lyricSource, activeLine, nextLine, lyricName, introTitle] = lyricSnapshot.split('|');
  const lyricDeck: DeckId = (['A', 'B', 'C', 'D'] as DeckId[]).includes(lyricDeckRaw as DeckId)
    ? (lyricDeckRaw as DeckId)
    : 'A';
  const hasLyrics = Boolean(activeLine) || lyricIndexRaw !== '';
  const lyricColor =
    lyricDeck === 'A'
      ? 'var(--deck4-1)'
      : lyricDeck === 'B'
        ? 'var(--deck4-2)'
        : lyricDeck === 'C'
          ? 'var(--deck4-3)'
          : 'var(--deck4-4)';

  /* ---- Badge FLUID GRID ---- */
  const fluidSnapshot = usePolledValue(() => {
    const ids = layoutRef.current === '4' ? ALL_DECK_IDS : (['A', 'B'] as DeckId[]);
    return ids
      .map((id) => {
        const grid = engine.getFluidGrid(id);
        return `${id}:${grid.enabled ? grid.bpm.toFixed(1) : 'off'}`;
      })
      .join('|');
  }, 250);
  const fluidEntries = fluidSnapshot.split('|').map((entry) => {
    const [label, value] = entry.split(':');
    return { label, value };
  });

  useAnimationFrame(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const theme = readWaveTheme();
    const ids = layoutRef.current === '4' ? ALL_DECK_IDS : (['A', 'B'] as DeckId[]);

    // Sfondo
    ctx.clearRect(0, 0, width, height);
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, theme.bg1);
    bg.addColorStop(0.5, theme.bg2);
    bg.addColorStop(1, theme.bg1);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const rowHeight = height / ids.length;
    ids.forEach((id, index) => {
      drawDeckWaveform(
        ctx,
        engine,
        id,
        width,
        rowHeight,
        index * rowHeight,
        colorModeRef.current,
        decksRef.current[id],
        theme,
        zoomRef.current,
      );
      // Separatore fra le righe deck.
      if (index < ids.length - 1) {
        ctx.strokeStyle = theme.separator;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, (index + 1) * rowHeight);
        ctx.lineTo(width, (index + 1) * rowHeight);
        ctx.stroke();
      }
    });

    // Cursore di battuta centrale (playhead) con glow pulsante.
    const centerX = width / 2;
    let beat = 0;
    ids.forEach((id) => {
      beat = Math.max(beat, engine.getDeckReactivity(id).beat);
    });
    const cursor = ctx.createLinearGradient(0, 0, 0, height);
    cursor.addColorStop(0, withAlpha(theme.fg, 0.85));
    cursor.addColorStop(0.5, withAlpha(theme.fg, 0.95));
    cursor.addColorStop(1, withAlpha(theme.fg, 0.85));
    ctx.strokeStyle = cursor;
    ctx.lineWidth = 2;
    ctx.shadowColor = withAlpha(theme.fg, 0.4 + beat * 0.5);
    ctx.shadowBlur = 6 + beat * 10;
    ctx.beginPath();
    ctx.moveTo(centerX, 0);
    ctx.lineTo(centerX, height);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Rombo sul cursore che pulsa sul beat.
    const diamondSize = 4 + beat * 4;
    ctx.fillStyle = theme.fg;
    ctx.beginPath();
    ctx.moveTo(centerX, height / 2 - diamondSize);
    ctx.lineTo(centerX + diamondSize, height / 2);
    ctx.lineTo(centerX, height / 2 + diamondSize);
    ctx.lineTo(centerX - diamondSize, height / 2);
    ctx.closePath();
    ctx.fill();
  });

  const openLyricsPicker = (deckId: DeckId) => {
    lyricsTargetRef.current = deckId;
    lyricsInputRef.current?.click();
  };

  return (
    <div
      className={`relative flex w-full shrink-0 flex-col overflow-hidden border-b border-white/10 ${mini ? 'h-9' : ''}`}
      style={mini ? { height: 36 } : { height: deckLayout === '4' ? 188 : 148 }}
    >
      {/* ---- Barra LYRICS-ASSISTED (nascosta su smartphone: mini-waveform) ---- */}
      {!mini && (
      <div
        className="relative flex h-11 shrink-0 items-center gap-2 overflow-hidden border-b border-white/10 px-2"
        style={{
          background: 'linear-gradient(180deg, rgba(0,0,0,0.55), color-mix(in srgb, var(--deck-a) 5%, transparent))',
        }}
      >
        <span
          className="flex h-5 shrink-0 items-center gap-1 rounded px-1.5 text-[8px] font-extrabold tracking-widest"
          style={{
            background: `color-mix(in srgb, ${lyricColor} 18%, transparent)`,
            border: `1px solid color-mix(in srgb, ${lyricColor} 55%, transparent)`,
            color: lyricColor,
          }}
          title="Lyrics-Assisted Waveforms"
        >
          LYRICS
          <span className="readout text-[8px] opacity-80">{lyricDeck}</span>
        </span>

        <div className="relative flex min-w-0 flex-1 flex-col items-center justify-center leading-tight">
          {activeLine ? (
            <>
              <div
                key={activeLine}
                className="lyric-line-in neon-text max-w-full truncate text-center text-[13px] font-bold tracking-wide"
                style={{ color: lyricColor }}
              >
                {activeLine}
              </div>
              <div className="max-w-full truncate text-center text-[9px] text-white/40">{nextLine || '♪'}</div>
            </>
          ) : hasLyrics && introTitle ? (
            <div className="max-w-full truncate text-center text-[11px] font-semibold text-white/55">
              ♪ {introTitle} · in attesa del testo…
            </div>
          ) : (
            <div className="text-center text-[10px] text-white/35">
              Nessun testo sincronizzato — allega un file <span className="text-white/60">LRC / SRT / TXT</span>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {lyricSource && (
            <span className="label-micro hidden rounded border border-white/10 bg-black/30 px-1.5 py-0.5 text-[8px] text-white/50 sm:inline">
              {lyricSource === 'auto' ? 'AUTO-SYNC' : lyricName || 'FILE'}
            </span>
          )}
          <button
            type="button"
            onClick={() => openLyricsPicker(lyricDeck)}
            title={`Allega LRC/SRT/TXT al Deck ${lyricDeck}`}
            className="rounded border border-white/15 bg-white/5 px-2 py-1 text-[9px] font-bold tracking-wider text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            + TESTI {lyricDeck}
          </button>
          {lyricSource === 'file' && (
            <button
              type="button"
              onClick={() => clearLyrics(lyricDeck)}
              title={`Rimuovi testo dal Deck ${lyricDeck}`}
              className="rounded border border-white/10 bg-white/5 px-1.5 py-1 text-[9px] font-bold text-white/50 transition hover:border-neon-red/50 hover:text-neon-red"
            >
              ×
            </button>
          )}
        </div>

        {/* Badge FLUID GRID */}
        <div className="absolute bottom-0.5 right-2 hidden items-center gap-1.5 md:flex">
          {fluidEntries.map((entry) => (
            <FluidBadge
              key={entry.label}
              label={entry.label}
              value={entry.value}
              color={
                entry.label === 'A'
                  ? 'var(--deck4-1)'
                  : entry.label === 'B'
                    ? 'var(--deck4-2)'
                    : entry.label === 'C'
                      ? 'var(--deck4-3)'
                      : 'var(--deck4-4)'
              }
            />
          ))}
        </div>

        <input
          ref={lyricsInputRef}
          type="file"
          accept=".lrc,.srt,.txt,.kar,text/plain"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            void file.text().then((text) => {
              setTrackLyrics(lyricsTargetRef.current, text, file.name);
            });
          }}
        />
      </div>
      )}

      {/* ---- Barra controlli waveform: colore + zoom S/D/R (nascosta su smartphone) ---- */}
      {!mini && (
      <div className="flex h-7 shrink-0 items-center gap-2 border-b border-white/10 bg-black/30 px-2">
        <span className="label-micro text-[8px] text-white/40">WAVE</span>
        <div className="flex items-center gap-0.5">
          {COLOR_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setWaveColorMode(mode.id)}
              title={mode.title}
              aria-pressed={waveColorMode === mode.id}
              className="rounded px-1.5 py-0.5 text-[8px] font-extrabold tracking-wider transition"
              style={
                waveColorMode === mode.id
                  ? { background: 'var(--deck-a)', color: 'var(--on-accent)' }
                  : { color: 'color-mix(in srgb, var(--text) 45%, transparent)' }
              }
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <span className="label-micro text-[8px] text-white/40">ZOOM</span>
          <input
            type="range"
            min={4}
            max={120}
            step={1}
            value={Math.round(124 - waveZoom)}
            onChange={(event) => setWaveZoom(124 - Number(event.target.value))}
            title="Zoom orizzontale waveform (secondi visibili)"
            aria-label="Zoom waveform"
            className="h-1 w-24 cursor-pointer"
          />
          <span className="readout w-8 text-[9px] text-white/60">{Math.round(waveZoom)}s</span>
          <button
            type="button"
            onClick={saveWaveZoom}
            title="S: salva lo zoom corrente"
            className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[8.5px] font-extrabold text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            S
          </button>
          <button
            type="button"
            onClick={resetWaveZoom}
            title="D: zoom predefinito"
            className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[8.5px] font-extrabold text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            D
          </button>
          <button
            type="button"
            onClick={recallWaveZoom}
            title="R: richiama lo zoom salvato"
            className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[8.5px] font-extrabold text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            R
          </button>
        </div>
      </div>
      )}

      {/* ---- Canvas waveform multiple ---- */}
      <div className="relative min-h-0 flex-1">
        <canvas ref={canvasRef} className="waveform-canvas" />
        {/* Etichette deck */}
        {deckIds.map((id, index) => (
          <div
            key={id}
            className="pointer-events-none absolute left-2 flex items-center gap-1.5"
            style={{
              top: `${(index / deckIds.length) * 100}%`,
              transform: `translateY(${index === 0 ? '4px' : '4px'})`,
              height: `${100 / deckIds.length}%`,
            }}
          >
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{
                background: deckAccent(id),
                boxShadow: `0 0 8px ${deckAccent(id)}`,
              }}
            />
            <span className="label-micro" style={{ color: deckAccent(id) }}>
              DECK {id}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Accento del deck per le etichette (4-DECK: colori fissi). */
function deckAccent(id: DeckId): string {
  return id === 'A'
    ? 'var(--deck4-1)'
    : id === 'B'
      ? 'var(--deck4-2)'
      : id === 'C'
        ? 'var(--deck4-3)'
        : 'var(--deck4-4)';
}

function FluidBadge({ label, value, color }: { label: string; value: string; color: string }) {
  const enabled = value !== 'off';
  return (
    <span
      className="flex items-center gap-1 rounded px-1 py-[1px] text-[8px] font-extrabold tracking-widest"
      style={
        enabled
          ? {
              color,
              background: `color-mix(in srgb, ${color} 16%, transparent)`,
              border: `1px solid color-mix(in srgb, ${color} 50%, transparent)`,
              textShadow: `0 0 8px ${color}`,
            }
          : { color: 'rgba(255,255,255,0.28)', border: '1px solid rgba(255,255,255,0.08)' }
      }
      title={enabled ? `FLUID GRID ${label} attivo · ${value} BPM adattivi` : `FLUID GRID ${label} disattivato`}
    >
      FLUID {label}
      {enabled && <span className="readout">{value}</span>}
    </span>
  );
}

interface DeckSnapshot {
  track: { bpm: number } | null;
}

/** Disegna la waveform di un deck in una riga dell'altezza totale. */
function drawDeckWaveform(
  ctx: CanvasRenderingContext2D,
  engine: ReturnType<typeof useConsole>['engine'],
  deckId: DeckId,
  width: number,
  rowHeight: number,
  offsetY: number,
  colorMode: WaveColorMode,
  deck: DeckSnapshot,
  theme: WaveTheme,
  windowSeconds: number,
) {
  const key = deckId as 'A' | 'B' | 'C' | 'D';
  const peaks = engine.getPeaks(key);
  const duration = engine.getDuration(key);
  const position = engine.getPosition(key);
  const centerY = offsetY + rowHeight / 2;
  const centerX = width / 2;
  const accent =
    deckId === 'A' ? theme.a.main : deckId === 'B' ? theme.b.main : deckId === 'C' ? '#ffb300' : '#00f5ff';

  // Linea di base anche senza brano.
  ctx.strokeStyle = withAlpha(accent, 0.18);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, centerY);
  ctx.lineTo(width, centerY);
  ctx.stroke();

  if (peaks.length === 0 || duration <= 0) {
    // Messaggio "nessun brano".
    ctx.fillStyle = theme.emptyText;
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`DECK ${deckId} — CARICA UN BRANO`, width / 2, centerY + 3);
    ctx.textAlign = 'left';
    return;
  }

  const t0 = position - windowSeconds / 2;
  const t1 = position + windowSeconds / 2;
  const anchor = engine.getBeatgridAnchor(key);

  // Griglia di battiti (BPM nominale + beatgrid anchor).
  const bpm = deck.track?.bpm ?? 0;
  if (bpm > 0) {
    const beatSeconds = 60 / bpm;
    const firstBeat = Math.ceil((t0 - anchor) / beatSeconds);
    const lastBeat = Math.floor((t1 - anchor) / beatSeconds);
    for (let beatIndex = firstBeat; beatIndex <= lastBeat; beatIndex += 1) {
      const beatTime = anchor + beatIndex * beatSeconds;
      const x = centerX + ((beatTime - position) / windowSeconds) * width;
      const isBar = ((beatIndex % 4) + 4) % 4 === 0;
      ctx.strokeStyle = isBar ? theme.gridBar : theme.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, offsetY + 2);
      ctx.lineTo(x, offsetY + rowHeight - 2);
      ctx.stroke();
    }
  }

  // FLUID GRID: griglia adattiva che segue il beat reale (fase + BPM adattivi).
  const fluid = engine.getFluidGrid(key);
  if (fluid.enabled) {
    const adaptiveBpm = fluid.bpm > 0 ? fluid.bpm : bpm;
    if (adaptiveBpm > 0) {
      const beatSeconds = 60 / adaptiveBpm;
      const firstOffset = (1 - fluid.phase) * beatSeconds;
      const firstIndex = Math.ceil((-windowSeconds / 2 - firstOffset) / beatSeconds);
      const lastIndex = Math.floor((windowSeconds / 2 - firstOffset) / beatSeconds);
      for (let k = firstIndex; k <= lastIndex; k += 1) {
        const beatTime = position + firstOffset + k * beatSeconds;
        const x = centerX + ((beatTime - position) / windowSeconds) * width;
        ctx.strokeStyle = withAlpha(accent, k % 4 === 0 ? 0.62 : 0.3);
        ctx.lineWidth = k % 4 === 0 ? 1.6 : 1;
        ctx.shadowColor = withAlpha(accent, 0.5);
        ctx.shadowBlur = 5;
        ctx.beginPath();
        ctx.moveTo(x, offsetY + 1);
        ctx.lineTo(x, offsetY + rowHeight - 1);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      // Marker della battuta adattiva piu vicina al playhead.
      const markerX = centerX + (firstOffset / windowSeconds) * width;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(markerX, offsetY + 1);
      ctx.lineTo(markerX + 3.5, offsetY + 5);
      ctx.lineTo(markerX, offsetY + 9);
      ctx.lineTo(markerX - 3.5, offsetY + 5);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Waveform: un istogramma per colonna pixel.
  const step = 2;
  const maxAmp = rowHeight * 0.42;

  if (colorMode === 'full') {
    // FULL 3-BAND: 3 sotto-bande (alti in alto, medi al centro, bassi in basso).
    const sub = rowHeight / 3;
    const bands: Array<{ color: string; center: number; factor: number }> = [
      { color: BAND_COLORS.high, center: offsetY + sub * 0.5, factor: 2 },
      { color: BAND_COLORS.mid, center: offsetY + sub * 1.5, factor: 1 },
      { color: BAND_COLORS.bass, center: offsetY + sub * 2.5, factor: 0 },
    ];
    for (const band of bands) {
      ctx.fillStyle = band.color;
      ctx.shadowColor = withAlpha(band.color, 0.5);
      ctx.shadowBlur = 4;
      const bandMax = sub * 0.42;
      for (let x = 0; x < width; x += step) {
        const t = t0 + (x / width) * (t1 - t0);
        if (t < 0 || t > duration) continue;
        const peakIndex = (t / duration) * peaks.length;
        const i0 = Math.floor(peakIndex);
        const i1 = Math.min(peaks.length - 1, i0 + 1);
        const frac = peakIndex - i0;
        const amplitude = peaks[i0] * (1 - frac) + peaks[Math.min(peaks.length - 1, i1)] * frac;
        const [bassF, midF, highF] = bandFactors(i0);
        const bandAmp = band.factor === 0 ? bassF : band.factor === 1 ? midF : highF;
        const amp = Math.max(0.5, amplitude * bandAmp * bandMax);
        ctx.fillRect(x, band.center - amp, step, amp * 2);
      }
      ctx.shadowBlur = 0;
    }
    return;
  }

  if (colorMode === 'ultrablue') {
    const gradient = ctx.createLinearGradient(0, centerY - maxAmp, 0, centerY + maxAmp);
    gradient.addColorStop(0, ULTRABLUE.deep);
    gradient.addColorStop(0.5, ULTRABLUE.main);
    gradient.addColorStop(1, ULTRABLUE.deep);
    ctx.fillStyle = gradient;
    ctx.shadowColor = withAlpha(ULTRABLUE.main, 0.55);
    ctx.shadowBlur = 6;
    drawPeaks(ctx, peaks, duration, t0, t1, width, centerX, position, windowSeconds, centerY, maxAmp, step);
    ctx.shadowBlur = 0;
    return;
  }

  if (colorMode === 'infrared') {
    // INFRARED: colore in base all'ampiezza (calore).
    ctx.shadowColor = 'rgba(255,69,0,0.5)';
    ctx.shadowBlur = 5;
    for (let x = 0; x < width; x += step) {
      const t = t0 + (x / width) * (t1 - t0);
      if (t < 0 || t > duration) continue;
      const peakIndex = (t / duration) * peaks.length;
      const i0 = Math.floor(peakIndex);
      const i1 = Math.min(peaks.length - 1, i0 + 1);
      const frac = peakIndex - i0;
      const amplitude = peaks[i0] * (1 - frac) + peaks[Math.min(peaks.length - 1, i1)] * frac;
      const amp = Math.max(1, amplitude * maxAmp);
      ctx.fillStyle = amplitude > 0.72 ? INFRARED.high : amplitude > 0.4 ? INFRARED.mid : INFRARED.low;
      ctx.fillRect(x, centerY - amp, step, amp * 2);
    }
    ctx.shadowBlur = 0;
    return;
  }

  // 2-COLOR: accento del deck con gradiente verticale.
  const gradient = ctx.createLinearGradient(0, centerY - maxAmp, 0, centerY + maxAmp);
  gradient.addColorStop(0, withAlpha(accent, 0.5));
  gradient.addColorStop(0.5, accent);
  gradient.addColorStop(1, withAlpha(accent, 0.5));
  ctx.fillStyle = gradient;
  ctx.shadowColor = withAlpha(accent, 0.55);
  ctx.shadowBlur = 6;
  drawPeaks(ctx, peaks, duration, t0, t1, width, centerX, position, windowSeconds, centerY, maxAmp, step);
  ctx.shadowBlur = 0;
}

/** Istogramma waveform generico (colore unico). */
function drawPeaks(
  ctx: CanvasRenderingContext2D,
  peaks: Float32Array,
  duration: number,
  t0: number,
  t1: number,
  width: number,
  centerX: number,
  position: number,
  windowSeconds: number,
  centerY: number,
  maxAmp: number,
  step: number,
): void {
  for (let x = 0; x < width; x += step) {
    const t = t0 + (x / width) * (t1 - t0);
    if (t < 0 || t > duration) continue;
    const peakIndex = (t / duration) * peaks.length;
    const i0 = Math.floor(peakIndex);
    const i1 = Math.min(peaks.length - 1, i0 + 1);
    const frac = peakIndex - i0;
    const amplitude = peaks[i0] * (1 - frac) + peaks[Math.min(peaks.length - 1, i1)] * frac;
    const amp = Math.max(1, amplitude * maxAmp);
    ctx.fillRect(x, centerY - amp, step, amp * 2);
  }
  void centerX;
  void position;
}