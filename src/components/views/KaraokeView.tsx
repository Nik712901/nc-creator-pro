/**
 * Vista KARAOKE a schermo intero racchiusa in un rack stage fotorealistico:
 * monitor incassato in cornice vetro con griglie altoparlanti laterali,
 * barra spettrogramma LED VFD stile Hi-Fi e console mixer vocale fisica
 * sottostante con manopole 3D ECO / REVERB e tasti retroilluminati.
 *
 * L'anteprima del testo karaoke e' mostrata subito sullo schermo centrale
 * (testo demo quando non c'e' un brano). Tutti i controlli sono visibili e
 * funzionanti al primo clic:
 * NEON ACID / ORO / BIANCO, M | L | XL, LYRICS ON, 3-2-1 COUNT-IN,
 * SCRIVI / INCOLLA TESTO, VOCAL REMOVER, KEY -/+, MIC 1 / MIC 2, POPOUT TV.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useKaraoke, type KaraokeItem } from '@/context/KaraokeContext';
import { useConsole } from '@/context/ConsoleContext';
import { KaraokePlayer, type KaraokePlayerRef } from '@/components/rack/KaraokePlayer';
import { KaraokeControls } from '@/components/rack/KaraokeControls';
import { Knob } from '@/components/controls/Knob';
import { useIsPhone } from '@/hooks/useMediaQuery';
import { findLyricIndex } from '@/utils/lyrics';

type LyricColorKey = 'acid' | 'gold' | 'white';

const LYRIC_COLORS: Array<{ id: LyricColorKey; label: string; css: string }> = [
  { id: 'acid', label: 'NEON ACID', css: '#ccff00' },
  { id: 'gold', label: 'ORO', css: '#ffd700' },
  { id: 'white', label: 'BIANCO', css: '#ffffff' },
];
const lyricColorCss = (key: LyricColorKey): string =>
  LYRIC_COLORS.find((color) => color.id === key)?.css ?? '#ccff00';

const LYRIC_SIZES: Array<{ label: string; value: number }> = [
  { label: 'M', value: 1 },
  { label: 'L', value: 1.55 },
  { label: 'XL', value: 2.2 },
];

const MAX_KEY_SHIFT = 6;
const DEMO_LYRICS = [
  'Alza il volume e canta con noi',
  'Questa sera il palco e\u2019 tutto tuo',
  'Karaoke Stage Rack \u00b7 NC CREATOR PRO',
];

function formatBadge(item: KaraokeItem): string {
  if (item.mediaKind === 'youtube') return 'YOUTUBE';
  if (item.mediaKind === 'midi') return 'MIDI';
  const ext = item.fileName?.split('.').pop()?.toUpperCase();
  if (ext) return ext;
  return item.mediaKind === 'audio' ? 'AUD' : 'VID';
}

function fmtTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function KaraokeView() {
  const { current, items, currentIndex, select, tvOpen, openTV, closeTV, attachLyricsText } = useKaraoke();
  const { setView } = useConsole();
  const playerRef = useRef<KaraokePlayerRef | null>(null);
  const isPhone = useIsPhone();

  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');

  // Stato specchiato localmente dal player (aggiornato al clic + polling).
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(100);
  const [playing, setPlaying] = useState(false);
  const [showLyrics, setShowLyrics] = useState(true);
  const [lyricColorKey, setLyricColorKey] = useState<LyricColorKey>('acid');
  const [lyricScale, setLyricScale] = useState(1);
  const [countInOn, setCountInOn] = useState(false);
  const [vocalRemover, setVocalRemover] = useState(false);
  const [keyShift, setKeyShift] = useState(0);
  const [mic1On, setMic1On] = useState(false);
  const [mic2On, setMic2On] = useState(false);
  const [micEcho, setMicEcho] = useState(42);
  const [micReverb, setMicReverb] = useState(45);

  // Sincronizza lo stato dal player via polling leggero sul ref.
  useEffect(() => {
    const id = window.setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      setTime(p.time);
      setDuration(p.duration);
      setVolume(p.volume);
      setPlaying(p.playing);
      setShowLyrics(p.showLyrics);
      setCountInOn(p.countInOn);
      setVocalRemover(p.vocalRemover);
      setKeyShift(p.keyShift);
      setLyricScale(p.lyricScale);
      setLyricColorKey(p.lyricColorKey);
      setMic1On(p.mic1On);
      setMic2On(p.mic2On);
      setMicEcho(p.micEcho);
      setMicReverb(p.micReverb);
    }, 120);
    return () => window.clearInterval(id);
  }, []);

  /* ----------------------------- Azioni ----------------------------- */

  const handleToggleMic = useCallback((slot: 0 | 1) => {
    const p = playerRef.current;
    if (!p) return;
    if (slot === 0) setMic1On((v) => !v);
    else setMic2On((v) => !v);
    void p.toggleMicSlot(slot);
  }, []);

  const handleDuetto = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    const next = !(mic1On && mic2On);
    setMic1On(next);
    setMic2On(next);
    void p.toggleDuetto();
  }, [mic1On, mic2On]);

  const handleKey = useCallback((delta: number, absolute?: number) => {
    const p = playerRef.current;
    const next =
      absolute !== undefined
        ? absolute
        : Math.max(-MAX_KEY_SHIFT, Math.min(MAX_KEY_SHIFT, keyShift + delta));
    setKeyShift(next);
    if (absolute !== undefined) p?.setKeyShift(absolute);
    else p?.changeKey(delta);
  }, [keyShift]);

  const handleVocal = useCallback(() => {
    setVocalRemover((v) => !v);
    playerRef.current?.toggleVocal();
  }, []);

  const handleShowLyrics = useCallback(() => {
    const next = !showLyrics;
    setShowLyrics(next);
    playerRef.current?.setShowLyrics(next);
  }, [showLyrics]);

  const handleCountIn = useCallback(() => {
    const next = !countInOn;
    setCountInOn(next);
    playerRef.current?.setCountInOn(next);
  }, [countInOn]);

  const handleColor = useCallback((key: LyricColorKey) => {
    setLyricColorKey(key);
    playerRef.current?.setLyricColorKey(key);
  }, []);

  const handleScale = useCallback((value: number) => {
    setLyricScale(value);
    playerRef.current?.setLyricScale(value);
  }, []);

  const handleEcho = useCallback((value: number) => {
    setMicEcho(value);
    playerRef.current?.setMicEcho(value);
  }, []);

  const handleReverb = useCallback((value: number) => {
    setMicReverb(value);
    playerRef.current?.setMicReverb(value);
  }, []);

  /* ------------------------ Trasporto karaoke ------------------------ */

  const handlePlay = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    void p.play();
  }, []);

  const handlePause = useCallback(() => {
    setPlaying(false);
    playerRef.current?.pause();
  }, []);

  const handleStop = useCallback(() => {
    setPlaying(false);
    setTime(0);
    playerRef.current?.stop();
  }, []);

  const handleSeek = useCallback((next: number) => {
    const d = playerRef.current?.duration ?? 0;
    const target = Math.max(0, Math.min(d > 0 ? d : next, Number.isFinite(next) ? next : 0));
    setTime(target);
    playerRef.current?.seekTo(target);
  }, []);

  const handleVolume = useCallback((next: number) => {
    const value = Math.max(0, Math.min(100, Math.round(next)));
    setVolume(value);
    playerRef.current?.setVolume(value);
  }, []);

  const handlePrev = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    // Entro i primi 2 secondi: brano precedente in playlist; altrimenti torna all'inizio.
    if (p.time <= 2 && items.length > 1) {
      const prev = (currentIndex - 1 + items.length) % items.length;
      select(prev);
      setTime(0);
      setDuration(0);
      setPlaying(false);
      return;
    }
    setTime(0);
    p.seekTo(0);
  }, [items.length, currentIndex, select]);

  /* -------------------------- Testi / anteprima -------------------------- */

  const lyricIdx = current ? findLyricIndex(current.lyrics, time) : -1;
  const activeLyric = current && lyricIdx >= 0 ? current.lyrics[lyricIdx] : null;
  const nextLyric = current
    ? current.lyrics[lyricIdx + 1] ?? (lyricIdx < 0 ? current.lyrics[0] : null)
    : null;
  const prevLyric = current && lyricIdx > 0 ? current.lyrics[lyricIdx - 1] : null;
  const lyricsCount = current?.lyrics.length ?? 0;
  const lyricColor = lyricColorCss(lyricColorKey);
  const isDemo = !current || lyricsCount === 0;

  const activeText = isDemo
    ? DEMO_LYRICS[1]
    : activeLyric?.text ?? (lyricIdx < 0 ? `\u266a ${current?.title ?? 'Intro'}` : current?.title ?? '');
  const prevText = isDemo ? DEMO_LYRICS[0] : prevLyric?.text ?? null;
  const nextText = isDemo ? DEMO_LYRICS[2] : nextLyric?.text ?? null;
  const overlayVisible = isDemo || showLyrics;

  const applyPastedLyrics = useCallback(async () => {
    if (!current) {
      setPasteOpen(true);
      return;
    }
    if (!pasteText.trim()) return;
    const count = await attachLyricsText(pasteText, 'Testo incollato');
    if (count > 0) {
      setPasteOpen(false);
      setPasteText('');
    }
  }, [current, attachLyricsText, pasteText]);

  const handleTv = useCallback(() => {
    if (tvOpen) {
      closeTV();
      return;
    }
    openTV();
  }, [tvOpen, openTV, closeTV]);

  const micActive = mic1On || mic2On;
  const timelineMax = duration > 0 ? duration : 1;
  const seekPct = Math.max(0, Math.min(100, (time / timelineMax) * 100));
  const canSeek = Boolean(current) && !(current?.mediaKind === 'youtube' && duration <= 0);

  return (
    <div
      className={`flex h-full max-h-[100dvh] min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-ink-950 text-white ${
        isPhone ? 'phone-karaoke' : ''
      }`}
    >
      {/* Fianchetti legno dello stage rack */}
      <div className="hw-karaoke-wood pointer-events-none absolute inset-0 z-0">
        <div className="absolute top-0 bottom-0 left-0 w-14 border-r border-[#3e2723] bg-[#5d4037] shadow-[inset_2px_0_0_rgba(255,255,255,0.15),inset_-8px_0_18px_rgba(0,0,0,0.45)]" />
        <div className="absolute top-0 right-0 bottom-0 w-14 border-l border-[#3e2723] bg-[#5d4037] shadow-[inset_-2px_0_0_rgba(255,255,255,0.15),inset_8px_0_18px_rgba(0,0,0,0.45)]" />
        <div className="hw-corner tl" style={{ left: 10, top: 10 }} />
        <div className="hw-corner tr" style={{ right: 10, top: 10 }} />
        <div className="hw-corner bl" style={{ left: 10, bottom: 10 }} />
        <div className="hw-corner br" style={{ right: 10, bottom: 10 }} />
      </div>

      {/* Header rack */}
      <header
        className={`hw-karaoke-header relative z-10 flex min-h-0 min-w-0 shrink-0 items-center border-b border-white/10 bg-ink-900 ${
          isPhone ? 'h-8 gap-1.5 px-1.5' : 'h-11 gap-3 px-3'
        }`}
      >
        <button
          type="button"
          onClick={() => setView('decks')}
          className={`hw-pad3d hw-karaoke-back flex items-center gap-1.5 font-bold tracking-wider text-white/70 hover:bg-white/10 hover:text-white ${
            isPhone ? 'px-1.5 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[11px]'
          }`}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="m15 18-6-6 6-6" />
          </svg>
          {isPhone ? '2-DECK' : '2-DECK PRO'}
        </button>
        <span className={`font-display font-bold tracking-wide text-white ${isPhone ? 'text-[11px] whitespace-nowrap' : 'text-[14px]'}`}>
          KARAOKE <span className="text-deckb">STAGE RACK</span>
        </span>
        {!isPhone && tvOpen && (
          <span className="rounded border border-deckb/50 bg-deckb/10 px-1.5 py-[1px] text-[8px] font-bold tracking-widest text-deckb">
            TV ESTERNA ATTIVA
          </span>
        )}
        {!isPhone && <div className="min-h-0 min-w-0 flex-1" />}
        {isPhone ? (
          <div className="flex min-h-0 min-w-0 flex-1 items-center justify-end gap-1 overflow-hidden">
            {tvOpen && (
              <span className="shrink-0 rounded border border-deckb/50 bg-deckb/10 px-1 py-[1px] text-[7px] font-bold tracking-wider text-deckb">
                TV ON
              </span>
            )}
            <span className="min-w-0 truncate text-[7.5px] font-bold tracking-wide text-white/45">
              {current ? formatBadge(current) : 'DEMO'} · {isDemo ? 'ANTEPRIMA' : `${lyricsCount} RIGHE`}
              {playing ? ' · \u25b6' : ''}
            </span>
          </div>
        ) : (
          <span className="label-micro">
            {current ? formatBadge(current) : 'DEMO'} · {isDemo ? 'ANTEPRIMA' : `${lyricsCount} RIGHE TESTO`}
            {playing ? ' · \u25b6 IN RIPRODUZIONE' : ''}
          </span>
        )}
      </header>

      <main
        className={`relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${
          isPhone ? 'px-1 py-1' : 'px-3 py-2'
        }`}
      >
        {/* === SCHERMO CENTRALE: cornice monitor + player + mixer vocale === */}
        <div className="hw-stage-rack flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <div className="hw-speaker-grille left" />
          <div className="hw-speaker-grille right" />

          <div
            className={`hw-karaoke-stage-inner relative z-10 flex min-h-0 min-w-0 flex-1 flex-col ${
              isPhone ? 'gap-1 px-1.5 py-1' : 'gap-1.5 px-5 py-2'
            }`}
          >
            {/* Barra spettrogramma LED VFD (nascosta su smartphone) */}
            {!isPhone && (
              <div className="hw-glass-frame relative min-h-0 min-w-0 shrink-0">
                <div className="hw-vfd-bar" aria-hidden="true">
                  {Array.from({ length: 16 }, (_, i) => (
                    <div key={i} className="hw-vfd-led" style={{ animationDelay: `${i * 0.06}s` }} />
                  ))}
                </div>
                <div className="pointer-events-none absolute top-1/2 left-2 flex -translate-y-1/2 items-center gap-1 rounded border border-white/10 bg-black/55 px-1.5 py-[1px] text-[8px] font-bold tracking-widest text-amber-300/80">
                  <span className="h-1 w-1 animate-pulse rounded-full bg-amber-300" /> VFD
                </div>
              </div>
            )}

            {/* Pannello schermo: header + caricamento + player + anteprima */}
            <div className={`flex min-h-0 min-w-0 flex-1 flex-col ${isPhone ? 'gap-1 p-0' : 'gap-1.5 p-1'}`}>
              {!isPhone && (
                <header className="flex min-h-0 min-w-0 shrink-0 items-center gap-3 rounded-md border border-white/10 bg-ink-900/60 px-2.5 py-1 backdrop-blur-sm">
                  <span className="label-micro">PLAYER UNIVERSALE</span>
                  <span className="min-w-0 flex-1 truncate text-[10px] font-semibold text-white/60">
                    {current?.title ?? 'Nessun brano caricato \u2014 anteprima testo demo'}
                  </span>
                  <span
                    className="rounded border px-1.5 py-[1px] text-[8px] font-bold tracking-widest"
                    style={{
                      color: lyricColor,
                      borderColor: `color-mix(in srgb, ${lyricColor} 45%, transparent)`,
                      background: 'rgba(0,0,0,0.4)',
                    }}
                  >
                    {lyricColorKey === 'acid' ? 'NEON ACID' : lyricColorKey === 'gold' ? 'ORO' : 'BIANCO'} · {lyricScale >= 2 ? 'XL' : lyricScale > 1.2 ? 'L' : 'M'}
                  </span>
                </header>
              )}
              <KaraokeControls compact phone={isPhone} />

              {/* Area media + overlay anteprima testi */}
              <div className="relative min-h-0 min-w-0 flex-1">
                <KaraokePlayer
                  ref={playerRef}
                  hideControls
                  hidePlaceholder
                  hideLyricsOverlay
                  className="h-full w-full"
                />

                {overlayVisible && (
                  <div
                    className={`pointer-events-none absolute inset-0 z-20 flex min-h-0 min-w-0 flex-col items-center justify-center overflow-hidden text-center ${
                      isPhone ? 'gap-1 px-2' : 'gap-2 px-4'
                    }`}
                  >
                    {isDemo && (
                      <span className="rounded-full border border-white/15 bg-black/60 px-2.5 py-[2px] text-[8px] font-extrabold tracking-[0.25em] text-white/65 backdrop-blur-sm">
                        ANTEPRIMA TESTO DEMO
                      </span>
                    )}
                    {prevText && (
                      <span className="hw-karaoke-prevnext max-w-[88%] truncate rounded-md bg-black/45 px-2 py-0.5 text-[11px] font-semibold text-white/55 backdrop-blur-sm">
                        {prevText}
                      </span>
                    )}
                    <span
                      className="max-w-[96%] rounded-xl border px-3.5 py-1.5 font-extrabold leading-tight backdrop-blur-sm sm:px-5 sm:py-2"
                      style={{
                        color: lyricColor,
                        background: 'rgba(0, 0, 0, 0.74)',
                        borderColor: `color-mix(in srgb, ${lyricColor} 55%, transparent)`,
                        boxShadow: `0 0 32px -8px ${lyricColor}, 0 6px 28px rgba(0,0,0,0.8)`,
                        textShadow: `0 0 24px color-mix(in srgb, ${lyricColor} 75%, transparent), 0 2px 4px rgba(0,0,0,0.98)`,
                        fontSize: `clamp(14px, ${Math.round((isDemo ? 22 : 19) * lyricScale)}px, 8vw)`,
                      }}
                    >
                      {activeText}
                    </span>
                    {nextText && (
                      <span className="hw-karaoke-prevnext max-w-[88%] truncate rounded-md bg-black/45 px-2 py-0.5 text-[12px] font-semibold text-white/65 backdrop-blur-sm">
                        {nextText}
                      </span>
                    )}
                    {isDemo && !isPhone && (
                      <p className="hw-karaoke-demo-help mt-1 max-w-md rounded-lg border border-white/10 bg-black/65 px-3 py-1 text-[10px] font-semibold text-white/70 backdrop-blur-sm">
                        Carica un brano karaoke con <span className="text-deckb">FILE</span> oppure incolla il testo: l&apos;anteprima si sincronizza qui.
                      </p>
                    )}
                  </div>
                )}

                {!isDemo && !showLyrics && (
                  <span className="pointer-events-none absolute bottom-2 left-1/2 z-20 -translate-x-1/2 rounded-full border border-white/15 bg-black/65 px-2.5 py-[2px] text-[8px] font-bold tracking-widest text-white/60">
                    TESTI NASCOSTI · LYRICS OFF
                  </span>
                )}

                {/* Editor SCRIVI / INCOLLA TESTO (overlay sullo schermo) */}
                {pasteOpen && (
                  <div className={`absolute inset-0 z-30 flex min-h-0 min-w-0 items-center justify-center bg-black/85 backdrop-blur-sm ${isPhone ? 'p-1' : 'p-2'}`}>
                    <div className={`hw-paste-panel flex min-h-0 w-full max-w-lg min-w-0 flex-col rounded-md border border-deckb/30 bg-[#0b0d10] shadow-2xl ${isPhone ? 'max-h-full gap-1 overflow-hidden p-1.5' : 'gap-1.5 p-3'}`}>
                      <div className="flex min-h-0 min-w-0 flex-wrap items-center justify-between gap-1">
                        <span className="label-micro text-deckb">SCRIVI / INCOLLA TESTO KARAOKE</span>
                        <button
                          type="button"
                          onClick={() => setPasteOpen(false)}
                          className="rounded border border-white/10 px-1.5 py-0.5 text-[9px] font-bold text-white/60 hover:bg-white/10"
                        >
                          ✕
                        </button>
                      </div>
                      <span className="text-[8px] text-white/35">
                        {current ? `Brano: ${current.title}` : 'Carica prima un brano'}
                      </span>
                      <textarea
                        value={pasteText}
                        onChange={(event) => setPasteText(event.target.value)}
                        rows={4}
                        placeholder={'Incolla qui LRC / SRT / TXT oppure scrivi i versi\u2026\nEsempio LRC: [00:12.50]Prima riga del testo'}
                        aria-label="Testo karaoke da incollare o scrivere"
                        className={`nc-scroll hw-paste-textarea w-full resize-y rounded-md border border-white/10 bg-black/50 text-[11px] leading-snug text-white placeholder:text-white/25 focus:border-deckb/60 focus:outline-none ${
                          isPhone ? 'min-h-0 flex-1 p-1 text-[10px]' : 'p-2'
                        }`}
                      />
                      <div className="flex min-h-0 min-w-0 flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void applyPastedLyrics()}
                          disabled={!current || pasteText.trim().length === 0}
                          className="on-accent rounded-md px-2.5 py-1 text-[9px] font-extrabold tracking-wider transition hover:brightness-110 disabled:opacity-35"
                          style={{ background: 'var(--deck-b)' }}
                        >
                          APPLICA TESTO
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPasteOpen(false);
                            setPasteText('');
                          }}
                          className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[9px] font-bold tracking-wider text-white/60 transition hover:bg-white/10 hover:text-white"
                        >
                          CHIUDI
                        </button>
                        {!current && (
                          <span className="text-[8px] font-semibold tracking-wide text-amber-300/70">
                            Aggiungi prima un brano con FILE / LINK
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ================= PLANCIA MIXER VOCALE FISICA ================= */}
            <div className="hw-mixer-strip z-20 min-h-0 min-w-0">
              {/* Selettori MIC 1 / MIC 2 / DUETTO */}
              <div className="hw-mic-selector shrink-0 rounded-md border border-white/10 bg-black/35 px-2 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                {!isPhone && (
                  <span className="pointer-events-none absolute -top-2 left-2 rounded bg-[#151515] px-1 text-[7px] font-extrabold tracking-[0.22em] text-white/40">
                    VOCAL MIXER
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleToggleMic(0)}
                  aria-pressed={mic1On}
                  className={`hw-mic-btn flex h-8 items-center gap-1.5 rounded-md border px-2 text-[9px] font-extrabold tracking-wider transition active:translate-y-[1px] ${
                    mic1On ? 'fluo-pulse border-neon-red/70' : 'border-white/10'
                  }`}
                  style={
                    mic1On
                      ? {
                          background: 'linear-gradient(180deg, #ff4b4b 0%, #c81e1e 100%)',
                          color: '#fff',
                          boxShadow: '0 0 14px -3px rgb(var(--neon-red)), inset 0 1px 0 rgba(255,255,255,0.35), 0 2px 0 #5c0d0d',
                        }
                      : {
                          background: 'linear-gradient(180deg, #2a2a2a 0%, #161616 100%)',
                          color: 'rgba(255,255,255,0.62)',
                          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 2px 0 #050505',
                        }
                  }
                  title="Microfono 1 live con ECO + REVERB"
                >
                  <span className={`hw-mic-led ${mic1On ? 'live' : ''}`} />
                  MIC 1 <span className="text-[7px] opacity-80">{mic1On ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleMic(1)}
                  aria-pressed={mic2On}
                  className={`hw-mic-btn flex h-8 items-center gap-1.5 rounded-md border px-2 text-[9px] font-extrabold tracking-wider transition active:translate-y-[1px] ${
                    mic2On ? 'fluo-pulse border-neon-red/70' : 'border-white/10'
                  }`}
                  style={
                    mic2On
                      ? {
                          background: 'linear-gradient(180deg, #ff4b4b 0%, #c81e1e 100%)',
                          color: '#fff',
                          boxShadow: '0 0 14px -3px rgb(var(--neon-red)), inset 0 1px 0 rgba(255,255,255,0.35), 0 2px 0 #5c0d0d',
                        }
                      : {
                          background: 'linear-gradient(180deg, #2a2a2a 0%, #161616 100%)',
                          color: 'rgba(255,255,255,0.62)',
                          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 2px 0 #050505',
                        }
                  }
                  title="Microfono 2 live (secondo ingresso audio) con ECO + REVERB"
                >
                  <span className={`hw-mic-led ${mic2On ? 'live' : ''}`} />
                  MIC 2 <span className="text-[7px] opacity-80">{mic2On ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDuetto}
                  aria-pressed={mic1On && mic2On}
                  className={`hw-mic-btn flex h-8 items-center gap-1 rounded-md border px-2 text-[9px] font-extrabold tracking-wider transition active:translate-y-[1px] ${
                    mic1On && mic2On ? 'fluo-pulse' : ''
                  }`}
                  style={
                    mic1On && mic2On
                      ? {
                          background: 'linear-gradient(180deg, var(--deck-b) 0%, color-mix(in srgb, var(--deck-b) 72%, #000) 100%)',
                          borderColor: 'var(--deck-b)',
                          color: 'var(--on-accent)',
                          boxShadow: '0 0 14px -3px var(--deck-b), inset 0 1px 0 rgba(255,255,255,0.35), 0 2px 0 rgba(0,0,0,0.6)',
                        }
                      : {
                          background: 'linear-gradient(180deg, #2a2a2a 0%, #161616 100%)',
                          borderColor: 'rgba(255,255,255,0.1)',
                          color: 'var(--deck-b)',
                          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 2px 0 #050505',
                        }
                  }
                  title="DUETTO: attiva MIC 1 + MIC 2 contemporaneamente"
                >
                  🎤 DUETTO
                </button>
                <span
                  className="hw-mic-dot ml-1 hidden h-2.5 w-2.5 rounded-full sm:block"
                  style={{
                    background: micActive ? '#39ff14' : '#333',
                    boxShadow: micActive ? '0 0 10px #39ff14' : 'inset 0 0 2px #000',
                  }}
                  title={micActive ? 'Ingresso microfono attivo' : 'Ingressi microfono spenti'}
                />
              </div>

              {/* Manopole 3D ECO / REVERB */}
              <div className="hw-mic-knobs flex min-h-0 min-w-0 shrink-0 items-center gap-3 rounded-md border border-white/10 bg-black/35 px-3 py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                <Knob
                  value={micEcho}
                  min={0}
                  max={100}
                  defaultValue={42}
                  onChange={handleEcho}
                  label="ECO"
                  accent="var(--deck-b)"
                  format={(v) => `${Math.round(v)}%`}
                  size={isPhone ? 24 : 38}
                />
                <Knob
                  value={micReverb}
                  min={0}
                  max={100}
                  defaultValue={45}
                  onChange={handleReverb}
                  label="REVERB"
                  accent="rgb(var(--neon-amber))"
                  format={(v) => `${Math.round(v)}%`}
                  size={isPhone ? 24 : 38}
                />
              </div>

              {/* === CONTROLLI KARAOKE PRINCIPALI (sempre visibili) === */}
              <div className="hw-vocal-controls flex min-h-0 min-w-0 flex-1 flex-wrap items-center justify-end gap-1.5 rounded-md border border-white/10 bg-black/30 px-2 py-1">
                {/* KEY - / + */}
                <div className="flex h-7 min-h-0 shrink-0 items-center overflow-hidden rounded-md border border-white/10 bg-black/35 shadow-[inset_0_1px_2px_rgba(0,0,0,0.6)]">
                  <button
                    type="button"
                    onClick={() => handleKey(-1)}
                    disabled={!current || keyShift <= -MAX_KEY_SHIFT}
                    className="h-full px-2 text-[12px] font-bold leading-none text-white/75 transition hover:bg-white/10 disabled:opacity-25"
                    title="Abbassa tonalita"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKey(0, 0)}
                    disabled={!current || keyShift === 0}
                    className={`readout flex h-full min-w-12 items-center justify-center px-1 text-[9px] font-bold transition hover:bg-white/10 disabled:cursor-default ${
                      keyShift !== 0 ? 'text-neon-amber' : 'text-white/55'
                    }`}
                    title="Reset tonalita a 0"
                  >
                    KEY {keyShift > 0 ? '+' : ''}{keyShift}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKey(1)}
                    disabled={!current || keyShift >= MAX_KEY_SHIFT}
                    className="h-full px-2 text-[12px] font-bold leading-none text-white/75 transition hover:bg-white/10 disabled:opacity-25"
                    title="Alza tonalita"
                  >
                    +
                  </button>
                </div>

                {/* VOCAL REMOVER */}
                <button
                  type="button"
                  onClick={handleVocal}
                  disabled={!current || current.mediaKind === 'youtube' || current.mediaKind === 'midi'}
                  aria-pressed={vocalRemover}
                  className={`flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[9px] font-extrabold tracking-wider transition active:translate-y-[1px] disabled:opacity-30 ${
                    vocalRemover ? 'on-accent' : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
                  }`}
                  style={vocalRemover ? { background: 'var(--deck-a)', borderColor: 'var(--deck-a)' } : undefined}
                  title="VOCAL REMOVER: rimuove la voce centrale (MP3/MP4)"
                >
                  {vocalRemover ? 'VOCAL REMOVER ON' : 'VOCAL REMOVER'}
                </button>

                {/* LYRICS ON / OFF */}
                <button
                  type="button"
                  onClick={handleShowLyrics}
                  aria-pressed={showLyrics}
                  className={`flex h-7 shrink-0 items-center rounded-md border px-2 text-[9px] font-extrabold tracking-wider transition active:translate-y-[1px] ${
                    showLyrics
                      ? 'border-deckb/60 bg-deckb/15 text-deckb shadow-[0_0_12px_-4px_var(--deck-b)]'
                      : 'border-white/10 bg-white/5 text-white/55 hover:bg-white/10'
                  }`}
                  title="Mostra/nascondi testi"
                >
                  LYRICS {showLyrics ? 'ON' : 'OFF'}
                </button>

                {/* 3-2-1 COUNT-IN */}
                <button
                  type="button"
                  onClick={handleCountIn}
                  aria-pressed={countInOn}
                  className={`flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[9px] font-extrabold tracking-wider transition active:translate-y-[1px] ${
                    countInOn ? 'on-accent' : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
                  }`}
                  style={
                    countInOn
                      ? {
                          background: 'rgb(var(--neon-amber))',
                          borderColor: 'rgb(var(--neon-amber))',
                          color: '#0a0a0a',
                          boxShadow: '0 0 12px -4px rgb(var(--neon-amber))',
                        }
                      : undefined
                  }
                  title="Conteggio battuta iniziale 3-2-1"
                >
                  3·2·1 COUNT-IN {countInOn ? 'ON' : 'OFF'}
                </button>

                {/* SCRIVI / INCOLLA TESTO */}
                <button
                  type="button"
                  onClick={() => setPasteOpen(true)}
                  aria-pressed={pasteOpen}
                  className={`flex h-7 shrink-0 items-center rounded-md border px-2 text-[9px] font-extrabold tracking-wider transition active:translate-y-[1px] ${
                    pasteOpen ? 'border-deckb/60 bg-deckb/15 text-deckb' : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
                  }`}
                  title="Scrivi o incolla testi LRC / SRT / TXT"
                >
                  SCRIVI / INCOLLA TESTO
                </button>

                {/* Colori testo: NEON ACID / ORO / BIANCO */}
                <div className="flex h-7 min-h-0 min-w-0 shrink-0 items-center gap-1 rounded-md border border-white/10 bg-black/35 px-1" role="group" aria-label="Colore testo karaoke">
                  {LYRIC_COLORS.map((color) => {
                    const active = lyricColorKey === color.id;
                    return (
                      <button
                        key={color.id}
                        type="button"
                        onClick={() => handleColor(color.id)}
                        aria-pressed={active}
                        className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[8px] font-extrabold tracking-wider transition ${
                          active ? 'bg-white/10 text-white' : 'text-white/50 hover:bg-white/10 hover:text-white'
                        }`}
                        style={active ? { boxShadow: `inset 0 0 0 1px ${color.css}, 0 0 10px -4px ${color.css}` } : undefined}
                        title={`Colore testo ${color.label}`}
                      >
                        <span
                          className="inline-block h-2 w-2 rounded-full border border-white/25"
                          style={{ background: color.css, boxShadow: `0 0 6px ${color.css}` }}
                        />
                        {color.label}
                      </button>
                    );
                  })}
                </div>

                {/* Dimensioni testo: M | L | XL */}
                <div className="flex h-7 min-h-0 min-w-0 shrink-0 items-center gap-0.5 rounded-md border border-white/10 bg-black/35 px-1" role="group" aria-label="Dimensione testo karaoke">
                  <span className="label-micro px-1 text-[7px] text-white/35">TESTO</span>
                  {LYRIC_SIZES.map((size) => {
                    const activeSize = Math.abs(lyricScale - size.value) < 0.05;
                    return (
                      <button
                        key={size.label}
                        type="button"
                        onClick={() => handleScale(size.value)}
                        aria-pressed={activeSize}
                        className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider transition ${
                          activeSize ? 'text-black' : 'text-white/55 hover:bg-white/10 hover:text-white'
                        }`}
                        style={activeSize ? { background: lyricColor, boxShadow: `0 0 10px -3px ${lyricColor}` } : undefined}
                        title={`Testo ${size.label === 'M' ? 'medio' : size.label === 'L' ? 'grande' : 'gigante'}`}
                      >
                        {size.label}
                      </button>
                    );
                  })}
                </div>

                {/* POPOUT TV */}
                <button
                  type="button"
                  onClick={handleTv}
                  aria-pressed={tvOpen}
                  className={`flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[9px] font-extrabold tracking-wider transition active:translate-y-[1px] ${
                    tvOpen
                      ? 'border-deckb/60 bg-deckb/15 text-deckb'
                      : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
                  }`}
                  title={tvOpen ? 'Chiudi schermo TV esterno' : 'POPOUT TV: apri schermo esterno sincronizzato'}
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <rect x="2" y="4" width="20" height="13" rx="2" />
                    <path d="M8 21h8M12 17v4" />
                  </svg>
                  {tvOpen ? 'TV ON' : 'POPOUT TV'}
                </button>
              </div>

              {/* === TRASPORTO KARAOKE: ⏮ ▶ PLAY ⏸ PAUSE ■ STOP + timeline + volume === */}
              <div
                className="hw-karaoke-transport flex min-h-0 min-w-0 flex-1 basis-full items-center gap-1.5 rounded-md border border-white/10 bg-black/35 px-2 py-1"
                role="group"
                aria-label="Trasporto karaoke"
              >
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={!current}
                  className="hw-kt-btn"
                  title="Brano precedente / torna all'inizio"
                  aria-label="Precedente"
                >
                  ⏮
                </button>
                <button
                  type="button"
                  onClick={handlePlay}
                  disabled={!current}
                  className="hw-kt-btn hw-kt-play"
                  title="Play"
                  aria-label="Play"
                >
                  ▶ PLAY
                </button>
                <button
                  type="button"
                  onClick={handlePause}
                  disabled={!current}
                  className="hw-kt-btn"
                  title="Pausa"
                  aria-label="Pausa"
                >
                  ⏸ PAUSE
                </button>
                <button
                  type="button"
                  onClick={handleStop}
                  disabled={!current}
                  className="hw-kt-btn"
                  title="Stop e torna all'inizio"
                  aria-label="Stop"
                >
                  ■ STOP
                </button>

                <div className="hw-kt-seek" title="Clicca o trascina per spostarti nel brano">
                  <input
                    type="range"
                    min={0}
                    max={timelineMax}
                    step={0.1}
                    value={Math.min(time, timelineMax)}
                    disabled={!canSeek}
                    onChange={(event) => handleSeek(Number(event.target.value))}
                    style={{ '--seek-pct': `${seekPct}%` } as CSSProperties}
                    aria-label="Barra di avanzamento karaoke"
                  />
                </div>
                <span className="hw-kt-time readout shrink-0">{fmtTime(time)} / {fmtTime(duration)}</span>

                <label className="hw-kt-vol flex shrink-0 items-center gap-1" title="Volume karaoke">
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="text-white/55"
                  >
                    <path d="M11 5 6 9H2v6h4l5 4V5z" />
                    {volume > 0 ? <path d="M15.5 8.5a5 5 0 0 1 0 7" /> : <path d="m16 9 5 6M21 9l-5 6" />}
                    {volume > 50 && <path d="M18.5 5.5a9 9 0 0 1 0 13" />}
                  </svg>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={Math.max(0, Math.min(100, volume))}
                    onChange={(event) => handleVolume(Number(event.target.value))}
                    disabled={!current}
                    className="hw-kt-vol-slider cursor-pointer"
                    aria-label="Volume karaoke"
                  />
                  <span className="hw-kt-vol-readout readout w-7 text-right">{Math.round(volume)}%</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="hw-karaoke-footer relative z-10 flex min-h-0 min-w-0 shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-ink-900/80 px-3 py-1 text-[8.5px] tracking-wide text-white/40 backdrop-blur-md">
        <span className="truncate">
          NEON ACID · ORO · BIANCO · M / L / XL · LYRICS ON · 3·2·1 COUNT-IN · SCRIVI / INCOLLA TESTO ·
          VOCAL REMOVER · KEY -/+ · MIC 1 / MIC 2 · POPOUT TV
        </span>
        <span className="shrink-0">NC CREATOR PRO · STAGE RACK</span>
      </footer>
    </div>
  );
}
